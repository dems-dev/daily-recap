"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Flame } from "lucide-react";
import { useFailureToast } from "@/components/common";
import { MascotEvolution } from "@/components/mascot/MascotEvolution";
import { MascotImage } from "@/components/mascot/MascotImage";
import { MascotPicker } from "@/components/mascot/MascotPicker";
import { XpBar } from "@/components/mascot/XpBar";
import { Card, CardContent } from "@/components/ui/card";
import { sendJson } from "@/hooks/use-json";
import { useRouter } from "@/i18n/routing";
import { readDemoSeenStage, writeDemoSeenStage } from "@/lib/demo-seen-stage";
import type { Animal } from "@/lib/mascot";
import { stageIndex, STAGES } from "@/lib/xp-rules";
import type { Progress } from "@/lib/xp-server";

const neverChanges = () => () => {};

/** The mascot with its level. Shows the picker first, and each new stage once. */
export function MascotCard({ progress }: { progress: Progress }) {
  const t = useTranslations("Progress");
  const router = useRouter();
  const onFail = useFailureToast();
  const [busy, setBusy] = useState(false);
  // What this card just saved, until the refreshed props carry it.
  const [picked, setPicked] = useState<Animal | null>(null);
  const [seen, setSeen] = useState(-1);

  const { stage, mood, level, xpIntoLevel, xpForNextLevel, streak } = progress;
  const animal = progress.animal ?? picked;
  // The server cannot see the tab's storage, so it renders as if all was shown.
  const demoSeen = useSyncExternalStore(neverChanges, readDemoSeenStage, () => STAGES.length);
  const seenStage = Math.max(progress.isDemo ? demoSeen : (progress.seenStage ?? -1), seen);

  const pick = async (choice: Animal) => {
    setBusy(true);
    try {
      await sendJson("/api/progress", "PATCH", { animal: choice });
      setPicked(choice);
      router.refresh();
    } catch (err) {
      onFail(err);
    } finally {
      setBusy(false);
    }
  };

  const markSeen = async () => {
    setSeen(stageIndex(stage));
    if (progress.isDemo) return writeDemoSeenStage(stageIndex(stage));
    try {
      await sendJson("/api/progress", "PATCH", { seenStage: stageIndex(stage) });
      router.refresh();
    } catch (err) {
      onFail(err);
    }
  };

  if (!animal) return <MascotPicker busy={busy} onPick={pick} />;

  // An egg has nothing to grow out of yet; it hatches at the first level.
  const growing = stage !== "egg" && stageIndex(stage) > seenStage;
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

      {growing ? (
        <MascotEvolution
          animal={animal}
          from={seenStage < 0 ? "egg" : STAGES[seenStage + 1]}
          to={stage}
          mode={picked ? "hatch" : "evolve"}
          days={progress.activeDays}
          onDone={markSeen}
        />
      ) : null}
    </Card>
  );
}
