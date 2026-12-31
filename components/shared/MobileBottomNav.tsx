"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, History, Home, Landmark, User } from "lucide-react";
import { isNavigationItemActive } from "@/constants";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/", label: "Home", icon: Home },
  { href: "/my-banks", label: "Accounts", icon: Landmark },
  {
    href: "/payment-transfer",
    label: "Transfer",
    icon: ArrowLeftRight,
    primary: true,
  },
  { href: "/transaction-history", label: "Activity", icon: History },
  { href: "/profile", label: "Profile", icon: User },
];

export default function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="mobile-bottom-nav md:hidden" aria-label="Primary navigation">
      {tabs.map(({ href, label, icon: Icon, primary }) => {
        const active = isNavigationItemActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "mobile-bottom-nav__item",
              primary && "mobile-bottom-nav__primary",
              active && "is-active"
            )}
          >
            <span className="mobile-bottom-nav__icon">
              <Icon aria-hidden="true" />
            </span>
            <span className="mobile-bottom-nav__label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
