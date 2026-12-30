# Rancangan: Sistem Level dan Maskot Hewan

Tanggal: 7 Desember 2026
Status: menunggu persetujuan Dhimas
Lokasi di repo: `docs/superpowers/specs/2026-12-07-level-maskot-design.md`

## 1. Maksud dan alasan

Daily Recap mendapat lapisan gamifikasi yang terinspirasi dua aplikasi:

- **Money Meow** untuk rekap keuangan: hewan pendamping yang bereaksi terhadap kondisi uang pengguna.
- **Levla** untuk rekap kebiasaan: setiap kebiasaan dan aktivitas menghasilkan XP, dan semua progres punya level.

Pengguna memilih satu hewan (kucing, babi, ayam, kelinci). Hewan itu menetas dari telur, tumbuh lewat lima tahap mengikuti total level pengguna, dan berganti ekspresi sesuai kondisi anggaran bulan ini. **Satu hewan menjalankan dua peran sekaligus**: tumbuh karena konsistensi, bereaksi karena keuangan.

Tujuannya membuat Daily Recap lebih menyenangkan dibuka setiap hari, terutama di HP, tanpa membuat pengguna merasa dihukum.

## 2. Sasaran, bukan sasaran, anti-sasaran

**Sasaran**
- XP dari aktivitas di semua modul, dengan batas harian supaya tidak bisa dicurangi.
- Satu total level yang menentukan tahap hewan, ditambah level per area.
- Ekspresi hewan yang mengikuti anggaran bulan berjalan.
- Riwayat lama ikut dihitung, jadi pengguna lama tidak mulai dari nol.
- Akun demo langsung menampilkan hewan yang sudah dewasa.

**Bukan sasaran (untuk versi ini)**
- Leaderboard antar pengguna.
- Item, gear, atau toko yang bisa dibeli dengan XP.
- Tahap keenam setelah Raja.
- Tombol "Tutup hari". Area XP-nya disiapkan, tapi tombolnya dibuat di redesign mobile.

**Anti-sasaran (gagal walaupun secara teknis jalan)**
- Level atau XP bisa turun.
- XP diberikan untuk "hemat" atau tetap di bawah anggaran, karena itu memberi hadiah untuk tidak mencatat pengeluaran.
- XP bisa dinaikkan dengan mencatat banyak transaksi palsu, membuat dan mencentang to-do kosong, atau mencentang kebiasaan berminggu-minggu ke belakang.
- Mengubah angka aturan XP di kemudian hari mengubah level orang yang sudah didapat.

## 3. Batasan

- Next.js 16 (App Router) dengan breaking changes. Baca `AGENTS.md` sebelum menulis kode.
- Prisma 5 + Postgres (Neon di production). Skema di-deploy dengan `prisma db push`, tanpa migrasi. Deploy Vercel **tidak** mengubah skema, jadi skema production harus di-push sebelum merge.
- Perubahan skema hanya boleh **menambah**: tabel baru dan kolom nullable, tanpa `DROP` dan tanpa mengubah kolom yang ada.
- Batas hari mengikuti zona waktu pengguna (`User.timezone`, lewat `resolveTimezone`, `dateKeyInTz`, `dayBoundsInTz` di `src/lib/date.ts`).
- Semua teks lewat next-intl, tersedia dalam id dan en.
- Redesign mobile (`docs/mobile-redesign/BRIEF.md`) belum dimulai. Fase 7 di brief menyebut XP/level dan butuh izin khusus. **Dokumen ini adalah izin itu.** Kalau ada isi brief yang bertentangan dengan dokumen ini, berhenti dan tanyakan ke Dhimas.

## 4. Pendekatan

Tiga cara yang dipertimbangkan:

| | Cara kerja | Kelebihan | Kekurangan |
|---|---|---|---|
| A | XP dihitung langsung dari semua catatan setiap kali halaman dibuka | Tanpa tabel baru, riwayat otomatis terhitung | Mengubah aturan XP menghitung ulang seluruh riwayat, sehingga level bisa turun. Makin berat seiring riwayat bertambah |
| B | Setiap aksi menulis satu baris kejadian XP | Baca cepat, ada riwayat "+10 XP" | Pencatat XP harus disisipkan ke sekitar 10 route API termasuk jalur edit dan hapus. Satu route terlewat membuat XP tidak cocok dengan data. Perlu backfill |
| **C** | **Rekap XP per hari per area, dikunci setelah 48 jam** | **Route API yang ada tidak disentuh. Perubahan aturan hanya berlaku ke depan. Level tidak pernah turun** | Satu tabel baru dan logika hitung ulang tiga hari terakhir |

