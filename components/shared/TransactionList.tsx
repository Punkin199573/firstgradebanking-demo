"use client";

import { ArrowDownLeft, ArrowUpRight, MessageCircle } from "lucide-react";
import { transactionCategoryStyles } from "@/constants";
import { requestSupportChat } from "@/lib/support-chat";
import {
  cn,
  formatAmount,
  formatDateTime,
  removeSpecialCharacters,
} from "@/lib/utils";

const statusLabels: Record<Transaction["status"], string> = {
  pending: "Pending",
  successful: "Successful",
  on_hold: "On hold",
  action_required: "Action required",
  failed: "Failed",
};

const StatusChip = ({ category }: { category: string }) => {
  const { borderColor, backgroundColor, textColor, chipBackgroundColor } =
    transactionCategoryStyles[
      category as keyof typeof transactionCategoryStyles
    ] || transactionCategoryStyles.default;

  return (
    <span className={cn("category-badge", borderColor, chipBackgroundColor)}>
      <span className={cn("size-2 rounded-full", backgroundColor)} />
      <span className={cn("text-[12px] font-medium", textColor)}>
        {category}
      </span>
    </span>
  );
};

const TransactionList = ({ transactions }: TransactionTableProps) => {
  if (!transactions.length) {
    return (
      <p
        className="rounded-2xl border border-dashed px-4 py-8 text-center text-13 text-gray-500 md:hidden"
        style={{ borderColor: "var(--line)" }}
      >
        No transactions yet. Your activity will appear here.
      </p>
    );
  }

  return (
    <ul className="txn-list md:hidden" aria-label="Transactions">
      {transactions.map((t: Transaction) => {
        const isDebit = t.type === "debit";
        const amount = formatAmount(t.amount);
        const channel = t.paymentChannel
          .replace(/^simulated_/, "")
          .replaceAll("_", " ");
        const needsSupport = t.status !== "successful";

        return (
          <li key={t.id} className="txn-card">
            <div className="txn-card__row">
              <div className="txn-card__main">
                <span
                  className={cn(
                    "txn-card__badge",
                    isDebit
                      ? "txn-card__badge--debit"
                      : "txn-card__badge--credit"
                  )}
                  aria-hidden="true"
                >
                  {isDebit ? (
                    <ArrowUpRight className="size-5" />
                  ) : (
                    <ArrowDownLeft className="size-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="txn-card__name">
                    {removeSpecialCharacters(t.name)}
                  </p>
                  <p className="txn-card__meta">
                    {formatDateTime(new Date(t.date)).dateOnly} ·{" "}
                    <span className="capitalize">{channel}</span>
                  </p>
                </div>
              </div>
              <div className="txn-card__side">
                <p
                  className={cn(
                    "txn-card__amount",
                    isDebit
                      ? "txn-card__amount--debit"
                      : "txn-card__amount--credit"
                  )}
                >
                  {isDebit ? `-${amount}` : amount}
                </p>
                <StatusChip category={statusLabels[t.status]} />
              </div>
            </div>

            <div className="txn-card__footer">
              <StatusChip category={t.category} />
              {t.customerNotice && (
                <p className="txn-card__notice">{t.customerNotice}</p>
              )}
              {needsSupport && (
                <button
                  type="button"
                  onClick={requestSupportChat}
                  className="txn-support-btn"
                >
                  <MessageCircle aria-hidden="true" className="size-4" />
                  Contact support
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export default TransactionList;
