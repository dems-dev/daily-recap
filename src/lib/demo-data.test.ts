import { expect, it } from "vitest";
import { addDays, dateToKey, monthKeyOf, shiftMonth } from "./date";
import { at, buildDemoDays, createRandom, DEMO_BUDGETS } from "./demo-data";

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

// Every weekday, a 1st and a 15th, so each kind of transaction gets a turn as "today".
it.each(Array.from({ length: 31 }, (_, i) => addDays("2026-12-01", i)))(
  "hari ini (%s) tidak berisi apa pun dari sore atau masa depan",
  (today) => {
    const days = buildDemoDays("demo", today, createRandom());
    const isToday = (row: { date: Date | string }) => dateToKey(new Date(row.date)) === today;
    const finances = days.finances.filter(isToday);
    const todos = days.todos.filter((row) => row.completedAt && new Date(row.completedAt) >= at(today, 0));
    const times = [
      ...[...finances, ...days.habitLogs.filter(isToday)].flatMap((row) => [row.createdAt, row.updatedAt]),
      ...todos.flatMap((row) => [row.completedAt, row.updatedAt]),
    ].map((time) => new Date(time!).getTime());

    expect(finances.length).toBeGreaterThan(0);
    expect(finances.map((row) => row.description)).not.toContain("Makan malam");
    expect(Math.min(...times)).toBeGreaterThanOrEqual(at(today, 0).getTime());
    expect(Math.max(...times)).toBeLessThan(at(today, 3).getTime());
    // Lunch (12:00) still comes after the ride to work (08:00).
    const lunch = finances.find((row) => /siang|padang|Bakso/.test(row.description!))!;
    const ride = finances.find((row) => row.category === "transport");
    if (ride) expect(new Date(ride.createdAt!).getTime()).toBeLessThan(new Date(lunch.createdAt!).getTime());
  }
);

it("sample memberi item yang berbeda-beda", () => {
  const { sample } = createRandom();
  for (let i = 0; i < 200; i++) expect(new Set(sample(["a", "b", "c", "d"], 3)).size).toBe(3);
});

it("panggilan kedua di proses yang sama memberi data yang sama", () => {
  const build = () => buildDemoDays("demo", "2027-03-15", createRandom());
  expect(build()).toEqual(build());
});
