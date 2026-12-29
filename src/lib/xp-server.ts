import prisma from "@/lib/prisma";
import { getCurrentStreak } from "@/lib/activity-server";
import { addDays, dateKeyToDate, daysInMonth, monthKeyOf, monthRange, parseMonthKey, resolveTimezone, todayKey } from "@/lib/date";
import { isAnimal, type Animal } from "@/lib/mascot";
import { financeMood, MOOD_RULES, type Mood } from "@/lib/mascot-mood";
import { AREAS, levelProgress, stageForLevel, type Area, type Stage } from "@/lib/xp-rules";
import { syncXpDays } from "@/lib/xp-sync";

export type AreaProgress = {
  area: Area;
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
};

export type Progress = {
  totalXp: number;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  stage: Stage;
  mood: Mood;
  streak: number;
  animal: Animal | null;
  seenStage: number | null;
  /** Days that earned XP. */
  activeDays: number;
  areas: AreaProgress[];
  budget: { total: number; spent: number } | null;
};

/**
 * Level, stage and mood for one user. Brings XpDay up to date first, so it
 * writes. Like buildDashboard, call materializeRecurring before this.
 */
export async function getProgress(userId: string): Promise<Progress> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { timezone: true, mascotAnimal: true, mascotSeenStage: true },
  });
  const timeZone = resolveTimezone(user.timezone);
  const today = todayKey(timeZone);
  const monthKey = monthKeyOf(today);
  const { year, month } = parseMonthKey(monthKey);
  const monthDates = monthRange(monthKey);

  await syncXpDays(prisma, userId, timeZone, today);

  const [byArea, byDate, budgets, expenses, recentEntry, streak] = await Promise.all([
    prisma.xpDay.groupBy({ by: ["area"], where: { userId }, _sum: { xp: true } }),
    prisma.xpDay.groupBy({ by: ["date"], where: { userId } }),
    prisma.budget.aggregate({ where: { userId, year, month }, _sum: { amount: true } }),
    prisma.finance.aggregate({
      where: { userId, type: "expense", date: { gte: monthDates.start, lt: monthDates.end } },
      _sum: { amount: true },
    }),
    prisma.finance.findFirst({
      where: {
        userId,
        recurringId: null,
        date: { gte: dateKeyToDate(addDays(today, 1 - MOOD_RULES.recentDays)), lte: dateKeyToDate(today) },
      },
      select: { id: true },
    }),
    getCurrentStreak(userId, timeZone, today),
  ]);

  const xpByArea = new Map(byArea.map((row) => [row.area, row._sum.xp ?? 0]));
  const totalXp = [...xpByArea.values()].reduce((sum, xp) => sum + xp, 0);
  const total = levelProgress(totalXp);
  const budgetTotal = budgets._sum.amount ?? 0;
  const spent = expenses._sum.amount ?? 0;

  return {
    totalXp,
    ...total,
    stage: stageForLevel(total.level),
    mood: financeMood({
      budgetTotal,
      spent,
      dayOfMonth: Number(today.slice(8)),
      daysInMonth: daysInMonth(monthKey),
      loggedRecently: !!recentEntry,
    }),
    streak,
    animal: isAnimal(user.mascotAnimal) ? user.mascotAnimal : null,
    seenStage: user.mascotSeenStage,
    activeDays: byDate.length,
    areas: AREAS.filter((area) => area !== "general").map((area) => {
      const xp = xpByArea.get(area) ?? 0;
      return { area, xp, ...levelProgress(xp) };
    }),
    budget: budgetTotal > 0 ? { total: budgetTotal, spent } : null,
  };
}
