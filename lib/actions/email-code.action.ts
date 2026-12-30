"use server";

import {
  createHmac,
  hkdfSync,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "crypto";
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendEmailSignInCode } from "@/lib/email";
import { emailSchema } from "@/lib/utils";

const CODE_LENGTH = 6;
const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_WINDOW = 5;
const CODE_WINDOW_MS = 60 * 60 * 1000;

const OTP_KEYS = [
  "email_otp_hash",
  "email_otp_nonce",
  "email_otp_expires_at",
  "email_otp_attempts",
  "email_otp_sent_at",
  "email_otp_window_start",
  "email_otp_window_count",
] as const;

export type RequestEmailCodeResult =
  | { ok: true; retryAfterSec: number; expiresInMin: number }
  | { ok: false; message: string; retryAfterSec?: number };

export type VerifyEmailCodeResult =
  | { ok: true; role: User["role"] }
  | { ok: false; message: string };

function getCodeSecret(): Buffer | null {
  const source =
    process.env.EMAIL_CODE_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_JWT_SECRET;
  if (!source) return null;

  const derived = hkdfSync(
    "sha256",
    source,
    Buffer.from("first-grade-finance"),
    Buffer.from("email-sign-in-code-v1"),
    32
  );

  return Buffer.from(derived);
}

function hashCode(secret: Buffer, email: string, nonce: string, code: string) {
  return createHmac("sha256", secret)
    .update(`${email}:${nonce}:${code}`)
    .digest("hex");
}

async function findAuthUserByEmail(
  email: string
): Promise<SupabaseAuthUser | null> {
  const admin = createSupabaseAdminClient();
  const perPage = 200;
  const maxPages = 50;

  for (let page = 1; page <= maxPages; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(error.message);

    const match = data.users.find(
      (candidate) => (candidate.email ?? "").trim().toLowerCase() === email
    );
    if (match) return match;
    if (data.users.length < perPage) return null;
  }

  return null;
}

async function updateOtpMetadata(
  userId: string,
  changes: Partial<Record<(typeof OTP_KEYS)[number], string | number | null>>
) {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: changes,
  });
  if (error) throw new Error(error.message);
}

function clearedOtpChanges() {
  return {
    email_otp_hash: null,
    email_otp_nonce: null,
    email_otp_expires_at: null,
    email_otp_attempts: null,
  } as const;
}

function readString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function readTimestamp(value: unknown) {
  const raw = readString(value);
  const parsed = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(parsed) ? parsed : NaN;
}

function minutesLabel(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

export async function requestEmailCode(
  rawEmail: string
): Promise<RequestEmailCodeResult> {
  const email = (rawEmail ?? "").trim().toLowerCase();
  if (!emailSchema.safeParse(email).success) {
    return { ok: false, message: "Enter a valid email address." };
  }

  const secret = getCodeSecret();
  if (!secret) {
    console.error("[email-code] no signing secret available");
    return {
      ok: false,
      message: "Email codes are temporarily unavailable. Sign in with your password instead.",
    };
  }

  let user: SupabaseAuthUser | null;
  try {
    user = await findAuthUserByEmail(email);
  } catch (lookupError) {
    console.error("[email-code] account lookup failed:", lookupError);
    return {
      ok: false,
      message: "We couldn't send a code right now. Please try again.",
    };
  }

  const defaultRetrySec = Math.ceil(RESEND_COOLDOWN_MS / 1000);
  const expiresInMin = Math.round(CODE_TTL_MS / 60000);

  // Unknown emails get the same response shape so the screen never reveals
  // whether an account exists for an address.
  if (!user) {
    return { ok: true, retryAfterSec: defaultRetrySec, expiresInMin };
  }

  const meta = (user.app_metadata ?? {}) as Record<string, unknown>;
  const now = Date.now();

  const sentAt = readTimestamp(meta.email_otp_sent_at);
  if (Number.isFinite(sentAt) && now - sentAt >= 0 && now - sentAt < RESEND_COOLDOWN_MS) {
    return {
      ok: true,
      retryAfterSec: Math.ceil((RESEND_COOLDOWN_MS - (now - sentAt)) / 1000),
      expiresInMin,
    };
  }

  let windowStart = readTimestamp(meta.email_otp_window_start);
  let windowCount =
    typeof meta.email_otp_window_count === "number"
      ? meta.email_otp_window_count
      : 0;
  if (!Number.isFinite(windowStart) || now - windowStart >= CODE_WINDOW_MS) {
    windowStart = now;
    windowCount = 0;
  }

  if (windowCount >= MAX_CODES_PER_WINDOW) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((windowStart + CODE_WINDOW_MS - now) / 1000)
    );
    return {
      ok: false,
      retryAfterSec,
      message: `Too many codes requested. Try again in ${minutesLabel(retryAfterSec)} or sign in with your password.`,
    };
  }

  const code = randomInt(0, 10 ** CODE_LENGTH).toString().padStart(CODE_LENGTH, "0");
  const nonce = randomBytes(16).toString("hex");

  try {
    await updateOtpMetadata(user.id, {
      email_otp_hash: hashCode(secret, email, nonce, code),
      email_otp_nonce: nonce,
      email_otp_expires_at: new Date(now + CODE_TTL_MS).toISOString(),
      email_otp_attempts: 0,
      email_otp_sent_at: new Date(now).toISOString(),
      email_otp_window_start: new Date(windowStart).toISOString(),
      email_otp_window_count: windowCount + 1,
    });
  } catch (metadataError) {
    console.error("[email-code] could not store code:", metadataError);
    return {
      ok: false,
      message: "We couldn't create your code right now. Please try again.",
    };
  }

  const delivery = await sendEmailSignInCode({
    to: email,
    code,
    expiresInMinutes: expiresInMin,
  });

  if (!delivery.sent) {
    console.error("[email-code] delivery failed:", delivery.reason);
    try {
      await updateOtpMetadata(user.id, clearedOtpChanges());
    } catch (clearError) {
      console.error("[email-code] could not clear undelivered code:", clearError);
    }
    return {
      ok: false,
      message: "We couldn't send your code right now. Please try again or sign in with your password.",
    };
  }

  return { ok: true, retryAfterSec: defaultRetrySec, expiresInMin };
}

