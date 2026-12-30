# Sistem Level dan Maskot — Rencana Implementasi

> **Untuk agen yang mengerjakan:** kerjakan rencana ini tugas demi tugas, berurutan. Pakai superpowers:subagent-driven-development atau superpowers:executing-plans kalau tersedia. Langkah memakai checkbox (`- [ ]`). Setiap tugas diakhiri commit. Jangan lanjut ke tugas berikutnya kalau tes tugas ini belum lolos.

**Goal:** Pengguna memilih hewan yang menetas dan tumbuh mengikuti level dari XP harian, dan berganti ekspresi sesuai anggaran bulan ini.

**Architecture:** Aturan dan perhitungan XP berupa fungsi murni (`xp-rules.ts`, `xp.ts`, `mascot-mood.ts`). `xp-sync.ts` membaca catatan per rentang tanggal dan menulis rekap per hari per area ke tabel `XpDay`. Hari yang lebih tua dari T−2 dikunci dan tidak dihitung ulang lagi. `xp-server.ts` merangkai semuanya jadi objek `Progress` untuk Dashboard, halaman Level, dan `GET /api/progress`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Prisma 5 + Postgres, next-intl, Vitest, Tailwind 4, shadcn/Base UI, framer-motion.

**Spec:** `docs/superpowers/specs/2026-12-07-level-maskot-design.md`. Baca spec ini sampai habis sebelum Tugas 1. Rencana ini berargumen dari spec; kalau keduanya terlihat bertentangan, spec yang benar, dan tanyakan ke Dhimas.

## Global Constraints

- Baca `AGENTS.md` dan panduan Next.js di `node_modules/next/dist/docs/` sebelum menulis kode halaman atau route.
- Skema hanya **menambah**: tabel `XpDay` dan kolom nullable `mascotAnimal`, `mascotSeenStage`, `xpFrozenThrough` di `User`. Tanpa `DROP`, tanpa mengubah kolom yang ada.
- Area: `"finance" | "habits" | "productivity" | "mind" | "health" | "learning" | "general"`.
- Tahap: `"egg" | "baby" | "teen" | "knight" | "king"`, mulai di level 0, 1, 4, 10, 20.
- XP untuk naik dari level L ke L+1 = `40 + 15 × L`. Total XP mencapai level n = `40n + 7,5 × n × (n − 1)`.
- Hewan: `"cat" | "pig" | "chicken" | "rabbit"`. Ekspresi: `"happy" | "relaxed" | "worried" | "sad"`.
- Batas hari mengikuti `User.timezone` lewat helper di `src/lib/date.ts`. Instan (`createdAt`, `updatedAt`, `completedAt`) difilter dengan `dayBoundsInTz`; kolom `date` dibandingkan dengan `dateKeyToDate`.
- Semua teks lewat next-intl, id dan en, di namespace baru `Progress` (plus `Navigation.progress`).
- `xp-rules.ts`, `xp.ts`, `mascot-mood.ts`, `mascot.ts`, dan `xp-sync.ts` mengimpor satu sama lain dan `date.ts` dengan **path relatif** (`./date`), karena `prisma/seed.ts` dan `scripts/backfill-xp.ts` memuatnya lewat `tsx`. `xp-sync.ts` menerima `PrismaClient` sebagai parameter dan tidak mengimpor `./prisma`.
- Tampilan harus rapi di lebar 390px, mode terang dan gelap.

## Review Focus

Lima kondisi yang tidak dikejar tes tugas mana pun secara langsung tapi paling mungkin mengenai pengguna. Setiap baris punya tes di tugas pemiliknya.

1. **Batas tengah malam di zona waktu pengguna.** To-do yang selesai pukul 23.30 WIB masuk hari itu, bukan besok. → Tes `todo selesai 23.30 WIB masuk hari yang sama` di Tugas 4.
2. **Pengguna kembali setelah lama tidak membuka aplikasi.** Semua hari yang terlewat dikunci dalam satu kali sync tanpa error, dan `xpFrozenThrough` jadi T−3. → Tes `rentang 130 hari selesai dan mengunci sampai T-3` di Tugas 4.
3. **Dua tab dibuka bersamaan.** Dua sync paralel tidak melempar error unik dan totalnya sama dengan satu sync. → Tes `dua sync paralel tidak gagal dan totalnya sama` di Tugas 4.
4. **Anggaran bernilai nol atau pengeluaran tanpa anggaran.** Tidak ada pembagian dengan nol; ekspresinya Santai. → Tes `anggaran 0 berarti relaxed` di Tugas 3.
5. **Centang kebiasaan dibatalkan dengan menyimpan `completed = false`, bukan menghapus baris.** Baris itu tidak menghasilkan XP. → Tes `HabitLog completed false tidak dapat XP` di Tugas 4.

---

### Tugas 1: Branch, dokumen, dan kurva level

**Files:**
- Create: `docs/superpowers/specs/2026-12-07-level-maskot-design.md` (salin dari file yang diberikan Dhimas)
- Create: `docs/superpowers/plans/2026-12-07-level-maskot.md` (file ini)
- Create: `src/lib/xp-rules.ts`
- Test: `src/lib/xp-rules.test.ts`

