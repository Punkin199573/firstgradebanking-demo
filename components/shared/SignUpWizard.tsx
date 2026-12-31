"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Loader2,
  MailCheck,
  RotateCw,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { signUpSchema } from "@/lib/utils";
import { resendSignUpEmail, signUp } from "@/lib/actions/user.action";
import CustomInput from "./CustomInput";
import PhoneField from "./PhoneField";
import ThemeToggle from "./ThemeToggle";
import WelcomeStep from "./WelcomeStep";

type StepId = "welcome" | "details" | "verify" | "done";
type SignUpValues = z.infer<typeof signUpSchema>;

const STEP_ORDER = ["welcome", "details", "verify"] as const;
const STEP_META: Record<(typeof STEP_ORDER)[number], string> = {
  welcome: "Welcome",
  details: "Your details",
  verify: "Email check",
};
const RESEND_COOLDOWN_SEC = 45;
const DONE_REDIRECT_MS = 5000;

type PendingSignUp = {
  email: string;
  firstName: string;
  requiresEmailConfirmation: boolean;
  accountEmailSent: boolean;
};

function describePassword(password: string) {
  if (!password) {
    return { score: 0, label: "Use at least 8 characters." };
  }
  if (password.length < 8) {
    return { score: 1, label: "Too short — use at least 8 characters." };
  }
  let variety = 0;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) variety += 1;
  if (/\d/.test(password)) variety += 1;
  if (/[^A-Za-z0-9]/.test(password)) variety += 1;
  if (password.length >= 12) variety += 1;
  if (variety <= 1) return { score: 1, label: "Good — add numbers or symbols to strengthen it." };
  if (variety <= 2) return { score: 2, label: "Strong password." };
  return { score: 3, label: "Very strong password." };
}

function PasswordStrength({ password }: { password: string }) {
  const { score, label } = describePassword(password);
  return (
    <div className="wizard-strength" aria-live="polite">
      <div className="wizard-strength-bars" aria-hidden="true">
        {[1, 2, 3, 4].map((level) => (
          <span
            key={level}
            className="wizard-strength-bar"
            data-filled={score >= level ? "true" : "false"}
            data-score={score}
          />
        ))}
      </div>
      <p className="wizard-strength-label">{label}</p>
    </div>
  );
}

