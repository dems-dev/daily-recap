import { z } from "zod";
import type { Mood } from "./mascot-mood";
import type { Stage } from "./xp-rules";

export const ANIMALS = ["cat", "pig", "chicken", "rabbit"] as const;
export type Animal = (typeof ANIMALS)[number];

export function isAnimal(value: unknown): value is Animal {
  return ANIMALS.some((animal) => animal === value);
}

/** Artwork in public/mascots. An egg has no face, so its mood is ignored. */
export function mascotSrc(animal: Animal, stage: Stage, mood: Mood): string {
  return stage === "egg" ? `/mascots/${animal}/egg.png` : `/mascots/${animal}/${stage}-${mood}.png`;
}

/** PATCH /api/progress. Lives here so its test does not load Prisma. */
export const progressPatchSchema = z
  .object({
    animal: z.enum(ANIMALS).optional(),
    /** stageIndex of the last stage whose animation was shown. */
    seenStage: z.number().int().min(0).max(4).optional(),
  })
  .refine((body) => body.animal !== undefined || body.seenStage !== undefined, { message: "empty" });
