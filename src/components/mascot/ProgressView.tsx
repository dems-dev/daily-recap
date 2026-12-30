"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  BookHeart,
  CheckSquare,
  Dumbbell,
  GraduationCap,
  ListTodo,
  Trophy,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/common";
import { MascotCard } from "@/components/mascot/MascotCard";
import { MascotImage } from "@/components/mascot/MascotImage";
import { XpBar } from "@/components/mascot/XpBar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Animal } from "@/lib/mascot";
import { STAGE_MIN_LEVEL, stageIndex, STAGES, type Area, type Stage } from "@/lib/xp-rules";
import type { AreaProgress, Progress } from "@/lib/xp-server";
import { cn } from "@/lib/utils";

const AREA_ICONS: Record<Area, LucideIcon> = {
  finance: Wallet,
  habits: ListTodo,
  productivity: CheckSquare,
  mind: BookHeart,
  health: Dumbbell,
  learning: GraduationCap,
  general: Trophy,
};

function AreaRow({ area, level, xpIntoLevel, xpForNextLevel }: AreaProgress) {
  const t = useTranslations("Progress");
  const Icon = AREA_ICONS[area];
  const name = t(`area.${area}`);

  return (
    <li className="flex items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-medium">{name}</span>
          <span className="font-semibold tabular-nums">{t("level", { level })}</span>
        </div>
        <XpBar value={xpIntoLevel} max={xpForNextLevel} label={name} />
        <p className="text-xs text-muted-foreground tabular-nums">
          {t("xpToNext", { current: xpIntoLevel, total: xpForNextLevel })}
        </p>
      </div>
    </li>
  );
}

function StagePreview({ animal, stage, current }: { animal: Animal; stage: Stage; current: Stage }) {
  const t = useTranslations("Progress");
  const locked = stageIndex(stage) > stageIndex(current);
  const isCurrent = stage === current;

  return (
    <li
      aria-current={isCurrent ? "step" : undefined}
      className={cn(
        "flex flex-col items-center gap-1 rounded-xl border p-3 text-center",
        isCurrent && "border-primary bg-primary/10"
      )}
    >
      <MascotImage
        animal={animal}
        stage={stage}
        mood="relaxed"
        size={80}
        className={cn(locked && "opacity-25 brightness-0 dark:invert")}
      />
      <span className="text-sm font-medium">{t(`stage.${stage}`)}</span>
      <span className="text-xs text-muted-foreground">
        {locked ? t("lockedAt", { level: STAGE_MIN_LEVEL[stage] }) : isCurrent ? t("currentStage") : t("reached")}
      </span>
    </li>
  );
}

export function ProgressView({ progress }: { progress: Progress }) {
  const t = useTranslations("Progress");
  const locale = useLocale();
  const { animal, stage, areas, totalXp } = progress;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={t("pageTitle")} description={t("totalXp", { xp: totalXp.toLocaleString(locale) })} />
      <MascotCard progress={progress} />

      <Card>
        <CardHeader>
          <CardTitle>{t("areasTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-5 sm:grid-cols-2 sm:gap-x-8">
            {areas.map((area) => (
              <AreaRow key={area.area} {...area} />
            ))}
          </ul>
        </CardContent>
      </Card>

      {animal ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("stagesTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {STAGES.map((item) => (
                <StagePreview key={item} animal={animal} stage={item} current={stage} />
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
