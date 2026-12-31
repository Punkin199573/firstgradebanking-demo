import { useState } from "react";
import { signOut } from "@/lib/actions/user.action";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React from "react";
import { MessageCircle } from "lucide-react";
import { requestSupportChat } from "@/lib/support-chat";

const Footer = ({ user, type }: FooterProps) => {
  const router = useRouter();
  const [error, setError] = useState("");

  const handleLogOut = async () => {
    setError("");
    try {
      await signOut();
      router.push("/sign-in");
      router.refresh();
    } catch (signOutError) {
      setError(
        signOutError instanceof Error
          ? signOutError.message
          : "Could not sign out."
      );
    }
  };

  return (
    <footer className="footer">
      <div
        className={`${type === "mobile" ? "footer_name-mobile" : "footer_name"} shrink-0`}
        aria-hidden="true"
      >
        <p className="text-xl font-bold text-gray-700">{user?.firstName?.[0]}</p>
      </div>
      <div
        className={`${type === "mobile" ? "footer_email-mobile" : "footer_email"} min-w-0 flex-1`}
      >
        <p className="truncate text-14 font-semibold text-gray-700">
          {user?.name}
        </p>
        <p className="truncate text-12 font-normal text-gray-600">
          {user?.email}
        </p>
      </div>
      <button
        type="button"
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-teal-700 transition-colors hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        onClick={requestSupportChat}
        aria-label="Contact support"
        title="Contact support"
      >
        <MessageCircle aria-hidden="true" size={20} />
      </button>
      <button
        type="button"
        className="footer-signout"
        onClick={handleLogOut}
        aria-label="Sign out"
        title="Sign out"
      >
        <Image src="/icons/logout.svg" width={20} height={20} alt="" />
      </button>
      {error && <p className="text-12 text-red-600" role="alert">{error}</p>}
    </footer>
  );
};

export default Footer;
