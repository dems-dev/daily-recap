"use client";

import { useLocale, useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import { formatCompactCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Three numbers in one card, for mobile. Long amounts wrap onto a second line rather than being cut off. */
export function SummaryStrip({
  expenseToday,
  budget,
  habits,
  currency,
}: {
  expenseToday: number;
  budget: { total: number; spent: number } | null;
  habits: { done: number; total: number };
  currency: string;
}) {
  const t = useTranslations("Dashboard");
  const locale = useLocale();
  // Kept in one piece, so "Lewat" is what moves to its own line.
  const money = (amount: number) => formatCompactCurrency(amount, currency, locale).replace(/\s/g, "\u00a0");
  const left = budget ? budget.total - budget.spent : 0;

  const items = [
    { key: "spentToday", href: "/finance", value: money(expenseToday) },
    {
      key: "budgetLeft",
      href: "/finance?tab=budget",
      value: !budget ? t("noBudget") : left < 0 ? t("overBudget", { amount: money(-left) }) : money(left),
      over: left < 0,
      muted: !budget,
    },
    { key: "habits", href: "/productivity/habits", value: `${habits.done}/${habits.total}` },
  ] as const;

  return (
    <Card className="grid grid-cols-3 gap-0 divide-x py-0">
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          className="flex min-w-0 flex-col justify-between gap-1 px-2.5 py-3 outline-none transition-colors focus-visible:bg-muted active:bg-muted"
        >
          <span className="text-xs text-muted-foreground">{t(item.key)}</span>
          <span
            className={cn(
              "text-[15px] leading-tight font-bold tabular-nums",
              "over" in item && item.over && "text-red-700 dark:text-red-400",
              "muted" in item && item.muted && "text-sm font-medium text-muted-foreground"
            )}
          >
            {item.value}
          </span>
        </Link>
      ))}
    </Card>
  );
}
