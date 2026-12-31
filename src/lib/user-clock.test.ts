import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enUS, id as idLocale } from "date-fns/locale";
import id from "../../messages/id.json";
import { todayKey } from "./date";
import { dayAction, formatFullDate, timeOfDay } from "./user-clock";

const TZ = "Asia/Jakarta";
/** What the clock in Jakarta shows, as an instant. */
const wib = (time: string) => new Date(`2026-12-30T${time}+07:00`);

it.each([
  ["00:00", "night"], ["03:59", "night"],
  ["04:00", "morning"], ["10:59", "morning"],
  ["11:00", "afternoon"], ["14:59", "afternoon"],
  ["15:00", "evening"], ["17:59", "evening"],
  ["18:00", "night"], ["23:59", "night"],
])("pukul %s WIB: %s", (time, expected) => {
  expect(timeOfDay(wib(time), TZ)).toBe(expected);
});

it.each([
  ["00:00", "recapYesterday"], ["10:59", "recapYesterday"],
  ["11:00", null], ["16:59", null],
  ["17:00", "closeDay"], ["23:59", "closeDay"],
])("tombol kartu sapaan pukul %s WIB: %s", (time, expected) => {
  expect(dayAction(wib(time), TZ)).toBe(expected);
});

// The runtime's own zone stands in for the server (UTC) and for browsers elsewhere.
describe.each(["UTC", "Asia/Jakarta", "America/Los_Angeles"])("dengan zona waktu mesin %s", (machine) => {
  beforeEach(() => {
    vi.stubEnv("TZ", machine);
    vi.useFakeTimers({ now: new Date("2026-12-30T17:30:00Z") });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("pukul 00.30 WIB: tanggal WIB dan sapaan Malam", () => {
    expect(formatFullDate(todayKey(TZ), idLocale)).toBe("Kamis, 31 Desember 2026");
    expect(formatFullDate(todayKey(TZ), enUS)).toBe("Thursday, 31 December 2026");
    expect(id.Dashboard[timeOfDay(new Date(), TZ)]).toBe("Malam");
  });
});
