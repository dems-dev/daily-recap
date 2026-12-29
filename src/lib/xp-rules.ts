/**
 * Every number behind XP, levels and stages. Changing one only affects days
 * that are not frozen in XpDay yet (see xp-sync.ts), so levels never drop.
 */
export const AREAS = ["finance", "habits", "productivity", "mind", "health", "learning", "general"] as const;
export type Area = (typeof AREAS)[number];

export const STAGES = ["egg", "baby", "teen", "knight", "king"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_MIN_LEVEL: Record<Stage, number> = { egg: 0, baby: 1, teen: 4, knight: 10, king: 20 };

export const XP = {
  habitDone: 10,
  habitCap: 5,
  allHabitsBonus: 15,
  financeLogged: 15,
  todoDone: 5,
  todoCap: 5,
  focusDone: 5,
  focusCap: 4,
  journal: 10,
  sleep: 5,
  workout: 10,
  personalRecord: 15,
  learning: 5,
  learningCap: 2,
  closeDay: 20,
} as const;

/** An entry still earns XP this long after its day has ended. */
export const GRACE_HOURS = 48;

/** XP needed to go from `level` to the next one. */
const xpForLevelUp = (level: number) => 40 + 15 * level;

/** Total XP at which `level` is reached. */
export function xpToReachLevel(level: number): number {
  return 40 * level + 7.5 * level * (level - 1);
}

export function levelProgress(totalXp: number): { level: number; xpIntoLevel: number; xpForNextLevel: number } {
  let level = 0;
  let xpIntoLevel = totalXp;
  while (xpIntoLevel >= xpForLevelUp(level)) {
    xpIntoLevel -= xpForLevelUp(level);
    level++;
  }
  return { level, xpIntoLevel, xpForNextLevel: xpForLevelUp(level) };
}

export function stageForLevel(level: number): Stage {
  return STAGES.findLast((stage) => level >= STAGE_MIN_LEVEL[stage]) ?? "egg";
}

export function stageIndex(stage: Stage): number {
  return STAGES.indexOf(stage);
}

export function streakMultiplier(streak: number): number {
  if (streak >= 14) return 1.5;
  if (streak >= 7) return 1.25;
  if (streak >= 3) return 1.1;
  return 1;
}
