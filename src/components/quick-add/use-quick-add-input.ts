"use client";

import { useRef, useState } from "react";
import type { HabitsResponse } from "@/components/habits/habit-types";
import { useInvalidate, useJson } from "@/hooks/use-json";
import { matchHabit, parseQuickAdd, type QuickAdd } from "@/lib/quick-add";
import { useQuickAddActions } from "./use-quick-add-actions";

/** What QuickAddProvider hands to both the Ctrl+K palette and the mobile sheet. */
export type QuickAddViewProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  input: string;
  onInputChange: React.Dispatch<React.SetStateAction<string>>;
  today: string | null;
  currency: string | undefined;
  aiEnabled: boolean;
  onAddTransaction: () => void;
  onAddTodo: () => void;
  onAiText: (text: string) => void;
};

/** Everything the palette and the sheet share: they only differ in how they look and report the result. */
export function useQuickAddInput({
  open,
  input,
  onInputChange,
  today,
  currency,
  aiEnabled,
  onSaved,
  onFailed,
}: Pick<QuickAddViewProps, "open" | "input" | "onInputChange" | "today" | "currency" | "aiEnabled"> & {
  onSaved: (message: string) => void;
  onFailed: (error: unknown) => void;
}) {
  const invalidate = useInvalidate();
  const { data } = useJson<HabitsResponse>(open ? "/api/habits" : null);
  const habits = data?.habits ?? [];
  const { describe, execute } = useQuickAddActions({ today, habits, currency });

  const [busy, setBusy] = useState(false);
  // State only changes on the next render, too late to stop the second of two quick taps.
  const saving = useRef(false);

  const parsed = today ? parseQuickAdd(input, today) : null;
  const canSave = parsed !== null && (parsed.kind !== "habit" || matchHabit(habits, parsed.query) !== null);

  /** Saves the typed command, or `command` when given. Does nothing without one, or while a save is running. */
  const save = async (command: QuickAdd | null = parsed) => {
    if (!command || saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      const message = await execute(command);
      // Keep whatever was typed while this was saving.
      onInputChange((now) => (now === input ? "" : now));
      invalidate();
      onSaved(message);
    } catch (err) {
      onFailed(err);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return {
    preview: parsed && describe(parsed),
    canSave,
    busy,
    save,
    /** Free text the parser does not know, long enough to hand to AI. */
    aiText: aiEnabled && !parsed && input.trim().length >= 3 ? input.trim() : null,
    pendingHabits: habits.filter((h) => today && !h.days[today]),
  };
}
