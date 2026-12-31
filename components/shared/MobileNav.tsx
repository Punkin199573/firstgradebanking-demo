"use client";
import React from "react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import Image from "next/image";
import Link from "next/link";
import { getNavigationLinks, isNavigationItemActive } from "@/constants";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import Footer from "./Footer";

const MobileNav = ({ user }: MobileNavProps) => {
  const pathname = usePathname();
  const initials =
    `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase() ||
    user?.email?.[0]?.toUpperCase() ||
    "?";
  const roleLabel = user?.role === "admin" ? "Administrator" : "Account holder";

  return (
    <section className="md:hidden">
      <Sheet>
        <SheetTrigger
          aria-label="Open navigation menu"
          className="mobile-menu-trigger"
        >
          <span className="flex items-center justify-center">
            <Image
              src={"/icons/hamburger.svg"}
              alt=""
              width={22}
              height={22}
              className="cursor-pointer"
            />
          </span>
        </SheetTrigger>
        <SheetContent
          className="mobile-nav-sheet sheet-content border-none bg-white"
          overlayClassName="mobile-nav-overlay"
          side="left"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>First Grade Finance navigation</SheetTitle>
            <SheetDescription>Navigate to an account area.</SheetDescription>
          </SheetHeader>
          <div className="flex h-full min-h-0 flex-col">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 pr-10"
            >
              <Image
                src="/icons/logo.svg"
                alt="First Grade Finance home"
                width={40}
                height={40}
                className="size-10"
              />
              <span className="text-18 font-semibold leading-tight text-black-1">
                First Grade
                <span className="block text-10 font-medium tracking-[0.16em] text-gray-500">
                  FINANCE
                </span>
              </span>
            </Link>

            <div className="mobilenav-sheet">
              <div className="flex flex-1 flex-col gap-5 pt-6">
                <div className="mobilenav-user">
                  <span className="mobilenav-user-avatar" aria-hidden="true">
                    {initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-14 font-semibold text-gray-900">
                      {user?.name || "Your profile"}
                    </p>
                    <p className="truncate text-12 text-gray-600">
                      {user?.email}
                    </p>
                    <p className="mobilenav-user-role">
                      <ShieldCheck size={12} aria-hidden="true" />
                      {roleLabel}
                    </p>
                  </div>
                </div>

                <SheetClose asChild>
                  <nav
                    aria-label="Primary navigation"
                    className="flex flex-col gap-1.5"
                  >
                    {getNavigationLinks(user.role).map((link) => {
                      const isActive = isNavigationItemActive(
                        pathname,
                        link.route
                      );
                      return (
                        <Link
                          href={link.route}
                          key={link.label}
                          aria-current={isActive ? "page" : undefined}
                          className={cn("mobilenav-link", {
                            "mobilenav-link--active": isActive,
                          })}
                        >
                          <span className="mobilenav-link-icon">
                            <Image
                              src={link.imgURL}
                              alt=""
                              width={20}
                              height={20}
                              className={cn("size-5", {
                                "brightness-[3] invert-0": isActive,
                              })}
                            />
                          </span>
                          <span
                            className={cn("text-14 font-semibold text-gray-800", {
                              "!text-white": isActive,
                            })}
                          >
                            {link.label}
                          </span>
                        </Link>
                      );
                    })}
                  </nav>
                </SheetClose>
              </div>
              <Footer user={user} type="mobile" />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
};

export default MobileNav;