**Interfaces:**
- Produces:
  - `AREAS: readonly Area[]` (urutan seperti di Global Constraints), `type Area`
  - `STAGES: readonly Stage[]`, `type Stage`, `STAGE_MIN_LEVEL: Record<Stage, number>`
  - `XP` — konstanta sumber XP: `habitDone 10, habitCap 5, allHabitsBonus 15, financeLogged 15, todoDone 5, todoCap 5, focusDone 5, focusCap 4, journal 10, sleep 5, workout 10, personalRecord 15, learning 5, learningCap 2, closeDay 20`
  - `GRACE_HOURS = 48`
  - `xpToReachLevel(level: number): number`
  - `levelProgress(totalXp: number): { level: number; xpIntoLevel: number; xpForNextLevel: number }`
  - `stageForLevel(level: number): Stage`
  - `stageIndex(stage: Stage): number` (egg 0 … king 4)
  - `streakMultiplier(streak: number): number` (1–2 → 1; 3–6 → 1.1; 7–13 → 1.25; 14+ → 1.5; 0 → 1)

- [ ] **Step 1: Pastikan working tree bersih, lalu buat branch dari `main` terbaru**

Run: `git status` lalu `git switch main && git pull && git switch -c feat/level-mascot`
Expected: working tree bersih, branch baru dibuat. Kalau tidak bersih, berhenti dan tanya Dhimas.

- [ ] **Step 2: Salin spec dan rencana ke `docs/superpowers/`, commit**

```bash
git add docs/superpowers
git commit -m "docs: level and mascot design and plan"
```

- [ ] **Step 3: Tulis tes yang gagal di `src/lib/xp-rules.test.ts`**

```ts
it("total XP per level mengikuti 40n + 7.5n(n-1)", () => {
  expect([0, 1, 4, 10, 20].map(xpToReachLevel)).toEqual([0, 40, 250, 1075, 3650]);
});
it("levelProgress di batas level", () => {
  expect(levelProgress(0)).toEqual({ level: 0, xpIntoLevel: 0, xpForNextLevel: 40 });
  expect(levelProgress(39)).toEqual({ level: 0, xpIntoLevel: 39, xpForNextLevel: 40 });
  expect(levelProgress(40)).toEqual({ level: 1, xpIntoLevel: 0, xpForNextLevel: 55 });
  expect(levelProgress(3650)).toEqual({ level: 20, xpIntoLevel: 0, xpForNextLevel: 340 });
});
it("tahap per level", () => {
  expect([0, 1, 3, 4, 9, 10, 19, 20, 57].map(stageForLevel))
    .toEqual(["egg", "baby", "baby", "teen", "teen", "knight", "knight", "king", "king"]);
});
it("pengali streak", () => {
  expect([0, 2, 3, 6, 7, 13, 14, 40].map(streakMultiplier)).toEqual([1, 1, 1.1, 1.1, 1.25, 1.25, 1.5, 1.5]);
});
```

- [ ] **Step 4: Jalankan, pastikan gagal**

Run: `npx vitest run src/lib/xp-rules.test.ts`
Expected: FAIL, modul belum ada.

- [ ] **Step 5: Implementasikan `src/lib/xp-rules.ts` sesuai Interfaces**

`levelProgress` boleh iteratif (naikkan level selama XP cukup); level di atas 20 tetap dihitung.

- [ ] **Step 6: Jalankan, pastikan lolos**

Run: `npx vitest run src/lib/xp-rules.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/lib/xp-rules.ts src/lib/xp-rules.test.ts
git commit -m "feat(xp): level curve, stages and streak multiplier"
```

---

### Tugas 2: XP satu hari (fungsi murni)

**Files:**
- Create: `src/lib/xp.ts`
- Test: `src/lib/xp.test.ts`

**Interfaces:**
- Consumes: `XP`, `GRACE_HOURS`, `streakMultiplier`, `type Area` dari Tugas 1; `dayBoundsInTz`, `addDays`, `type DateKey` dari `./date`.
- Produces:
  - `type DayInput = { day: DateKey; habitsCompleted: number; activeHabits: number; financeLogged: boolean; todosCompleted: number; focusSessions: number; journal: boolean; sleep: boolean; workout: boolean; personalRecord: boolean; learningEntries: number }` — semua nilai sudah lolos aturan 48 jam.
  - `type AreaXp = Partial<Record<Area, number>>` (area bernilai 0 tidak dimasukkan)
  - `emptyDay(day: DateKey): DayInput`
  - `baseDayXp(input: DayInput): AreaXp`
  - `isActiveDay(input: DayInput): boolean` — benar kalau ada transaksi, kebiasaan selesai, to-do selesai, jurnal, tidur, atau sesi fokus.
  - `streakEndingAt(days: Map<DateKey, DayInput>, day: DateKey): number` — hari aktif berturut-turut yang berakhir di `day`; 0 kalau `day` tidak aktif; hari yang tidak ada di map dianggap tidak aktif.
  - `dayXp(input: DayInput, streak: number): AreaXp` — `baseDayXp` × `streakMultiplier(streak)`, dibulatkan `Math.round` per area.
  - `withinGrace(at: Date, day: DateKey, timeZone: string): boolean` — `at <= dayBoundsInTz(day, tz).end + GRACE_HOURS`.
  - `type ExerciseBest = { canonicalName: string; bestWeight: number | null; bestOneRm: number | null; bestReps: number | null }`
  - `beatsPrevious(today: ExerciseBest[], previous: Map<string, Omit<ExerciseBest, "canonicalName">>): boolean` — benar kalau ada gerakan yang salah satu nilainya melampaui maksimum sebelumnya; gerakan tanpa riwayat sebelumnya **tidak** dihitung.

