"use client";

import { useTranslations } from "next-intl";
import { Plus, Wallet } from "lucide-react";
import { useDateFormat } from "@/components/common";
import { SectionLink, TodaySection } from "@/components/dashboard/TodaySection";
import { CategoryIcon } from "@/components/finance/CategoryIcon";
import { useCategoryLabel, useMoney } from "@/components/finance/shared";
import { useQuickAdd } from "@/components/quick-add/QuickAddProvider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { DateKey } from "@/lib/date";
import { cn } from "@/lib/utils";

export type RecentTransaction = {
  id: string;
  type: string;
  category: string;
  description: string | null;
  amount: number;
  date: DateKey;
};

/** The last three transactions logged. Those of another day show their date. */
export function RecentMoney({
  transactions,
  today,
  currency,
  className,
}: {
  transactions: RecentTransaction[];
  today: DateKey;
  currency: string;
  className?: string;
}) {
  const t = useTranslations("Dashboard");
  const money = useMoney(currency);
  const categoryLabel = useCategoryLabel();
  const formatDate = useDateFormat();
  const { openTransaction } = useQuickAdd();

  return (
    <TodaySection
      title={t("recentMoney")}
      aside={<SectionLink href="/finance">{t("all")}</SectionLink>}
      className={className}
    >
      {transactions.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={t("noTransactions")}
          action={
            <Button variant="outline" className="h-11 gap-1.5 rounded-full px-4" onClick={openTransaction}>
              <Plus className="size-4" /> {t("addTransaction")}
            </Button>
          }
        />
      ) : (
        <ul className="divide-y">
          {transactions.map((tx) => {
            const category = categoryLabel(tx.category);
            const income = tx.type === "income";
            const detail = [tx.description ? category : null, tx.date === today ? null : formatDate(tx.date, "d MMM")];
            return (
              <li key={tx.id} className="flex min-h-14 items-center gap-3 py-2">
                <CategoryIcon category={tx.category} type={tx.type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{tx.description || category}</p>
                  <p className="truncate text-xs text-muted-foreground">{detail.filter(Boolean).join(" · ")}</p>
                </div>
                <span
                  className={cn(
                    "shrink-0 text-sm font-semibold tabular-nums",
                    income ? "text-green-700 dark:text-green-400" : "text-orange-700 dark:text-orange-400"
                  )}
                >
                  {income ? "+" : "−"}
                  {money(tx.amount)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </TodaySection>
  );
}
