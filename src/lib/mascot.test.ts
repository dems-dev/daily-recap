import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { ANIMALS, isAnimal, mascotSrc } from "./mascot";
import { MOODS } from "./mascot-mood";
import { STAGES } from "./xp-rules";

it("path telur mengabaikan ekspresi", () => expect(mascotSrc("cat", "egg", "sad")).toBe("/mascots/cat/egg.png"));
it("path tahap dan ekspresi", () => expect(mascotSrc("pig", "knight", "happy")).toBe("/mascots/pig/knight-happy.png"));

it("isAnimal hanya menerima empat hewan", () => {
  expect(ANIMALS.every(isAnimal)).toBe(true);
  expect([null, undefined, "", "dog", 1].some(isAnimal)).toBe(false);
});

it("semua 68 file ada di public", () => {
  const files = new Set(
    ANIMALS.flatMap((animal) => STAGES.flatMap((stage) => MOODS.map((mood) => mascotSrc(animal, stage, mood))))
  );
  expect(files.size).toBe(68);
  expect([...files].filter((file) => !fs.existsSync(path.join("public", file)))).toEqual([]);
});
