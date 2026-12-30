"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import { MascotImage } from "@/components/mascot/MascotImage";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Animal } from "@/lib/mascot";
import { stageIndex, STAGES, type Stage } from "@/lib/xp-rules";
import { cn } from "@/lib/utils";

const STEP_MS = 900;

/**
 * Plays the stages from `from` to `to`, one per step. `evolve` opens on the
 * stage before `from`, so there is something to grow out of.
 */
export function MascotEvolution({
  animal,
  from,
  to,
  mode,
  days,
  onDone,
}: {
  animal: Animal;
  from: Stage;
  to: Stage;
  mode: "hatch" | "evolve";
  days: number;
  onDone: () => void;
}) {
  const t = useTranslations("Progress");
  const reduce = useReducedMotion();
  const first = mode === "evolve" ? Math.max(stageIndex(from) - 1, 0) : stageIndex(from);
  const frames = STAGES.slice(first, stageIndex(to) + 1);
  const last = frames.length - 1;

  const [step, setStep] = useState(0);
  const [ready, setReady] = useState<Stage[]>([]);
  const current = reduce ? last : step;
  const finished = current === last;
  // Wait for the artwork, so a slow connection never animates empty frames.
  const playing = !finished && frames.every((stage) => ready.includes(stage));

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setStep((s) => s + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, step]);

  const names = { animal: t(`animal.${animal}`), stage: t(`stage.${to}`) };
  const hatching = frames[0] === "egg";

  return (
    <Dialog open onOpenChange={(open) => !open && onDone()}>
      <DialogContent centered showCloseButton={false} className="justify-items-center gap-5 p-6 text-center">
        <div className="relative size-56">
          <motion.div
            key={current}
            aria-hidden
            className="absolute inset-4 rounded-full bg-primary/30 blur-2xl"
            initial={reduce ? false : { opacity: 1, scale: 0.5 }}
            animate={{ opacity: 0.5, scale: 1 }}
            transition={{ duration: 0.6 }}
          />
          {frames.map((stage, i) => (
            <motion.div
              key={stage}
              aria-hidden={i !== current}
              className={cn("absolute inset-0 origin-bottom", i !== current && "opacity-0")}
              initial={false}
              animate={!reduce && i === current ? { scale: [0.8, 1.08, 1], rotate: stage === "egg" ? [0, -6, 6, 0] : 0 } : {}}
              transition={{ duration: 0.5 }}
            >
              <MascotImage
                animal={animal}
                stage={stage}
                mood="happy"
                size={224}
                onReady={() => setReady((done) => (done.includes(stage) ? done : [...done, stage]))}
              />
            </motion.div>
          ))}
        </div>
        {/* Holds its space from the start, so the dialog does not jump at the end. */}
        <div className={cn("grid justify-items-center gap-2 transition-opacity", !finished && "opacity-0")}>
          <DialogTitle className="text-xl leading-tight font-bold">
            {hatching ? t("hatchTitle", names) : t("evolveTitle", names)}
          </DialogTitle>
          <DialogDescription>
            {hatching && stageIndex(to) > stageIndex("baby")
              ? t("fastForward", { ...names, days })
              : t("stageReached", names)}
          </DialogDescription>
        </div>
        <Button className="w-full" disabled={!finished} onClick={onDone}>
          {t("continue")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
