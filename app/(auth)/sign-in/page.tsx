import AuthForm from "@/components/shared/AuthForm";
import AuthSplitLayout from "@/components/shared/AuthSplitLayout";
import { getLoggedInUser } from "@/lib/actions/user.action";
import { redirect } from "next/navigation";
import React from "react";

const SignIn = async ({ searchParams }: SearchParamProps) => {
  if (await getLoggedInUser()) redirect("/");

  const errorParam = searchParams?.error;
  const errorCode = Array.isArray(errorParam) ? errorParam[0] : errorParam;

  return (
    <AuthSplitLayout>
      <AuthForm
        type="sign-in"
        linkErrorMessage={
          errorCode === "confirmation"
            ? "That confirmation link is invalid or has expired. Sign in below to request a new one."
            : undefined
        }
      />
    </AuthSplitLayout>
  );
};

export default SignIn;
