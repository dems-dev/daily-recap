"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Lightbulb } from "lucide-react";
import { useInsightText } from "@/components/analytics/InsightsCard";
import { SectionLink, TodaySection } from "@/components/dashboard/TodaySection";
import { Skeleton } from "@/components/ui/skeleton";
import { useJson } from "@/hooks/use-json";
import type { AnalyticsData } from "@/lib/analytics-server";
import { topPatterns } from "@/lib/insights";

/** How far below the visible area the section may be when it starts loading. */
const AHEAD_PX = 300;

/** The one or two strongest patterns. Loads when scrolled near, and disappears when there are none. */
export function TodayInsights({ currency, className }: { currency: string; className?: string }) {
  const t = useTranslations("Dashboard");
  const insightText = useInsightText(currency);
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const { data, error } = useJson<AnalyticsData>(near ? "/api/analytics?days=90" : null);

  useEffect(() => {
    if (near || !ref.current) return;
    // The page scrolls inside <main>, and rootMargin only applies to the root.
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), {
      root: ref.current.closest("main"),
      rootMargin: `0px 0px ${AHEAD_PX}px 0px`,
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);

  const insights = data ? topPatterns(data.insights) : null;
  if (insights?.length === 0 || (!data && error)) return null;

  return (
    <div ref={ref} className={className}>
      <TodaySection
        title={t("insights")}
        aside={<SectionLink href="/analytics">{t("analytics")}</SectionLink>}
        className="h-full"
      >
        {/* The same height while loading and after, so nothing below it moves. */}
        <ul className="min-h-56 space-y-2 md:min-h-44" aria-busy={!insights}>
          {insights
            ? insights.map((insight) => (
                <li key={insight.key} className="flex gap-3 rounded-xl bg-muted/60 p-3 text-sm leading-relaxed">
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-habit" aria-hidden />
                  <span>{insightText(insight)}</span>
                </li>
              ))
            : [0, 1].map((i) => (
                <li key={i}>
                  <Skeleton className="h-27 rounded-xl md:h-20" />
                </li>
              ))}
        </ul>
      </TodaySection>
    </div>
  );
}
