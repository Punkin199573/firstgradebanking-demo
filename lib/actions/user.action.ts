"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendTransactionalEmail } from "@/lib/email";
import { emailSchema, phoneNumberSchema } from "@/lib/utils";

type SignUpInput = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  password: string;
};

export type SignUpResult =
  | {
      ok: true;
      requiresEmailConfirmation: boolean;
      accountEmailSent: boolean;
    }
  | { ok: false; message: string };

export type SignInResult =
  | { ok: true; role: User["role"] }
  | { ok: false; message: string };

export type SimpleResult = { ok: true } | { ok: false; message: string };

export type UpdateProfileResult =
  | { ok: true; firstName: string; lastName: string; phoneNumber: string }
  | { ok: false; message: string };

const hasSupabaseConfig = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.SUPABASE_ANON_KEY)
  );

function getAuthCallbackUrl() {
  if (process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL) {
    return process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL;
  }
  const origin = headers().get("origin");
  return origin ? `${origin}/auth/callback` : undefined;
}

function describeSignUpError(message: string, code?: string) {
  const lower = message.toLowerCase();
  if (lower.includes("already registered") || code === "user_already_exists") {
    return "An account already exists for this email. Sign in instead, or use a different email address.";
  }
  if (lower.includes("password")) {
    return "Choose a stronger password with at least 8 characters.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many attempts right now. Please wait a moment and try again.";
  }
  if (lower.includes("email") && lower.includes("invalid")) {
    return "Enter a valid email address.";
  }
  return "We couldn't create your account right now. Please try again.";
}

function describeSignInError(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Confirm your email address first. Check your inbox for the confirmation link.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many sign-in attempts. Please wait a moment and try again.";
  }
  return "We couldn't sign you in right now. Please try again.";
}

type ValidatedSignUp =
  | {
      ok: true;
      value: {
        firstName: string;
        lastName: string;
        email: string;
        phoneNumber: string;
        password: string;
      };
    }
  | { ok: false; message: string };

function validateSignUpInput({
  firstName,
  lastName,
  email,
  phoneNumber,
  password,
}: SignUpInput): ValidatedSignUp {
  const cleanFirst = (firstName ?? "").trim();
  const cleanLast = (lastName ?? "").trim();
  const cleanEmail = (email ?? "").trim().toLowerCase();
  const cleanPhone = (phoneNumber ?? "").trim();

  if (cleanFirst.length < 2) return { ok: false, message: "Enter your first name." };
  if (cleanLast.length < 2) return { ok: false, message: "Enter your last name." };
  if (!emailSchema.safeParse(cleanEmail).success) {
    return { ok: false, message: "Enter a valid email address." };
  }
  if (!phoneNumberSchema.safeParse(cleanPhone).success) {
    return { ok: false, message: "Enter a valid mobile number with a country code." };
  }
  if ((password ?? "").length < 8) {
    return { ok: false, message: "Password must be at least 8 characters." };
  }

  return {
    ok: true,
    value: {
      firstName: cleanFirst,
      lastName: cleanLast,
      email: cleanEmail,
      phoneNumber: cleanPhone,
      password,
    },
  };
}

export async function signUp(input: SignUpInput): Promise<SignUpResult> {
  const validated = validateSignUpInput(input);
  if (!validated.ok) return { ok: false, message: validated.message };

  const { firstName, lastName, email, phoneNumber, password } = validated.value;

  let signedUpUserId: string;
  let signedUpEmail: string;
  let hasSession: boolean;

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getAuthCallbackUrl(),
        data: {
          first_name: firstName,
          last_name: lastName,
          phone_number: phoneNumber,
        },
      },
    });

    if (error) {
      console.error("[v0] signUp rejected:", { code: error.code, status: error.status, message: error.message });
      return { ok: false, message: describeSignUpError(error.message, error.code) };
    }
    if (!data.user) {
      return { ok: false, message: "We couldn't create your account right now. Please try again." };
    }

    signedUpUserId = data.user.id;
    signedUpEmail = data.user.email ?? email;
    hasSession = Boolean(data.session);
  } catch (unexpected) {
    console.error("[v0] signUp failed unexpectedly:", unexpected);
    return { ok: false, message: "We couldn't create your account right now. Please try again." };
  }

  let accountEmailSent = false;
  try {
    if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
      const accountClient =
        !hasSession && process.env.SUPABASE_SERVICE_ROLE_KEY
          ? createSupabaseAdminClient()
          : createSupabaseServerClient();
      const { data: accounts, error: accountsError } = await accountClient
        .from("bank_accounts")
        .select("name, account_number, mask")
        .eq("user_id", signedUpUserId)
        .order("created_at", { ascending: true });

      if (accountsError) {
        console.error("[v0] account details lookup failed:", accountsError.message);
      } else if (accounts?.length) {
        const delivery = await sendTransactionalEmail({
          to: signedUpEmail,
          subject: "Your First Grade Finance account details",
          text: [
            "FIRST GRADE FINANCE · ACCOUNT DETAILS",
            "",
            `Welcome${firstName ? `, ${firstName}` : ""}.`,
            "",
            "Your account is ready. Here are your account details:",
            "",
            ...accounts.map(
              (account) =>
                `${account.name}: account number ${account.account_number} (ending ${account.mask}).`
            ),
            "",
            "You can review these details anytime under My Banks after signing in.",
            "Never share your password or verification codes with anyone.",
          ].join("\n"),
        });
        accountEmailSent = delivery.sent;
        if (!delivery.sent) {
          console.error("[v0] account details email was not sent:", delivery.reason);
        }
      }
    }
  } catch (emailError) {
    console.error("[v0] account details email failed:", emailError);
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    requiresEmailConfirmation: !hasSession,
    accountEmailSent,
  };
}

