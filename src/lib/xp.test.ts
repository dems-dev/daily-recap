import { expect, it } from "vitest";
import {
  baseDayXp,
  beatsPrevious,
  dayXp,
  emptyDay,
  isActiveDay,
  streakEndingAt,
  withinGrace,
  type DayInput,
} from "./xp";

const full: DayInput = {
  day: "2026-12-01", habitsCompleted: 7, activeHabits: 7, financeLogged: true,
  todosCompleted: 8, focusSessions: 6, journal: true, sleep: true, workout: true,
  personalRecord: true, learningEntries: 3,
};

it("XP dasar dengan batas harian", () => {
  expect(baseDayXp(full)).toEqual({ habits: 65, finance: 15, productivity: 45, mind: 10, health: 30, learning: 10 });
});

it("setiap sumber XP berdiri sendiri", () => {
  const only = (patch: Partial<DayInput>) => baseDayXp({ ...emptyDay("2026-12-01"), ...patch });
  expect(only({ financeLogged: true })).toEqual({ finance: 15 });
  expect(only({ todosCompleted: 1 })).toEqual({ productivity: 5 });
  expect(only({ focusSessions: 1 })).toEqual({ productivity: 5 });
  expect(only({ journal: true })).toEqual({ mind: 10 });
  expect(only({ sleep: true })).toEqual({ health: 5 });
  expect(only({ workout: true })).toEqual({ health: 10 });
  expect(only({ learningEntries: 1 })).toEqual({ learning: 5 });
});

it("bonus semua kebiasaan hanya kalau semua yang aktif selesai", () => {
  expect(baseDayXp({ ...emptyDay("2026-12-01"), habitsCompleted: 3, activeHabits: 4 })).toEqual({ habits: 30 });
  expect(baseDayXp({ ...emptyDay("2026-12-01"), habitsCompleted: 0, activeHabits: 0 })).toEqual({});
});

it("pengali streak dibulatkan per area", () => {
  expect(dayXp(full, 7)).toEqual({ habits: 81, finance: 19, productivity: 56, mind: 13, health: 38, learning: 13 });
});

it("olahraga dan belajar saja tidak membuat hari aktif", () => {
  expect(isActiveDay({ ...emptyDay("2026-12-01"), workout: true, learningEntries: 2 })).toBe(false);
  expect(isActiveDay({ ...emptyDay("2026-12-01"), sleep: true })).toBe(true);
});

it("streak berhenti di hari yang tidak aktif", () => {
  // d1..d5 aktif kecuali d3
  const days = new Map(
    [1, 2, 3, 4, 5].map((n) => {
      const day = `2026-12-0${n}`;
      return [day, { ...emptyDay(day), journal: n !== 3 }] as const;
    })
  );
  expect(streakEndingAt(days, "2026-12-05")).toBe(2);
  expect(streakEndingAt(days, "2026-12-02")).toBe(2);
  expect(streakEndingAt(days, "2026-12-03")).toBe(0);
});

it("aturan 48 jam di Asia/Jakarta", () => {
  expect(withinGrace(new Date("2026-12-03T16:59:00Z"), "2026-12-01", "Asia/Jakarta")).toBe(true);
  expect(withinGrace(new Date("2026-12-03T17:01:00Z"), "2026-12-01", "Asia/Jakarta")).toBe(false);
});

it("Rekor Pribadi butuh riwayat sebelumnya", () => {
  const prev = new Map([["bench-press", { bestWeight: 60, bestOneRm: 75, bestReps: 8 }]]);
  expect(beatsPrevious([{ canonicalName: "bench-press", bestWeight: 62.5, bestOneRm: 74, bestReps: 6 }], prev)).toBe(true);
  expect(beatsPrevious([{ canonicalName: "bench-press", bestWeight: 60, bestOneRm: 75, bestReps: 8 }], prev)).toBe(false);
  expect(beatsPrevious([{ canonicalName: "squat", bestWeight: 100, bestOneRm: 120, bestReps: 5 }], prev)).toBe(false);
});
