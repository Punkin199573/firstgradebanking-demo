"use client";

import { MessageCircle } from "lucide-react";
import { requestSupportChat } from "@/lib/support-chat";

export default function SupportChatButton() {
  return (
    <button
      type="button"
      className="header-icon-button md:hidden"
      onClick={requestSupportChat}
      aria-label="Chat with support"
      title="Chat with support"
    >
      <MessageCircle aria-hidden="true" size={19} />
    </button>
  );
}