**Dipilih: C.** Hanya C yang menjamin level tidak pernah turun tanpa menyentuh semua route. Aturan "dikunci setelah 48 jam" juga sama persis dengan aturan anti-curang di bagian 5.3.

## 5. Aturan XP

Semua angka di bagian ini disimpan sebagai konstanta di satu file (`src/lib/xp-rules.ts`), supaya mudah diubah. Perubahan hanya memengaruhi hari yang belum dikunci.

### 5.1 Sumber XP

| Area (`area`) | Aksi | XP | Batas per hari | Sumber data |
|---|---|---|---|---|
| `habits` | Kebiasaan selesai | 10 | 5 kebiasaan | `HabitLog` dengan `completed = true` |
| `habits` | Semua kebiasaan aktif selesai | +15 | 1× | Kebiasaan aktif = `isActive` dan dibuat paling lambat hari itu |
| `finance` | Minimal satu transaksi dicatat | 15 | 1× | `Finance`, **tanpa** baris yang dibuat otomatis dari transaksi berulang (`recurringId` terisi) |
| `productivity` | To-do selesai | 5 | 5 to-do | `Todo`, hari = tanggal `completedAt` di zona waktu pengguna |
| `productivity` | Sesi fokus selesai | 5 | 4 sesi | `PomodoroSession` dengan `isCompleted = true` |
| `mind` | Jurnal ditulis | 10 | 1× | `Journal` (sudah unik per hari) |
| `health` | Tidur dicatat | 5 | 1× | `SleepLog` (hari = tanggal bangun) |
| `health` | Olahraga | 10 | 1× | `Workout` |
| `health` | Rekor Pribadi baru | +15 | 1× | `Exercise`: ada gerakan yang `bestWeight`, `bestOneRm`, atau `bestReps`-nya hari itu melampaui maksimum gerakan yang sama di semua hari sebelumnya. Gerakan yang baru pertama kali dicatat tidak dihitung (kalau dihitung, menulis nama gerakan baru setiap hari jadi cara curang). Baris tanpa `canonicalName` diabaikan |
| `learning` | Sesi belajar atau catatan TIL | 5 | 2× gabungan | `SkillSession`, `TilNote` |
| `general` | Tombol "Tutup hari" | 20 | 1× | Belum ada. Disiapkan untuk redesign |

Hari yang aktif biasanya menghasilkan sekitar 90 XP, maksimal sekitar 195 XP.

Catatan: "baca buku" dari usulan awal diganti catatan TIL, karena tabel `Book` tidak punya catatan per hari yang bisa dihitung.

### 5.2 Pengali streak

Ada dua streak dengan tugas berbeda (keputusan Dhimas, 29 Desember 2026):

- **Streak pengali** menentukan pengali XP dan dihitung ketat. Streak hari D adalah jumlah hari aktif berturut-turut yang berakhir di D, dan hari aktif berarti ada transaksi, kebiasaan selesai, to-do selesai, jurnal, tidur, atau sesi fokus yang **lolos aturan 48 jam dan bukan dari transaksi berulang**. Cukup melihat 14 hari ke belakang, karena pengali tertinggi mulai di 14 hari.
- **Streak yang ditampilkan** di kartu maskot selalu sama persis dengan Dashboard: satu fungsi bersama di `src/lib/activity-server.ts` yang dipakai `dashboard-server.ts` dan `getProgress`, dengan jendela 180 hari, termasuk transaksi berulang dan catatan yang telat.

Akibatnya pengali bisa lebih rendah daripada yang tersirat dari angka streak di layar, misalnya setelah mengisi catatan yang sudah lama lewat. Tabel di bawah memakai streak pengali.

| Streak | Pengali |
|---|---|
| 1–2 hari | ×1,0 |
| 3–6 hari | ×1,1 |
| 7–13 hari | ×1,25 |
| 14+ hari | ×1,5 |

XP tiap area di hari itu dikalikan pengali lalu dibulatkan. Total XP hari itu = jumlah area.

### 5.3 Aturan 48 jam

Sebuah catatan hanya menghasilkan XP untuk hari D kalau `createdAt`-nya paling lambat **akhir hari D + 48 jam** di zona waktu pengguna. Mengisi kemarin masih boleh, tapi mencentang kebiasaan sebulan ke belakang tidak menghasilkan XP. Untuk to-do yang dipakai adalah `completedAt`, karena itu memang waktu aksinya. Untuk `HabitLog` yang dipakai `updatedAt`, karena centang bisa diubah pada baris yang sudah ada.

