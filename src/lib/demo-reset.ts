import type { Prisma, PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import {
  DEFAULT_TIMEZONE,
  addDays,
  dateKeyToDate,
  monthKeyOf,
  parseMonthKey,
  type DateKey,
} from '@/lib/date'
import { DEMO_PASSWORD } from '@/lib/demo'
import { DEMO_BUDGETS, DEMO_DAYS, DEMO_HABITS, TIL_NOTES, at, buildDemoDays, createRandom } from '@/lib/demo-data'
import { addDemoExercises } from '@/lib/demo-exercises'
import { periodRange } from '@/lib/recap'
import { levelProgress, stageForLevel } from '@/lib/xp-rules'
import { syncXpDays } from '@/lib/xp-sync'

/** Every setting a visitor can change, at its starting value. */
const PROFILE = {
  name: 'Demo User',
  avatar: null,
  locale: 'id',
  currency: 'IDR',
  timezone: DEFAULT_TIMEZONE,
  weekStartDay: 'monday',
  theme: 'system',
  reminderEnabled: false,
  reminderHour: 20,
  lastReminderAt: null,
  aiEnabled: true,
  mascotAnimal: 'cat',
  mascotSeenStage: null,
  // Frozen days would otherwise outlive the data they came from.
  xpFrozenThrough: null,
}

/**
 * Puts the account at `email` back to a fresh demo: 90 days of data up to
 * `today`, the known password and default settings. Creates it when missing.
 * One transaction, so a failure leaves the account as it was.
 */
export async function resetDemo(db: PrismaClient, { email, today }: { email: string; today: DateKey }) {
  // Hashed first: it is slow on purpose, and would only keep the transaction open.
  const account = { ...PROFILE, password: await bcrypt.hash(DEMO_PASSWORD, 10) }
  return db.$transaction(
    async (tx) => {
      const { id } = await tx.user.upsert({
        where: { email },
        update: account,
        create: { email, ...account },
        select: { id: true },
      })
      await clear(tx, id)
      await fill(tx, id, today)

      await syncXpDays(tx, id, DEFAULT_TIMEZONE, today, { from: addDays(today, 1 - DEMO_DAYS) })
      const { _sum } = await tx.xpDay.aggregate({ where: { userId: id }, _sum: { xp: true } })
      const totalXp = _sum.xp ?? 0
      const { level } = levelProgress(totalXp)
      return { totalXp, level, stage: stageForLevel(level) }
    },
    // Below the cron route's maxDuration, so a slow run rolls back by itself.
    { maxWait: 10_000, timeout: 45_000 }
  )
}

/** Habit logs, exercises, milestones and skill sessions go with their parents. */
async function clear(tx: Prisma.TransactionClient, userId: string) {
  const where = { where: { userId } }
  await tx.finance.deleteMany(where)
  await tx.recurringTransaction.deleteMany(where)
  await tx.budget.deleteMany(where)
  await tx.savingsGoal.deleteMany(where)
  await tx.workout.deleteMany(where)
  await tx.todo.deleteMany(where)
  await tx.habit.deleteMany(where)
  await tx.journal.deleteMany(where)
  await tx.sleepLog.deleteMany(where)
  await tx.weeklyPriority.deleteMany(where)
  await tx.wishlistItem.deleteMany(where)
  await tx.waterLog.deleteMany(where)
  await tx.meal.deleteMany(where)
  await tx.bodyMetric.deleteMany(where)
  await tx.meditationLog.deleteMany(where)
  await tx.pomodoroSession.deleteMany(where)
  await tx.skill.deleteMany(where)
  await tx.book.deleteMany(where)
  await tx.tilNote.deleteMany(where)
  await tx.goal.deleteMany(where)
  await tx.xpDay.deleteMany(where)
  await tx.pushSubscription.deleteMany(where)
}

async function fill(tx: Prisma.TransactionClient, userId: string, today: DateKey) {
  const random = createRandom()
  const { rand, chance, pick, sample } = random
  const start = addDays(today, 1 - DEMO_DAYS)

  // Habits, created on the first day.
  const habitIds: string[] = []
  for (const { name, icon } of DEMO_HABITS) {
    const habit = await tx.habit.create({ data: { userId, name, icon, createdAt: at(start, 8) } })
    habitIds.push(habit.id)
  }

  // Rent as a recurring rule (materialized the first time finance data is read).
  const rentAnchor = `${monthKeyOf(start)}-02`
  await tx.recurringTransaction.create({
    data: {
      userId, type: 'expense', amount: 2_500_000, category: 'bills', description: 'Sewa kos',
      frequency: 'monthly', anchorDate: dateKeyToDate(rentAnchor), nextDate: dateKeyToDate(rentAnchor),
    },
  })
  await tx.recurringTransaction.create({
    data: {
      userId, type: 'expense', amount: 186_000, category: 'bills', description: 'Internet rumah',
      frequency: 'monthly', anchorDate: dateKeyToDate(`${monthKeyOf(start)}-10`), nextDate: dateKeyToDate(`${monthKeyOf(start)}-10`),
    },
  })

  const days = buildDemoDays(userId, today, random)
  await tx.finance.createMany({ data: days.finances })
  await tx.habitLog.createMany({ data: days.habitLogs.map(({ habit, ...log }) => ({ habitId: habitIds[habit], ...log })) })
  await tx.todo.createMany({ data: days.todos })
  await tx.journal.createMany({ data: days.journals })
  await tx.sleepLog.createMany({ data: days.sleeps })

  // Weekly priorities: past weeks mostly done, this week in progress.
  const PRIORITY_POOL = [
    'Selesaikan laporan bulanan', 'Olahraga 3x', 'Rapikan keuangan', 'Kirim proposal klien', 'Belajar Next.js 1 jam/hari',
    'Telepon orang tua', 'Baca 1 buku', 'Beres-beres kamar', 'Siapkan presentasi', 'Tidur sebelum jam 23',
  ]
  const priorities: Prisma.WeeklyPriorityCreateManyInput[] = []
  for (let d = periodRange('week', start, 'monday').start; d <= today; d = addDays(d, 7)) {
    const week = periodRange('week', d, 'monday')
    const isCurrent = week.start <= today && today <= week.end
    for (const [i, title] of sample(PRIORITY_POOL, 3).entries()) {
      const isDone = isCurrent ? i === 0 : chance(0.7)
      priorities.push({
        userId, weekStart: dateKeyToDate(week.start), title, order: i,
        isDone, doneAt: isDone ? at(addDays(week.start, 2 + i), 18) : null, createdAt: at(addDays(week.start, -1), 20),
      })
    }
  }
  await tx.weeklyPriority.createMany({ data: priorities })

  // Wishlist: a couple still waiting, several skipped (money saved), one bought.
  const wish = (name: string, price: number, category: string, addedDaysAgo: number, wait: number, status: string, note?: string) => ({
    userId, name, price, category, note: note ?? null, status,
    addedOn: dateKeyToDate(addDays(today, -addedDaysAgo)),
    waitUntil: dateKeyToDate(addDays(today, wait - addedDaysAgo)),
    decidedOn: status === 'waiting' ? null : dateKeyToDate(addDays(today, wait - addedDaysAgo)),
  })
  await tx.wishlistItem.createMany({
    data: [
      wish('Sepatu lari', 850_000, 'shopping', 3, 7, 'waiting', 'Sepatu lama sudah tipis'),
      wish('Keyboard mekanik', 1_250_000, 'shopping', 8, 7, 'waiting', 'Lebih nyaman untuk kerja'),
      wish('Jaket denim', 450_000, 'shopping', 30, 7, 'skipped'),
      wish('Langganan streaming tambahan', 120_000, 'entertainment', 45, 7, 'skipped'),
      wish('Headphone baru', 1_800_000, 'shopping', 60, 14, 'skipped', 'Yang lama masih bagus'),
      wish('Buku desain', 320_000, 'education', 20, 7, 'bought'),
    ],
  })

  const { year, month } = parseMonthKey(monthKeyOf(today))
  await tx.budget.createMany({ data: DEMO_BUDGETS.map((budget) => ({ userId, ...budget, month, year })) })

  await tx.savingsGoal.createMany({
    data: [
      { userId, name: 'Dana darurat', targetAmount: 30_000_000, currentAmount: 12_750_000, deadline: dateKeyToDate(`${year + 1}-06-30`) },
      { userId, name: 'Laptop baru', targetAmount: 18_000_000, currentAmount: 4_200_000, deadline: dateKeyToDate(`${year}-12-31`) },
    ],
  })

  // Extended modules
  await tx.waterLog.createMany({ data: days.waters })
  await tx.meal.createMany({ data: days.meals })
  await tx.pomodoroSession.createMany({ data: days.pomodoros })
  await tx.workout.createMany({ data: days.workouts })
  await tx.meditationLog.createMany({ data: days.meditations })
  await tx.bodyMetric.createMany({ data: days.bodyMetrics })

  // Exercises for the strength sessions, so Rekor Pribadi has history to show.
  await addDemoExercises(tx, userId)

  // Skills + practice sessions
  const skillDefs = [
    { name: 'Bahasa Inggris', category: 'Bahasa', level: 'intermediate', sessions: 16 },
    { name: 'React & Next.js', category: 'Programming', level: 'intermediate', sessions: 22 },
    { name: 'Gitar', category: 'Musik', level: 'beginner', sessions: 9 },
  ]
  for (const s of skillDefs) {
    const skill = await tx.skill.create({ data: { userId, name: s.name, category: s.category, level: s.level, createdAt: at(start, 9) } })
    const sess: Prisma.SkillSessionCreateManyInput[] = []
    for (let i = 0; i < s.sessions; i++) {
      const d = addDays(today, -Math.floor(rand() * DEMO_DAYS))
      sess.push({ skillId: skill.id, duration: pick([20, 30, 45, 60]), notes: null, date: dateKeyToDate(d), createdAt: at(d, 20), updatedAt: at(d, 20) })
    }
    await tx.skillSession.createMany({ data: sess })
  }

  // Books
  const bookDate = (daysAgo: number) => dateKeyToDate(addDays(today, -daysAgo))
  await tx.book.createMany({
    data: [
      { userId, title: 'Atomic Habits', author: 'James Clear', status: 'finished', totalPages: 320, currentPage: 320, rating: 5, review: 'Kebiasaan kecil 1% tiap hari berdampak besar. Praktis dan mudah diterapkan.', startDate: bookDate(80), finishDate: bookDate(55) },
      { userId, title: 'Deep Work', author: 'Cal Newport', status: 'finished', totalPages: 280, currentPage: 280, rating: 4, review: 'Fokus tanpa gangguan adalah keunggulan di era distraksi.', startDate: bookDate(50), finishDate: bookDate(28) },
      { userId, title: 'The Pragmatic Programmer', author: 'Hunt & Thomas', status: 'reading', totalPages: 352, currentPage: 150, startDate: bookDate(20) },
      { userId, title: 'Sapiens', author: 'Yuval Noah Harari', status: 'reading', totalPages: 498, currentPage: 210, startDate: bookDate(14) },
      { userId, title: 'Clean Code', author: 'Robert C. Martin', status: 'want-to-read', totalPages: 464, currentPage: 0 },
    ],
  })

  // TIL notes
  await tx.tilNote.createMany({
    data: TIL_NOTES.map((n, i) => {
      const d = addDays(today, -(i * 6 + 2))
      return { userId, content: n.content, tags: JSON.stringify(n.tags), source: n.source ?? null, date: dateKeyToDate(d), createdAt: at(d, 21), updatedAt: at(d, 21) }
    }),
  })

  // Goals + milestones
  const goalDefs: { title: string; description: string; category: string; type: string; target: number; milestones: [string, boolean][] }[] = [
    { title: 'Lari 10K tanpa berhenti', description: 'Latihan lari rutin 3x seminggu menuju 10K.', category: 'health', type: 'short-term', target: 45, milestones: [['Lari 3K', true], ['Lari 5K', true], ['Lari 8K', false], ['Lari 10K', false]] },
    { title: 'Kuasai Next.js 16', description: 'Bangun satu proyek nyata dengan App Router.', category: 'learning', type: 'short-term', target: 25, milestones: [['Selesai dokumentasi dasar', true], ['Bangun fitur auth', true], ['Deploy ke produksi', false]] },
    { title: 'Dana darurat 6 bulan', description: 'Kumpulkan dana darurat setara 6x pengeluaran.', category: 'finance', type: 'long-term', target: 200, milestones: [['Capai 1 bulan', true], ['Capai 3 bulan', false], ['Capai 6 bulan', false]] },
  ]
  for (const g of goalDefs) {
    const goal = await tx.goal.create({
      data: { userId, title: g.title, description: g.description, category: g.category, type: g.type, targetDate: dateKeyToDate(addDays(today, g.target)), createdAt: at(addDays(today, -30), 9) },
    })
    await tx.milestone.createMany({
      data: g.milestones.map(([title, done], i) => ({ goalId: goal.id, title, isCompleted: done, completedAt: done ? at(addDays(today, -20 + i * 3), 18) : null, order: i })),
    })
  }
}
