"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ListChecks, Plus } from "lucide-react";
import { RoundCheck, SectionCount, SectionLink, TodaySection } from "@/components/dashboard/TodaySection";
import { useQuickAdd } from "@/components/quick-add/QuickAddProvider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { daysBetween, type DateKey } from "@/lib/date";
import type { TodoDTO } from "@/lib/todos";
import { cn } from "@/lib/utils";

const SHOWN = 3;

/** The first three tasks of today; the count and "more" cover all of them. */
export function TodayTasks({
  tasks,
  today,
  isDone,
  onToggle,
}: {
  tasks: TodoDTO[];
  today: DateKey;
  isDone: (id: string) => boolean;
  onToggle: (todo: TodoDTO, done: boolean) => void;
}) {
  const t = useTranslations("Dashboard");
  const tTodos = useTranslations("Todos");
  const { openTodo } = useQuickAdd();
  const [expanded, setExpanded] = useState(false);
  const hidden = expanded ? 0 : Math.max(0, tasks.length - SHOWN);

  return (
    <TodaySection
      title={t("todayTasks")}
      aside={<SectionCount done={tasks.filter((todo) => isDone(todo.id)).length} total={tasks.length} />}
    >
      {tasks.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={t("noTasks")}
          action={
            <Button variant="outline" className="h-11 gap-1.5 rounded-full px-4" onClick={openTodo}>
              <Plus className="size-4" /> {t("addTask")}
            </Button>
          }
        />
      ) : (
        <ol className="divide-y">
          {tasks.slice(0, tasks.length - hidden).map((todo, i) => {
            const done = isDone(todo.id);
            const late = !done && todo.dueDate ? daysBetween(todo.dueDate, today) : 0;
            return (
              <li key={todo.id} className="flex items-center gap-3 py-1.5">
                <span
                  className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-xs font-bold text-muted-foreground tabular-nums"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[15px] font-medium wrap-anywhere", done && "text-muted-foreground line-through")}>
                    {todo.title}
                  </p>
                  {late > 0 && (
                    <p className="text-xs font-medium text-red-700 dark:text-red-400">{tTodos("overdueBy", { days: late })}</p>
                  )}
                </div>
                <RoundCheck
                  done={done}
                  label={tTodos(done ? "markOpen" : "markDone", { title: todo.title })}
                  onToggle={(next) => onToggle(todo, next)}
                />
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-auto flex items-center justify-between gap-3 pt-2">
        {hidden > 0 ? (
          <Button variant="ghost" className="-my-2 -ml-2 h-11 px-2 text-muted-foreground" onClick={() => setExpanded(true)}>
            {t("moreTasks", { count: hidden })}
          </Button>
        ) : (
          <span />
        )}
        <SectionLink href="/productivity/todos">{t("allTasks")}</SectionLink>
      </div>
    </TodaySection>
  );
}
