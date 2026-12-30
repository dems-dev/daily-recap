import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser, type CurrentUser } from "@/lib/session";
import { readJson, serverError, unauthorized, validationError } from "@/lib/api";
import { todayKey } from "@/lib/date";
import { isDemoEmail } from "@/lib/demo";
import { progressPatchSchema } from "@/lib/mascot";
import { materializeRecurring } from "@/lib/recurring-server";
import { getProgress } from "@/lib/xp-server";

async function currentProgress(user: CurrentUser) {
  await materializeRecurring(user.id, todayKey(user.timezone));
  return NextResponse.json(await getProgress(user.id));
}

/** Level, stage, mood and XP per area. The user id comes from the session only. */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    return await currentProgress(user);
  } catch (error) {
    return serverError(error);
  }
}

/** Pick the mascot, or remember which stage animation was shown. */
export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    const parsed = progressPatchSchema.safeParse(await readJson(req));
    if (!parsed.success) return validationError(parsed.error);
    const { animal, seenStage } = parsed.data;

    await prisma.user.update({
      where: { id: user.id },
      // Visitors share the demo account; what each one has seen stays in their own tab.
      data: { mascotAnimal: animal, mascotSeenStage: isDemoEmail(user.email) ? undefined : seenStage },
    });
    return await currentProgress(user);
  } catch (error) {
    return serverError(error);
  }
}
