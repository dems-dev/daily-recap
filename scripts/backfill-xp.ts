/**
 * Fills XpDay with every user's history, so existing users do not start at
 * level 0.
 *
 *   npx tsx scripts/backfill-xp.ts            # dry run, prints what it would compute
 *   npx tsx scripts/backfill-xp.ts --apply    # writes
 *
 * It is idempotent: days up to a user's `xpFrozenThrough` are never recomputed,
 * and only XpDay and that column are written. `DATABASE_URL` decides which
 * database is hit, so check the host it prints before passing --apply.
 */
import { PrismaClient } from "@prisma/client";
import { addDays, dateKeyInTz, dateToKey, daysBetween, resolveTimezone, todayKey } from "../src/lib/date";
import { levelProgress, stageForLevel } from "../src/lib/xp-rules";
import { earliestActivityDay, syncXpDays } from "../src/lib/xp-sync";

async function main() {
  const apply = process.argv.includes("--apply");
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  const host = new URL(url.replace(/^postgres(ql)?:/, "https:")).host;
  console.log(`${apply ? "APPLY" : "DRY RUN"} against ${host}`);

  const prisma = new PrismaClient();
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, email: true, timezone: true, createdAt: true, xpFrozenThrough: true },
    });
    console.log(`users: ${users.length}`);
    console.log("email | xpFrozenThrough | from | days");

    for (const user of users) {
      const timeZone = resolveTimezone(user.timezone);
      const today = todayKey(timeZone);
      const frozen = user.xpFrozenThrough && dateToKey(user.xpFrozenThrough);
      const earliest = await earliestActivityDay(prisma, user.id, timeZone);
      // The same starting point syncXpDays picks.
      const from = frozen ? addDays(frozen, 1) : (earliest ?? dateKeyInTz(user.createdAt, timeZone));
      console.log(`${user.email} | ${frozen ?? "-"} | ${from} | ${Math.max(0, daysBetween(from, today) + 1)}`);
      if (!apply) continue;

      await syncXpDays(prisma, user.id, timeZone, today, { from });
      const { _sum } = await prisma.xpDay.aggregate({ where: { userId: user.id }, _sum: { xp: true } });
      const totalXp = _sum.xp ?? 0;
      const { level } = levelProgress(totalXp);
      console.log(`  -> ${totalXp} XP, level ${level}, stage ${stageForLevel(level)}`);
    }
    if (!apply) console.log("Nothing was written. Re-run with --apply to write.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
