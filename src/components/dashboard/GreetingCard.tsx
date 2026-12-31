"use client";

import { useTranslations } from "next-intl";
import { CalendarCheck, Flame, History } from "lucide-react";
import { useDateLocale } from "@/components/common";
import { MascotImage } from "@/components/mascot/MascotImage";
import { useMascot } from "@/components/mascot/use-mascot";
import { XpBar } from "@/components/mascot/XpBar";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/routing";
import { addDays, type DateKey } from "@/lib/date";
import { formatFullDate, type dayAction, type TimeOfDay } from "@/lib/user-clock";
import type { Progress } from "@/lib/xp-server";
import { cn } from "@/lib/utils";

// Full class strings (no interpolation) so Tailwind can detect them at build time.
const SURFACES: Record<TimeOfDay, string> = {
  morning: "bg-greet-morning",
  afternoon: "bg-greet-afternoon",
  evening: "bg-greet-evening",
  night: "bg-greet-night",
};

/** Greeting, streak and mascot in one card. A new account picks its animal right below it. */
export function GreetingCard({
  progress,
  firstName,
  today,
  timeOfDay,
  action,
}: {
  progress: Progress;
  firstName: string;
  today: DateKey;
  timeOfDay: TimeOfDay;
  action: ReturnType<typeof dayAction>;
}) {
  const t = useTranslations("Dashboard");
  const tProgress = useTranslations("Progress");
  const dateLocale = useDateLocale();
  const { animal, picker, evolution } = useMascot(progress);
  const { stage, mood, level, xpIntoLevel, xpForNextLevel, streak } = progress;

  return (
    <>
      <section className={cn("space-y-4 rounded-3xl p-5 ring-1 ring-foreground/5 md:p-7", SURFACES[timeOfDay])}>
        <div className="space-y-1">
          <div className="flex min-h-7 items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground/75">{formatFullDate(today, dateLocale)}</p>
            {streak > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-card/80 px-2.5 py-1 text-xs font-semibold tabular-nums">
                <Flame className="size-3.5 text-habit" aria-hidden />
                {t("streakDays", { days: streak })}
              </span>
            )}
          </div>
          <h1 className="font-heading text-2xl font-bold tracking-tight wrap-anywhere md:text-3xl">
            {t("greeting", { time: t(timeOfDay), name: firstName })}
          </h1>
        </div>

        <div className="flex flex-col gap-4 empty:hidden md:flex-row md:items-center md:gap-8">
          {animal && (
            <div className="flex flex-1 items-center gap-4 md:gap-6">
              <Link
                href="/progress"
                aria-label={tProgress("pageTitle")}
                className="shrink-0 rounded-2xl outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
              >
                <MascotImage animal={animal} stage={stage} mood={mood} size={112} className="size-24 md:size-28" />
              </Link>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm">{stage === "egg" ? tProgress("eggHint") : tProgress(`mood.${mood}`)}</p>
                <div className="flex flex-wrap justify-between gap-x-3 text-xs tabular-nums">
                  <span className="font-semibold">{tProgress("level", { level })}</span>
                  <span className="text-foreground/75">
                    {tProgress("xpToNext", { current: xpIntoLevel, total: xpForNextLevel })}
                  </span>
                </div>
                <XpBar
                  value={xpIntoLevel}
                  max={xpForNextLevel}
                  label={tProgress("level", { level })}
                  className="h-1.5 bg-foreground/10"
                />
              </div>
            </div>
          )}
          {action && (
            <Button
              className="h-11 gap-2 rounded-full md:px-6"
              nativeButton={false}
              render={<Link href={action === "closeDay" ? "/recap" : `/recap?date=${addDays(today, -1)}`} />}
            >
              {action === "closeDay" ? <CalendarCheck className="size-4" /> : <History className="size-4" />}
              {t(action)}
            </Button>
          )}
        </div>
      </section>
      {picker}
      {evolution}
    </>
  );
}
