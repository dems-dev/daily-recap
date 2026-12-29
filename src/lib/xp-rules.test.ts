import { expect, it } from "vitest";
import { levelProgress, stageForLevel, stageIndex, STAGES, streakMultiplier, xpToReachLevel } from "./xp-rules";

it("total XP per level mengikuti 40n + 7.5n(n-1)", () => {
  expect([0, 1, 4, 10, 20].map(xpToReachLevel)).toEqual([0, 40, 250, 1075, 3650]);
});

it("levelProgress di batas level", () => {
  expect(levelProgress(0)).toEqual({ level: 0, xpIntoLevel: 0, xpForNextLevel: 40 });
  expect(levelProgress(39)).toEqual({ level: 0, xpIntoLevel: 39, xpForNextLevel: 40 });
  expect(levelProgress(40)).toEqual({ level: 1, xpIntoLevel: 0, xpForNextLevel: 55 });
  expect(levelProgress(3650)).toEqual({ level: 20, xpIntoLevel: 0, xpForNextLevel: 340 });
});

it("tahap per level", () => {
  expect([0, 1, 3, 4, 9, 10, 19, 20, 57].map(stageForLevel)).toEqual([
    "egg", "baby", "baby", "teen", "teen", "knight", "knight", "king", "king",
  ]);
  expect(STAGES.map(stageIndex)).toEqual([0, 1, 2, 3, 4]);
});

it("pengali streak", () => {
  expect([0, 2, 3, 6, 7, 13, 14, 40].map(streakMultiplier)).toEqual([1, 1, 1.1, 1.1, 1.25, 1.25, 1.5, 1.5]);
});
