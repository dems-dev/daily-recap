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
