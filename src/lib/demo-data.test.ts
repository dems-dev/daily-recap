import { expect, it } from "vitest";
import { dateToKey, monthKeyOf, shiftMonth } from "./date";
import { buildDemoDays, createRandom, DEMO_BUDGETS } from "./demo-data";

const TOTAL = DEMO_BUDGETS.reduce((sum, budget) => sum + budget.amount, 0);
const MONTHS = Array.from({ length: 12 }, (_, i) => shiftMonth("2026-12", i));

/** Spent this month in the categories that have a budget, as loadBudgets counts it. */
function budgetedSpending(today: string) {
  const budgeted = new Set<string>(DEMO_BUDGETS.map((budget) => budget.category));
  return buildDemoDays("demo", today, createRandom())
    .finances.filter((row) => row.type === "expense" && budgeted.has(row.category))
    .filter((row) => monthKeyOf(dateToKey(new Date(row.date))) === monthKeyOf(today))
    .reduce((sum, row) => sum + row.amount, 0);
}

it.each(MONTHS.flatMap((month) => ["08", "15", "22", "28"].map((day) => `${month}-${day}`)))(
  "pengeluaran demo per %s tidak melewati total anggaran",
  (today) => {
    const spent = budgetedSpending(today);
    expect(spent).toBeGreaterThan(0);
    expect(spent).toBeLessThanOrEqual(TOTAL);
  }
);

it("panggilan kedua di proses yang sama memberi data yang sama", () => {
  const build = () => buildDemoDays("demo", "2027-03-15", createRandom());
  expect(build()).toEqual(build());
});
