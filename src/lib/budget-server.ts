import prisma from "@/lib/prisma";
import { monthRange, parseMonthKey, type MonthKey } from "@/lib/date";

/**
 * A month's budgets, each with what was spent in its category. Spending in
 * categories without a budget is left out. Shared by the Budgets tab and the
 * mascot, so both show the same totals.
 */
export async function loadBudgets(userId: string, monthKey: MonthKey) {
  const { year, month } = parseMonthKey(monthKey);
  const range = monthRange(monthKey);

  const [budgets, spending] = await Promise.all([
    prisma.budget.findMany({
      where: { userId, year, month },
      orderBy: { category: "asc" },
    }),
    prisma.finance.groupBy({
      by: ["category"],
      where: { userId, type: "expense", date: { gte: range.start, lt: range.end } },
      _sum: { amount: true },
    }),
  ]);

  const spentBy = new Map(spending.map((s) => [s.category, s._sum.amount ?? 0]));
  return budgets.map((b) => ({
    id: b.id,
    category: b.category,
    amount: b.amount,
    spent: spentBy.get(b.category) ?? 0,
  }));
}
