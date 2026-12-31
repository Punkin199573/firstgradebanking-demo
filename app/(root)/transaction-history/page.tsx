import HeaderBox from "@/components/shared/HeaderBox";
import TransactionsTable from "@/components/shared/TransactionsTable";
import { getAccount, getAccounts } from "@/lib/actions/bank.action";
import { getLoggedInUser } from "@/lib/actions/user.action";
import { cn, formatAmount } from "@/lib/utils";
import Link from "next/link";
import { redirect } from "next/navigation";
import React from "react";

const TransactionHistory = async ({
  searchParams: { id },
}: SearchParamProps) => {
  const loggedIn = await getLoggedInUser();
  if (!loggedIn) redirect("/sign-in");

  const accounts = await getAccounts({ userId: loggedIn.$id });
  if (!accounts) return;
  const selectedAccountId =
    (Array.isArray(id) ? id[0] : id) || accounts.data[0]?.id;
  const account = selectedAccountId
    ? await getAccount({ accountId: selectedAccountId })
    : null;

  if (!account) {
    return (
      <section className="transactions">
        <HeaderBox
          kicker="Activity"
          title="Transaction history"
          subtext="Your account activity will appear here."
        />
        <div
          className="rounded-2xl border border-dashed px-4 py-12 text-center"
          style={{ borderColor: "var(--line)" }}
        >
          <p className="text-14 font-semibold text-gray-900">
            No transactions to show yet
          </p>
          <p className="mt-1 text-13 text-gray-600">
            Account activity will appear here once it is recorded.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="transactions">
      <div className="transactions-header">
        <HeaderBox
          kicker="Activity"
          title="Transaction history"
          subtext="Review your account activity."
        />
      </div>

      {accounts.data.length > 1 && (
        <nav className="account-pills" aria-label="Choose an account">
          {accounts.data.map((item: Account) => {
            const active = item.id === selectedAccountId;
            return (
              <Link
                key={item.id}
                href={`/transaction-history/?id=${item.id}`}
                className={cn("account-pill", { "is-active": active })}
                aria-current={active ? "page" : undefined}
              >
                <span className="max-w-[9.5rem] truncate">{item.name}</span>
              </Link>
            );
          })}
        </nav>
      )}

      <div className="space-y-6">
        <div className="transactions-account">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h2 className="text-18 font-bold text-white">
              {account.data.name}
            </h2>
            <p className="text-13 text-blue-25">{account.data.officialName}</p>
            <p className="text-14 font-semibold tracking-[1.1px] text-white">
              ●●●● ●●●● ●●●●{" "}
              <span className="text-16">{account.data.mask}</span>
            </p>
          </div>
          <div className="transactions-account-balance">
            <p className="text-12 font-medium text-white/75">
              Current balance
            </p>
            <p className="text-20 font-bold tabular-nums text-white">
              {formatAmount(account.data.currentBalance) || 0}
            </p>
          </div>
        </div>
        <section className="flex w-full flex-col gap-4 md:gap-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="header-2">Activity</h2>
            <span className="text-12 text-gray-600">
              {account.transactions.length}{" "}
              {account.transactions.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          <TransactionsTable transactions={account.transactions} />
        </section>
      </div>
    </section>
  );
};

export default TransactionHistory;