export async function verifyEmailCode(input: {
  email: string;
  code: string;
}): Promise<VerifyEmailCodeResult> {
  const email = (input?.email ?? "").trim().toLowerCase();
  const code = (input?.code ?? "").replace(/\D/g, "");
  const expiredMessage = "That code is incorrect or has expired. Request a new code.";

  if (!emailSchema.safeParse(email).success) {
    return { ok: false, message: "Enter a valid email address." };
  }
  if (code.length !== CODE_LENGTH) {
    return { ok: false, message: `Enter the ${CODE_LENGTH}-digit code from your email.` };
  }

  const secret = getCodeSecret();
  if (!secret) {
    console.error("[email-code] no signing secret available");
    return {
      ok: false,
      message: "Email codes are temporarily unavailable. Sign in with your password instead.",
    };
  }

  let user: SupabaseAuthUser | null;
  try {
    user = await findAuthUserByEmail(email);
  } catch (lookupError) {
    console.error("[email-code] account lookup failed:", lookupError);
    return { ok: false, message: "We couldn't verify that code right now. Please try again." };
  }
  if (!user) return { ok: false, message: expiredMessage };

  const meta = (user.app_metadata ?? {}) as Record<string, unknown>;
  const storedHash = readString(meta.email_otp_hash);
  const nonce = readString(meta.email_otp_nonce);
  const expiresAt = readTimestamp(meta.email_otp_expires_at);
  const attempts = typeof meta.email_otp_attempts === "number" ? meta.email_otp_attempts : 0;

  if (!storedHash || !nonce || !Number.isFinite(expiresAt)) {
    return { ok: false, message: expiredMessage };
  }

  if (Date.now() > expiresAt) {
    try {
      await updateOtpMetadata(user.id, clearedOtpChanges());
    } catch (clearError) {
      console.error("[email-code] could not clear expired code:", clearError);
    }
    return { ok: false, message: "That code has expired. Request a new code." };
  }

  if (attempts >= MAX_ATTEMPTS) {
    try {
      await updateOtpMetadata(user.id, clearedOtpChanges());
    } catch (clearError) {
      console.error("[email-code] could not clear locked code:", clearError);
    }
    return { ok: false, message: "Too many incorrect attempts. Request a new code." };
  }

  const candidateHash = hashCode(secret, email, nonce, code);
  const storedBuffer = Buffer.from(storedHash, "hex");
  const candidateBuffer = Buffer.from(candidateHash, "hex");
  const matches =
    storedBuffer.length > 0 &&
    storedBuffer.length === candidateBuffer.length &&
    timingSafeEqual(storedBuffer, candidateBuffer);

  if (!matches) {
    const nextAttempts = attempts + 1;
    try {
      if (nextAttempts >= MAX_ATTEMPTS) {
        await updateOtpMetadata(user.id, {
          ...clearedOtpChanges(),
          email_otp_attempts: MAX_ATTEMPTS,
        });
      } else {
        await updateOtpMetadata(user.id, { email_otp_attempts: nextAttempts });
      }
    } catch (attemptError) {
      console.error("[email-code] could not record failed attempt:", attemptError);
    }

    if (nextAttempts >= MAX_ATTEMPTS) {
      return { ok: false, message: "Too many incorrect attempts. Request a new code." };
    }
    const remaining = MAX_ATTEMPTS - nextAttempts;
    return {
      ok: false,
      message: `That code isn't right. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
    };
  }

  // Codes are single-use: clear it before creating a session so it can't be replayed.
  try {
    await updateOtpMetadata(user.id, clearedOtpChanges());
  } catch (clearError) {
    console.error("[email-code] could not clear used code:", clearError);
    return { ok: false, message: "We couldn't complete sign-in right now. Please try again." };
  }

  const admin = createSupabaseAdminClient();

  if (!user.email_confirmed_at) {
    const { error: confirmError } = await admin.auth.admin.updateUserById(user.id, {
      email_confirm: true,
    });
    if (confirmError) {
      console.error("[email-code] could not confirm email:", confirmError.message);
      return { ok: false, message: "We couldn't complete sign-in right now. Please try again." };
    }
  }

  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const tokenHash = linkData?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    console.error("[email-code] could not create session token:", linkError?.message);
    return { ok: false, message: "We couldn't complete sign-in right now. Please try again." };
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({
      type: "magiclink",
      token_hash: tokenHash,
    });
    if (verifyError || !verified.user) {
      console.error("[email-code] session verification failed:", verifyError?.message);
      return { ok: false, message: "We couldn't complete sign-in right now. Please try again." };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", verified.user.id)
      .single();
    if (profileError) {
      console.error("[email-code] profile lookup failed:", profileError.message);
    }

    revalidatePath("/", "layout");
    return { ok: true, role: profile?.role === "admin" ? "admin" : "user" };
  } catch (unexpected) {
    console.error("[email-code] verify failed unexpectedly:", unexpected);
    return { ok: false, message: "We couldn't complete sign-in right now. Please try again." };
  }
}
