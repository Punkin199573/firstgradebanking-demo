import Sidebar from "@/components/shared/Sidebar";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import MobileNav from "@/components/shared/MobileNav";
import MobileBottomNav from "@/components/shared/MobileBottomNav";
import SupportChatButton from "@/components/shared/SupportChatButton";
import { getLoggedInUser } from "@/lib/actions/user.action";
import { redirect } from "next/navigation";
import ThemeToggle from "@/components/shared/ThemeToggle";
import TawkChat from "@/components/shared/TawkChat";

export const dynamic = "force-dynamic";

export default async function Layout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const loggedIn = await getLoggedInUser();
  if (!loggedIn) {
    redirect("/sign-in");
  }
  return (
    <>
      <TawkChat />
      <main className="app-shell flex h-dvh min-h-[100svh] w-full overflow-hidden font-inter">
        <Sidebar user={loggedIn} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="root-layout">
            <Link
              href="/"
              className="flex min-w-0 items-center gap-2.5 rounded-xl"
              aria-label="First Grade Finance home"
            >
              <Image
                src="/icons/logo.svg"
                alt=""
                width={34}
                height={34}
                className="size-[34px] shrink-0"
              />
              <span className="root-layout-brand-text truncate text-14 font-semibold text-gray-900 sm:text-16">
                First Grade
                <span className="hidden min-[430px]:inline"> Finance</span>
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <span className="hidden rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-10 font-semibold uppercase tracking-wide text-teal-800 lg:inline-flex">
                Secure account management
              </span>
              <SupportChatButton />
              <ThemeToggle />
              <MobileNav user={loggedIn} />
            </div>
          </header>
          <div className="app-scroll min-h-0 min-w-0 flex-1 overflow-y-auto">
            {children}
          </div>
        </div>
        <MobileBottomNav />
      </main>
    </>
  );
}
