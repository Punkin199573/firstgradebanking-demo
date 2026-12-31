"use client";

import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  CalendarDays,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { formatPhoneNumber } from "@/lib/phone";
import { nameSchema, phoneNumberSchema } from "@/lib/utils";
import { updateProfile } from "@/lib/actions/user.action";
import CustomInput from "./CustomInput";
import PhoneField from "./PhoneField";

const profileSchema = z.object({
  firstName: nameSchema("first name"),
  lastName: nameSchema("last name"),
  phoneNumber: phoneNumberSchema,
});

type ProfileValues = z.infer<typeof profileSchema>;

function renderBreakableEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const domainParts = domain.split(".");
  return (
    <>
      {local}@<wbr />
      {domainParts.map((part, index) => (
        <span key={`${part}-${index}`}>
          {index > 0 ? (
            <>
              .<wbr />
            </>
          ) : null}
          {part}
        </span>
      ))}
    </>
  );
}

const ProfileForm = ({ user }: { user: User }) => {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [savedPhone, setSavedPhone] = useState(user.phoneNumber || "");

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user.firstName ?? "",
      lastName: user.lastName ?? "",
      phoneNumber: user.phoneNumber ?? "",
    },
  });

  async function onSubmit(values: ProfileValues) {
    setSaving(true);
    setError("");
    setSaved("");
    try {
      const result = await updateProfile({
        firstName: values.firstName,
        lastName: values.lastName,
        phoneNumber: values.phoneNumber,
      });

      if (!result.ok) {
        setError(result.message);
        return;
      }

      setSavedPhone(result.phoneNumber);
      form.reset({
        firstName: result.firstName,
        lastName: result.lastName,
        phoneNumber: result.phoneNumber,
      });
      setSaved("Your profile has been updated.");
      router.refresh();
    } catch (unexpected) {
      console.error("[v0] profile update failed:", unexpected);
      setError("We couldn't save your profile right now. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const initials =
    `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() ||
    user.email?.[0]?.toUpperCase() ||
    "?";
  const memberSince = user.createdAt
    ? new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
        new Date(user.createdAt)
      )
    : null;
  const roleLabel = user.role === "admin" ? "Administrator" : "Account holder";
  const watchedFirst = useWatch({ control: form.control, name: "firstName" }) ?? "";
  const watchedLast = useWatch({ control: form.control, name: "lastName" }) ?? "";
  const watchedName = `${watchedFirst} ${watchedLast}`.trim();

  return (
    <section className="profile-page">
      <div className="profile-page-inner">
        <header className="profile-head">
          <p className="wizard-kicker">Account settings</p>
          <h1 className="wizard-title">Your profile</h1>
          <p className="wizard-lead max-w-2xl">
            Review your personal details and keep your contact information up to date. Your
            mobile number is used for security notifications and account recovery.
          </p>
        </header>

        <div className="profile-grid">
          <aside className="profile-summary-card" aria-label="Profile summary">
            <div className="flex items-center gap-4">
              <span className="profile-avatar" aria-hidden="true">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="profile-name">{watchedName || user.name}</p>
                <p className="profile-role-badge mt-1.5">
                  <ShieldCheck size={13} aria-hidden="true" />
                  {roleLabel}
                </p>
              </div>
            </div>

            <ul className="profile-meta-list">
              <li className="profile-meta-row">
                <span className="profile-meta-icon">
                  <Mail size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="profile-meta-label">Email address</p>
                  <p className="profile-meta-value break-words">
                    {renderBreakableEmail(user.email)}
                  </p>
                </div>
              </li>
              <li className="profile-meta-row">
                <span className="profile-meta-icon">
                  <Phone size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="profile-meta-label">Mobile number</p>
                  <p className="profile-meta-value">
                    {savedPhone ? formatPhoneNumber(savedPhone) : "Not added yet"}
                  </p>
                </div>
              </li>
              {memberSince ? (
                <li className="profile-meta-row">
                  <span className="profile-meta-icon">
                    <CalendarDays size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="profile-meta-label">Member since</p>
                    <p className="profile-meta-value">{memberSince}</p>
                  </div>
                </li>
              ) : null}
            </ul>
          </aside>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              method="post"
              noValidate
              className="profile-form-card"
            >
              <header className="flex flex-col gap-1.5">
                <h2 className="profile-form-title">Personal details</h2>
                <p className="profile-form-copy">
                  These details appear on your account and in your notifications.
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

              <div className="form-item">
                <label className="form-label" htmlFor="profile-email">
                  Email address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  className="input-class"
                  value={user.email}
                  readOnly
                  disabled
                  aria-describedby="profile-email-hint"
                />
                <p id="profile-email-hint" className="text-12 text-gray-600">
                  Contact support if you need to change the email on your account.
                </p>
              </div>

              <PhoneField
                control={form.control}
                name="phoneNumber"
                label="Mobile number"
                hint="Add or update the number we use for security notifications and account recovery."
              />

              {error ? (
                <p className="form-alert" role="alert">
                  {error}
                </p>
              ) : null}
              {saved ? (
                <p className="form-alert form-alert-success" role="status">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>{saved}</span>
                </p>
              ) : null}

              <div className="profile-form-actions">
                <Button type="submit" className="auth-primary-btn px-6" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    "Save changes"
                  )}
                </Button>
                {form.formState.isDirty ? (
                  <button
                    type="button"
                    className="otp-link-btn"
                    onClick={() => {
                      form.reset();
                      setError("");
                      setSaved("");
                    }}
                  >
                    Discard changes
                  </button>
                ) : null}
              </div>
            </form>
          </Form>
        </div>
      </div>
    </section>
  );
};

export default ProfileForm;
