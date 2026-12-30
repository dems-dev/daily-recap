import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { badRequest, readJson, serverError, unauthorized, validationError } from "@/lib/api";
import { isMonthKey, monthKeyOf, parseMonthKey, todayKey } from "@/lib/date";
import { loadBudgets } from "@/lib/budget-server";
import { budgetSchema } from "@/lib/finance";
import { materializeRecurring } from "@/lib/recurring-server";

/** Budgets for a month with what has been spent: GET /api/finance/budgets?month=YYYY-MM */
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    const month = new URL(req.url).searchParams.get("month") ?? monthKeyOf(todayKey(user.timezone));
    if (!isMonthKey(month)) return badRequest("Invalid month");

    await materializeRecurring(user.id, todayKey(user.timezone));

    return NextResponse.json({
      month,
      currency: user.currency,
      budgets: await loadBudgets(user.id, month),
    });
  } catch (error) {
    return serverError(error);
  }
}

/** Create or replace the budget for one category and month. */
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    const parsed = budgetSchema.safeParse(await readJson(req));
    if (!parsed.success) return validationError(parsed.error);

    const { category, amount, month: monthKey } = parsed.data;
    const { year, month } = parseMonthKey(monthKey);

    const budget = await prisma.budget.upsert({
      where: { userId_category_month_year: { userId: user.id, category, month, year } },
      update: { amount },
      create: { userId: user.id, category, amount, month, year },
    });

    return NextResponse.json({ id: budget.id }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
