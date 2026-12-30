import Link from "next/link";
import React from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  BellRing,
  History,
  Landmark,
  ShieldCheck,
} from "lucide-react";

const roadmap = [
  {
    title: "Your details",
    copy: "Your name, email address, mobile number and a password of at least 8 characters.",
    time: "About 1 minute",
  },
  {
    title: "Email check",
    copy: "We send a confirmation link to your inbox so only you can activate your account.",
    time: "About 1 minute",
  },
  {
    title: "Your dashboard",
    copy: "Your accounts are created automatically and ready the moment you sign in.",
    time: "Instant",
  },
];

const included = [
  {
    icon: Landmark,
    title: "Three accounts from day one",
    copy: "Everyday Checking, Rainy Day Savings and Travel Account are set up for you.",
  },
  {
    icon: ArrowRightLeft,
    title: "Transfers with clear status",
    copy: "Move money between your accounts and follow each request from pending to completed.",
  },
  {
    icon: History,
    title: "Full transaction history",
    copy: "Every entry shows its category, status and any notice attached to it.",
  },
  {
    icon: BellRing,
    title: "Email notifications",
    copy: "Account details and activity updates arrive in your inbox.",
  },
];

export default function WelcomeStep({
  onContinue,
  headingRef,
}: {
  onContinue: () => void;
  headingRef: React.RefObject<HTMLHeadingElement>;
}) {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-3">
        <p className="wizard-kicker">Open your account</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="wizard-title text-balance focus:outline-none"
        >
          A clear view of your money starts here.
        </h1>
        <p className="wizard-lead text-pretty">
          Set up your First Grade Finance account in three guided steps. Here is
          exactly what you will fill in, what happens next, and what is waiting
          for you inside.
        </p>
      </header>

      <section aria-labelledby="setup-heading" className="flex flex-col gap-3">
        <h2 id="setup-heading" className="wizard-section-title">
          Your setup, step by step
        </h2>
        <ol className="wizard-roadmap">
          {roadmap.map((item, index) => (
            <li key={item.title} className="wizard-roadmap-item">
              <span className="wizard-roadmap-number" aria-hidden="true">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="wizard-roadmap-title">{item.title}</p>
                <p className="wizard-roadmap-copy">{item.copy}</p>
              </div>
              <span className="wizard-roadmap-time">{item.time}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="included-heading" className="flex flex-col gap-3">
        <h2 id="included-heading" className="wizard-section-title">
          What you get
        </h2>
        <ul className="wizard-feature-grid">
          {included.map(({ icon: Icon, title, copy }) => (
            <li key={title} className="wizard-feature">
              <span className="wizard-feature-icon">
                <Icon size={18} aria-hidden="true" />
              </span>
              <p className="wizard-feature-title">{title}</p>
              <p className="wizard-feature-copy">{copy}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="signin-heading" className="wizard-note">
        <ShieldCheck size={18} aria-hidden="true" />
        <div>
          <h2 id="signin-heading" className="wizard-section-title">
            Two ways to sign in
          </h2>
          <p className="wizard-roadmap-copy">
            Use your password, or choose Email code on the sign-in screen to get
            a one-time 6-digit code in your inbox. You can review or update your
            details anytime from your profile.
          </p>
        </div>
      </section>

      <div className="wizard-actions">
        <button
          type="button"
          className="auth-primary-btn w-full sm:w-auto"
          onClick={onContinue}
        >
          Get started
          <ArrowRight size={18} aria-hidden="true" />
        </button>
        <Link href="/sign-in" className="wizard-secondary-btn w-full sm:w-auto">
          I already have an account
        </Link>
      </div>

      <p className="wizard-footnote">
        <ShieldCheck size={14} aria-hidden="true" />
        Your details are used only to set up and secure your account.
      </p>
    </div>
  );
}
