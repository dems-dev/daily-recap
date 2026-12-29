import { addDays, dayBoundsInTz, type DateKey } from "./date";
import { GRACE_HOURS, streakMultiplier, XP, type Area } from "./xp-rules";

/** What one day earned XP for. Every value has already passed the 48-hour rule. */
export type DayInput = {
  day: DateKey;
  habitsCompleted: number;
  activeHabits: number;
  financeLogged: boolean;
  todosCompleted: number;
  focusSessions: number;
  journal: boolean;
  sleep: boolean;
  workout: boolean;
  personalRecord: boolean;
  learningEntries: number;
};

/** Areas that earned nothing are left out. */
export type AreaXp = Partial<Record<Area, number>>;

export function emptyDay(day: DateKey): DayInput {
  return {
    day,
    habitsCompleted: 0,
    activeHabits: 0,
    financeLogged: false,
    todosCompleted: 0,
    focusSessions: 0,
    journal: false,
    sleep: false,
    workout: false,
    personalRecord: false,
    learningEntries: 0,
  };
}

/** XP per area before the streak multiplier. `general` has no source yet. */
export function baseDayXp(input: DayInput): AreaXp {
  const allHabits = input.activeHabits > 0 && input.habitsCompleted >= input.activeHabits;
  const xp: AreaXp = {
    finance: input.financeLogged ? XP.financeLogged : 0,
    habits: Math.min(input.habitsCompleted, XP.habitCap) * XP.habitDone + (allHabits ? XP.allHabitsBonus : 0),
    productivity:
      Math.min(input.todosCompleted, XP.todoCap) * XP.todoDone +
      Math.min(input.focusSessions, XP.focusCap) * XP.focusDone,
    mind: input.journal ? XP.journal : 0,
    health:
      (input.sleep ? XP.sleep : 0) +
      (input.workout ? XP.workout : 0) +
      (input.personalRecord ? XP.personalRecord : 0),
    learning: Math.min(input.learningEntries, XP.learningCap) * XP.learning,
  };
  return Object.fromEntries(Object.entries(xp).filter(([, value]) => value > 0));
}

export function isActiveDay(input: DayInput): boolean {
  return (
    input.financeLogged ||
    input.habitsCompleted > 0 ||
    input.todosCompleted > 0 ||
    input.journal ||
    input.sleep ||
    input.focusSessions > 0
  );
}

/**
 * Consecutive active days ending at `day`, for the XP multiplier only. The
 * streak shown to the user is the dashboard's; see streak.ts.
 */
export function streakEndingAt(days: Map<DateKey, DayInput>, day: DateKey): number {
  let streak = 0;
  for (let cursor = day; ; cursor = addDays(cursor, -1)) {
    const input = days.get(cursor);
    if (!input || !isActiveDay(input)) return streak;
    streak++;
  }
}

export function dayXp(input: DayInput, streak: number): AreaXp {
  const multiplier = streakMultiplier(streak);
  return Object.fromEntries(
    Object.entries(baseDayXp(input)).map(([area, value]) => [area, Math.round(value * multiplier)])
  );
}

export function withinGrace(at: Date, day: DateKey, timeZone: string): boolean {
  return at.getTime() <= dayBoundsInTz(day, timeZone).end.getTime() + GRACE_HOURS * 3_600_000;
}

export type ExerciseBest = {
  canonicalName: string;
  bestWeight: number | null;
  bestOneRm: number | null;
  bestReps: number | null;
};

/** An exercise logged for the first time has nothing to beat, so it never counts. */
export function beatsPrevious(
  today: ExerciseBest[],
  previous: Map<string, Omit<ExerciseBest, "canonicalName">>
): boolean {
  const beats = (now: number | null, before: number | null) => now !== null && before !== null && now > before;
  return today.some((exercise) => {
    const before = previous.get(exercise.canonicalName);
    return (
      !!before &&
      (beats(exercise.bestWeight, before.bestWeight) ||
        beats(exercise.bestOneRm, before.bestOneRm) ||
        beats(exercise.bestReps, before.bestReps))
    );
  });
}
