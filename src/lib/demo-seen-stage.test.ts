import { afterEach, expect, it, vi } from "vitest";
import { readDemoSeenStage, writeDemoSeenStage } from "./demo-seen-stage";

afterEach(() => vi.unstubAllGlobals());

const stubStorage = (initial: Record<string, string> = {}) => {
  const items = new Map(Object.entries(initial));
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
  return items;
};

it("belum ada yang dilihat di kunjungan baru, lalu diingat", () => {
  stubStorage();
  expect(readDemoSeenStage()).toBe(-1);
  writeDemoSeenStage(4);
  expect(readDemoSeenStage()).toBe(4);
});

it("isi yang rusak dianggap belum dilihat", () => {
  const items = stubStorage();
  writeDemoSeenStage(4);
  for (const key of items.keys()) items.set(key, "x");
  expect(readDemoSeenStage()).toBe(-1);
});

it("storage yang diblokir browser tidak melempar error", () => {
  const blocked = () => {
    throw new DOMException("denied", "SecurityError");
  };
  vi.stubGlobal("sessionStorage", { getItem: blocked, setItem: blocked });
  expect(readDemoSeenStage()).toBe(-1);
  expect(() => writeDemoSeenStage(4)).not.toThrow();
});
