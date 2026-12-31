/**
 * What the demo account's ~90 days look like. Pure, so the budgets can be
 * tested for any date without a database; demo-reset.ts writes the rows.
 *
 * Deterministic (seeded PRNG), with patterns built in on purpose so the
 * analytics have something to find: mood follows how many habits were kept,
 * low-mood days bring impulse spending, Saturdays are shopping days and
 * Tuesdays are the most productive; short nights lower the next day's mood and
 * output.
 */
import type { Prisma } from '@prisma/client'
import { DEFAULT_TIMEZONE, addDays, dateKeyToDate, dayBoundsInTz, type DateKey } from '@/lib/date'
import { sleepWindow } from '@/lib/sleep'

export const DEMO_DAYS = 90
const tz = DEFAULT_TIMEZONE

// Looking up a day's start takes ~0.5 ms, and one reset asks for the same 90 days thousands of times.
const dayStarts = new Map<DateKey, number>()

/** A real instant at local hour `h` on calendar day `key`. */
export function at(key: DateKey, h: number) {
  let start = dayStarts.get(key)
  if (start === undefined) dayStarts.set(key, (start = dayBoundsInTz(key, tz).start.getTime()))
  return new Date(start + h * 3_600_000)
}

/**
 * When a row of day `key` was logged. The nightly reset starts at 03:00, so
 * today's hours are squeezed into 00:00-03:00: same order, never in the future.
 */
const loggedAt = (key: DateKey, h: number, today: DateKey) => at(key, key === today ? h / 8 : h)

const roundTo = (x: number, step: number) => Math.round(x / step) * step

/** mulberry32, a small PRNG. Every call starts over, so every reset draws the same numbers. */
export function createRandom() {
  let seed = 20260925
  const rand = () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    rand,
    chance: (p: number) => rand() < p,
    between: (min: number, max: number) => min + rand() * (max - min),
    pick: <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)],
    /** `n` different items. */
    sample: <T>(xs: readonly T[], n: number) => {
      const rest = [...xs]
      return Array.from({ length: Math.min(n, rest.length) }, () => rest.splice(Math.floor(rand() * rest.length), 1)[0])
    },
  }
}
export type Random = ReturnType<typeof createRandom>

/** This month's budgets, high enough that the generated spending never goes over their total. */
export const DEMO_BUDGETS = [
  { category: 'food', amount: 4_000_000 },
  { category: 'shopping', amount: 3_000_000 },
  { category: 'entertainment', amount: 1_000_000 },
  { category: 'transport', amount: 600_000 },
] as const

const MOODS = ['terrible', 'bad', 'okay', 'good', 'great'] as const