export async function resendSignUpEmail(email: string): Promise<SimpleResult> {
  const cleanEmail = (email ?? "").trim().toLowerCase();
  if (!emailSchema.safeParse(cleanEmail).success) {
    return { ok: false, message: "Enter a valid email address." };
  }

  try {
    const supabase = createSupabaseServerClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: cleanEmail,
      options: { emailRedirectTo: getAuthCallbackUrl() },
    });

    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes("rate limit") || lower.includes("too many")) {
        return { ok: false, message: "Please wait a moment before requesting another email." };
      }
      console.error("[v0] resend confirmation failed:", { code: error.code, status: error.status, message: error.message });
      return { ok: false, message: "We couldn't resend the email right now. Please try again." };
    }

    return { ok: true };
  } catch (unexpected) {
    console.error("[v0] resend confirmation failed unexpectedly:", unexpected);
    return { ok: false, message: "We couldn't resend the email right now. Please try again." };
  }
}

export async function signIn({ email, password }: signInProps): Promise<SignInResult> {
  const cleanEmail = (email ?? "").trim().toLowerCase();
  if (!emailSchema.safeParse(cleanEmail).success) {
    return { ok: false, message: "Enter a valid email address." };
  }
  if (!password) return { ok: false, message: "Enter your password." };

  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      console.error("[v0] signIn rejected:", { code: error.code, status: error.status, message: error.message });
      return { ok: false, message: describeSignInError(error.message) };
    }
    if (!data.user) {
      return { ok: false, message: "We couldn't sign you in right now. Please try again." };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();

    if (profileError) {
      console.error("[v0] signIn profile lookup failed:", profileError.message);
      revalidatePath("/", "layout");
      return { ok: true, role: "user" };
    }

    revalidatePath("/", "layout");
    return { ok: true, role: profile.role === "admin" ? "admin" : "user" };
  } catch (unexpected) {
    console.error("[v0] signIn failed unexpectedly:", unexpected);
    return { ok: false, message: "We couldn't sign you in right now. Please try again." };
  }
}

export async function getLoggedInUser(): Promise<User | null> {
  if (!hasSupabaseConfig()) return null;

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    if (error.name === "AuthSessionMissingError") return null;
    throw new Error(`Could not verify the current session: ${error.message}`);
  }
  if (!data.user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, email, first_name, last_name, role, created_at")
    .eq("id", data.user.id)
    .single();

  if (profileError) {
    throw new Error(`Could not load your profile: ${profileError.message}`);
  }

  const metadataPhone = data.user.user_metadata?.phone_number;
  const phoneNumber = typeof metadataPhone === "string" ? metadataPhone : "";

  return {
    $id: profile.id,
    userId: profile.id,
    id: profile.id,
    email: profile.email,
    firstName: profile.first_name,
    lastName: profile.last_name,
    name: `${profile.first_name} ${profile.last_name}`.trim(),
    phoneNumber,
    createdAt: profile.created_at ?? undefined,
    role: profile.role,
  };
}

export async function updateProfile(input: {
  firstName: string;
  lastName: string;
  phoneNumber: string;
}): Promise<UpdateProfileResult> {
  const firstName = (input?.firstName ?? "").trim();
  const lastName = (input?.lastName ?? "").trim();
  const phoneNumber = (input?.phoneNumber ?? "").trim();

  if (firstName.length < 2) return { ok: false, message: "Enter your first name." };
  if (lastName.length < 2) return { ok: false, message: "Enter your last name." };
  if (!phoneNumberSchema.safeParse(phoneNumber).success) {
    return { ok: false, message: "Enter a valid mobile number with a country code." };
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return { ok: false, message: "Your session has expired. Sign in again to update your profile." };
    }

    const { error: phoneError } = await supabase.auth.updateUser({
      data: { phone_number: phoneNumber },
    });
    if (phoneError) {
      console.error("[v0] profile phone update failed:", phoneError.message);
      return { ok: false, message: "We couldn't update your mobile number right now. Please try again." };
    }

    const { error: nameError } = await supabase
      .from("profiles")
      .update({ first_name: firstName, last_name: lastName })
      .eq("id", userData.user.id);
    if (nameError) {
      console.error("[v0] profile name update failed:", nameError.message);
      return { ok: false, message: "We couldn't update your name right now. Please try again." };
    }

    revalidatePath("/", "layout");
    return { ok: true, firstName, lastName, phoneNumber };
  } catch (unexpected) {
    console.error("[v0] updateProfile failed unexpectedly:", unexpected);
    return { ok: false, message: "We couldn't save your profile right now. Please try again." };
  }
}

export async function signOut() {
  const supabase = createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();

  if (error) throw new Error(`Could not sign out: ${error.message}`);

  revalidatePath("/", "layout");
  return true;
}
