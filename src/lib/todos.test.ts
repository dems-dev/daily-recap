import { expect, it } from "vitest";
import { compareForToday } from "./todos";

const today = "2026-12-31";
const todo = (title: string, dueDate: string | null, priority: string | null, isCompleted = false) => ({
  title, dueDate, priority, isCompleted, createdAt: "2026-12-30T00:00:00.000Z",
});

it("Hari ini: jatuh tempo dulu, lalu prioritas, dan yang dicentang tidak pindah", () => {
  const rows = [
    todo("tanpa tanggal", null, "high"),
    todo("hari ini rendah", today, "low"),
    todo("hari ini tinggi", today, "high", true),
    todo("terlambat tinggi", "2026-12-29", "high"),
  ];
  const order = () => [...rows].sort(compareForToday(today)).map((t) => t.title);
  const expected = ["terlambat tinggi", "hari ini tinggi", "hari ini rendah", "tanpa tanggal"];
  expect(order()).toEqual(expected);
  for (const row of rows) row.isCompleted = !row.isCompleted;
  expect(order()).toEqual(expected);
});