// ---- Extended demo pools (so every page has rich examples) ----
// [name, calories, protein(g), carbs(g), fat(g)]
const BREAKFASTS: [string, number, number, number, number][] = [
  ['Nasi uduk + telur', 450, 14, 60, 16], ['Bubur ayam', 380, 16, 55, 9],
  ['Roti bakar + kopi', 320, 9, 42, 12], ['Oatmeal + pisang', 300, 10, 52, 6],
  ['Lontong sayur', 420, 11, 58, 15],
]
const LUNCHES: [string, number, number, number, number][] = [
  ['Ayam bakar + nasi', 620, 45, 70, 18], ['Nasi padang', 780, 32, 85, 34],
  ['Gado-gado', 480, 18, 48, 24], ['Soto ayam + nasi', 520, 28, 62, 16],
  ['Mie ayam bakso', 560, 24, 72, 18],
]
const DINNERS: [string, number, number, number, number][] = [
  ['Pecel lele + nasi', 650, 38, 66, 26], ['Capcay + nasi', 430, 20, 55, 14],
  ['Sate ayam + lontong', 590, 36, 58, 22], ['Ikan goreng + sayur', 480, 34, 40, 18],
  ['Tumis brokoli + ayam', 410, 40, 28, 15],
]
const SNACKS: [string, number, number, number, number][] = [
  ['Kopi susu', 180, 4, 22, 8], ['Pisang goreng', 220, 3, 34, 9],
  ['Yogurt + granola', 190, 8, 26, 6], ['Buah potong', 110, 2, 26, 1],
]
const FOCUS_LABELS = ['Kerjakan laporan', 'Belajar Next.js', 'Review kode', 'Desain UI', 'Tulis artikel', 'Riset fitur', 'Balas email', 'Perbaiki bug']
const POMO_CATS = ['work', 'work', 'study', 'side-project', 'creative'] as const
const WORKOUT_NAMES = ['Morning Run', 'Push Day', 'Leg Day', 'Pull Day', 'Bersepeda', 'Renang', 'HIIT', 'Yoga flow', 'Jalan santai']
const WORKOUT_TYPES = ['cardio', 'strength', 'strength', 'cardio', 'sports', 'flexibility'] as const
const MED_TYPES = ['guided', 'breathing', 'silent', 'body-scan', 'yoga'] as const
export const TIL_NOTES: { content: string; tags: string[]; source?: string }[] = [
  { content: 'useMemo hanya menghitung ulang saat dependensinya berubah — pakai untuk kalkulasi mahal, bukan semuanya.', tags: ['react', 'performa'] },
  { content: 'Di PostgreSQL, index parsial bisa mempercepat query untuk subset baris yang sering diakses.', tags: ['database', 'sql'] },
  { content: 'CSS gap bekerja di flexbox, bukan cuma grid. Tidak perlu margin lagi untuk jarak antar item.', tags: ['css'] },
  { content: 'Teknik Pomodoro: 25 menit fokus, 5 menit istirahat. Setelah 4 siklus, istirahat panjang 15-30 menit.', tags: ['produktivitas'] },
  { content: 'Protein ~1.6–2.0 g/kg berat badan membantu menjaga massa otot saat defisit kalori.', tags: ['kesehatan', 'nutrisi'] },
  { content: 'Git: `git restore --staged <file>` untuk unstage tanpa kehilangan perubahan.', tags: ['git'] },
  { content: 'Tidur 7–9 jam meningkatkan konsolidasi memori dan mood keesokan harinya.', tags: ['kesehatan', 'tidur'] },
  { content: 'Next.js App Router: Server Components default; tambahkan "use client" hanya saat butuh interaktivitas.', tags: ['nextjs', 'react'], source: 'https://nextjs.org/docs' },
  { content: 'Aturan 50/30/20 untuk budget: 50% kebutuhan, 30% keinginan, 20% tabungan.', tags: ['keuangan'] },
  { content: 'Latihan beban progresif: naikkan beban/repetisi sedikit tiap minggu untuk terus berkembang.', tags: ['kesehatan', 'olahraga'] },
  { content: 'Bahasa Inggris: "a lot" selalu dua kata. "alot" bukan kata yang benar.', tags: ['bahasa', 'inggris'] },
  { content: 'Debounce input pencarian ~300ms untuk mengurangi request yang tidak perlu.', tags: ['react', 'performa'] },
]

export const DEMO_HABITS = [
  { name: 'Minum 8 gelas air', icon: '💧', p: 0.85 },
  { name: 'Olahraga 30 menit', icon: '🏃', p: 0.5 },
  { name: 'Baca buku 20 halaman', icon: '📚', p: 0.6 },
  { name: 'Meditasi', icon: '🧘', p: 0.45 },
]

const TODO_TITLES = [
  'Balas email klien', 'Review pull request', 'Siapkan slide meeting', 'Bayar tagihan listrik', 'Beli sayur',
  'Telepon ibu', 'Update laporan mingguan', 'Rapikan meja kerja', 'Belajar Next.js', 'Servis motor',
  'Kirim invoice', 'Cuci baju', 'Jadwalkan dokter gigi', 'Perpanjang SIM', 'Riset liburan akhir tahun',
  'Tulis blog post', 'Beli kado ulang tahun', 'Backup laptop', 'Bersihkan kulkas', 'Rencanakan menu minggu depan',
]

