import type { Prisma } from "@prisma/client";
import { addDays, dateKeyInTz, dateKeyToDate, dateToKey, dayBoundsInTz, type DateKey } from "./date";
import { beatsPrevious, dayXp, emptyDay, streakEndingAt, withinGrace, type DayInput, type ExerciseBest } from "./xp";

/** The top streak multiplier starts at 14 days, so nothing older matters. */
const STREAK_LOOKBACK_DAYS = 14;
const WINDOW_DAYS = 60;
/** Today and the two days before it can still change; older days are frozen. */
const OPEN_DAYS = 3;

const maxOf = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.max(a, b));

/** What each day in [from, to] earns XP for, one query per source. */
export async function loadDayInputs(
  db: Prisma.TransactionClient,
  userId: string,
  timeZone: string,
  from: DateKey,
  to: DateKey
): Promise<Map<DateKey, DayInput>> {
  const date = { gte: dateKeyToDate(from), lte: dateKeyToDate(to) };
  const instants = { gte: dayBoundsInTz(from, timeZone).start, lt: dayBoundsInTz(to, timeZone).end };
  const dated = { date: true, createdAt: true } as const;

  const [habits, habitLogs, finances, todos, focus, journals, sleeps, workouts, exercises, skillSessions, tilNotes] =
    await Promise.all([
      db.habit.findMany({ where: { userId, isActive: true }, select: { id: true, createdAt: true } }),
      db.habitLog.findMany({
        where: { habit: { userId }, completed: true, date },
        select: { habitId: true, date: true, updatedAt: true },
      }),
      db.finance.findMany({ where: { userId, recurringId: null, date }, select: dated }),
      db.todo.findMany({ where: { userId, isCompleted: true, completedAt: instants }, select: { completedAt: true } }),
      db.pomodoroSession.findMany({ where: { userId, isCompleted: true, date }, select: dated }),
      db.journal.findMany({ where: { userId, date }, select: dated }),
      db.sleepLog.findMany({ where: { userId, date }, select: dated }),
      db.workout.findMany({ where: { userId, date }, select: dated }),
      db.exercise.findMany({
        where: { userId, canonicalName: { not: null }, workout: { date } },
        select: {
          canonicalName: true,
          bestWeight: true,
          bestOneRm: true,
          bestReps: true,
          workout: { select: dated },
        },
      }),
      db.skillSession.findMany({ where: { skill: { userId }, date }, select: dated }),
      db.tilNote.findMany({ where: { userId, date }, select: dated }),
    ]);

  const days = new Map<DateKey, DayInput>();
  for (let day = from; day <= to; day = addDays(day, 1)) days.set(day, emptyDay(day));

  /** The day a row counts for, or undefined when it was written too late. */
  const dayOf = (row: { date: Date }, writtenAt: Date) => {
    const day = dateToKey(row.date);
    return withinGrace(writtenAt, day, timeZone) ? days.get(day) : undefined;
  };
  const each = (rows: { date: Date; createdAt: Date }[], apply: (input: DayInput) => void) => {
    for (const row of rows) {
      const input = dayOf(row, row.createdAt);
      if (input) apply(input);
    }
  };

  each(finances, (input) => (input.financeLogged = true));
  each(focus, (input) => input.focusSessions++);
  each(journals, (input) => (input.journal = true));
  each(sleeps, (input) => (input.sleep = true));
  each(workouts, (input) => (input.workout = true));
  each(skillSessions, (input) => input.learningEntries++);
  each(tilNotes, (input) => input.learningEntries++);
  // A to-do counts on the day it was ticked off, so it can never be late.
  for (const todo of todos) {
    const input = todo.completedAt && days.get(dateKeyInTz(todo.completedAt, timeZone));
    if (input) input.todosCompleted++;
  }

  const doneByDay = new Map<DateKey, Set<string>>();
  for (const log of habitLogs) {
    const input = dayOf(log, log.updatedAt);
    if (!input) continue;
    input.habitsCompleted++;
    doneByDay.set(input.day, (doneByDay.get(input.day) ?? new Set()).add(log.habitId));
  }
  const createdOn = habits.map((habit) => ({ id: habit.id, day: dateKeyInTz(habit.createdAt, timeZone) }));
  for (const input of days.values()) {
    const active = createdOn.filter((habit) => habit.day <= input.day).map((habit) => habit.id);
    // Habits archived since then are counted on both sides, so a completed one
    // cannot stand in for an active one that was missed.
    if (active.length) input.activeHabits = new Set([...active, ...(doneByDay.get(input.day) ?? [])]).size;
  }

  await markPersonalRecords();
  return days;

  async function markPersonalRecords() {
    if (!exercises.length) return;
    const names = [...new Set(exercises.map((row) => row.canonicalName!))];
    const maxima = await db.exercise.groupBy({
      by: ["canonicalName"],
      where: { userId, canonicalName: { in: names }, workout: { date: { lt: date.gte } } },
      _max: { bestWeight: true, bestOneRm: true, bestReps: true },
    });
    const previous = new Map(maxima.map((row) => [row.canonicalName!, row._max]));

    const byDay = new Map<DateKey, (ExerciseBest & { inGrace: boolean })[]>();
    for (const { workout, canonicalName, ...bests } of exercises) {
      const day = dateToKey(workout.date);
      // Exercise has no createdAt of its own; its session's is the one that counts.
      const row = { ...bests, canonicalName: canonicalName!, inGrace: withinGrace(workout.createdAt, day, timeZone) };
      byDay.set(day, [...(byDay.get(day) ?? []), row]);
    }
    for (const day of [...byDay.keys()].sort()) {
      const rows = byDay.get(day)!;
      const input = days.get(day);
      if (input) input.personalRecord = beatsPrevious(rows.filter((row) => row.inGrace), previous);
      // Late sessions still raise the bar for the days after them.
      for (const row of rows) {
        const best = previous.get(row.canonicalName);
        previous.set(row.canonicalName, {
          bestWeight: maxOf(row.bestWeight, best?.bestWeight ?? null),
          bestOneRm: maxOf(row.bestOneRm, best?.bestOneRm ?? null),
          bestReps: maxOf(row.bestReps, best?.bestReps ?? null),
        });
      }
    }
  }
}

