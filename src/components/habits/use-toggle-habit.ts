"use client";

import { useCallback } from "react";
import { useFailureToast } from "@/components/common";
import { sendJson, useInvalidate } from "@/hooks/use-json";
import { useToggles } from "@/hooks/use-toggles";

/** The key of one habit on one day. */
export const habitKey = (habitId: string, date: string) => `${habitId}|${date}`;

/**
 * Toggle a habit for a day. `isDone` answers with the tick the user just made
 * until the server's data has it. `server` is what that data says, by habitKey;
 * memoize it on the data.
 */
export function useToggleHabit(server: Record<string, boolean>) {
  const invalidate = useInvalidate();
  const onFail = useFailureToast();
  const { run, isDone } = useToggles(server);

  const toggle = useCallback(
    async (habitId: string, date: string, completed: boolean) => {
      try {
        await run(habitKey(habitId, date), completed, () =>
          sendJson(`/api/habits/${habitId}/logs`, "PUT", { date, completed })
        );
        invalidate();
      } catch (err) {
        onFail(err);
      }
    },
    [run, invalidate, onFail]
  );

  return {
    toggle,
    isDone: useCallback((habitId: string, date: string) => isDone(habitKey(habitId, date)), [isDone]),
  };
}
