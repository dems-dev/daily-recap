"use client";

import { useTranslations } from "next-intl";
import { Flame } from "lucide-react";
import { MascotImage } from "@/components/mascot/MascotImage";
import { useMascot } from "@/components/mascot/use-mascot";
import { XpBar } from "@/components/mascot/XpBar";
import { Card, CardContent } from "@/components/ui/card";
import type { Progress } from "@/lib/xp-server";

/** The mascot with its level. Shows the picker first, and each new stage once. */
export function MascotCard({ progress }: { progress: Progress }) {
  const t = useTranslations("Progress");
  const { animal, picker, evolution } = useMascot(progress);
  const { stage, mood, level, xpIntoLevel, xpForNextLevel, streak } = progress;

  if (!animal) return picker;

  const xpText = t("xpToNext", { current: xpIntoLevel, total: xpForNextLevel });

  return (
    <Card>
      <CardContent className="flex items-center gap-4 sm:gap-6">
        <MascotImage animal={animal} stage={stage} mood={mood} size={128} className="size-28 sm:size-32" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="font-heading text-lg font-bold">
              {t("title", { animal: t(`animal.${animal}`), stage: t(`stage.${stage}`) })}
            </p>
            <p className="text-sm font-semibold text-primary tabular-nums">{t("level", { level })}</p>
          </div>
          <p className="text-sm text-muted-foreground">{stage === "egg" ? t("eggHint") : t(`mood.${mood}`)}</p>
          <XpBar value={xpIntoLevel} max={xpForNextLevel} label={t("level", { level })} />
          <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted-foreground tabular-nums">
            <span>{xpText}</span>
            <span className="inline-flex items-center gap-1">
              <Flame className="size-3.5 text-habit" aria-hidden />
              {t("streak", { days: streak })}
            </span>
          </div>
        </div>
      </CardContent>

      {evolution}
    </Card>
  );
}
