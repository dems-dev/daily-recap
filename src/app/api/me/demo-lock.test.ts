import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_EMAIL } from "@/lib/demo";

const state = vi.hoisted(() => ({ email: "" }));
const db = vi.hoisted(() => ({ findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() }));
vi.mock("@/lib/session", () => ({
  getCurrentUser: async () => ({ id: "u1", email: state.email, timezone: "Asia/Jakarta" }),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ default: { user: db } }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ ok: true }) }));

const { POST: changePassword } = await import("./password/route");
const { DELETE: deleteAccount } = await import("./route");

const request = (method: string, body: unknown) =>
  new Request("http://localhost/api/me", { method, body: JSON.stringify(body) });
const change = () => changePassword(request("POST", { currentPassword: "old-password", newPassword: "new-password" }));
const remove = () => deleteAccount(request("DELETE", { password: "old-password" }));

beforeEach(async () => {
  vi.clearAllMocks();
  db.findUnique.mockResolvedValue({ password: await bcrypt.hash("old-password", 4) });
});

describe("akun demo", () => {
  beforeEach(() => void (state.email = DEMO_EMAIL));

  it.each([["ganti password", change], ["hapus akun", remove]])("%s ditolak 403 walau passwordnya benar", async (_, call) => {
    const res = await call();
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "demoAccount" });
    expect(db.update).not.toHaveBeenCalled();
    expect(db.delete).not.toHaveBeenCalled();
  });
});

describe("pengguna biasa", () => {
  beforeEach(() => void (state.email = "someone@example.com"));

  it("tetap bisa ganti password dan hapus akun", async () => {
    expect((await change()).status).toBe(200);
    expect(db.update).toHaveBeenCalledOnce();
    expect((await remove()).status).toBe(204);
    expect(db.delete).toHaveBeenCalledOnce();
  });
});
