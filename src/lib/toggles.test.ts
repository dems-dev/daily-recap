import { describe, expect, it } from "vitest";
import { createToggles, type Toggles } from "./toggles";

/** A save the test finishes by hand. */
function deferred() {
  let resolve!: () => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<void>((res, rej) => ((resolve = res), (reject = rej)));
  return { save: () => promise, resolve, reject };
}

function setup(server: Record<string, boolean>) {
  let shown: Toggles = {};
  const toggles = createToggles((next) => (shown = next));
  return { toggles, done: (key: string) => shown[key]?.done ?? server[key], entries: () => shown };
}

describe("createToggles", () => {
  it("langsung berubah, dan bertahan sampai data baru tiba", async () => {
    const { toggles, done, entries } = setup({ a: false });
    const request = deferred();
    const run = toggles.run("a", true, request.save);
    expect(done("a")).toBe(true);

    request.resolve();
    await run;
    expect(done("a")).toBe(true);

    toggles.settle({ a: true });
    expect(entries()).toEqual({});
  });

  it("gagal tersimpan: kembali ke keadaan semula dan galatnya diteruskan", async () => {
    const { toggles, done } = setup({ a: false, b: true });
    const failure = Promise.reject(new Error("offline"));
    await expect(toggles.run("a", true, () => failure)).rejects.toThrow("offline");
    expect(done("a")).toBe(false);

    await expect(toggles.run("b", false, () => Promise.reject(new Error("offline")))).rejects.toThrow();
    expect(done("b")).toBe(true);
  });

  it("dua centang cepat pada item berbeda tidak saling menimpa", async () => {
    const { toggles, done } = setup({ a: false, b: false });
    const [a, b] = [deferred(), deferred()];
    const runA = toggles.run("a", true, a.save);
    const runB = toggles.run("b", true, b.save);
    expect([done("a"), done("b")]).toEqual([true, true]);

    // The data fetched for `a` was read before `b` was saved.
    a.resolve();
    await runA;
    toggles.settle({ a: true, b: false });
    expect(done("b")).toBe(true);

    b.resolve();
    await runB;
    toggles.settle({ a: true, b: false });
    expect(done("b")).toBe(true);
  });

  it("satu gagal, yang lain tetap tercentang", async () => {
    const { toggles, done } = setup({ a: false, b: false });
    const [a, b] = [deferred(), deferred()];
    const runA = toggles.run("a", true, a.save);
    const runB = toggles.run("b", true, b.save);
    a.reject(new Error("offline"));
    await expect(runA).rejects.toThrow("offline");
    expect([done("a"), done("b")]).toEqual([false, true]);
    b.resolve();
    await runB;
    expect(done("b")).toBe(true);
  });

  it("centang lalu batal pada item yang sama dikirim berurutan", async () => {
    const { toggles, done } = setup({ a: false });
    const sent: boolean[] = [];
    const first = deferred();
    const on = toggles.run("a", true, () => (sent.push(true), first.save()));
    const off = toggles.run("a", false, async () => void sent.push(false));
    await Promise.resolve();
    expect(sent).toEqual([true]);
    expect(done("a")).toBe(false);

    first.resolve();
    await Promise.all([on, off]);
    expect(sent).toEqual([true, false]);
    expect(done("a")).toBe(false);
  });
});
