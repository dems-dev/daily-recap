"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BookHeart, CheckSquare, CircleCheck, ListTodo, Sparkles, Wallet, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCloseWatcher } from "@/hooks/use-close-watcher";
import { useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { useQuickAddInput, type QuickAddViewProps } from "./use-quick-add-input";

/** Keeps focus, and with it the on-screen keyboard, on the input while a button is tapped. */
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

/**
 * Quick add on mobile. Input, preview and save sit at the top, because on iOS the
 * keyboard covers the lower part of the sheet instead of resizing it. It stays open
 * after saving, so several things can be logged in a row.
 */
export default function QuickAddSheet({
  open,
  onOpenChange,
  input,
  onInputChange,
  today,
  currency,
  aiEnabled,
  onAddTransaction,
  onAddTodo,
  onAiText,
}: QuickAddViewProps) {
  const t = useTranslations("QuickAdd");
  const tNav = useTranslations("Navigation");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<{ text: string; failed: boolean } | null>(null);

  const { preview, canSave, busy, save, aiText, pendingHabits } = useQuickAddInput({
    open,
    input,
    onInputChange,
    today,
    currency,
    aiEnabled,
    onSaved: (text) => setResult({ text, failed: false }),
    onFailed: (err) => setResult({ text: err instanceof Error ? err.message : String(err), failed: true }),
  });

  const change = (value: string) => {
    setResult(null);
    onInputChange(value);
  };

  const close = () => {
    setResult(null);
    onOpenChange(false);
  };

  useCloseWatcher(open, close);

  const examples = [
    { label: t("exampleExpense") },
    { label: t("exampleIncome") },
    { label: "todo ...", value: "todo " },
    pendingHabits[0] ? { label: `done ${pendingHabits[0].name}` } : { label: "done ...", value: "done " },
    { label: t("exampleSleep") },
  ];

  const shortcuts: { label: string; icon: LucideIcon; run: () => void }[] = [
    { label: t("shortcutTransaction"), icon: Wallet, run: onAddTransaction },
    { label: t("shortcutTodo"), icon: CheckSquare, run: onAddTodo },
    { label: tNav("habits"), icon: ListTodo, run: () => router.push("/productivity/habits") },
    { label: tNav("journal"), icon: BookHeart, run: () => router.push("/mind/journal") },
  ];

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent initialFocus={inputRef} className="content-start max-md:h-[90dvh]">
        <DialogTitle className="text-lg font-semibold">{t("title")}</DialogTitle>
        <DialogDescription className="sr-only">{t("description")}</DialogDescription>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave) save();
          }}
        >
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => change(e.target.value)}
            placeholder={t("sheetPlaceholder")}
            aria-label={t("title")}
            autoComplete="off"
            autoCapitalize="none"
            enterKeyHint="done"
            className="text-base"
          />
          {/* A fixed minimum height, so the save button does not move while typing. */}
          <div role="status" className="flex min-h-10 items-center text-sm">
            {result?.failed ? (
              <p className="text-destructive">{result.text}</p>
            ) : preview ? (
              <p className={cn("line-clamp-2", !canSave && "text-destructive")}>{preview}</p>
            ) : result ? (
              <p className="flex items-center gap-2 font-medium text-green-700 dark:text-green-400">
                <CircleCheck className="size-5 shrink-0" aria-hidden /> {result.text}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">{t("sheetHint")}</p>
            )}
          </div>
          {/* The handler sits outside the button, and the button stays focusable, because a
              disabled one swallows the event and a quick second tap would close the keyboard. */}
          <div onMouseDown={keepFocus}>
            <Button
              type="submit"
              focusableWhenDisabled
              className="h-11 w-full aria-disabled:pointer-events-none aria-disabled:opacity-50"
              disabled={!canSave || busy}
            >
              {t("save")}
            </Button>
          </div>
          {aiText && (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              onClick={() => {
                close();
                onInputChange("");
                onAiText(aiText);
              }}
            >
              <Sparkles aria-hidden />
              <span className="truncate">{t("logWithAi", { text: aiText })}</span>
            </Button>
          )}
        </form>

        <section aria-labelledby="quick-examples">
          <h3 id="quick-examples" className="mb-2 text-xs font-medium text-muted-foreground">
            {t("examples")}
          </h3>
          <div className="flex flex-wrap gap-2">
            {examples.map(({ label, value = label }) => (
              <button
                key={label}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => {
                  change(value);
                  inputRef.current?.focus();
                }}
                className="min-h-11 max-w-full truncate rounded-full bg-muted px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-4 gap-1 border-t pt-4">
          {shortcuts.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                close();
                s.run();
              }}
              className="flex flex-col items-center gap-1.5 rounded-xl py-1.5 text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
            >
              <span className="flex size-12 items-center justify-center rounded-2xl bg-muted">
                <s.icon className="size-5" aria-hidden />
              </span>
              {s.label}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