### 5.4 Kurva level dan tahap

XP untuk naik dari level L ke L+1 = `40 + 15 × L`.
Total XP untuk mencapai level n = `40n + 7,5 × n × (n − 1)`.

| Tahap (`stage`) | Mulai level | Total XP | Perkiraan waktu (sekitar 100 XP/hari) |
|---|---|---|---|
| Telur (`egg`) | 0 | 0 | |
| Bayi (`baby`) | 1 | 40 | hari pertama |
| Remaja (`teen`) | 4 | 250 | sekitar 3 hari |
| Kesatria (`knight`) | 10 | 1.075 | sekitar 11 hari |
| Raja (`king`) | 20 | 3.650 | sekitar 5 minggu |

Level terus naik setelah 20, tapi wujud hewan tetap Raja.

Setiap area punya level sendiri dengan rumus yang sama, dihitung dari XP area itu saja. Area `general` hanya masuk ke total. Tahap hewan mengikuti **total level**.

### 5.5 Ekspresi keuangan

Dihitung saat dibaca, tidak disimpan. Data yang dipakai: semua `Budget` bulan berjalan (dijumlahkan) dan pengeluaran (`type = "expense"`) bulan berjalan **di kategori yang punya anggaran bulan itu**, termasuk yang berulang karena itu tetap uang keluar. Pengeluaran di kategori tanpa anggaran tidak dihitung, supaya pengguna yang hanya menganggarkan sebagian kategori tidak selalu melihat hewan sedih (keputusan Dhimas, 30 Desember 2026).

Total ini, untuk ekspresi maupun bar anggaran di kartu maskot, selalu sama dengan total di tab Anggaran: keduanya memakai `loadBudgets` di `src/lib/budget-server.ts`.

- `used` = pengeluaran di kategori beranggaran ÷ total anggaran
- `pace` = `used` ÷ (tanggal hari ini ÷ jumlah hari di bulan ini)

Diperiksa berurutan, aturan pertama yang cocok yang dipakai:

| Ekspresi (`mood`) | Kapan |
|---|---|
| `relaxed` (Santai) | Belum ada anggaran bulan ini |
| `sad` (Sedih) | `used` > 1 |
| `worried` (Cemas) | `used` ≥ 0,85, **atau** tanggal ≥ 8 dan `pace` > 1,15 |
| `happy` (Senang) | `pace` ≤ 0,85 **dan** ada transaksi yang dicatat pengguna (bukan dari transaksi berulang) dalam 3 hari terakhir |
| `relaxed` (Santai) | Selain itu |

Batas `pace` baru berlaku mulai tanggal 8, karena pengguna yang bayar kos atau tagihan di awal bulan akan langsung "cemas" di tanggal 1. Telur tidak punya wajah, jadi ekspresi diabaikan di tahap Telur.

## 6. Model data

Hanya menambah: satu tabel baru dan tiga kolom nullable di `User`.

```prisma
model XpDay {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  date      DateTime // tanggal kalender, format yang sama dengan kolom `date` lain (dateKeyToDate)
  area      String   // "finance"|"habits"|"productivity"|"mind"|"health"|"learning"|"general"
  xp        Int      // sudah termasuk pengali streak
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([userId, date, area])
  @@index([userId, area])
}

model User {
  // ...kolom yang sudah ada...
  mascotAnimal    String?   // "cat"|"pig"|"chicken"|"rabbit"; null = belum memilih
  mascotSeenStage Int?      // tahap terakhir yang animasinya sudah dilihat (0 = telur ... 4 = raja)
  xpFrozenThrough DateTime? // semua hari sampai tanggal ini sudah dikunci di XpDay
  xpDays          XpDay[]
}
```

Usulan awal menyebut dua kolom di `User`. `xpFrozenThrough` ditambahkan supaya hari tanpa aktivitas (yang tidak punya baris `XpDay`) tidak dihitung ulang terus-menerus.

## 7. Cara XP dihitung

Satu fungsi server, misalnya `getProgress(userId)` di `src/lib/xp.ts`, dipanggil saat halaman yang menampilkan level dimuat.