const REFLECTIONS: Record<(typeof MOODS)[number], string[]> = {
  great: [
    'Hari yang sangat produktif. Semua tugas penting selesai dan masih sempat olahraga sore.',
    'Senang sekali hari ini — presentasi berjalan lancar dan dapat masukan positif.',
    'Pagi lari, siang fokus kerja, malam ngobrol lama dengan keluarga. Hari yang lengkap.',
  ],
  good: [
    'Hari yang cukup baik. Kerjaan lancar walau ada sedikit revisi.',
    'Berhasil menjaga kebiasaan pagi. Energi terasa lebih stabil.',
    'Makan siang bareng teman lama, jadi semangat lagi.',
  ],
  okay: [
    'Biasa saja. Banyak meeting, sedikit waktu untuk kerja fokus.',
    'Agak lelah, tapi tugas utama tetap selesai.',
    'Hari yang datar. Besok mau mulai lebih pagi.',
  ],
  bad: [
    'Kurang tidur dan jadi mudah terdistraksi. Sempat belanja online yang sebenarnya tidak perlu.',
    'Deadline menumpuk, rasanya kewalahan. Perlu atur prioritas lebih baik.',
    'Hari yang berat. Lupa minum air dan tidak sempat olahraga.',
  ],
  terrible: [
    'Hari yang buruk. Semua terasa berantakan, akhirnya pesan makanan mahal untuk menghibur diri.',
    'Capek sekali secara mental. Besok harus lebih pelan-pelan.',
  ],
}

const GRATITUDE = [
  'Kopi pagi', 'Keluarga sehat', 'Cuaca cerah', 'Teman yang suportif', 'Bisa olahraga', 'Makan enak',
  'Kerjaan selesai tepat waktu', 'Tidur nyenyak', 'Obrolan hangat dengan pasangan', 'Buku bagus',
]

