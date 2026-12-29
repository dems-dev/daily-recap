import prisma from "@/lib/prisma";
import { addDays, dateKeyInTz, dateKeyToDate, dateToKey, dayBoundsInTz, type DateKey } from "@/lib/date";

/** 180 days lets long streaks show correctly while staying cheap for a single user. */
const ACTIVITY_WINDOW_DAYS = 180;

/** Every signal that makes a day "active", over the streak window. */
export async function loadActivityWindow(userId: string, timeZone: string, today: DateKey) {
  const firstDay = addDays(today, 1 - ACTIVITY_WINDOW_DAYS);
  const date = { gte: dateKeyToDate(firstDay) };

  const [finances, habitLogs, todos, journals, sleepLogs, focusSessions] = await Promise.all([
    prisma.finance.findMany({ where: { userId, date }, select: { type: true, amount: true, date: true } }),
    prisma.habitLog.findMany({ where: { habit: { userId }, completed: true, date }, select: { date: true } }),
    prisma.todo.findMany({
      where: { userId, isCompleted: true, completedAt: { gte: dayBoundsInTz(firstDay, timeZone).start } },
      select: { completedAt: true },
    }),
    prisma.journal.findMany({ where: { userId, date }, select: { date: true, mood: true } }),
    prisma.sleepLog.findMany({ where: { userId, date }, select: { date: true, duration: true } }),
    prisma.pomodoroSession.findMany({
      where: { userId, isCompleted: true, date },
      select: { date: true, duration: true },
    }),
  ]);
  return { finances, habitLogs, todos, journals, sleepLogs, focusSessions };
}

export type ActivityWindow = Awaited<ReturnType<typeof loadActivityWindow>>;

/**
 * The streak shown to the user, on the dashboard and on the mascot card alike.
 * A day without entries yet does not break it until it is over. The XP
 * multiplier uses a stricter streak; see streakEndingAt in xp.ts.
 */
export function currentStreak(window: ActivityWindow, timeZone: string, today: DateKey): number {
  const { todos, ...dated } = window;
  const activeDays = new Set<DateKey>();
  for (const rows of Object.values(dated)) for (const row of rows) activeDays.add(dateToKey(row.date));
  for (const todo of todos) if (todo.completedAt) activeDays.add(dateKeyInTz(todo.completedAt, timeZone));

  let streak = 0;
  let cursor = activeDays.has(today) ? today : addDays(today, -1);
  while (activeDays.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export async function getCurrentStreak(userId: string, timeZone: string, today: DateKey): Promise<number> {
  return currentStreak(await loadActivityWindow(userId, timeZone, today), timeZone, today);
}