- [ ] **Step 1: Tulis tes yang gagal di `src/lib/xp.test.ts`**

```ts
const full: DayInput = { day: "2026-12-01", habitsCompleted: 7, activeHabits: 7, financeLogged: true,
  todosCompleted: 8, focusSessions: 6, journal: true, sleep: true, workout: true, personalRecord: true, learningEntries: 3 };

it("XP dasar dengan batas harian", () => {
  expect(baseDayXp(full)).toEqual({ habits: 65, finance: 15, productivity: 45, mind: 10, health: 30, learning: 10 });
});
it("bonus semua kebiasaan hanya kalau semua yang aktif selesai", () => {
  expect(baseDayXp({ ...emptyDay("2026-12-01"), habitsCompleted: 3, activeHabits: 4 })).toEqual({ habits: 30 });
  expect(baseDayXp({ ...emptyDay("2026-12-01"), habitsCompleted: 0, activeHabits: 0 })).toEqual({});
});
it("pengali streak dibulatkan per area", () => {
  expect(dayXp(full, 7)).toEqual({ habits: 81, finance: 19, productivity: 56, mind: 13, health: 38, learning: 13 });
});
it("streak berhenti di hari yang tidak aktif", () => {
  // d1..d5 aktif kecuali d3
  expect(streakEndingAt(days, "2026-12-05")).toBe(2);
  expect(streakEndingAt(days, "2026-12-02")).toBe(2);
  expect(streakEndingAt(days, "2026-12-03")).toBe(0);
});
it("aturan 48 jam di Asia/Jakarta", () => {
  expect(withinGrace(new Date("2026-12-03T16:59:00Z"), "2026-12-01", "Asia/Jakarta")).toBe(true);
  expect(withinGrace(new Date("2026-12-03T17:01:00Z"), "2026-12-01", "Asia/Jakarta")).toBe(false);
});
it("Rekor Pribadi butuh riwayat sebelumnya", () => {
  const prev = new Map([["bench-press", { bestWeight: 60, bestOneRm: 75, bestReps: 8 }]]);
  expect(beatsPrevious([{ canonicalName: "bench-press", bestWeight: 62.5, bestOneRm: 74, bestReps: 6 }], prev)).toBe(true);
  expect(beatsPrevious([{ canonicalName: "bench-press", bestWeight: 60, bestOneRm: 75, bestReps: 8 }], prev)).toBe(false);
  expect(beatsPrevious([{ canonicalName: "squat", bestWeight: 100, bestOneRm: 120, bestReps: 5 }], prev)).toBe(false);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/lib/xp.test.ts`
Expected: FAIL, modul belum ada.

- [ ] **Step 3: Implementasikan `src/lib/xp.ts` sesuai Interfaces**

Area `general` tidak dihasilkan karena tombol "Tutup hari" belum ada.

- [ ] **Step 4: Jalankan, pastikan lolos**

Run: `npx vitest run src/lib/xp.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/xp.ts src/lib/xp.test.ts
git commit -m "feat(xp): daily XP, 48-hour rule and personal-record check"
```

---

### Tugas 3: Ekspresi keuangan, path aset, dan file maskot

**Files:**
- Create: `src/lib/mascot-mood.ts`, `src/lib/mascot.ts`
- Create: `public/mascots/**` — 68 PNG dari `maskot-daily-recap.zip` yang diberikan Dhimas
- Test: `src/lib/mascot-mood.test.ts`, `src/lib/mascot.test.ts`

**Interfaces:**
- Consumes: `type Stage` dari Tugas 1.
- Produces:
  - `type Mood`, `MOODS`
  - `MOOD_RULES = { worriedUsed: 0.85, worriedPace: 1.15, happyPace: 0.85, paceFromDay: 8, recentDays: 3 }`
  - `financeMood(i: { budgetTotal: number; spent: number; dayOfMonth: number; daysInMonth: number; loggedRecently: boolean }): Mood` — urutan aturan persis spec 5.5.
  - `ANIMALS`, `type Animal`, `isAnimal(v: unknown): v is Animal`
  - `mascotSrc(animal: Animal, stage: Stage, mood: Mood): string` — `egg` → `/mascots/{animal}/egg.png`, selain itu `/mascots/{animal}/{stage}-{mood}.png`.

- [ ] **Step 1: Ekstrak zip ke `public/mascots/`**

Hasilnya `public/mascots/{cat,pig,chicken,rabbit}/` masing-masing berisi `egg.png` dan 16 file `{baby,teen,knight,king}-{happy,relaxed,worried,sad}.png`. Empat file `chicken/teen-*.png` masih versi jengger berbentuk hati dan akan diganti belakangan dengan nama file yang sama, jadi tidak perlu ditunggu.

- [ ] **Step 2: Tulis tes yang gagal**

