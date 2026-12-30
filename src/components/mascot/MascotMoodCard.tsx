"use client";

import { useTranslations } from "next-intl";
import { MascotImage } from "@/components/mascot/MascotImage";
import { Card, CardContent } from "@/components/ui/card";
import { useJson } from "@/hooks/use-json";
import type { Progress } from "@/lib/xp-server";
import { cn } from "@/lib/utils";

/** The mascot's reaction to this month's budget, whichever month the page shows. */
export function MascotMoodCard({ money }: { money: (amount: number) => string }) {
  const t = useTranslations("Progress");
  const tFinance = useTranslations("Finance");
  const { data } = useJson<Progress>("/api/progress");
  if (!data?.animal) return null;

  const { animal, stage, mood, budget } = data;
  const ratio = budget ? budget.spent / budget.total : 0;

  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <MascotImage animal={animal} stage={stage} mood={mood} size={96} />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-medium">{stage === "egg" ? t("eggHint") : t(`mood.${mood}`)}</p>
          {budget ? (
            <>
              <div
                role="meter"
                aria-label={t("budgetThisMonth")}
                aria-valuemin={0}
                aria-valuemax={budget.total}
                aria-valuenow={Math.min(budget.spent, budget.total)}
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={cn(
                    "h-full rounded-full",
                    ratio > 1 ? "bg-viz-critical" : ratio >= 0.85 ? "bg-amber-500" : "bg-viz-1"
                  )}
                  style={{ width: `${Math.min(ratio, 1) * 100}%` }}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground tabular-nums">
                <span className="font-medium text-foreground">
                  {ratio > 1
                    ? tFinance("overBudget", { amount: money(budget.spent - budget.total) })
                    : tFinance("remaining", {
                        amount: money(budget.total - budget.spent),
                        percent: Math.round(ratio * 100),
                      })}
                </span>
                <span>{tFinance("budgetTotal", { spent: money(budget.spent), total: money(budget.total) })}</span>
              </div>
            </>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
