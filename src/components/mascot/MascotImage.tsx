"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { mascotSrc, type Animal } from "@/lib/mascot";
import type { Mood } from "@/lib/mascot-mood";
import type { Stage } from "@/lib/xp-rules";
import { cn } from "@/lib/utils";

export function MascotImage({
  animal,
  stage,
  mood,
  size,
  className,
  onReady,
}: {
  animal: Animal;
  stage: Stage;
  mood: Mood;
  size: number;
  className?: string;
  /** Loaded, or failed to load. */
  onReady?: () => void;
}) {
  const t = useTranslations("Progress");
  const names = { animal: t(`animal.${animal}`), stage: t(`stage.${stage}`) };

  return (
    <Image
      src={mascotSrc(animal, stage, mood)}
      alt={stage === "egg" ? t("altEgg", names) : t("alt", { ...names, mood: t(`moodWord.${mood}`) })}
      width={size}
      height={size}
      loading="eager"
      draggable={false}
      onLoad={onReady}
      onError={onReady}
      className={cn("shrink-0 object-contain object-bottom", className)}
    />
  );
}