```ts
// mascot-mood.test.ts
const base = { budgetTotal: 1_000_000, daysInMonth: 30, loggedRecently: true };
it("tanpa anggaran berarti relaxed", () => expect(financeMood({ ...base, budgetTotal: 0, spent: 500_000, dayOfMonth: 15 })).toBe("relaxed"));
it("anggaran 0 berarti relaxed", () => expect(financeMood({ ...base, budgetTotal: 0, spent: 0, dayOfMonth: 1 })).toBe("relaxed"));
it("lewat anggaran berarti sad", () => expect(financeMood({ ...base, spent: 1_100_000, dayOfMonth: 20 })).toBe("sad"));
it("85% terpakai berarti worried", () => expect(financeMood({ ...base, spent: 900_000, dayOfMonth: 3 })).toBe("worried"));
it("laju belum dinilai sebelum tanggal 8", () => expect(financeMood({ ...base, spent: 500_000, dayOfMonth: 5 })).toBe("relaxed"));
it("laju terlalu cepat setelah tanggal 8", () => expect(financeMood({ ...base, spent: 500_000, dayOfMonth: 10 })).toBe("worried"));
it("hemat dan rajin mencatat berarti happy", () => expect(financeMood({ ...base, spent: 300_000, dayOfMonth: 15 })).toBe("happy"));
it("hemat tapi tidak mencatat berarti relaxed", () => expect(financeMood({ ...base, spent: 300_000, dayOfMonth: 15, loggedRecently: false })).toBe("relaxed"));
it("laju normal berarti relaxed", () => expect(financeMood({ ...base, spent: 450_000, dayOfMonth: 15 })).toBe("relaxed"));

// mascot.test.ts
it("path telur mengabaikan ekspresi", () => expect(mascotSrc("cat", "egg", "sad")).toBe("/mascots/cat/egg.png"));
it("path tahap dan ekspresi", () => expect(mascotSrc("pig", "knight", "happy")).toBe("/mascots/pig/knight-happy.png"));
it("semua 68 file ada di public", () => {
  // untuk setiap hewan × (egg + 4 tahap × 4 ekspresi): fs.existsSync(path.join("public", mascotSrc(...)))
});
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run src/lib/mascot-mood.test.ts src/lib/mascot.test.ts`
Expected: FAIL, modul belum ada.

- [ ] **Step 4: Implementasikan `mascot-mood.ts` dan `mascot.ts`**

- [ ] **Step 5: Jalankan, pastikan lolos**

Run: `npx vitest run src/lib/mascot-mood.test.ts src/lib/mascot.test.ts`
Expected: PASS, termasuk 68 file.

- [ ] **Step 6: Commit**

```bash
git add src/lib/mascot-mood.ts src/lib/mascot.ts src/lib/mascot-mood.test.ts src/lib/mascot.test.ts public/mascots
git commit -m "feat(mascot): finance mood rules and mascot artwork"
```

---

### Tugas 4: Skema, sinkronisasi XpDay, dan `getProgress`

**Files:**
- Modify: `prisma/schema.prisma` — model `XpDay` dan tiga kolom `User` persis seperti spec bagian 6
- Create: `src/lib/xp-sync.ts`, `src/lib/xp-server.ts`, `src/lib/activity-server.ts`, `src/lib/budget-server.ts`
- Modify: `src/app/api/finance/budgets/route.ts` — perhitungan terpakai per kategori dipindah ke `budget-server.ts`
- Modify: `src/lib/dashboard-server.ts` — query jendela 180 hari dan perhitungan streak dipindah ke `activity-server.ts`
- Test: `src/lib/xp-sync.db.test.ts` (pola sama dengan `src/lib/workout-records.db.test.ts`: `loadEnvConfig`, `describe.skipIf(!LOCAL_DB)`, pengguna uji dibuat dan dihapus sendiri)

**Interfaces:**
- Consumes: semua dari Tugas 1–3.
- Produces (`xp-sync.ts`, semua menerima `db: PrismaClient`):
  - `loadDayInputs(db, userId: string, timeZone: string, from: DateKey, to: DateKey): Promise<Map<DateKey, DayInput>>` — satu entri per hari di rentang. Sumber dan filter per spec 5.1 dan 5.3: `HabitLog` dengan `completed = true` dan `updatedAt` lolos `withinGrace`; `activeHabits` = kebiasaan `isActive` dengan `createdAt` paling lambat akhir hari itu; `Finance` dengan `recurringId = null`; `Todo` per tanggal `completedAt` di zona waktu pengguna; `PomodoroSession` dengan `isCompleted`; `Journal`; `SleepLog`; `Workout`; `personalRecord` lewat `beatsPrevious` dengan maksimum `Exercise` dari semua hari sebelumnya; `SkillSession` (lewat `skill.userId`) dan `TilNote` untuk `learningEntries`. Semua kecuali to-do memakai `createdAt` untuk `withinGrace`.
  - `syncXpDays(db, userId: string, timeZone: string, today: DateKey, opts?: { from?: DateKey }): Promise<void>`
  - `earliestActivityDay(db, userId: string, timeZone: string): Promise<DateKey | null>` — tanggal paling awal di antara semua sumber XP.
- Produces (`activity-server.ts`, memakai `@/lib/prisma`) — satu-satunya perhitungan streak yang **ditampilkan** (spec 5.2), dipakai Dashboard dan `getProgress`:
  - `loadActivityWindow(userId, timeZone, today)`, `currentStreak(window, timeZone, today): number`, `getCurrentStreak(userId, timeZone, today): Promise<number>`
- Produces (`budget-server.ts`, memakai `@/lib/prisma`) — dipakai `GET /api/finance/budgets` dan `getProgress`, supaya totalnya selalu sama dengan tab Anggaran (spec 5.5):
  - `loadBudgets(userId, monthKey): Promise<{ id; category; amount; spent }[]>`
