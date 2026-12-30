import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { serverError, unauthorized } from "@/lib/api";
import { isCronRequest } from "@/lib/cron";
import { DEFAULT_TIMEZONE, todayKey } from "@/lib/date";
import { DEMO_EMAIL } from "@/lib/demo";
import { resetDemo } from "@/lib/demo-reset";

// Seconds. Above resetDemo's transaction timeout.
export const maxDuration = 60;

/** Nightly reset of the demo account at 03:00 WIB. Called by Vercel Cron (see vercel.json). */
export async function GET(req: Request) {
  if (!isCronRequest(req)) return unauthorized();

  try {
    return NextResponse.json(await resetDemo(prisma, { email: DEMO_EMAIL, today: todayKey(DEFAULT_TIMEZONE) }));
  } catch (error) {
    return serverError(error);
  }
}
