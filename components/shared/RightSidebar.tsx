import Link from "next/link";
import React from "react";
import BankCard from "./BankCard";
import { countTransactionCategories } from "@/lib/utils";
import { formatPhoneNumber } from "@/lib/phone";
import Category from "./Category";

const RightSidebar = ({ user, transactions, banks }: RightSidebarProps) => {
  const categories: CategoryCount[] = countTransactionCategories(transactions);
  return (
    <aside className="right-sidebar">
      <section className="flex flex-col pb-8">
        <div className="profile-banner" />
        <div className="profile">
          <div className="profile-img">
            <span className="text-2xl font-bold text-blue-500 ">
              {user?.firstName[0]}
            </span>
          </div>
          <Link
            href="/profile"
            className="profile-details profile-details-link"
            aria-label={`View ${user?.name}'s profile`}
          >
            <span className="profile-name">{user?.name}</span>
            <span className="profile-email">{user?.email}</span>
            {user?.phoneNumber ? (
              <span className="profile-phone">{formatPhoneNumber(user.phoneNumber)}</span>
            ) : null}
            <span className="profile-link-hint">View profile</span>
          </Link>
        </div>
      </section>
      <section className="banks">
        <div className="flex w-full justify-between items-center">
          <h2 className="header-2">My Banks </h2>
          <Link href="/my-banks" className="flex gap-2">
            <h2 className="text-14 font-semibold text-gray-600">See all</h2>
          </Link>
        </div>
        {banks?.length > 0 && (
          <div className="relative flex flex-1 flex-col items-center justify-center gap-5 pt-2 pb-9">
            <div className="relative z-10">
              {user && (
                <BankCard
                  key={banks[0].id}
                  account={banks[0]}
                  userName={`${user.firstName[0]}.${user.lastName}`}
                />
              )}
            </div>

            {banks[1] ? (
              <div className="absolute right-0 top-8 z-0 w-[90%] ">
                {user && (
                  <BankCard
                    key={banks[1].id}
                    account={banks[1]}
                    userName={`${user?.firstName[0]}.${user?.lastName}`}
                  />
                )}
              </div>
            ) : null}
          </div>
        )}
        <div className="mt-10 flex flex-1 flex-col gap-6">
          <h2 className="header-2">Top categories</h2>

          <div className="space-y-5">
            {categories.map((category, index) => (
              <Category key={category.name} category={category} />
            ))}
          </div>
        </div>
      </section>
    </aside>
  );
};

export default RightSidebar;