- Produces (`xp-server.ts`, memakai `@/lib/prisma`):
  - `type AreaProgress = { area: Area; xp: number; level: number; xpIntoLevel: number; xpForNextLevel: number }`
  - `type Progress = { totalXp: number; level: number; xpIntoLevel: number; xpForNextLevel: number; stage: Stage; mood: Mood; streak: number; animal: Animal | null; seenStage: number | null; activeDays: number; areas: AreaProgress[]; budget: { total: number; spent: number } | null }` — `areas` berisi 6 area dalam urutan `AREAS`, tanpa `general`; `activeDays` = jumlah tanggal berbeda di `XpDay`.
  - `getProgress(userId: string): Promise<Progress>`

Algoritma `syncXpDays` (spec bagian 7):

```
T = today; lastFrozen = T-3
start = xpFrozenThrough + 1 hari, atau opts.from, atau tanggal User.createdAt (urutan prioritas: xpFrozenThrough, opts.from, createdAt)
muat DayInput dari start-14 sampai T, per jendela 60 hari
untuk setiap hari D dari start sampai T:
  xp = dayXp(input[D], streakEndingAt(inputs, D))
  simpan setiap area bernilai > 0 untuk (userId, D, area): baris baru lewat createMany skipDuplicates,
  baris yang nilainya berubah lewat update, baris yang sama tidak ditulis
  kalau D >= T-2: hapus baris (userId, D) yang areanya tidak ada di xp
kalau start <= lastFrozen: set xpFrozenThrough = lastFrozen
```

`streakEndingAt` di sini adalah **streak pengali** yang ketat (spec 5.2): hanya catatan yang lolos 48 jam dan bukan transaksi berulang, cukup 14 hari ke belakang. `Progress.streak` tidak diambil dari sini, tapi dari `getCurrentStreak`, supaya sama persis dengan Dashboard.

`getProgress`: ambil `timezone`, `createdAt`, `mascotAnimal`, `mascotSeenStage` pengguna; `syncXpDays`; jumlahkan `XpDay` per area dengan `groupBy`; hitung level, tahap, ekspresi. Untuk ekspresi: total anggaran dan pengeluaran dari `loadBudgets` (hanya kategori yang punya anggaran bulan itu, termasuk pengeluaran berulang; sama dengan tab Anggaran), dan `loggedRecently` = ada `Finance` dengan `recurringId = null` dan `date` antara T−2 dan T. `budget` bernilai `null` kalau total anggaran 0.

- [ ] **Step 1: Ubah `prisma/schema.prisma`, lalu push ke DB lokal**

Run: `npx prisma generate; npx prisma db push`
Postgres lokal Dhimas ter-install langsung di Windows (port 5433, database `daily_recap`, user `root`), bukan Docker. Jangan jalankan perintah docker apa pun.
Expected: skema tersinkron, tanpa peringatan kehilangan data.

- [ ] **Step 2: Tulis tes DB yang gagal di `src/lib/xp-sync.db.test.ts`**

Pengguna uji dengan `timezone: "Asia/Jakarta"`, T = `todayKey("Asia/Jakarta")`. Setiap tes menyiapkan datanya sendiri.

```ts
it("hari terkunci tidak berubah walau catatannya dihapus", async () => {
  // habit dibuat T-5; HabitLog completed T-5, createdAt/updatedAt = siang T-5
  // sync → XpDay(T-5, habits) = 25 (10 + bonus 15, streak 1)
  // hapus HabitLog, sync lagi → masih 25
});
it("hari terbuka berubah saat centang dihapus", async () => {
  // HabitLog completed hari T → sync → baris habits di T ada; hapus → sync → baris habits di T hilang
});
it("HabitLog completed false tidak dapat XP", async () => { /* completed=false di T → tidak ada baris habits di T */ });
it("catatan yang dibuat lewat 48 jam tidak dapat XP", async () => {
  // HabitLog untuk T-10 dengan updatedAt = sekarang → tidak ada baris di T-10
});
it("transaksi dari transaksi berulang tidak dapat XP", async () => {
  // RecurringTransaction minimal + Finance dengan recurringId di T → tidak ada baris finance di T
});
it("todo selesai 23.30 WIB masuk hari yang sama", async () => {
  // completedAt = 16:30Z pada T-1 (23.30 WIB) → baris productivity di T-1, bukan T
});
it("sync dua kali menghasilkan total yang sama", async () => {});
it("dua sync paralel tidak gagal dan totalnya sama", async () => {
  // await Promise.all([syncXpDays(...), syncXpDays(...)]) tidak melempar
});
it("rentang 130 hari selesai dan mengunci sampai T-3", async () => {
  // syncXpDays(..., { from: addDays(T, -130) }) → xpFrozenThrough = T-3
});
it("getProgress pengguna baru: telur, level 0, relaxed", async () => {});
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `npx vitest run src/lib/xp-sync.db.test.ts`
Expected: FAIL, modul belum ada. (Kalau seluruh suite ter-skip, `DATABASE_URL` tidak menunjuk ke Postgres lokal port 5433. Perbaiki dulu.)

- [ ] **Step 4: Implementasikan `xp-sync.ts` lalu `xp-server.ts` sesuai Interfaces**

Ambil data per rentang dengan satu query per sumber, lalu kelompokkan per hari di memori. Tambahkan index kalau perlu, tetap hanya menambah.

- [ ] **Step 5: Jalankan, pastikan lolos, lalu jalankan semua tes**

Run: `npx vitest run src/lib/xp-sync.db.test.ts` lalu `npm test`
Expected: PASS semua.

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma src/lib/xp-sync.ts src/lib/xp-server.ts src/lib/xp-sync.db.test.ts
git commit -m "feat(xp): XpDay table, day freezing and progress summary"
```