function SignUpWizard({ initialStep = "welcome" }: { initialStep?: "welcome" | "details" }) {
  const router = useRouter();
  const [step, setStep] = useState<StepId>(initialStep);
  const [pending, setPending] = useState<PendingSignUp | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [resend, setResend] = useState({
    sending: false,
    cooldown: 0,
    message: "",
    error: "",
  });

  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phoneNumber: "",
      password: "",
    },
  });

  const passwordValue = useWatch({ control: form.control, name: "password" }) ?? "";

  const navigate = useCallback((next: StepId, options?: { replace?: boolean }) => {
    setStep(next);
    if (typeof window === "undefined") return;
    const path = window.location.pathname;
    const url = next === "welcome" ? path : `${path}?step=${next}`;
    if (options?.replace) {
      window.history.replaceState({ step: next }, "", url);
    } else {
      window.history.pushState({ step: next }, "", url);
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const raw = new URLSearchParams(window.location.search).get("step");
      if (raw === "details" || raw === "verify" || raw === "done") {
        setStep(raw);
      } else {
        setStep("welcome");
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    titleRef.current?.focus({ preventScroll: true });
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
  }, [step]);

  useEffect(() => {
    if (step !== "verify" || resend.cooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResend((current) => ({ ...current, cooldown: Math.max(0, current.cooldown - 1) }));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [step, resend.cooldown]);

  const openDashboard = useCallback(() => {
    router.replace("/");
    router.refresh();
  }, [router]);

  useEffect(() => {
    if (step !== "done" || pending?.requiresEmailConfirmation) return;
    const timer = window.setTimeout(openDashboard, DONE_REDIRECT_MS);
    return () => window.clearTimeout(timer);
  }, [step, pending, openDashboard]);

  async function handleCreateAccount(values: SignUpValues) {
    setFormError("");
    setSubmitting(true);
    try {
      const result = await signUp({
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phoneNumber: values.phoneNumber,
        password: values.password,
      });

      if (!result.ok) {
        setFormError(result.message);
        return;
      }

      setPending({
        email: values.email.trim().toLowerCase(),
        firstName: values.firstName.trim(),
        requiresEmailConfirmation: result.requiresEmailConfirmation,
        accountEmailSent: result.accountEmailSent,
      });

      if (result.requiresEmailConfirmation) {
        setResend({ sending: false, cooldown: RESEND_COOLDOWN_SEC, message: "", error: "" });
        navigate("verify");
      } else {
        router.refresh();
        navigate("done", { replace: true });
      }
    } catch (unexpected) {
      console.error("[v0] create account failed:", unexpected);
      setFormError("We couldn't create your account right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (!pending || resend.sending || resend.cooldown > 0) return;
    setResend((current) => ({ ...current, sending: true, message: "", error: "" }));
    try {
      const result = await resendSignUpEmail(pending.email);
      if (result.ok) {
        setResend({
          sending: false,
          cooldown: RESEND_COOLDOWN_SEC,
          message: `Sent again to ${pending.email}. It can take a minute to arrive.`,
          error: "",
        });
      } else {
        setResend((current) => ({ ...current, sending: false, error: result.message }));
      }
    } catch (unexpected) {
      console.error("[v0] resend confirmation failed:", unexpected);
      setResend((current) => ({
        ...current,
        sending: false,
        error: "We couldn't resend the email right now. Please try again.",
      }));
    }
  }

  const activeIndex = step === "done" ? STEP_ORDER.length : STEP_ORDER.indexOf(step);
  const progressPercent =
    step === "done" ? 100 : Math.round(((activeIndex + 1) / STEP_ORDER.length) * 100);

  return (
    <div className="signup-shell">
      <div className="signup-main">
        <header className="signup-topbar">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/icons/logo.svg" alt="First Grade Finance" width={36} height={36} />
            <span className="text-16 font-semibold leading-tight text-black-1">
              First Grade
              <span className="block text-10 font-medium tracking-[0.16em] text-gray-500">
                FINANCE
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className="hidden text-14 font-semibold text-teal-700 hover:underline sm:inline"
            >
              Sign in
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <div className="signup-content">
          <nav className="wizard-stepper" aria-label="Sign-up progress">
            <div className="wizard-stepper-head">
              <p className="wizard-stepper-count">
                {step === "done" ? "Complete" : `Step ${activeIndex + 1} of ${STEP_ORDER.length}`}
              </p>
              <p className="wizard-stepper-current">
                {step === "done" ? "Account created" : STEP_META[STEP_ORDER[activeIndex]]}
              </p>
            </div>
            <div
              className="wizard-progress"
              role="progressbar"
              aria-label="Sign-up progress"
              aria-valuemin={1}
              aria-valuemax={STEP_ORDER.length}
              aria-valuenow={activeIndex + 1}
            >
              <span className="wizard-progress-bar" style={{ width: `${progressPercent}%` }} />
            </div>
            <ol className="wizard-step-list">
              {STEP_ORDER.map((id, index) => {
                const state =
                  step === "done" || index < activeIndex
                    ? "complete"
                    : index === activeIndex
                      ? "active"
                      : "upcoming";
                return (
                  <li
                    key={id}
                    className="wizard-step"
                    data-state={state}
                    aria-current={state === "active" ? "step" : undefined}
                  >
                    {state === "complete" && step !== "done" ? (
                      <button
                        type="button"
                        className="wizard-step-button"
                        onClick={() => navigate(id)}
                      >
                        <span className="wizard-step-marker" aria-hidden="true">
                          <Check size={13} />
                        </span>
                        <span className="wizard-step-label">{STEP_META[id]}</span>
                      </button>
                    ) : (
                      <span className="wizard-step-button">
                        <span className="wizard-step-marker" aria-hidden="true">
                          {state === "complete" ? <Check size={13} /> : index + 1}
                        </span>
                        <span className="wizard-step-label">{STEP_META[id]}</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>

          {step === "welcome" ? (
            <div className="wizard-card">
              <WelcomeStep headingRef={titleRef} onContinue={() => navigate("details")} />
            </div>
          ) : null}

          {step === "details" ? (
            <Form {...form}>
              <form
                noValidate
                method="post"
                className="wizard-card"
                onSubmit={form.handleSubmit(handleCreateAccount)}
              >
                <header className="flex flex-col gap-2">
                  <p className="wizard-kicker">Account details</p>
                  <h1 ref={titleRef} tabIndex={-1} className="wizard-title focus:outline-none">
                    Tell us about you
                  </h1>
                  <p className="wizard-lead">
                    We use these details to create your accounts and keep you informed.
                  </p>
                </header>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <CustomInput
                    control={form.control}
                    name="firstName"
                    label="First name"
                    placeholder="First name"
                    autoComplete="given-name"
                  />
                  <CustomInput
                    control={form.control}
                    name="lastName"
                    label="Last name"
                    placeholder="Last name"
                    autoComplete="family-name"
                  />
                </div>

                <CustomInput
                  control={form.control}
                  name="email"
                  label="Email address"
                  placeholder="you@example.com"
                  autoComplete="email"
                  hint="We send your confirmation link and sign-in codes here."
                />

                <PhoneField
                  control={form.control}
                  name="phoneNumber"
                  label="Mobile number"
                  hint="Pick your country and enter your number. Used for account notifications and recovery."
                />

                <CustomInput
                  control={form.control}
                  name="password"
                  label="Password"
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />
                <PasswordStrength password={passwordValue} />

                {formError ? (
                  <p className="form-alert" role="alert">
                    {formError}
                  </p>
                ) : null}

                <div className="wizard-actions-between">
                  <button
                    type="button"
                    className="wizard-back-btn"
                    onClick={() => navigate("welcome")}
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                    Back
                  </button>
                  <Button
                    type="submit"
                    className="auth-primary-btn w-full sm:w-auto"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                        Creating your account…
                      </>
                    ) : (
                      <>
                        Create my account
                        <ArrowRight size={18} aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </div>

                <p className="wizard-footnote">
                  <ShieldCheck size={14} aria-hidden="true" />
                  Never share your password or verification codes with anyone.
                </p>
              </form>
            </Form>
          ) : null}

          {step === "verify" && pending ? (
            <div className="wizard-card">
              <header className="flex flex-col gap-2">
                <p className="wizard-kicker">Email confirmation</p>
                <h1 ref={titleRef} tabIndex={-1} className="wizard-title focus:outline-none">
                  Check your inbox
                </h1>
                <p className="wizard-lead">
                  We sent a confirmation link to{" "}
                  <span className="break-all font-semibold text-gray-900">{pending.email}</span>
                  . Open the link to activate your account — it brings you straight back to
                  your dashboard.
                </p>
              </header>

              <div className="wizard-hint-panel">
                <span className="wizard-feature-icon">
                  <MailCheck size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="wizard-roadmap-title">Didn&apos;t get the email?</p>
                  <p className="wizard-roadmap-copy">
                    Check spam or promotions, or resend it below. For your security, links
                    only work once.
                  </p>
                  <button
                    type="button"
                    className="wizard-inline-btn"
                    onClick={handleResend}
                    disabled={resend.sending || resend.cooldown > 0}
                  >
                    {resend.sending ? (
                      <>
                        <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                        Sending…
                      </>
                    ) : (
                      <>
                        <RotateCw size={15} aria-hidden="true" />
                        {resend.cooldown > 0
                          ? `Resend in ${resend.cooldown}s`
                          : "Resend confirmation email"}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {resend.message ? (
                <p className="form-alert form-alert-success" role="status">
                  {resend.message}
                </p>
              ) : null}
              {resend.error ? (
                <p className="form-alert" role="alert">
                  {resend.error}
                </p>
              ) : null}

              <div className="wizard-actions-between">
                <button
                  type="button"
                  className="wizard-back-btn"
                  onClick={() => navigate("details")}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Edit details
                </button>
                <Link href="/sign-in" className="wizard-secondary-btn w-full sm:w-auto">
                  Go to sign in
                </Link>
              </div>
            </div>
          ) : null}

          {step === "done" && pending ? (
            <div className="wizard-card">
              <span className="wizard-done-icon">
                <CheckCircle2 size={26} aria-hidden="true" />
              </span>
              <p className="wizard-kicker">Account created</p>
              <h1 ref={titleRef} tabIndex={-1} className="wizard-title focus:outline-none">
                Welcome to First Grade Finance{pending.firstName ? `, ${pending.firstName}` : ""}.
              </h1>
              <p className="wizard-lead">Your account is active and your dashboard is ready.</p>

              <ul className="wizard-done-list">
                <li>
                  <Check size={15} aria-hidden="true" />
                  Your profile and three accounts have been created.
                </li>
                <li>
                  <Check size={15} aria-hidden="true" />
                  {pending.accountEmailSent
                    ? `Your account details were emailed to ${pending.email}.`
                    : "You can view your account details anytime under My Banks."}
                </li>
                <li>
                  <Check size={15} aria-hidden="true" />
                  You can add or update your mobile number anytime from your profile.
                </li>
              </ul>

              <div className="wizard-actions">
                <Button
                  type="button"
                  className="auth-primary-btn w-full sm:w-auto"
                  onClick={openDashboard}
                >
                  Open my dashboard
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
              </div>
              <p className="wizard-footnote">Taking you to your dashboard automatically…</p>
            </div>
          ) : null}
        </div>
      </div>

      <aside className="auth-asset" aria-label="First Grade Finance overview">
        <div className="auth-showcase">
          <div className="flex items-center gap-3">
            <span className="auth-brand-icon">
              <CircleDollarSign size={24} aria-hidden="true" />
            </span>
            <div>
              <p className="text-16 font-semibold text-white">First Grade</p>
              <p className="text-10 font-semibold tracking-[0.2em] text-teal-100">FINANCE</p>
            </div>
          </div>

          <div className="auth-showcase-copy">
            <p className="text-12 font-semibold uppercase tracking-[0.2em] text-teal-200">
              Ready when you are
            </p>
            <h2 className="mt-4 max-w-xl font-ibm-plex-serif text-4xl font-bold leading-tight tracking-tight text-white">
              Everything set up, before you even sign in.
            </h2>
            <p className="mt-5 max-w-lg text-16 leading-7 text-slate-200">
              Your accounts, transfer tools and transaction history are prepared the moment
              your email is confirmed.
            </p>
          </div>

          <div className="auth-preview-card">
            <p className="text-12 font-medium text-slate-300">Accounts created for you</p>
            <div className="mt-4 flex flex-col gap-2.5">
              {["Everyday Checking", "Rainy Day Savings", "Travel Account"].map((name) => (
                <div key={name} className="auth-preview-account !mt-0 !p-3">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-teal-300/10 text-teal-200">
                    <CircleDollarSign size={18} aria-hidden="true" />
                  </div>
                  <p className="min-w-0 flex-1 truncate text-14 font-semibold text-white">{name}</p>
                  <span className="text-10 font-semibold uppercase tracking-[0.12em] text-teal-100">
                    Included
                  </span>
                </div>
              ))}
            </div>
            <div className="auth-preview-note">
              <ShieldCheck size={17} aria-hidden="true" />
              <span>Email verification and one-time sign-in codes</span>
            </div>
          </div>

          <ul className="auth-showcase-points">
            <li>
              <Check size={16} aria-hidden="true" />
              Guided setup with clear steps
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              Go back and edit details before your account is created
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

export default SignUpWizard;
