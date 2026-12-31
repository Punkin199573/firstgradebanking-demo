"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { Form } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signInSchema } from "@/lib/utils";
import { signIn } from "@/lib/actions/user.action";
import CustomInput from "./CustomInput";
import EmailCodeSignIn from "./EmailCodeSignIn";
import ThemeToggle from "./ThemeToggle";

type SignInValues = z.infer<typeof signInSchema>;

const AuthForm = ({ type = "sign-in", linkErrorMessage }: AuthFormProps) => {
  const router = useRouter();
  const [method, setMethod] = useState<"password" | "code">("password");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: SignInValues) {
    setLoading(true);
    setError("");
    try {
      const result = await signIn({
        email: values.email,
        password: values.password,
      });

      if (!result.ok) {
        setError(result.message);
        return;
      }

      router.replace(result.role === "admin" ? "/admin" : "/");
      router.refresh();
    } catch (unexpected) {
      console.error("[v0] sign in failed:", unexpected);
      setError("We couldn't sign you in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="auth-form">
      <header className="flex flex-col gap-5 md:gap-8">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex cursor-pointer items-center gap-2">
            <Image src="/icons/logo.svg" alt="First Grade Finance" width={40} height={40} />
            <h1 className="text-18 font-semibold leading-tight text-black-1">
              First Grade
              <span className="block text-10 font-medium tracking-[0.16em] text-gray-500">
                FINANCE
              </span>
            </h1>
          </Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-col gap-1 md:gap-3">
          <h1 className="text-24 font-semibold text-gray-900 lg:text-36">
            {type === "sign-in" ? "Sign in" : "Create your account"}
          </h1>
          <p className="text-16 font-normal text-gray-600">
            Welcome back. Use your password, or request a one-time code sent to your email.
          </p>
        </div>
      </header>

      {linkErrorMessage ? (
        <p className="form-alert" role="alert">
          {linkErrorMessage}
        </p>
      ) : null}

      <Tabs
        value={method}
        onValueChange={(value) => {
          setMethod(value as "password" | "code");
          setError("");
        }}
      >
        <TabsList className="auth-method-tabs" aria-label="Sign-in method">
          <TabsTrigger value="password" className="auth-method-tab">
            Password
          </TabsTrigger>
          <TabsTrigger value="code" className="auth-method-tab">
            Email code
          </TabsTrigger>
        </TabsList>

        <TabsContent value="password" className="mt-6">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              method="post"
              noValidate
              className="flex flex-col gap-5"
            >
              <CustomInput
                control={form.control}
                name="email"
                label="Email address"
                placeholder="you@example.com"
                autoComplete="email"
              />
              <CustomInput
                control={form.control}
                name="password"
                label="Password"
                placeholder="Enter your password"
                autoComplete="current-password"
              />

              {error ? (
                <p className="form-alert" role="alert">
                  {error}
                </p>
              ) : null}

              <Button type="submit" className="auth-primary-btn w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                    Signing you in…
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>
            </form>
          </Form>
        </TabsContent>

        <TabsContent value="code" className="mt-6">
          <EmailCodeSignIn />
        </TabsContent>
      </Tabs>

      <footer>
        <p className="text-14 font-normal text-gray-600">
          {type === "sign-in" ? "New to First Grade Finance?" : "Already have an account?"}
        </p>
        <Link href={type === "sign-in" ? "/sign-up" : "/sign-in"} className="form-link">
          {type === "sign-in" ? "Create an account" : "Sign in"}
        </Link>
      </footer>
    </section>
  );
};

export default AuthForm;
