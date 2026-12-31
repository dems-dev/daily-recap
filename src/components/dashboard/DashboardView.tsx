"use client";

import { useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { formatDistanceToNow } from "date-fns";
import {
  Activity as ActivityIcon,
  BookHeart,
  CheckSquare,
  ListTodo,
  Moon,
  Plus,
  Sparkles,
  Timer,
  Wallet,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { Sparkline } from "@/components/ui/sparkline";
import { FadeIn, Stagger, StaggerItem } from "@/components/ui/motion";
import type { WeekDay } from "@/components/dashboard/WeeklyActivityChart";
import { GreetingCard } from "@/components/dashboard/GreetingCard";
import { OnboardingCard } from "@/components/dashboard/OnboardingCard";
import { RecentMoney, type RecentTransaction } from "@/components/dashboard/RecentMoney";
import { SummaryStrip } from "@/components/dashboard/SummaryStrip";
import { TodayHabits, type TodayHabit } from "@/components/dashboard/TodayHabits";
import { TodayInsights } from "@/components/dashboard/TodayInsights";
import { TodayTasks } from "@/components/dashboard/TodayTasks";
import { Link, useRouter } from "@/i18n/routing";
import { MoodIcon, useDateLocale } from "@/components/common";
import { useCategoryLabel, useMoney } from "@/components/finance/shared";
import { habitKey, useToggleHabit } from "@/components/habits/use-toggle-habit";
import { WeeklyPriorities } from "@/components/plans/WeeklyPriorities";
import { useQuickAdd } from "@/components/quick-add/QuickAddProvider";
import { useTodoToggles } from "@/components/todos/use-toggle-todo";
import { useDataVersion } from "@/hooks/use-json";
import { type Mood } from "@/lib/journal";
import type { TodoDTO } from "@/lib/todos";
import { formatDuration } from "@/lib/sleep";
import type { dayAction, TimeOfDay } from "@/lib/user-clock";
import type { Progress } from "@/lib/xp-server";

type Activity = {
  id: string;
  type: "income" | "expense" | "journal" | "todo" | "habit";
  title: string;
  amount?: number;
  at: string;
};

type DashboardData = {
  today: string;
  currency: string;
  finance: { income: number; expense: number; balance: number; expenseToday: number };
  habits: { total: number; doneToday: number; list: TodayHabit[] };
  mind: { mood: Mood | null; hasReflection: boolean };
  productivity: { todosTotal: number; todosCompleted: number };
  sleep: { duration: number; quality: number } | null;
  focus: { todayMinutes: number };
  streak: number;
  week: (WeekDay & { expense: number; habitsRatio: number; tasks: number; mood: number; sleepMin: number; focusMin: number })[];
  tasks: TodoDTO[];
  recentTransactions: RecentTransaction[];
  recentActivities: Activity[];
};

/** recharts only matters once the cards are on screen, so it loads after first paint. */
const WeeklyActivityChart = dynamic(
  () => import("@/components/dashboard/WeeklyActivityChart").then((m) => m.WeeklyActivityChart),
  { ssr: false, loading: () => <div className="h-56" /> }
);

type Accent = "finance" | "habit" | "task" | "mind" | "sleep" | "focus";

// Full class strings (no interpolation) so Tailwind can detect them at build time.
const ACCENTS: Record<Accent, { bar: string; chip: string; spark: string }> = {
  finance: { bar: "bg-finance", chip: "bg-finance/12 text-finance", spark: "text-finance" },
  habit: { bar: "bg-habit", chip: "bg-habit/12 text-habit", spark: "text-habit" },
  task: { bar: "bg-task", chip: "bg-task/12 text-task", spark: "text-task" },
  mind: { bar: "bg-mind", chip: "bg-mind/12 text-mind", spark: "text-mind" },
  sleep: { bar: "bg-sleep", chip: "bg-sleep/12 text-sleep", spark: "text-sleep" },
  focus: { bar: "bg-focus", chip: "bg-focus/12 text-focus", spark: "text-focus" },
};

function StatCard({
  title,
  icon: Icon,
  href,
  value,
  detail,
  accent,
  trend,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  value: React.ReactNode;
  detail: React.ReactNode;
  accent: Accent;
  trend?: number[];
}) {
  const a = ACCENTS[accent];
  return (
    <StaggerItem className="h-full">
      <Link
        href={href}
        className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Card className="relative h-full gap-0 transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-xl">
          <span
            className={`absolute inset-x-0 top-0 h-1 origin-top transition-transform duration-300 group-hover:scale-y-[2] ${a.bar}`}
            aria-hidden
          />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
            <span
              className={`grid size-9 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 ${a.chip}`}
            >
              <Icon className="size-[18px]" />
            </span>
          </CardHeader>
          <CardContent>
            <div className="font-heading text-2xl font-bold tabular-nums">{value}</div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">{detail}</p>
          </CardContent>
          {trend && trend.some((v) => v > 0) ? (
            <div className={`mt-2 px-1 ${a.spark}`}>
              <Sparkline values={trend} height={34} />
            </div>
          ) : null}
        </Card>
      </Link>
    </StaggerItem>
  );
}

/**
 * The data version each server render was first shown at. The page's data comes with
 * that render, so a change made since, here or on a page the user comes back from,
 * asks for a new one.
 */
const renderedAt = new WeakMap<DashboardData, number>();

export function DashboardView({
  data,
  progress,
  firstName,
  timeOfDay,
  action,
}: {
  data: DashboardData;
  progress: Progress;
  firstName: string;
  /** In the user's timezone, decided on the server like the rest of `data`. */
  timeOfDay: TimeOfDay;
  action: ReturnType<typeof dayAction>;
}) {
  const t = useTranslations("Dashboard");
  const tJournal = useTranslations("Journal");
  const money = useMoney(data.currency);
  const categoryLabel = useCategoryLabel();
  const dateLocale = useDateLocale();
  const { openQuickAdd, openTransaction, openTodo } = useQuickAdd();
  const locale = useLocale();

  const router = useRouter();
  const version = useDataVersion();
  useEffect(() => {
    const seen = renderedAt.get(data);
    renderedAt.set(data, version);
    if (seen !== undefined && seen !== version) router.refresh();
  }, [data, version, router]);

  const tasksOnServer = useMemo(() => Object.fromEntries(data.tasks.map((todo) => [todo.id, todo.isCompleted])), [data]);
  const habitsOnServer = useMemo(
    () => Object.fromEntries(data.habits.list.map((h) => [habitKey(h.id, data.today), h.done])),
    [data]
  );
  const { toggle: toggleTodo, isDone: isTodoDone } = useTodoToggles(tasksOnServer);
  const { toggle: toggleHabit, isDone: isHabitDone } = useToggleHabit(habitsOnServer);
  const tasksDone = data.tasks.filter((todo) => isTodoDone(todo.id)).length;
  const habitsDone = data.habits.list.filter((h) => isHabitDone(h.id, data.today)).length;

  const week = data.week;

  const isNewUser =
    data.habits.total === 0 &&
    data.productivity.todosTotal === 0 &&
    data.finance.income === 0 &&
    data.finance.expense === 0 &&
    !data.mind.mood &&
    data.streak === 0;

  return (
    <div className="space-y-6 md:space-y-8">
      <FadeIn className="space-y-6">
        <GreetingCard
          progress={progress}
          firstName={firstName}
          today={data.today}
          timeOfDay={timeOfDay}
          action={action}
        />
      </FadeIn>

      {isNewUser ? (
        <FadeIn delay={0.05}>
          <OnboardingCard name={firstName} />
        </FadeIn>
      ) : null}

      {/* Quick actions; on mobile the + button has them */}
      <FadeIn delay={0.08} className="-mt-2 hidden flex-wrap gap-2 md:flex">
        <Button className="gap-2 rounded-full" onClick={() => openQuickAdd()}>
          <Zap className="h-4 w-4" /> {t("quickAdd")}
        </Button>
        <Button variant="outline" className="gap-2 rounded-full" onClick={openTransaction}>
          <Wallet className="h-4 w-4" /> {t("addTransaction")}
        </Button>
        <Button variant="outline" className="gap-2 rounded-full" onClick={openTodo}>
          <Plus className="h-4 w-4" /> {t("addTask")}
        </Button>
        <Button
          variant="outline"
          className="gap-2 rounded-full"
          nativeButton={false}
          render={<Link href="/recap" />}
        >
          <Sparkles className="h-4 w-4" /> {t("openRecap")}
        </Button>
      </FadeIn>

      <FadeIn delay={0.05} className="md:hidden">
        <SummaryStrip
          expenseToday={data.finance.expenseToday}
          budget={progress.budget}
          habits={{ done: habitsDone, total: data.habits.total }}
          currency={data.currency}
        />
      </FadeIn>

      {/* Stat cards */}
      <Stagger className="hidden gap-4 md:grid md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          title={t("finance")}
          icon={Wallet}
          href="/finance"
          accent="finance"
          value={<CountUp value={data.finance.balance} format={money} />}
          detail={t("expenseToday", { amount: money(data.finance.expenseToday) })}
          trend={week.map((d) => d.expense)}
        />
        <StatCard
          title={t("habits")}
          icon={ListTodo}
          href="/productivity/habits"
          accent="habit"
          value={`${habitsDone} / ${data.habits.total}`}
          detail={data.habits.total === 0 ? t("noHabits") : t("habitsToday")}
          trend={week.map((d) => Math.round(d.habitsRatio * 100))}
        />
        <StatCard
          title={t("productivity")}
          icon={CheckSquare}
          href="/productivity/todos"
          accent="task"
          value={`${tasksDone} / ${data.productivity.todosTotal}`}
          detail={t("tasksToday")}
          trend={week.map((d) => d.tasks)}
        />
        <StatCard
          title={t("mind")}
          icon={BookHeart}
          href="/mind/journal"
          accent="mind"
          value={
            data.mind.mood ? (
              <span>
                <MoodIcon mood={data.mind.mood} className="mr-2" /> {tJournal(`moods.${data.mind.mood}`)}
              </span>
            ) : (
              t("noLog")
            )
          }
          detail={data.mind.hasReflection ? t("reflectionWritten") : t("noReflection")}
          trend={week.map((d) => d.mood)}
        />
        <StatCard
          title={t("sleep")}
          icon={Moon}
          href="/health/sleep"
          accent="sleep"
          value={data.sleep ? formatDuration(data.sleep.duration, locale) : t("noLog")}
          detail={data.sleep ? t("sleepQuality", { value: data.sleep.quality }) : t("sleepHint")}
          trend={week.map((d) => d.sleepMin)}
        />
        <StatCard
          title={t("focus")}
          icon={Timer}
          href="/productivity/pomodoro"
          accent="focus"
          value={
            data.focus.todayMinutes > 0 ? (
              <CountUp value={data.focus.todayMinutes} format={(n) => `${Math.round(n)}m`} />
            ) : (
              t("noLog")
            )
          }
          detail={data.focus.todayMinutes > 0 ? t("focusToday") : t("noFocus")}
          trend={week.map((d) => d.focusMin)}
        />
      </Stagger>

      <div className="grid gap-6 lg:grid-cols-2 lg:gap-4 [&>*]:grid">
        <FadeIn delay={0.1}>
          <TodayTasks tasks={data.tasks} today={data.today} isDone={isTodoDone} onToggle={toggleTodo} />
        </FadeIn>
        <FadeIn delay={0.14}>
          <TodayHabits
            habits={data.habits.list}
            isDone={(id) => isHabitDone(id, data.today)}
            onToggle={(id, done) => toggleHabit(id, data.today, done)}
          />
        </FadeIn>
      </div>

      {/* The insights leave when there are none; the money card then takes the row. */}
      <div className="grid gap-6 lg:grid-cols-2 lg:gap-4">
        <RecentMoney
          transactions={data.recentTransactions}
          today={data.today}
          currency={data.currency}
          className="lg:only:col-span-2"
        />
        {isNewUser ? null : <TodayInsights currency={data.currency} />}
      </div>

      {/* Weekly activity + priorities */}
      <div className="grid gap-6 lg:grid-cols-3 lg:gap-4">
        <div className="lg:order-last">
          <WeeklyPriorities />
        </div>
        <Card className="h-full lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("weeklyActivity")}</CardTitle>
          </CardHeader>
          <CardContent>
            <WeeklyActivityChart data={week} />
          </CardContent>
        </Card>
      </div>

      <Card className="hidden md:flex">
        <CardHeader>
          <CardTitle>{t("activityFeed")}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentActivities.length === 0 ? (
            <EmptyState icon={ActivityIcon} title={t("noActivity")} description={t("activityHint")} />
          ) : (
            <ul className="space-y-4">
              {data.recentActivities.map((activity) => {
                const isMoney = activity.type === "income" || activity.type === "expense";
                const title = isMoney
                  ? categoryLabel(activity.title)
                  : activity.title || t(`activity.${activity.type}`);
                return (
                  <li key={activity.id} className="flex items-center gap-4">
                    <div className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-sm font-medium leading-none">{title}</p>
                      <p className="text-sm text-muted-foreground">
                        {t(`activity.${activity.type}`)}
                        {isMoney && activity.amount !== undefined && ` · ${money(activity.amount)}`}
                        {" · "}
                        <span suppressHydrationWarning>
                          {formatDistanceToNow(new Date(activity.at), { addSuffix: true, locale: dateLocale })}
                        </span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