/**
 * Brings XpDay up to date: freezes every finished day that is not frozen yet
 * and recomputes the open ones. Frozen days are never touched again, which is
 * what keeps levels from dropping.
 *
 * `opts.from` is where to start for a user with nothing frozen yet; without it
 * that is the day the account was created.
 */
export async function syncXpDays(
  db: Prisma.TransactionClient,
  userId: string,
  timeZone: string,
  today: DateKey,
  opts: { from?: DateKey } = {}
): Promise<void> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { createdAt: true, xpFrozenThrough: true },
  });
  const start = user.xpFrozenThrough
    ? addDays(dateToKey(user.xpFrozenThrough), 1)
    : (opts.from ?? dateKeyInTz(user.createdAt, timeZone));
  const firstOpen = addDays(today, 1 - OPEN_DAYS);
  const lastFrozen = addDays(firstOpen, -1);
  if (start > today) return;

  const inputs = new Map<DateKey, DayInput>();
  for (let from = addDays(start, -STREAK_LOOKBACK_DAYS); from <= today; from = addDays(from, WINDOW_DAYS)) {
    const windowEnd = addDays(from, WINDOW_DAYS - 1);
    const loaded = await loadDayInputs(db, userId, timeZone, from, windowEnd < today ? windowEnd : today);
    for (const [day, input] of loaded) inputs.set(day, input);
  }

  // Compare with what is stored so an ordinary page load writes nothing.
  const stored = await db.xpDay.findMany({
    where: { userId, date: { gte: dateKeyToDate(start), lte: dateKeyToDate(today) } },
    select: { id: true, date: true, area: true, xp: true },
  });
  const unmatched = new Map(stored.map((row) => [`${dateToKey(row.date)} ${row.area}`, row]));
  const created: { userId: string; date: Date; area: string; xp: number }[] = [];
  const changed: { id: string; xp: number }[] = [];

  for (let day = start; day <= today; day = addDays(day, 1)) {
    for (const [area, xp] of Object.entries(dayXp(inputs.get(day)!, streakEndingAt(inputs, day)))) {
      const key = `${day} ${area}`;
      const row = unmatched.get(key);
      unmatched.delete(key);
      if (!row) created.push({ userId, date: dateKeyToDate(day), area, xp });
      else if (row.xp !== xp) changed.push({ id: row.id, xp });
    }
  }
  const stale = [...unmatched.values()].filter((row) => dateToKey(row.date) >= firstOpen).map((row) => row.id);

  // Parallel syncs are safe: a row the other one inserted first is skipped, and
  // updateMany/deleteMany do not mind a row that is already gone.
  if (created.length) await db.xpDay.createMany({ data: created, skipDuplicates: true });
  for (const { id, xp } of changed) await db.xpDay.updateMany({ where: { id }, data: { xp } });
  if (stale.length) await db.xpDay.deleteMany({ where: { id: { in: stale } } });

  if (start <= lastFrozen) {
    const frozen = dateKeyToDate(lastFrozen);
    await db.user.updateMany({
      where: { id: userId, OR: [{ xpFrozenThrough: null }, { xpFrozenThrough: { lt: frozen } }] },
      data: { xpFrozenThrough: frozen },
    });
  }
}

/** The first day with anything that can earn XP, or null for an empty account. */
export async function earliestActivityDay(
  db: Prisma.TransactionClient,
  userId: string,
  timeZone: string
): Promise<DateKey | null> {
  const _min = { date: true } as const;
  const [todo, ...dated] = await Promise.all([
    db.todo.aggregate({ where: { userId, isCompleted: true }, _min: { completedAt: true } }),
    db.habitLog.aggregate({ where: { habit: { userId }, completed: true }, _min }),
    db.finance.aggregate({ where: { userId, recurringId: null }, _min }),
    db.pomodoroSession.aggregate({ where: { userId, isCompleted: true }, _min }),
    db.journal.aggregate({ where: { userId }, _min }),
    db.sleepLog.aggregate({ where: { userId }, _min }),
    db.workout.aggregate({ where: { userId }, _min }),
    db.skillSession.aggregate({ where: { skill: { userId } }, _min }),
    db.tilNote.aggregate({ where: { userId }, _min }),
  ]);
  const days = dated.flatMap((row) => (row._min.date ? [dateToKey(row._min.date)] : []));
  if (todo._min.completedAt) days.push(dateKeyInTz(todo._min.completedAt, timeZone));
  return days.sort()[0] ?? null;
}