---

### Tugas 5: Route `/api/progress`

**Files:**
- Create: `src/app/api/progress/route.ts`
- Modify: `src/lib/mascot.ts` — tambah `progressPatchSchema`
- Test: `src/lib/mascot.test.ts` — validasi body PATCH

**Interfaces:**
- Consumes: `getProgress`, `ANIMALS`, `getCurrentUser`, helper `unauthorized`, `validationError`, `serverError`, `readJson` dari `@/lib/api`.
- Produces:
  - `GET /api/progress` → `Progress`
  - `PATCH /api/progress` dengan body `{ animal?: Animal; seenStage?: 0 | 1 | 2 | 3 | 4 }`, minimal satu field → menyimpan ke `mascotAnimal` / `mascotSeenStage`, lalu mengembalikan `Progress` terbaru.
  - `progressPatchSchema` (zod), diekspor dari `src/lib/mascot.ts`. Sengaja tidak di `xp-server.ts`, supaya tesnya tidak memuat Prisma.

Pola sama dengan `src/app/api/workout/records/route.ts`: id pengguna hanya dari sesi, tanpa parameter user.

- [ ] **Step 1: Tulis tes yang gagal untuk `progressPatchSchema`**

```ts
it("menerima hewan atau tahap", () => {
  expect(progressPatchSchema.safeParse({ animal: "cat" }).success).toBe(true);
  expect(progressPatchSchema.safeParse({ seenStage: 4 }).success).toBe(true);
});
it("menolak body kosong, hewan asing, dan tahap di luar 0-4", () => {
  expect(progressPatchSchema.safeParse({}).success).toBe(false);
  expect(progressPatchSchema.safeParse({ animal: "dog" }).success).toBe(false);
  expect(progressPatchSchema.safeParse({ seenStage: 5 }).success).toBe(false);
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `npx vitest run src/lib/mascot.test.ts`
Expected: FAIL pada dua tes baru.

- [ ] **Step 3: Implementasikan schema dan route**

- [ ] **Step 4: Jalankan tes, lalu cek manual di dev server**

Run: `npx vitest run src/lib/mascot.test.ts`, lalu `npm run dev`, login demo, buka `/api/progress`.
Expected: PASS, dan JSON `Progress` tampil.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/progress src/lib/mascot.ts src/lib/mascot.test.ts
git commit -m "feat(xp): progress API"
```

---

### Tugas 6: Script backfill dan seed demo

**Files:**
- Create: `scripts/backfill-xp.ts`
- Modify: `prisma/seed.ts` — bagian reset data demo dan setelah semua data dibuat

**Interfaces:**
- Consumes: `syncXpDays`, `earliestActivityDay` dari `src/lib/xp-sync.ts` (impor relatif).

`scripts/backfill-xp.ts` mengikuti pola `scripts/backfill-demo-exercises.ts`:
- Tanpa `--apply`: cetak `DRY RUN against <host>`, jumlah pengguna, dan per pengguna `email | xpFrozenThrough | mulai dari | jumlah hari`. Tidak menulis apa pun.
- Dengan `--apply`: untuk setiap pengguna jalankan `syncXpDays(db, id, tz, todayKey(tz), { from: earliestActivityDay(...) })`, lalu cetak total XP dan tahapnya.
- Idempoten, karena pengguna yang sudah punya `xpFrozenThrough` hanya menghitung hari setelahnya.

Perubahan `prisma/seed.ts`:
- Tambahkan `prisma.xpDay.deleteMany(where)` ke daftar reset.
- Data demo: `mascotAnimal: "cat"`, `mascotSeenStage: null`, `xpFrozenThrough: null` di create dan update.
- Setelah semua data dibuat: `syncXpDays(prisma, user.id, tz, today, { from: start })`, lalu cetak total XP dan tahapnya.

- [ ] **Step 1: Ubah seed, jalankan dua kali di DB lokal**

Run: `npx prisma db seed` (dua kali)
Expected: kedua kali mencetak total XP dan tahap yang sama. Dengan 90 hari data, tahapnya `king`.

- [ ] **Step 2: Buat script backfill, uji dry run lalu apply di DB lokal**

Run: `npx tsx scripts/backfill-xp.ts` lalu `npx tsx scripts/backfill-xp.ts --apply`
Expected: dry run mencetak host `localhost:5433` tanpa menulis; apply mencetak total XP per pengguna; menjalankan apply kedua kali tidak mengubah totalnya.

- [ ] **Step 3: Commit**

```bash
git add scripts/backfill-xp.ts prisma/seed.ts
git commit -m "feat(xp): XP backfill script and demo mascot"
```

---

### Tugas 7: Kartu maskot di Dashboard

**Files:**
- Create: `src/components/mascot/MascotImage.tsx`, `MascotCard.tsx`, `MascotPicker.tsx`, `MascotEvolution.tsx`
- Modify: `src/app/[locale]/(dashboard)/page.tsx`, `src/components/dashboard/DashboardView.tsx`
- Modify: `messages/id.json`, `messages/en.json` — namespace `Progress`

