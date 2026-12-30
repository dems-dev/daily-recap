/**
 * Demo data for local development: the same reset the nightly cron runs
 * (src/lib/demo-reset.ts). Safe to re-run; it only touches the demo account.
 */
import { PrismaClient } from '@prisma/client'
import { DEFAULT_TIMEZONE, todayKey } from '../src/lib/date'
import { DEMO_EMAIL } from '../src/lib/demo'
import { resetDemo } from '../src/lib/demo-reset'

const prisma = new PrismaClient()

async function main() {
  const started = performance.now()
  const { totalXp, level, stage } = await resetDemo(prisma, { email: DEMO_EMAIL, today: todayKey(DEFAULT_TIMEZONE) })
  console.log(`${DEMO_EMAIL} reset in ${Math.round(performance.now() - started)} ms: ${totalXp} XP, level ${level}, stage ${stage}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
