import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DEFAULT_TIMEZONE, todayKey } from "@/lib/date";
import { DEMO_EMAIL } from "@/lib/demo";
import { GET as reminders } from "../reminders/route";
import { GET as resetCron } from "./route";

const resetDemo = vi.hoisted(() => vi.fn());
vi.mock("@/lib/demo-reset", () => ({ resetDemo }));
vi.mock("@/lib/prisma", () => ({ default: {} }));
vi.mock("@/lib/push", () => ({ pushConfigured: () => false, sendPushToUser: vi.fn() }));

const call = (route: (req: Request) => Promise<Response>, authorization?: string) =>
  route(new Request("http://localhost/api/cron", { headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "s3cret");
  resetDemo.mockReset().mockResolvedValue({ totalXp: 1, level: 0, stage: "egg" });
});
afterEach(() => vi.unstubAllEnvs());

it.each([["demo", resetCron], ["reminders", reminders]])("cron %s menolak tanpa secret yang benar", async (_, route) => {
  expect((await call(route)).status).toBe(401);
  expect((await call(route, "Bearer wrong!")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "");
  expect((await call(route, "Bearer ")).status).toBe(401);
  expect(resetDemo).not.toHaveBeenCalled();
});

it("mereset hanya akun demo, untuk hari ini di zona waktunya", async () => {
  const res = await call(resetCron, "Bearer s3cret");
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ totalXp: 1 });
  expect(resetDemo).toHaveBeenCalledExactlyOnceWith({}, { email: DEMO_EMAIL, today: todayKey(DEFAULT_TIMEZONE) });
});

it("reset yang gagal dilaporkan 500", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  resetDemo.mockRejectedValue(new Error("boom"));
  expect((await call(resetCron, "Bearer s3cret")).status).toBe(500);
});
