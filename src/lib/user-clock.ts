import { format, type Locale } from "date-fns";
import { dateKeyToLocalDate, type DateKey } from "@/lib/date";
import { localHour } from "@/lib/reminders";

/** Keys under Dashboard in the messages. */
export type TimeOfDay = "morning" | "afternoon" | "evening" | "night";

/** Which greeting fits `now` in the user's timezone. */
export function timeOfDay(now: Date, timeZone: string): TimeOfDay {
  const hour = localHour(now, timeZone);
  if (hour < 4 || hour >= 18) return "night";
  if (hour < 11) return "morning";
  return hour < 15 ? "afternoon" : "evening";
}

/**
 * What the greeting card offers at this hour. The date has already changed after
 * midnight, so closing the day then would open the wrong one.
 */
export function dayAction(now: Date, timeZone: string): "recapYesterday" | "closeDay" | null {
  const hour = localHour(now, timeZone);
  if (hour < 11) return "recapYesterday";
  return hour >= 17 ? "closeDay" : null;
}

/** "Rabu, 30 Desember 2026". Takes a date key, so the machine's own timezone does not matter. */
export function formatFullDate(day: DateKey, locale: Locale) {
  return format(dateKeyToLocalDate(day), "EEEE, d MMMM yyyy", { locale });
}