/** Everything logged per day, from DEMO_DAYS ago up to `today`, plus the open tasks. */
export function buildDemoDays(userId: string, today: DateKey, { rand, chance, between, pick }: Random) {
  const start = addDays(today, -(DEMO_DAYS - 1))
  const finances: Prisma.FinanceCreateManyInput[] = []
  /** `habit` is an index into DEMO_HABITS; the rows get their ids on insert. */
  const habitLogs: { habit: number; date: Date; completed: boolean; createdAt: Date; updatedAt: Date }[] = []
  const todos: Prisma.TodoCreateManyInput[] = []
  const journals: Prisma.JournalCreateManyInput[] = []
  const sleeps: Prisma.SleepLogCreateManyInput[] = []
  const waters: Prisma.WaterLogCreateManyInput[] = []
  const meals: Prisma.MealCreateManyInput[] = []
  const pomodoros: Prisma.PomodoroSessionCreateManyInput[] = []
  const workouts: Prisma.WorkoutCreateManyInput[] = []
  const meditations: Prisma.MeditationLogCreateManyInput[] = []
  const bodyMetrics: Prisma.BodyMetricCreateManyInput[] = []
  let dayIdx = 0
  const hhmm = (minutes: number) => {
    const m = ((Math.round(minutes) % 1440) + 1440) % 1440
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  }

  for (let day = start; day <= today; day = addDays(day, 1)) {
    const date = dateKeyToDate(day)
    const weekday = date.getUTCDay()
    const isWeekend = weekday === 0 || weekday === 6
    const isToday = day === today

    // Sleep (the night that ended this morning): ~6h50 on average, longer on weekends, some short nights.
    const shortNight = chance(0.2)
    const sleepMinutes = Math.round(
      shortNight ? between(290, 355) : between(370, 470) + (isWeekend ? 35 : 0)
    )
    if (chance(0.9)) {
      const bedMinute = 23 * 60 + between(-50, shortNight ? 90 : 40)
      const win = sleepWindow(day, hhmm(bedMinute), hhmm(bedMinute + sleepMinutes), tz)
      sleeps.push({
        userId, date, bedtime: win.bedtime, wakeTime: win.wakeTime, duration: win.duration,
        quality: Math.max(1, Math.min(5, Math.round((sleepMinutes - 240) / 60 + between(-0.8, 0.8)))),
        createdAt: win.wakeTime, updatedAt: win.wakeTime,
      })
    }
    const sleepEffect = sleepMinutes >= 420 ? 0.5 : sleepMinutes < 360 ? -0.8 : 0

    // Habits (today: only the morning ones so far)
    let kept = 0
    for (const [index, h] of DEMO_HABITS.entries()) {
      const p = h.name.startsWith('Olahraga') && isWeekend ? h.p + 0.2 : h.p
      if ((!isToday || h.icon === '💧') && chance(p)) {
        kept++
        const loggedTime = loggedAt(day, 20, today)
        habitLogs.push({ habit: index, date, completed: true, createdAt: loggedTime, updatedAt: loggedTime })
      }
    }
    const habitScore = kept / DEMO_HABITS.length

    // Mood follows habits, with noise and a small weekend lift.
    const moodScore = Math.max(1, Math.min(5, Math.round(1.6 + 3 * habitScore + sleepEffect + between(-0.9, 0.9) + (isWeekend ? 0.4 : 0))))
    const mood = MOODS[moodScore - 1]

    // Money (today: nothing after 13:00, so no dinner at noon)
    const tx = (type: 'income' | 'expense', amount: number, category: string, description: string, hour: number) => {
      if (isToday && hour > 13) return
      const loggedTime = loggedAt(day, hour, today)
      finances.push({ userId, type, amount, category, description, date, createdAt: loggedTime, updatedAt: loggedTime })
    }

    if (day.endsWith('-01')) tx('income', 12_500_000, 'salary', 'Gaji bulanan', 9)
    if (day.endsWith('-15') && chance(0.7)) tx('income', roundTo(between(1_000_000, 3_500_000), 50_000), 'freelance', 'Proyek desain web', 16)
    tx('expense', roundTo(between(25_000, 60_000), 1_000), 'food', pick(['Makan siang', 'Nasi padang', 'Bakso', 'Makan siang kantor']), 12)
    if (chance(0.55)) tx('expense', roundTo(between(18_000, 35_000), 1_000), 'food', pick(['Kopi susu', 'Kopi', 'Es kopi']), 10)
    if (chance(0.6)) tx('expense', roundTo(between(30_000, 90_000), 1_000), 'food', 'Makan malam', 19)
    if (!isWeekend && chance(0.7)) tx('expense', roundTo(between(15_000, 45_000), 1_000), 'transport', pick(['Gojek ke kantor', 'Bensin', 'KRL']), 8)
    if (weekday === 6) tx('expense', roundTo(between(250_000, 650_000), 5_000), 'shopping', pick(['Belanja bulanan', 'Belanja baju', 'Supermarket']), 14)
    if (weekday === 0 && chance(0.5)) tx('expense', roundTo(between(60_000, 180_000), 5_000), 'entertainment', pick(['Nonton bioskop', 'Karaoke', 'Main game']), 17)
    if (moodScore <= 2 && chance(0.7)) tx('expense', roundTo(between(150_000, 450_000), 5_000), pick(['shopping', 'food', 'entertainment']), pick(['Belanja online', 'Pesan makanan', 'Beli game']), 21)
    if (chance(0.06)) tx('expense', roundTo(between(50_000, 250_000), 5_000), 'health', pick(['Obat', 'Vitamin', 'Dokter']), 11)

    // Tasks: Tuesdays are the productive day.
    const done = Math.max(0, Math.round((weekday === 2 ? between(4, 7) : between(0.5, 3.5)) * (isWeekend ? 0.5 : 1) * (sleepMinutes < 360 ? 0.55 : 1)))
    for (let i = 0; i < done; i++) {
      const hour = 9 + i * 2
      if (isToday && hour > 13) break
      const completedAt = loggedAt(day, hour, today)
      todos.push({
        userId, title: pick(TODO_TITLES), priority: pick(['high', 'medium', 'low', null]),
        category: pick(['work', 'work', 'personal', 'errands']), isCompleted: true,
        completedAt, dueDate: chance(0.5) ? date : null, createdAt: at(addDays(day, -1), 18), updatedAt: completedAt,
      })
    }

    // Journal on ~80% of past days; today is left empty so the recap prompt shows.
    if (!isToday && chance(0.82)) {
      journals.push({
        userId, date, mood,
        content: pick(REFLECTIONS[mood]),
        gratitude: JSON.stringify(Array.from({ length: 1 + Math.floor(rand() * 3) }, () => pick(GRATITUDE)).filter((g, i, a) => a.indexOf(g) === i)),
        tags: JSON.stringify(isWeekend ? ['akhir-pekan'] : ['kerja']),
        createdAt: at(day, 21), updatedAt: at(day, 21),
      })
    }

    // Water
    waters.push({ userId, date, glasses: isToday ? Math.round(between(1, 4)) : Math.round(between(4, 8)), target: 8, createdAt: at(day, 21), updatedAt: at(day, 21) })

    // Meals
    const addMeal = (type: string, m: [string, number, number, number, number], hour: number) =>
      meals.push({ userId, date, type, name: m[0], calories: m[1], protein: m[2], carbs: m[3], fat: m[4], createdAt: at(day, hour), updatedAt: at(day, hour) })
    if (chance(0.9)) addMeal('breakfast', pick(BREAKFASTS), 7)
    if (!isToday || chance(0.5)) addMeal('lunch', pick(LUNCHES), 12)
    if (!isToday) addMeal('dinner', pick(DINNERS), 19)
    if (chance(0.4)) addMeal('snack', pick(SNACKS), 16)

    // Pomodoro focus sessions on weekdays
    if (!isWeekend) {
      const n = Math.max(0, Math.round((sleepMinutes < 360 ? between(1, 3) : between(2, 5)) * (weekday === 2 ? 1.3 : 1)))
      for (let i = 0; i < n; i++) {
        const hour = 9 + i * 2
        if (isToday && hour > 13) break
        pomodoros.push({ userId, date, category: pick(POMO_CATS), label: pick(FOCUS_LABELS), duration: 25, isCompleted: true, createdAt: at(day, hour), updatedAt: at(day, hour) })
      }
    }

    // Workout ~3x/week
    if (!isToday && chance(isWeekend ? 0.55 : 0.3)) {
      workouts.push({ userId, date, name: pick(WORKOUT_NAMES), type: pick(WORKOUT_TYPES), duration: Math.round(between(30, 75)), notes: null, createdAt: at(day, isWeekend ? 8 : 18), updatedAt: at(day, 18) })
    }

    // Meditation ~40%
    if (!isToday && chance(0.4)) {
      meditations.push({ userId, date, type: pick(MED_TYPES), duration: pick([5, 10, 15, 20]), notes: null, createdAt: at(day, 6), updatedAt: at(day, 6) })
    }

    // Body metrics weekly (weight trending down over the period), plus today.
    if (dayIdx % 7 === 0 || isToday) {
      const prog = dayIdx / DEMO_DAYS
      bodyMetrics.push({
        userId, date,
        weight: roundTo(82 - prog * 5 + between(-0.4, 0.4), 0.1),
        bodyFat: roundTo(21 - prog * 3 + between(-0.4, 0.4), 0.1),
        height: 178, notes: null,
        createdAt: at(day, 7), updatedAt: at(day, 7),
      })
    }
    dayIdx++
  }

  // Open tasks: overdue, today, upcoming.
  todos.push(
    { userId, title: 'Perpanjang STNK', priority: 'high', category: 'errands', dueDate: dateKeyToDate(addDays(today, -2)), createdAt: at(addDays(today, -6), 9) },
    { userId, title: 'Meeting client', priority: 'high', category: 'work', dueDate: dateKeyToDate(today), createdAt: at(addDays(today, -1), 9) },
    { userId, title: 'Beli sayur', priority: 'medium', category: 'errands', createdAt: at(today, 7) },
    { userId, title: 'Siapkan materi presentasi', priority: 'medium', category: 'work', dueDate: dateKeyToDate(addDays(today, 2)), createdAt: at(today, 8) },
    { userId, title: 'Booking tiket mudik', priority: 'low', category: 'personal', dueDate: dateKeyToDate(addDays(today, 10)), createdAt: at(today, 8) },
  )

  return { finances, habitLogs, todos, journals, sleeps, waters, meals, pomodoros, workouts, meditations, bodyMetrics }
}
