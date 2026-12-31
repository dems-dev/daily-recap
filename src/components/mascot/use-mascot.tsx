"use client";

import { useState, useSyncExternalStore } from "react";
import { useFailureToast } from "@/components/common";
import { MascotEvolution } from "@/components/mascot/MascotEvolution";
import { MascotPicker } from "@/components/mascot/MascotPicker";
import { sendJson } from "@/hooks/use-json";
import { useRouter } from "@/i18n/routing";
import { readDemoSeenStage, writeDemoSeenStage } from "@/lib/demo-seen-stage";
import type { Animal } from "@/lib/mascot";
import { stageIndex, STAGES } from "@/lib/xp-rules";
import type { Progress } from "@/lib/xp-server";

const neverChanges = () => () => {};

/**
 * The mascot of an account: `picker` until an animal is chosen, then `evolution`
 * whenever there is a stage it has not shown yet.
 */
export function useMascot(progress: Progress) {
  const router = useRouter();
  const onFail = useFailureToast();
  const [busy, setBusy] = useState(false);
  // What this card just saved, until the refreshed props carry it.
  const [picked, setPicked] = useState<Animal | null>(null);
  const [seen, setSeen] = useState(-1);

  const { stage } = progress;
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

  if (!animal) return { animal: null, picker: <MascotPicker busy={busy} onPick={pick} />, evolution: null };

  // An egg has nothing to grow out of yet; it hatches at the first level.
  const growing = stage !== "egg" && stageIndex(stage) > seenStage;
  const evolution = growing ? (
    <MascotEvolution
      animal={animal}
      from={seenStage < 0 ? "egg" : STAGES[seenStage + 1]}
      to={stage}
      mode={picked ? "hatch" : "evolve"}
      days={progress.activeDays}
      onDone={markSeen}
    />
  ) : null;
  return { animal, picker: null, evolution };
}
