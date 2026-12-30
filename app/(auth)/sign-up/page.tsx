import SignUpWizard from "@/components/shared/SignUpWizard";
import { getLoggedInUser } from "@/lib/actions/user.action";
import { redirect } from "next/navigation";
import React from "react";

const SignUp = async ({ searchParams }: SearchParamProps) => {
  if (await getLoggedInUser()) redirect("/");

  const stepParam = searchParams?.step;
  const step = Array.isArray(stepParam) ? stepParam[0] : stepParam;

  return <SignUpWizard initialStep={step === "details" ? "details" : "welcome"} />;
};

export default SignUp;
