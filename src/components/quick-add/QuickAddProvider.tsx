"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useMe } from "@/hooks/use-me";
import { useInvalidate } from "@/hooks/use-json";

/**
 * Only the context and the Ctrl+K listener load eagerly - this provider sits in
 * the dashboard layout, so it runs on every route. The palette (cmdk), the
 * mobile sheet and the three dialogs (react-hook-form + zod + date picker) are pulled in the first
 * time they are opened; before that they cost nothing.
 */
const CommandPalette = dynamic(() => import("./CommandPalette"), { ssr: false });
const QuickAddSheet = dynamic(() => import("./QuickAddSheet"), { ssr: false });
const TransactionDialog = dynamic(
  () => import("@/components/finance/TransactionDialog").then((m) => m.TransactionDialog),
  { ssr: false }
);
const TodoDialog = dynamic(
  () => import("@/components/todos/TodoDialog").then((m) => m.TodoDialog),
  { ssr: false }
);
const AiLogDialog = dynamic(
  () => import("@/components/ai/AiLogDialog").then((m) => m.AiLogDialog),
  { ssr: false }
);

type QuickAddContextValue = {
  /** Open quick add: a bottom sheet on mobile, the palette from md up. */
  openQuickAdd: () => void;
  openTransaction: () => void;
  openTodo: () => void;
  /** Let AI turn free text into entries (review dialog). */
  openAiLog: (text: string) => void;
};

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function useQuickAdd() {
  const ctx = useContext(QuickAddContext);
  if (!ctx) throw new Error("useQuickAdd must be used inside <QuickAddProvider>");
  return ctx;
}

export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const invalidate = useInvalidate();

  const [view, setView] = useState<"palette" | "sheet" | null>(null);
  const [input, setInput] = useState("");
  const [transactionOpen, setTransactionOpen] = useState(false);
  const [todoOpen, setTodoOpen] = useState(false);
  const [aiText, setAiText] = useState<string | null>(null);

  // Once something has been opened we keep it mounted, so closing still animates.
  const [paletteUsed, setPaletteUsed] = useState(false);
  const [sheetUsed, setSheetUsed] = useState(false);
  const [transactionUsed, setTransactionUsed] = useState(false);
  const [todoUsed, setTodoUsed] = useState(false);
  const [aiUsed, setAiUsed] = useState(false);

  const { data: me } = useMe(view !== null || transactionOpen || todoOpen);
  const today = me?.today ?? null;

  const openQuickAdd = useCallback(() => {
    // Same breakpoint as the bottom nav. Read on tap, so nothing re-renders on resize.
    const desktop = window.matchMedia("(min-width: 768px)").matches;
    setInput("");
    (desktop ? setPaletteUsed : setSheetUsed)(true);
    setView(desktop ? "palette" : "sheet");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteUsed(true);
        setView((v) => (v === "palette" ? null : "palette"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo<QuickAddContextValue>(
    () => ({
      openQuickAdd,
      openTransaction: () => {
        setTransactionUsed(true);
        setTransactionOpen(true);
      },
      openTodo: () => {
        setTodoUsed(true);
        setTodoOpen(true);
      },
      openAiLog: (text: string) => {
        setAiUsed(true);
        setAiText(text);
      },
    }),
    [openQuickAdd]
  );

  const viewProps = {
    onOpenChange: (open: boolean) => {
      if (!open) setView(null);
    },
    input,
    onInputChange: setInput,
    today,
    currency: me?.currency,
    aiEnabled: !!me?.aiEnabled,
    onAddTransaction: value.openTransaction,
    onAddTodo: value.openTodo,
    onAiText: value.openAiLog,
  };

  return (
    <QuickAddContext.Provider value={value}>
      {children}

      {paletteUsed && <CommandPalette {...viewProps} open={view === "palette"} />}
      {sheetUsed && <QuickAddSheet {...viewProps} open={view === "sheet"} />}

      {transactionUsed && (
        <TransactionDialog
          open={transactionOpen}
          onOpenChange={setTransactionOpen}
          defaultDate={today ?? ""}
          onSaved={invalidate}
        />
      )}
      {todoUsed && <TodoDialog open={todoOpen} onOpenChange={setTodoOpen} />}
      {aiUsed && <AiLogDialog text={aiText} onOpenChange={(o) => !o && setAiText(null)} />}
    </QuickAddContext.Provider>
  );
}
