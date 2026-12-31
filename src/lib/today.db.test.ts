import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { loadEnvConfig } from "@next/env";
import { addDays, dateKeyToDate, dayBoundsInTz, todayKey, type DateKey } from "./date";
import type { CurrentUser } from "./session";

vi.mock("server-only", () => ({}));
// Lets the habits route run for the test user, to compare against the Habits page.
const session = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/lib/session", () => ({ getCurrentUser: async () => session.user }));

// Same guard as xp-sync.db.test.ts: only ever the local Postgres.
loadEnvConfig(process.cwd(), true, { info: () => {}, error: () => {} });
const LOCAL_DB = /@(localhost|127\.0\.0\.1):5433\//.test(process.env.DATABASE_URL ?? "");

const TZ = "Asia/Jakarta";

describe.skipIf(!LOCAL_DB)("Hari ini against local Postgres", () => {
  let prisma: typeof import("./prisma").default;
  let buildDashboard: typeof import("./dashboard-server").buildDashboard;
  let buildRecap: typeof import("./recap-server").buildRecap;
  let user: CurrentUser;
  let today: DateKey;

  beforeAll(async () => {
    prisma = (await import("./prisma")).default;
    ({ buildDashboard } = await import("./dashboard-server"));
    ({ buildRecap } = await import("./recap-server"));
  });

  beforeEach(async () => {
    today = todayKey(TZ);
    const { id, email } = await prisma.user.create({
      data: {
        email: `vitest-today-${Date.now()}-${Math.floor(Math.random() * 1e6)}@local.test`,
        password: "not-a-real-hash",
        timezone: TZ,
      },
    });
    user = { id, email, name: null, timezone: TZ, currency: "IDR", locale: "id", weekStartDay: "monday" };
    session.user = user;
  });

  afterEach(() => prisma.user.deleteMany({ where: { id: user.id } }));
  afterAll(() => prisma.$disconnect());

  const recapTodos = async (date: DateKey) => {
    const recap = await buildRecap(user, "day", date, today);
    if (recap.period !== "day") throw new Error("expected a day recap");
    return recap.todos;
  };

  it("tugas hari ini sama di Hari ini dan Rapor harian: 3 dari 6", async () => {
    const doneAt = dayBoundsInTz(today, TZ).start;
    const due = (days: number) => dateKeyToDate(addDays(today, days));
    await prisma.todo.createMany({
      data: [
        ...["selesai 1", "selesai 2", "selesai 3"].map((title) => ({ title, isCompleted: true, completedAt: doneAt })),
        { title: "terlambat", dueDate: due(-1) },
        { title: "hari ini", dueDate: due(0) },
        { title: "tanpa tanggal" },
        { title: "besok", dueDate: due(1) },
      ].map((todo) => ({ ...todo, userId: user.id })),
    });

    const { productivity, tasks } = await buildDashboard(user);
    expect(productivity).toEqual({ todosTotal: 6, todosCompleted: 3 });
    expect(tasks.map((t) => t.title).sort()).toEqual(
      ["hari ini", "selesai 1", "selesai 2", "selesai 3", "tanpa tanggal", "terlambat"]
    );

    const recap = await recapTodos(today);
    expect(recap.completed).toHaveLength(3);
    expect(recap.open.map((t) => t.title).sort()).toEqual(["hari ini", "tanpa tanggal", "terlambat"]);

    // Other days keep their own rule: only what was due that very day.
    expect(await recapTodos(addDays(today, -1))).toMatchObject({ completed: [], open: [{ title: "terlambat" }] });
    expect(await recapTodos(addDays(today, 1))).toMatchObject({ completed: [], open: [{ title: "besok" }] });
  });

  it("streak dan centang kebiasaan sama dengan halaman Kebiasaan", async () => {
    // Longer than the 180-day window of the overall streak, with today still open.
    const runs = { panjang: [1, 200], "hari ini": [0, 4], putus: [2, 5], kosong: [0, 0] };
    for (const [name, [from, length]] of Object.entries(runs)) {
      const days = Array.from({ length }, (_, i) => dateKeyToDate(addDays(today, -from - i)));
      await prisma.habit.create({
        data: { userId: user.id, name, logs: { create: days.map((date) => ({ date, completed: true })) } },
      });
    }

    const { GET } = await import("@/app/api/habits/route");
    const page = await (await GET(new Request("http://localhost/api/habits"))).json();
    const { habits } = await buildDashboard(user);

    expect(habits.list.map(({ name, streak, done }) => ({ name, streak, done }))).toEqual(
      page.habits.map((h: { name: string; currentStreak: number; days: Record<string, boolean> }) => ({
        name: h.name,
        streak: h.currentStreak,
        done: h.days[today],
      }))
    );
    expect(Object.fromEntries(habits.list.map((h) => [h.name, h.streak]))).toEqual({
      panjang: 200, "hari ini": 4, putus: 0, kosong: 0,
    });
    expect(habits).toMatchObject({ total: 4, doneToday: 1 });
  });
});
