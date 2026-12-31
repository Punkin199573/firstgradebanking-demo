"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, MailCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requestEmailCode, verifyEmailCode } from "@/lib/actions/email-code.action";

const CODE_LENGTH = 6;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function emptyDigits() {
  return Array.from({ length: CODE_LENGTH }, () => "");
}

function formatCountdown(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

const EmailCodeSignIn = () => {
  const router = useRouter();
  const [stage, setStage] = useState<"email" | "code">("email");
  const [emailInput, setEmailInput] = useState("");
  const [activeEmail, setActiveEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(emptyDigits);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [codeExpiresAt, setCodeExpiresAt] = useState(0);
  const [codeTtlSec, setCodeTtlSec] = useState(600);
  const [resendAt, setResendAt] = useState(0);

  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const verifyingRef = useRef(false);

  useEffect(() => {
    if (stage !== "code") return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== "code") return;
    const focusTimer = window.setTimeout(() => inputsRef.current[0]?.focus(), 80);
    return () => window.clearTimeout(focusTimer);
  }, [stage]);

  const submitCode = useCallback(
    async (code: string) => {
      if (verifyingRef.current) return;
      if (!/^\d{6}$/.test(code)) {
        setError("Enter all 6 digits of the code.");
        return;
      }

      verifyingRef.current = true;
      setVerifying(true);
      setError("");
      setNotice("");
      try {
        const result = await verifyEmailCode({ email: activeEmail, code });
        if (!result.ok) {
          setError(result.message);
          setDigits(emptyDigits());
          window.requestAnimationFrame(() => inputsRef.current[0]?.focus());
          return;
        }
        router.replace(result.role === "admin" ? "/admin" : "/");
        router.refresh();
      } catch (unexpected) {
        console.error("[v0] verify email code failed:", unexpected);
        setError("We couldn't verify that code right now. Please try again.");
      } finally {
        verifyingRef.current = false;
        setVerifying(false);
      }
    },
    [activeEmail, router]
  );

  async function handleRequestCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const cleanEmail = emailInput.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setSending(true);
    try {
      const result = await requestEmailCode(cleanEmail);
      if (!result.ok) {
        setError(result.message);
        return;
      }

      const startedAt = Date.now();
      setActiveEmail(cleanEmail);
      setDigits(emptyDigits());
      setNow(startedAt);
      setResendAt(startedAt + result.retryAfterSec * 1000);
      setCodeExpiresAt(startedAt + result.expiresInMin * 60 * 1000);
      setCodeTtlSec(result.expiresInMin * 60);
      setStage("code");
    } catch (unexpected) {
      console.error("[v0] request email code failed:", unexpected);
      setError("We couldn't send a code right now. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function handleResend() {
    if (sending || verifying) return;
    setSending(true);
    setError("");
    setNotice("");
    try {
      const result = await requestEmailCode(activeEmail);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const startedAt = Date.now();
      setNow(startedAt);
      setResendAt(startedAt + result.retryAfterSec * 1000);
      setCodeExpiresAt(startedAt + result.expiresInMin * 60 * 1000);
      setCodeTtlSec(result.expiresInMin * 60);
      setDigits(emptyDigits());
      setNotice(`A new code is on its way to ${activeEmail}.`);
      inputsRef.current[0]?.focus();
    } catch (unexpected) {
      console.error("[v0] resend email code failed:", unexpected);
      setError("We couldn't resend your code right now. Please try again.");
    } finally {
      setSending(false);
    }
  }

  function handleChangeEmail() {
    setStage("email");
    setDigits(emptyDigits());
    setError("");
    setNotice("");
    setCodeExpiresAt(0);
    setResendAt(0);
    window.setTimeout(() => emailInputRef.current?.focus(), 60);
  }

  function applyDigits(startIndex: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) return;
    setError("");

    const next = [...digits];
    if (clean.length >= CODE_LENGTH) {
      for (let i = 0; i < CODE_LENGTH; i += 1) next[i] = clean[i] ?? "";
    } else {
      for (let i = 0; i < clean.length && startIndex + i < CODE_LENGTH; i += 1) {
        next[startIndex + i] = clean[i];
      }
    }
    setDigits(next);

    const focusIndex =
      clean.length >= CODE_LENGTH
        ? CODE_LENGTH - 1
        : Math.min(startIndex + clean.length, CODE_LENGTH - 1);
    inputsRef.current[focusIndex]?.focus();

    if (next.every((digit) => digit !== "")) {
      void submitCode(next.join(""));
    }
  }

  function handleBoxChange(index: number, event: React.ChangeEvent<HTMLInputElement>) {
    const clean = event.target.value.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }
    if (clean.length > 1) {
      applyDigits(clean.length >= CODE_LENGTH ? 0 : index, clean);
      return;
    }

    setError("");
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (index < CODE_LENGTH - 1) inputsRef.current[index + 1]?.focus();
    if (next.every((digit) => digit !== "")) void submitCode(next.join(""));
  }

  function handleBoxKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        setDigits(next);
      } else if (index > 0) {
        event.preventDefault();
        const next = [...digits];
        next[index - 1] = "";
        setDigits(next);
        inputsRef.current[index - 1]?.focus();
      }
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputsRef.current[index - 1]?.focus();
    }
    if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      event.preventDefault();
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text");
    if (pasted.replace(/\D/g, "")) {
      event.preventDefault();
      applyDigits(0, pasted);
    }
  }

  const errorId = "email-code-error";
  const hintId = "email-code-hint";

  if (stage === "email") {
    return (
      <div className="flex flex-col gap-4">
        <form
        onSubmit={handleRequestCode}
        method="post"
        noValidate
        className="flex flex-col gap-4"
      >
          <div className="form-item">
            <label className="form-label" htmlFor="email-code-address">
              Email address
            </label>
            <input
              ref={emailInputRef}
              id="email-code-address"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              className="input-class"
              placeholder="you@example.com"
              value={emailInput}
              onChange={(event) => setEmailInput(event.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : hintId}
            />
            <p id={hintId} className="text-12 text-gray-600">
              We&apos;ll email you a 6-digit code. It expires in 10 minutes.
            </p>
          </div>

          {error ? (
            <p id={errorId} className="form-alert" role="alert">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="auth-primary-btn w-full" disabled={sending}>
            {sending ? (
              <>
                <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                Sending your code…
              </>
            ) : (
              "Send me a sign-in code"
            )}
          </Button>
        </form>

        <p className="wizard-footnote">
          <ShieldCheck size={14} aria-hidden="true" />
          No password needed. Each code works once and only for your account.
        </p>
      </div>
    );
  }

  const resendRemaining = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const expiresRemaining = Math.max(0, Math.ceil((codeExpiresAt - now) / 1000));
  const codeExpired = codeExpiresAt > 0 && expiresRemaining === 0;
  const expiryPercent =
    codeTtlSec > 0 ? Math.min(100, Math.max(0, (expiresRemaining / codeTtlSec) * 100)) : 0;
  const codeComplete = digits.every((digit) => digit !== "");

  return (
    <div className="flex flex-col gap-4">
      <div className="otp-card">
        <div className="otp-head">
          <span className="otp-head-icon">
            <MailCheck size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="otp-title">Enter your sign-in code</p>
            <p className="otp-subtitle">
              Sent to <span className="break-all font-semibold text-gray-900">{activeEmail}</span>
            </p>
          </div>
        </div>

        <div
          className="otp-fieldset"
          role="group"
          aria-label="6-digit sign-in code"
          aria-describedby={error ? errorId : undefined}
        >
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(element) => {
                inputsRef.current[index] = element;
              }}
              className="otp-box"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
              aria-invalid={error ? true : undefined}
              value={digit}
              onChange={(event) => handleBoxChange(index, event)}
              onKeyDown={(event) => handleBoxKeyDown(index, event)}
              onPaste={handlePaste}
              onFocus={(event) => event.currentTarget.select()}
              data-filled={digit ? "true" : "false"}
              disabled={verifying}
            />
          ))}
        </div>

        <div className="otp-countdown" aria-hidden="true">
          <span className="otp-countdown-bar" style={{ width: `${expiryPercent}%` }} />
        </div>

        <div className="otp-meta">
          <span aria-live="polite">
            {codeExpired
              ? "Code expired — request a new one."
              : `Code expires in ${formatCountdown(expiresRemaining)}`}
          </span>
          <button
            type="button"
            className="otp-resend"
            onClick={handleResend}
            disabled={sending || verifying || resendRemaining > 0}
          >
            {sending ? "Sending…" : resendRemaining > 0 ? `Resend in ${resendRemaining}s` : "Resend code"}
          </button>
        </div>

        {error ? (
          <p id={errorId} className="form-alert" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="form-alert form-alert-success" role="status">
            {notice}
          </p>
        ) : null}

        <Button
          type="button"
          className="auth-primary-btn w-full"
          onClick={() => void submitCode(digits.join(""))}
          disabled={verifying || !codeComplete || codeExpired}
        >
          {verifying ? (
            <>
              <Loader2 className="animate-spin" size={18} aria-hidden="true" />
              Verifying…
            </>
          ) : (
            "Verify and sign in"
          )}
        </Button>

        <button type="button" className="otp-link-btn self-start" onClick={handleChangeEmail}>
          <ArrowLeft size={14} aria-hidden="true" />
          Use a different email
        </button>
      </div>
    </div>
  );
};

export default EmailCodeSignIn;
