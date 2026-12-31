"use client";

import { useCallback, useEffect, useState } from "react";
import { createToggles, type Toggles } from "@/lib/toggles";

/** Optimistic ticks over `server`, which must keep its identity until fresh data arrives. */
export function useToggles(server: Record<string, boolean>) {
  const [entries, setEntries] = useState<Toggles>({});
  const [toggles] = useState(() => createToggles(setEntries));

  useEffect(() => toggles.settle(server), [toggles, server]);

  const isDone = useCallback((key: string) => entries[key]?.done ?? server[key] ?? false, [entries, server]);
  return { run: toggles.run, isDone };
}
