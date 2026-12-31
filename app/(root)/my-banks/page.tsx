import BankCard from "@/components/shared/BankCard";
import HeaderBox from "@/components/shared/HeaderBox";
import { getAccounts } from "@/lib/actions/bank.action";
import { getLoggedInUser } from "@/lib/actions/user.action";
import { formatAmount } from "@/lib/utils";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import Link from "next/link";
import React from "react";

const MyBanks = async () => {
  const loggedIn = await getLoggedInUser();
  if (!loggedIn) redirect("/sign-in");

  const accounts = await getAccounts({ userId: loggedIn.$id });
  const accountList: Account[] = accounts?.data ?? [];

  return (
    <section className="my-banks">
      <HeaderBox
        kicker="Accounts"
        title="Your accounts"
        subtext="Review your connected accounts and balances."
      />

      {accountList.length > 0 && (
        <div className="my-banks-summary">
          <div className="min-w-0">
            <p className="section-kicker">Total across accounts</p>
            <p className="my-banks-total">
              {formatAmount(accounts?.totalCurrentBalance ?? 0)}
            </p>
          </div>
          <span className="account-count shrink-0">
            {accountList.length}{" "}
            {accountList.length === 1 ? "account" : "accounts"}
          </span>
        </div>
      )}

      <div className="flex flex-col gap-4">
        <h2 className="header-2">Your bank accounts</h2>

        {accountList.length === 0 ? (
          <div className="rounded-2xl border border-dashed px-4 py-10 text-center" style={{ borderColor: "var(--line)" }}>
            <p className="text-14 font-semibold text-gray-900">
              No accounts yet
            </p>
            <p className="mt-1 text-13 text-gray-600">
              Your accounts will appear here once they are set up.
            </p>
          </div>
        ) : (
          <div className="accounts-grid">
            {accountList.map((account: Account) => (
              <article key={account.id} className="account-panel">
                <BankCard account={account} userName={loggedIn.firstName} />
                <details className="account-details">
                  <summary>
                    <span>Account details</span>
                    <ChevronDown
                      aria-hidden="true"
                      className="account-details-chevron size-4"
                    />
                  </summary>
                  <dl className="account-details-body">
                    <div className="account-detail-row">
                      <dt>Account number</dt>
                      <dd>{account.accountNumber}</dd>
                    </div>
                    <div className="account-detail-row">
                      <dt>Routing number</dt>
                      <dd>{account.routingNumber}</dd>
                    </div>
                    <div className="account-detail-row">
                      <dt>Available balance</dt>
                      <dd>{formatAmount(account.availableBalance)}</dd>
                    </div>
                  </dl>
                  <p className="account-details-note">
                    <ShieldCheck size={14} aria-hidden="true" />
                    Sample account details for this prototype.
                  </p>
                </details>
                <Link
                  href={`/transaction-history/?id=${account.id}`}
                  className="account-panel-link"
                >
                  View account activity
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default MyBanks;