**Interfaces:**
- Consumes: `Progress` dan `getProgress` (Tugas 4), `PATCH /api/progress` (Tugas 5), `mascotSrc`, `stageIndex`, `sendJson` dari `@/hooks/use-json`.
- Produces:
  - `MascotImage({ animal, stage, mood, size }: { animal: Animal; stage: Stage; mood: Mood; size: number })` — `next/image`, kotak persegi, `object-position: bottom`, teks alt dari pesan `Progress.alt`.
  - `MascotCard({ progress }: { progress: Progress })` — client component.
  - `MascotEvolution({ animal, from, to, mode, days, onDone })` dengan `from`/`to`: `Stage`, `mode: "hatch" | "evolve"`.

Perilaku:
- `progress.animal === null` → tampilkan `MascotPicker` (4 bayi, ekspresi santai). Setelah memilih: `PATCH { animal }`, lalu `MascotEvolution` mode `hatch` dari `egg` sampai tahap saat ini.
- Hewan sudah ada dan `stageIndex(stage) > (seenStage ?? -1)` → `MascotEvolution` mode `evolve` dari tahap sesudah `seenStage` (atau `egg` kalau null) sampai tahap saat ini, satu tahap per langkah.
- Setelah animasi selesai: `PATCH { seenStage: stageIndex(stage) }`.
- Kartu menampilkan gambar, nama tahap, `Level {level}`, bar `{xpIntoLevel}/{xpForNextLevel} XP`, streak, dan kalimat sesuai ekspresi. Di tahap telur, ekspresi tidak ditampilkan.
- Hormati `useReducedMotion()`: langsung tampilkan tahap akhir.
- Dashboard: `const [data, progress] = await Promise.all([buildDashboard(user), getProgress(user.id)])`, lalu `progress` diteruskan ke `DashboardView`, yang merender `MascotCard` paling atas.

Kunci `Progress` di messages (teks id dan en ditulis pembangun): `title`, `level`, `xpToNext`, `streak`, `stage.{egg,baby,teen,knight,king}`, `mood.{happy,relaxed,worried,sad}` (kalimat pendek), `moodWord.{...}`, `animal.{cat,pig,chicken,rabbit}`, `area.{finance,habits,productivity,mind,health,learning}`, `alt` ("{animal} tahap {stage}, sedang {mood}"), `pickTitle`, `pickSubtitle`, `hatchTitle`, `fastForward` ("{animal}mu langsung tumbuh jadi {stage} berkat {days} hari catatanmu"), `evolveTitle`, `continue`.

- [ ] **Step 1: Buat komponen dan pesan, sambungkan ke Dashboard**

- [ ] **Step 2: Cek di dev server**

Run: `npm run dev`. Login demo, buka `/id`, lalu `/en`.
Expected: animasi menetas dan tumbuh berjalan sekali sampai Raja, lalu kartu kucing Raja dengan level dan bar XP. Muat ulang: animasi tidak muncul lagi. Kosongkan `mascotAnimal` pengguna lokal lewat `npx prisma studio` → pemilih muncul.

- [ ] **Step 3: Commit**

```bash
git add src/components/mascot src/components/dashboard/DashboardView.tsx "src/app/[locale]/(dashboard)/page.tsx" messages
git commit -m "feat(mascot): mascot card, picker and evolution on the dashboard"
```

---

### Tugas 8: Halaman Level, kartu di Finance, navigasi, dan pengaturan

**Files:**
- Create: `src/app/[locale]/(dashboard)/progress/page.tsx`, `src/components/mascot/ProgressView.tsx`, `src/components/mascot/MascotMoodCard.tsx`, `src/components/mascot/MascotSettings.tsx`
- Modify: `src/app/[locale]/(dashboard)/finance/page.tsx`, `src/components/layout/Sidebar.tsx`, `src/app/[locale]/(dashboard)/settings/page.tsx`, `messages/id.json`, `messages/en.json`

**Interfaces:**
- Consumes: `getProgress`, `GET`/`PATCH /api/progress`, `useJson`, `MascotImage`.

Perilaku:
- `/progress` (server component, pola sama dengan halaman Dashboard): total level dan bar XP dengan gambar maskot; daftar 6 area dengan level dan bar; pratinjau 5 tahap memakai ekspresi santai, tahap saat ini ditandai, tahap yang belum tercapai tampil sebagai siluet dengan teks `Mulai level {n}`. Tambahkan kunci `stagesTitle`, `areasTitle`, `lockedAt`.
- `MascotMoodCard` di atas tab Finance: `useJson<Progress>("/api/progress")`; tidak tampil kalau `animal` null atau masih memuat; menampilkan maskot dengan ekspresi saat ini, kalimat ekspresi, dan bar anggaran terpakai dari `progress.budget` kalau tidak null (angkanya sama dengan total di tab Anggaran, jangan dihitung ulang). Memakai `useInvalidate`, jadi ikut segar setelah transaksi ditambah.
- Sidebar: item `{ key: "progress", href: "/progress", icon: Trophy, ready: true }` di grup `overview` setelah `recap`, plus `Navigation.progress`.
- Pengaturan: kartu `MascotSettings` dengan 4 hewan; memilih → `PATCH { animal }`; XP dan tahap tetap, tanpa animasi. Tambahkan kunci `changeAnimal`, `changeAnimalHint`.

- [ ] **Step 1: Buat halaman, kartu, item navigasi, dan bagian pengaturan**

