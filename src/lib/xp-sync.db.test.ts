import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { loadEnvConfig } from "@next/env";
import { addDays, dateKeyToDate, dateToKey, dayBoundsInTz, todayKey, type DateKey } from "./date";

// dashboard-server.ts is server-only; the shared streak is compared against it.
vi.mock("server-only", () => ({}));
// Lets the budgets route run for the test user, to compare against the Budgets tab.
const session = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/lib/session", () => ({
  getCurrentUser: async () => ({ id: session.userId, timezone: "Asia/Jakarta", currency: "IDR" }),
}));

// Same guard as workout-records.db.test.ts: only ever the local Postgres.
loadEnvConfig(process.cwd(), true, { info: () => {}, error: () => {} });
const LOCAL_DB = /@(localhost|127\.0\.0\.1):5433\//.test(process.env.DATABASE_URL ?? "");

const TZ = "Asia/Jakarta";

describe.skipIf(!LOCAL_DB)("XpDay sync against local Postgres", () => {
  let prisma: typeof import("./prisma").default;
  let sync: typeof import("./xp-sync");
  let server: typeof import("./xp-server");
  let userId = "";
  let T: DateKey;

  /** The instant at local hour `h` on `day`. */
  const at = (day: DateKey, h: number) => new Date(dayBoundsInTz(day, TZ).start.getTime() + h * 3_600_000);
  const run = (from?: DateKey) => sync.syncXpDays(prisma, userId, TZ, T, { from });
  const xpOn = async (day: DateKey) => {
    const rows = await prisma.xpDay.findMany({ where: { userId, date: dateKeyToDate(day) } });
    return Object.fromEntries(rows.map((row) => [row.area, row.xp]));
  };
  const total = async () => (await prisma.xpDay.aggregate({ where: { userId }, _sum: { xp: true } }))._sum.xp ?? 0;
  const frozenThrough = async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return user.xpFrozenThrough && dateToKey(user.xpFrozenThrough);
  };
  const habit = (createdOn: DateKey, isActive = true) =>
    prisma.habit.create({ data: { userId, name: "h", isActive, createdAt: at(createdOn, 1) } });
  const logHabit = (habitId: string, day: DateKey, options: { completed?: boolean; written?: Date } = {}) => {
    const written = options.written ?? at(day, 0.01);
    return prisma.habitLog.create({
      data: { habitId, date: dateKeyToDate(day), completed: options.completed ?? true, createdAt: written, updatedAt: written },
    });
  };
  const journal = (day: DateKey, written = at(day, 12)) =>
    prisma.journal.create({ data: { userId, content: "x", mood: "good", date: dateKeyToDate(day), createdAt: written } });

  beforeAll(async () => {
    prisma = (await import("./prisma")).default;
    sync = await import("./xp-sync");
    server = await import("./xp-server");
  });

  beforeEach(async () => {
    T = todayKey(TZ);
    const user = await prisma.user.create({
      data: {
        email: `vitest-xp-${Date.now()}-${Math.floor(Math.random() * 1e6)}@local.test`,
        password: "not-a-real-hash",
        timezone: TZ,
        createdAt: at(addDays(T, -20), 1),
      },
    });
    userId = user.id;
    session.userId = user.id;
  });

  afterEach(async () => {
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
    userId = "";
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it("hari terkunci tidak berubah walau catatannya dihapus", async () => {
    const day = addDays(T, -5);
    const h = await habit(day);
    const log = await logHabit(h.id, day, { written: at(day, 12) });
    await run();
    expect(await xpOn(day)).toEqual({ habits: 25 });

    await prisma.habitLog.delete({ where: { id: log.id } });
    await run();
    expect(await xpOn(day)).toEqual({ habits: 25 });
  });

  it("hari terbuka berubah saat centang dihapus", async () => {
    const h = await habit(addDays(T, -5));
    const log = await logHabit(h.id, T);
    await run();
    expect(await xpOn(T)).toEqual({ habits: 25 });

    await prisma.habitLog.delete({ where: { id: log.id } });
    await run();
    expect(await xpOn(T)).toEqual({});
  });

  it("hari terbuka ikut turun saat sebagian centang dihapus", async () => {
    const [a, b] = [await habit(addDays(T, -5)), await habit(addDays(T, -5))];
    await logHabit(a.id, T);
    const log = await logHabit(b.id, T);
    await run();
    expect(await xpOn(T)).toEqual({ habits: 35 });

    await prisma.habitLog.delete({ where: { id: log.id } });
    await run();
    expect(await xpOn(T)).toEqual({ habits: 10 });
  });

  it("HabitLog completed false tidak dapat XP", async () => {
    const h = await habit(addDays(T, -5));
    await logHabit(h.id, T, { completed: false });
    await run();
    expect(await xpOn(T)).toEqual({});
  });

  it("kebiasaan nonaktif yang selesai tidak memancing bonus semua kebiasaan", async () => {
    const [a, , archived] = [await habit(addDays(T, -5)), await habit(addDays(T, -5)), await habit(addDays(T, -5), false)];
    await logHabit(a.id, T);
    await logHabit(archived.id, T);
    await run();
    expect(await xpOn(T)).toEqual({ habits: 20 });
  });

  it("catatan yang dibuat lewat 48 jam tidak dapat XP", async () => {
    const day = addDays(T, -10);
    const h = await habit(day);
    await logHabit(h.id, day, { written: new Date() });
    await run();
    expect(await xpOn(day)).toEqual({});
  });

  it("transaksi dari transaksi berulang tidak dapat XP", async () => {
    const date = dateKeyToDate(T);
    const rule = await prisma.recurringTransaction.create({
      data: { userId, type: "expense", amount: 1000, category: "bills", frequency: "monthly", anchorDate: date, nextDate: date },
    });
    const row = { userId, type: "expense", amount: 1000, category: "bills", date };
    await prisma.finance.create({ data: { ...row, recurringId: rule.id } });
    await run();
    expect(await xpOn(T)).toEqual({});

    await prisma.finance.create({ data: row });
    await run();
    expect(await xpOn(T)).toEqual({ finance: 15 });
  });

  it("todo selesai 23.30 WIB masuk hari yang sama", async () => {
    const day = addDays(T, -1);
    await prisma.todo.create({ data: { userId, title: "t", isCompleted: true, completedAt: new Date(`${day}T16:30:00.000Z`) } });
    await run();
    expect(await xpOn(day)).toEqual({ productivity: 5 });
    expect(await xpOn(T)).toEqual({});
  });

  it("Rekor Pribadi dibandingkan dengan semua hari sebelumnya", async () => {
    const session = (day: DateKey, bestWeight: number) =>
      prisma.workout.create({
        data: {
          userId, name: "Push", type: "strength", date: dateKeyToDate(day), createdAt: at(day, 12),
          exercises: { create: { userId, name: "Bench", canonicalName: "bench", sets: [], order: 0, bestWeight } },
        },
      });
    // The first session is far outside the window that gets loaded.
    await session(addDays(T, -200), 80);
    await session(addDays(T, -8), 70);
    await session(addDays(T, -6), 85);
    await run();
    expect(await xpOn(addDays(T, -8))).toEqual({ health: 10 });
    expect(await xpOn(addDays(T, -6))).toEqual({ health: 25 });
  });

  it("jurnal, tidur, fokus, dan belajar masuk ke areanya", async () => {
    const day = addDays(T, -4);
    const date = dateKeyToDate(day);
    const createdAt = at(day, 12);
    await journal(day);
    await prisma.sleepLog.create({ data: { userId, date, createdAt, bedtime: createdAt, wakeTime: createdAt, duration: 400, quality: 4 } });
    await prisma.pomodoroSession.create({ data: { userId, date, createdAt, category: "work", duration: 25, isCompleted: true } });
    await prisma.pomodoroSession.create({ data: { userId, date, createdAt, category: "work", duration: 25, isCompleted: false } });
    await prisma.tilNote.create({ data: { userId, date, createdAt, content: "x" } });
    await prisma.skill.create({
      data: { userId, name: "s", level: "beginner", sessions: { create: { date, createdAt, duration: 20 } } },
    });
    await run();
    expect(await xpOn(day)).toEqual({ mind: 10, health: 5, productivity: 5, learning: 10 });
  });

  it("sync dua kali menghasilkan total yang sama", async () => {
    for (let n = 0; n < 9; n++) await journal(addDays(T, -n), at(addDays(T, -n), 0.01));
    await run();
    const first = await total();
    expect(first).toBeGreaterThan(90);
    await run();
    expect(await total()).toBe(first);
  });

  it("dua sync paralel tidak gagal dan totalnya sama", async () => {
    for (let n = 0; n < 9; n++) await journal(addDays(T, -n), at(addDays(T, -n), 0.01));
    await Promise.all([run(), run()]);
    const parallel = await total();
    await prisma.xpDay.deleteMany({ where: { userId } });
    await prisma.user.update({ where: { id: userId }, data: { xpFrozenThrough: null } });
    await run();
    expect(parallel).toBe(await total());
    expect(parallel).toBeGreaterThan(90);
  });

  it("rentang 130 hari selesai dan mengunci sampai T-3", async () => {
    const first = addDays(T, -130);
    await journal(first);
    await run(first);
    expect(await xpOn(first)).toEqual({ mind: 10 });
    expect(await frozenThrough()).toBe(addDays(T, -3));
  });

  it("pengguna yang kembali setelah lama absen tetap memakai kunci lama", async () => {
    await prisma.user.update({ where: { id: userId }, data: { xpFrozenThrough: dateKeyToDate(addDays(T, -10)) } });
    await journal(addDays(T, -12));
    await journal(addDays(T, -9));
    await run(addDays(T, -20));
    expect(await xpOn(addDays(T, -12))).toEqual({});
    expect(await xpOn(addDays(T, -9))).toEqual({ mind: 10 });
    expect(await frozenThrough()).toBe(addDays(T, -3));
  });

  it("earliestActivityDay mengambil sumber paling awal", async () => {
    expect(await sync.earliestActivityDay(prisma, userId, TZ)).toBeNull();
    await journal(addDays(T, -30));
    await prisma.todo.create({ data: { userId, title: "t", isCompleted: true, completedAt: at(addDays(T, -40), 23.5) } });
    expect(await sync.earliestActivityDay(prisma, userId, TZ)).toBe(addDays(T, -40));
  });

  it("getProgress pengguna baru: telur, level 0, relaxed", async () => {
    expect(await server.getProgress(userId)).toMatchObject({
      totalXp: 0, level: 0, xpIntoLevel: 0, xpForNextLevel: 40, stage: "egg", mood: "relaxed",
      streak: 0, animal: null, isDemo: false, seenStage: null, activeDays: 0, budget: null,
    });
  });

  it("getProgress menjumlahkan XP per area dan membaca anggaran", async () => {
    const [year, month] = T.split("-").map(Number);
    await prisma.budget.create({ data: { userId, category: "food", amount: 1000, year, month } });
    await prisma.finance.create({ data: { userId, type: "expense", amount: 2000, category: "food", date: dateKeyToDate(T) } });
    await journal(addDays(T, -1));
    const progress = await server.getProgress(userId);
    // Two active days: 10 yesterday, 15 today.
    expect(progress).toMatchObject({ totalXp: 25, activeDays: 2, mood: "sad", budget: { total: 1000, spent: 2000 } });
    expect(progress.areas.map((area) => [area.area, area.xp])).toEqual([
      ["finance", 15], ["habits", 0], ["productivity", 0], ["mind", 10], ["health", 0], ["learning", 0],
    ]);
  });

  it("anggaran dan ekspresi hanya menghitung kategori beranggaran, sama dengan tab Anggaran", async () => {
    const [year, month] = T.split("-").map(Number);
    const date = dateKeyToDate(T);
    await prisma.budget.createMany({
      data: [
        { userId, category: "food", amount: 1000, year, month },
        { userId, category: "transport", amount: 500, year, month },
        // Another month's budget does not make its category count this month.
        { userId, category: "shopping", amount: 9000, year: year - 1, month },
      ],
    });
    const rule = await prisma.recurringTransaction.create({
      data: { userId, type: "expense", amount: 4, category: "transport", frequency: "yearly", anchorDate: date, nextDate: dateKeyToDate(addDays(T, 365)) },
    });
    await prisma.finance.createMany({
      data: [
        { userId, type: "expense", amount: 10, category: "food", date },
        { userId, type: "expense", amount: 4, category: "transport", date, recurringId: rule.id },
        { userId, type: "income", amount: 700, category: "food", date },
        // Rent and shopping have no budget; counting them would make the mascot sad.
        { userId, type: "expense", amount: 5000, category: "bills", date },
        { userId, type: "expense", amount: 800, category: "shopping", date },
      ],
    });

    const { GET } = await import("@/app/api/finance/budgets/route");
    const response = await GET(new Request("http://localhost/api/finance/budgets"));
    const tab: { budgets: { amount: number; spent: number }[] } = await response.json();
    const progress = await server.getProgress(userId);

    expect(progress.budget).toEqual({ total: 1500, spent: 14 });
    // The same sums BudgetTab shows as its total.
    expect(progress.budget).toEqual({
      total: tab.budgets.reduce((sum, budget) => sum + budget.amount, 0),
      spent: tab.budgets.reduce((sum, budget) => sum + budget.spent, 0),
    });
    expect(progress.mood).toBe("happy");
  });

  it("streak yang ditampilkan sama dengan Dashboard, pengali tetap ketat", async () => {
    // 30 days logged too late to earn XP: they carry the shown streak, not the multiplier.
    for (let n = 1; n <= 30; n++) await journal(addDays(T, -n), new Date());
    await journal(T, new Date());
    const { buildDashboard } = await import("./dashboard-server");
    const dashboard = await buildDashboard({ id: userId, email: "x@local.test", name: null, timezone: TZ, currency: "IDR", locale: "id", weekStartDay: "monday" });
    const progress = await server.getProgress(userId);
    expect(dashboard.streak).toBe(31);
    expect(progress.streak).toBe(dashboard.streak);
    // Only T, T-1 and T-2 are within 48 hours: streaks 1, 2 and 3 -> 10 + 10 + 11.
    expect(progress.totalXp).toBe(31);
  });
});
