"use client";

import { useTranslations } from "next-intl";
import { Flame, ListTodo, Plus } from "lucide-react";
import { RoundCheck, SectionCount, SectionLink, TodaySection } from "@/components/dashboard/TodaySection";
import { HabitIcon } from "@/components/habits/HabitIcon";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export type TodayHabit = { id: string; name: string; icon: string | null; done: boolean; streak: number };

/** Today's habits with one progress segment each. */
export function TodayHabits({
  habits,
  isDone,
  onToggle,
}: {
  habits: TodayHabit[];
  isDone: (id: string) => boolean;
  onToggle: (id: string, done: boolean) => void;
}) {
  const t = useTranslations("Dashboard");
  const tHabits = useTranslations("Habits");
  const tTodos = useTranslations("Todos");
  const doneCount = habits.filter((h) => isDone(h.id)).length;

  return (
    <TodaySection title={t("todayHabits")} aside={<SectionCount done={doneCount} total={habits.length} />}>
      {habits.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title={t("noHabits")}
          action={
            <Button
              variant="outline"
              className="h-11 gap-1.5 rounded-full px-4"
              nativeButton={false}
              render={<Link href="/productivity/habits" />}
            >
              <Plus className="size-4" /> {tHabits("addHabit")}
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-2 flex gap-1" aria-hidden>
            {habits.map((h, i) => (
              <span
                key={h.id}
                className={cn("h-1.5 flex-1 rounded-full transition-colors", i < doneCount ? "bg-finance" : "bg-muted")}
              />
            ))}
          </div>
          <ul className="divide-y">
            {habits.map((h) => {
              const done = isDone(h.id);
              return (
                <li key={h.id} className="flex items-center gap-3 py-1.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-habit/12 text-habit">
                    <HabitIcon icon={h.icon} className="size-5" />
                  </span>
                  <p className="min-w-0 flex-1 text-[15px] font-medium wrap-anywhere">{h.name}</p>
                  {h.streak > 0 && (
                    <span className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums">
                      <Flame className="size-4 text-habit" aria-hidden />
                      <span aria-hidden>{h.streak}</span>
                      <span className="sr-only">{tHabits("streak", { count: h.streak })}</span>
                    </span>
                  )}
                  <RoundCheck
                    done={done}
                    label={tTodos(done ? "markOpen" : "markDone", { title: h.name })}
                    onToggle={(next) => onToggle(h.id, next)}
                  />
                </li>
              );
            })}
          </ul>
          <div className="mt-auto flex justify-end pt-2">
            <SectionLink href="/productivity/habits">{t("allHabits")}</SectionLink>
          </div>
        </>
      )}
    </TodaySection>
  );
}