- [ ] **Step 2: Cek di dev server di lebar 390px dan desktop, terang dan gelap**

Expected: `/progress` menampilkan 6 area dan 5 tahap; kartu di Finance berubah ekspresi setelah menambah pengeluaran besar di bulan berjalan; mengganti hewan di pengaturan langsung terlihat di Dashboard.

- [ ] **Step 3: Commit**

```bash
git add "src/app/[locale]/(dashboard)/progress" "src/app/[locale]/(dashboard)/finance/page.tsx" "src/app/[locale]/(dashboard)/settings/page.tsx" src/components/mascot src/components/layout/Sidebar.tsx messages
git commit -m "feat(mascot): level page, finance mood card, navigation and settings"
```

---

### Tugas 9: Verifikasi dan PR

- [ ] **Step 1: Jalankan semua pemeriksaan**

Run: `npm test`, `npm run typecheck`, `npm run lint`
Expected: semua bersih.

- [ ] **Step 2: Screenshot 390px** — Dashboard dengan kartu maskot, `/progress`, Finance, pengaturan, dalam mode terang dan gelap.

- [ ] **Step 3: Push dan buat PR**

Run: `git push -u origin feat/level-mascot` lalu `gh pr create`
Isi PR: ringkasan, perubahan skema (tabel `XpDay` + 3 kolom nullable `User`), langkah rilis dari spec bagian 12, dan screenshot.

---

### Tugas 10: Rilis ke production (setiap gerbang menunggu persetujuan Dhimas)

Host database production: `ep-super-moon-b7zdaww7.c-13.us-east-1.aws.neon.tech`.

- [ ] **Step 1:** Pastikan integrasi Vercel ↔ GitHub jalan. Kalau belum, berhenti dan laporkan.

**Gladi bersih di branch Neon** (salinan database production; production belum disentuh sama sekali)

- [ ] **Step 2:** Dhimas membuat branch `gladi-xp` dari branch default di Neon dan menaruh `DATABASE_URL` (pooled) serta `DATABASE_URL_UNPOOLED` (direct) branch itu di file `.env.gladi` di root project. Pastikan file itu diabaikan git (`git check-ignore .env.gladi` harus mencetak namanya). Kalau tidak diabaikan, berhenti.
- [ ] **Step 3:** Dengan variabel dari `.env.gladi` (hanya untuk perintah ini, jangan salin ke `.env` mana pun): cetak host-nya. Host itu **tidak boleh** sama dengan host production di atas. Kalau sama, berhenti.
- [ ] **Step 4:** Tunjukkan SQL dari `prisma migrate diff` terhadap branch. Isinya hanya boleh `CREATE TABLE`, `ADD COLUMN` nullable, `CREATE INDEX`, dan tepat satu `ADD CONSTRAINT`, yaitu foreign key `XpDay` ke `User`. `DROP` dalam bentuk apa pun dilarang: kalau ada, berhenti. **Tunggu persetujuan**, baru `prisma db push` ke branch.
- [ ] **Step 5:** `scripts/backfill-xp.ts` ke branch: dry run, lalu `--apply`. Laporkan jumlah pengguna, total XP dan tahap per pengguna, dan berapa lama prosesnya.
- [ ] **Step 6:** `npm run dev` dengan `DATABASE_URL` branch, buka `/id`, `/id/progress`, dan `/id/finance` dengan akun demo, lalu laporkan hasilnya. Setelah itu **berhenti dan tunggu persetujuan** untuk lanjut ke production.

**Production**

- [ ] **Step 7:** Read-only: cek apakah tabel `XpDay` dan 3 kolom `User` sudah ada di database production. Pakai SQL mentah ke `information_schema`, cetak host-nya.
- [ ] **Step 8:** Kalau belum ada: tunjukkan SQL dari `prisma migrate diff` terhadap production. Isinya harus sama dengan Step 4. **Tunggu persetujuan**, baru `prisma db push` dengan `DATABASE_URL_UNPOOLED` production.
- [ ] **Step 9:** `scripts/backfill-xp.ts` tanpa `--apply` terhadap production. Cetak host dan jumlahnya. **Tunggu persetujuan**, baru `--apply`. Harus sebelum merge: begitu kode baru jalan, membuka aplikasi mengunci hari sejak `User.createdAt`, dan backfill tidak bisa lagi mengisi riwayat akun demo yang lebih tua. Preview Vercel memakai database production juga, jadi jangan login di Preview PR ini antara Step 8 dan selesainya backfill.
- [ ] **Step 10:** Maskot akun demo. Read-only dulu: cetak host dan nilai `mascotAnimal` untuk `demo@dailyrecap.com`. Kalau sudah terisi, lewati langkah ini. Kalau null, tunjukkan perintah di bawah dan **tunggu persetujuan** sebelum menulis. Jumlah baris yang berubah harus tepat 1.

  ```sql
  UPDATE "User" SET "mascotAnimal" = 'cat' WHERE "email" = 'demo@dailyrecap.com' AND "mascotAnimal" IS NULL;
  ```

- [ ] **Step 11:** `gh pr merge --merge`, tunggu Vercel Production Ready untuk commit merge-nya.
- [ ] **Step 12:** Verifikasi `/id`, `/id/progress`, dan `/id/finance` di production dengan akun demo, hanya membaca.
- [ ] **Step 13:** Hapus `.env.gladi`, lalu ingatkan Dhimas untuk menghapus branch `gladi-xp` di Neon.
