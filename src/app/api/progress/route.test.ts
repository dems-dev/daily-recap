import { beforeEach, expect, it, vi } from "vitest";
import { DEMO_EMAIL } from "@/lib/demo";
import { PATCH } from "./route";

const state = vi.hoisted(() => ({ email: "" }));
const update = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({
  getCurrentUser: async () => ({ id: "u1", email: state.email, timezone: "Asia/Jakarta" }),
}));
vi.mock("@/lib/prisma", () => ({ default: { user: { update } } }));
vi.mock("@/lib/recurring-server", () => ({ materializeRecurring: async () => 0 }));
vi.mock("@/lib/xp-server", () => ({ getProgress: async () => ({}) }));

const patch = (body: unknown) =>
  PATCH(new Request("http://localhost/api/progress", { method: "PATCH", body: JSON.stringify(body) }));
const written = () => update.mock.calls.map(([args]) => JSON.parse(JSON.stringify(args.data)));

beforeEach(() => update.mockClear());

it("akun demo: seenStage tidak pernah masuk database, hewan tetap tersimpan", async () => {
  state.email = DEMO_EMAIL;
  expect((await patch({ seenStage: 4 })).status).toBe(200);
  expect((await patch({ animal: "pig", seenStage: 4 })).status).toBe(200);
  expect(written()).toEqual([{}, { mascotAnimal: "pig" }]);
});

it("pengguna biasa: seenStage tersimpan", async () => {
  state.email = "someone@example.com";
  await patch({ seenStage: 2 });
  expect(written()).toEqual([{ mascotSeenStage: 2 }]);
});
