import bcrypt from "bcryptjs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadEnvConfig } from "@next/env";
import type { PrismaClient } from "@prisma/client";
import { DEFAULT_TIMEZONE, todayKey } from "./date";
import { DEMO_PASSWORD } from "./demo";

// Same guard as xp-sync.db.test.ts: only ever the local Postgres.
loadEnvConfig(process.cwd(), true, { info: () => {}, error: () => {} });
const LOCAL_DB = /@(localhost|127\.0\.0\.1):5433\//.test(process.env.DATABASE_URL ?? "");

describe.skipIf(!LOCAL_DB)("resetDemo against local Postgres", { timeout: 60_000 }, () => {
  let prisma: PrismaClient;
  let resetDemo: typeof import("./demo-reset").resetDemo;
  // Never the demo account itself.
  let email = "";
  let bystander = "";
  const today = todayKey(DEFAULT_TIMEZONE);

  const reset = (to = email, db = prisma) => resetDemo(db, { email: to, today });

  /** The account with everything it owns. */
  const everything = (of: string) =>
    prisma.user.findUniqueOrThrow({
      where: { email: of },
      include: {
        finances: { orderBy: { id: "asc" } },
        budgets: { orderBy: { id: "asc" } },
        savingsGoals: { orderBy: { id: "asc" } },
        workouts: { orderBy: { id: "asc" }, include: { exercises: { orderBy: { id: "asc" } } } },
        meals: { orderBy: { id: "asc" } },
        sleepLogs: { orderBy: { id: "asc" } },
        waterLogs: { orderBy: { id: "asc" } },
        bodyMetrics: { orderBy: { id: "asc" } },
        journals: { orderBy: { id: "asc" } },
        meditationLogs: { orderBy: { id: "asc" } },
        todos: { orderBy: { id: "asc" } },
        habits: { orderBy: { id: "asc" }, include: { logs: { orderBy: { id: "asc" } } } },
        goals: { orderBy: { id: "asc" }, include: { milestones: { orderBy: { id: "asc" } } } },
        pomodoroSessions: { orderBy: { id: "asc" } },
        books: { orderBy: { id: "asc" } },
        skills: { orderBy: { id: "asc" }, include: { sessions: { orderBy: { id: "asc" } } } },
        tilNotes: { orderBy: { id: "asc" } },
        recurringTransactions: { orderBy: { id: "asc" } },
        pushSubscriptions: { orderBy: { id: "asc" } },
        weeklyPriorities: { orderBy: { id: "asc" } },
        wishlistItems: { orderBy: { id: "asc" } },
        xpDays: { orderBy: { id: "asc" } },
      },
    });

  /** The same, without what differs between two identical resets: ids, write times and the hash. */
  const content = async (of: string) => {
    const strip = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(strip).map((row) => JSON.stringify(row)).sort();
      if (value === null || typeof value !== "object" || value instanceof Date) return value;
      return Object.fromEntries(
        Object.entries(value)
          .filter(([key]) => !/^(id|.+Id|createdAt|updatedAt|password)$/.test(key))
          .map(([key, inner]) => [key, strip(inner)])
      );
    };
    return strip(await everything(of));
  };

  /** What a careless visitor could leave behind. */
  const vandalise = async () => {
    const user = await prisma.user.update({
      where: { email },
      data: {
        name: "Hacked", password: await bcrypt.hash("changed-password", 4), avatar: "x.png", locale: "en",
        currency: "USD", timezone: "America/New_York", weekStartDay: "sunday", theme: "dark",
        reminderEnabled: true, reminderHour: 9, lastReminderAt: new Date(), aiEnabled: false,
        mascotAnimal: "pig", mascotSeenStage: 4,
      },
    });
    await prisma.finance.deleteMany({ where: { userId: user.id, category: "food" } });
    await prisma.journal.updateMany({ where: { userId: user.id }, data: { content: "spam" } });
    await prisma.todo.create({ data: { userId: user.id, title: "spam" } });
    await prisma.pushSubscription.create({ data: { userId: user.id, endpoint: `https://push.test/${email}`, p256dh: "k", auth: "a" } });
  };

  beforeAll(async () => {
    prisma = (await import("./prisma")).default;
    ({ resetDemo } = await import("./demo-reset"));
  });

  beforeEach(() => {
    const tag = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    email = `vitest-demo-${tag}@local.test`;
    bystander = `vitest-other-${tag}@local.test`;
  });

  afterEach(async () => {
    await prisma.user.deleteMany({ where: { email: { in: [email, bystander] } } });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it("dua kali reset di hari yang sama memberi data yang sama, dan semua ulah pengunjung hilang", async () => {
    const first = await reset();
    const before = await content(email);
    await vandalise();
    const second = await reset();

    expect(second).toEqual(first);
    expect(await content(email)).toEqual(before);
    const user = await everything(email);
    expect(user).toMatchObject({
      name: "Demo User", avatar: null, locale: "id", currency: "IDR", timezone: DEFAULT_TIMEZONE,
      weekStartDay: "monday", theme: "system", reminderEnabled: false, reminderHour: 20, lastReminderAt: null,
      aiEnabled: true, mascotAnimal: "cat", mascotSeenStage: null, pushSubscriptions: [],
    });
    expect(await bcrypt.compare(DEMO_PASSWORD, user.password)).toBe(true);
    expect(user.finances.length).toBeGreaterThan(100);
    const weeks = Map.groupBy(user.weeklyPriorities, (row) => row.weekStart.getTime());
    for (const rows of weeks.values()) expect(new Set(rows.map((row) => row.title)).size).toBe(3);
    expect(first.totalXp).toBe(user.xpDays.reduce((sum, row) => sum + row.xp, 0));
  });

  it("data pengguna lain tidak berubah", async () => {
    await reset(bystander);
    await reset();
    const before = await everything(bystander);
    await vandalise();
    await reset();
    expect(await everything(bystander)).toEqual(before);
  });

  it("akun yang terhapus dibuat ulang", async () => {
    await reset();
    const before = await content(email);
    await prisma.user.delete({ where: { email } });
    await reset();
    expect(await content(email)).toEqual(before);
    expect(await bcrypt.compare(DEMO_PASSWORD, (await everything(email)).password)).toBe(true);
  });

  it("kegagalan di tengah membatalkan semuanya", async () => {
    await reset();
    await vandalise();
    const before = await everything(email);
    // Fails at the last step, after every delete and nearly every insert.
    const failing = prisma.$extends({
      query: { xpDay: { createMany: async () => Promise.reject(new Error("boom")) } },
    }) as unknown as PrismaClient;

    await expect(reset(email, failing)).rejects.toThrow("boom");
    expect(await everything(email)).toEqual(before);
  });
});
