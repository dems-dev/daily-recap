"use client";

import { useSyncExternalStore } from "react";
import { useDateLocale } from "@/components/common";
import { todayKey, type DateKey } from "@/lib/date";
import { formatFullDate } from "@/lib/user-clock";

/** The layout stays mounted while the user navigates, so the date has to notice midnight itself. */
function everyMinute(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  return () => clearInterval(timer);
}

/** Today in the user's timezone. `today` is the server's answer, used until hydration is done. */
export function TodayDate({ today, timeZone }: { today: DateKey; timeZone: string }) {
  const dateLocale = useDateLocale();
  const day = useSyncExternalStore(everyMinute, () => todayKey(timeZone), () => today);
  return formatFullDate(day, dateLocale);
}