1. Tentukan T = hari ini di zona waktu pengguna. Hari terbuka: T, T−1, T−2. Hari D terkunci kalau akhir D + 48 jam sudah lewat, yaitu D ≤ T−3.
2. **Kunci hari yang belum terkunci:** hitung setiap hari dari `xpFrozenThrough + 1` sampai T−3, upsert barisnya ke `XpDay`, lalu set `xpFrozenThrough = T−3`. Untuk pengguna baru, mulai dari tanggal `User.createdAt`.
3. **Hitung ulang hari terbuka** T−2 sampai T dan upsert barisnya. Area yang XP-nya 0 di hari terbuka dihapus atau diset 0, supaya membatalkan centang ikut membatalkan XP.
4. Total XP = jumlah semua baris `XpDay` pengguna. XP area = jumlah per area. Level dan tahap dihitung dari kurva.
5. Ekspresi dihitung dari data keuangan bulan berjalan (bagian 5.5).

Perhitungan satu hari dipisah jadi fungsi murni `computeDayXp(input, rules)` tanpa akses database, supaya mudah diuji. Pengambilan data untuk satu rentang tanggal dipisah dari perhitungannya. Pengali streak butuh data hingga 14 hari sebelum hari yang dihitung.

Dua permintaan bersamaan aman karena upsert memakai kunci unik `(userId, date, area)`.

**Akibat yang disengaja:** menghapus atau mengubah catatan setelah harinya terkunci tidak mengubah XP. Itulah yang menjamin level tidak turun.

### Backfill

Script `scripts/backfill-xp.ts`, dengan pola yang sama seperti `scripts/backfill-demo-exercises.ts`:

- Default dry run, mencetak host database, jumlah pengguna, dan jumlah hari yang akan dihitung.
- `--apply` baru menulis.
- Idempoten: hanya mengisi hari setelah `xpFrozenThrough` tiap pengguna, jadi aman dijalankan ulang.
- Mengisi riwayat semua pengguna sampai T−3. Aturan 48 jam tetap berlaku, jadi riwayat yang dicatat dengan wajar ikut terhitung.

Catatan: untuk riwayat lama, "kebiasaan aktif" memakai status `isActive` saat ini karena tidak ada catatan kapan kebiasaan dinonaktifkan. Ini hanya memengaruhi bonus "semua kebiasaan selesai" di masa lalu, dan dapat diterima.

## 8. Maskot

### Aset

68 PNG transparan 512×512 dari sheet Gemini yang sudah disetujui, disimpan di `public/mascots/`:

```
public/mascots/{cat|pig|chicken|rabbit}/egg.png
public/mascots/{animal}/{baby|teen|knight|king}-{happy|relaxed|worried|sad}.png
```

Semua gambar memakai garis dasar yang sama dan skala yang konsisten per hewan, jadi bisa ditaruh di kotak yang sama dengan `object-position: bottom`. Tampilkan dengan `next/image`. Hanya gambar milik hewan pengguna yang dimuat.

Masih tertunda: 4 gambar `chicken/teen-*.png` memakai jengger berbentuk hati dan akan diganti setelah sheet perbaikannya ada. Nama file tidak berubah.

### Alur pengguna

1. **Belum memilih hewan** (`mascotAnimal` null): tampil kartu pemilih dengan 4 bayi hewan (ekspresi santai). XP tetap terkumpul sejak awal.
2. **Setelah memilih**: animasi telur menetas. Kalau tahap yang sudah layak didapat lebih dari Bayi (pengguna lama), animasi berlanjut cepat ke tahap itu dengan pesan seperti "Kucingmu langsung tumbuh jadi Kesatria berkat 40 hari catatanmu". Lalu `mascotSeenStage` diset ke tahap saat ini.
3. **Naik tahap**: kalau tahap saat ini > `mascotSeenStage`, tampilkan animasi evolusi sekali, lalu simpan tahap barunya.
4. **Ganti hewan**: bisa dari pengaturan. XP dan tahap tetap, tanpa animasi menetas ulang.

Teks alt contoh: "Kucing tahap Kesatria, sedang senang".

## 9. Cakupan tampilan versi ini

- **Kartu maskot** sebagai komponen mandiri: gambar hewan, nama tahap, level, bar XP menuju level berikutnya, dan kalimat pendek sesuai ekspresi. Versi ini ditaruh di bagian atas Dashboard yang sekarang.
- **Versi ringkas kartu maskot** di halaman Finance, menonjolkan ekspresi dan sisa anggaran (gaya Money Meow).
- **Halaman Level** (misalnya `/progress`): total level, daftar level per area dengan bar XP (gaya daftar skill di Levla), dan pratinjau lima tahap hewan.
- Pemilih hewan, animasi menetas, dan animasi evolusi.

Setelah redesign mobile berjalan, komponen-komponen ini dipindah ke halaman "Hari ini", "Uang", dan "Rapor". Karena itu semuanya dibuat sebagai komponen mandiri yang tidak bergantung pada tata letak halaman sekarang.

## 10. Akun demo

- Seed mengisi `mascotAnimal = "cat"` untuk akun demo, supaya pengunjung langsung melihat maskot tanpa harus memilih.
- `createdAt` di seed sudah mengikuti hari catatannya, jadi aturan 48 jam terpenuhi. Dengan 90 hari data, akun demo akan berada di tahap Raja.
- Seed menghapus baris `XpDay` akun demo dan mengosongkan `xpFrozenThrough` serta `mascotSeenStage`-nya. Tanpa itu, XP lama yang sudah terkunci tetap tersimpan walaupun datanya diganti. Cron reset demo nantinya harus melakukan hal yang sama.
- Backfill XP untuk demo di production dijalankan lewat `scripts/backfill-xp.ts`, **sebelum** kode barunya dirilis (alasannya di bagian 12).
- Seed tidak dijalankan di production, jadi `mascotAnimal = "cat"` untuk akun demo diisi lewat langkah rilis terpisah, hanya kalau masih null.
- Data demo di production sudah basi, jadi ekspresi keuangannya kemungkinan Santai karena tidak ada anggaran bulan ini. Cron reset demo harian sudah ada di daftar pekerjaan terpisah.

## 11. Pengujian

- Unit test `computeDayXp`: setiap sumber XP, batas harian, bonus semua kebiasaan, pengecualian transaksi berulang, aturan 48 jam, deteksi Rekor Pribadi.
- Unit test kurva: total XP per level, pemetaan level ke tahap (0, 1, 4, 10, 20 sebagai batas), progres menuju level berikutnya.
- Unit test pengali streak dan aturan ekspresi, termasuk batas tanggal 8 dan kasus tanpa anggaran.
- Test database: hari yang terkunci tidak berubah walaupun catatannya dihapus; hari terbuka berubah saat centang dibatalkan; backfill idempoten.
- Pemeriksaan tampilan di lebar 390px, terang dan gelap.

## 12. Rilis ke production

Sama dengan prosedur PR #3:

1. Pastikan integrasi Vercel ↔ GitHub jalan. Per 7 Desember, `main` belum menerima deploy apa pun sejak merge PR #3.
2. Cek skema production (read-only), tunjukkan SQL dari `prisma migrate diff`, pastikan hanya `CREATE TABLE`, `ADD COLUMN` nullable, `CREATE INDEX`, dan satu `ADD CONSTRAINT` (foreign key `XpDay` ke `User`), tanpa `DROP`, lalu `prisma db push` dengan `DATABASE_URL_UNPOOLED` setelah disetujui.
3. `scripts/backfill-xp.ts` dry run ke production, cek host dan jumlahnya, lalu `--apply` setelah disetujui. **Harus sebelum merge:** begitu kode baru jalan, membuka aplikasi mengunci hari sejak `User.createdAt`, dan backfill tidak bisa lagi mengisi riwayat sebelum tanggal itu. Akun demo punya riwayat seperti itu.
4. Isi `mascotAnimal = "cat"` untuk akun demo, hanya kalau masih null, setelah disetujui.
5. Merge, tunggu deploy Production Ready.
6. Verifikasi halaman Level dan kartu maskot dengan akun demo, hanya membaca.

## 13. Keputusan yang diambil Claude (mohon dicek)

- Riwayat lama ikut dihitung, dengan animasi menetas lalu tumbuh cepat untuk pengguna lama.
- "Baca buku" diganti catatan TIL di area Belajar.
- Transaksi dari transaksi berulang tidak menghasilkan XP, dan tidak dihitung sebagai "baru mencatat" untuk ekspresi Senang.
- Gerakan olahraga yang baru pertama kali dicatat tidak dihitung sebagai Rekor Pribadi untuk XP.
- Kolom ketiga `xpFrozenThrough` di `User`.
- Sistem level dibangun sekarang di atas tampilan yang ada, sebagai komponen mandiri, sebelum redesign mobile dimulai.
- Hewan bisa diganti kapan saja tanpa kehilangan XP.
- Akun demo memakai kucing.

## 14. Diserahkan ke pembangun

- Bentuk respons API dan apakah `getProgress` dipanggil lewat route API atau langsung di server component.
- Detail animasi menetas dan evolusi (durasi, efek), selama tidak memperlambat halaman.
- Kalimat pendek per ekspresi dan nama area dalam id/en.
- Cara mengambil data per rentang tanggal secara efisien, termasuk index tambahan kalau dibutuhkan (tetap hanya menambah).
