export const MOODS = ["happy", "relaxed", "worried", "sad"] as const;
export type Mood = (typeof MOODS)[number];

export const MOOD_RULES = {
  worriedUsed: 0.85,
  worriedPace: 1.15,
  happyPace: 0.85,
  /** Rent and bills land early in the month, so pace is not judged before this date. */
  paceFromDay: 8,
  recentDays: 3,
} as const;

/** The mascot's expression from this month's budget; the first matching rule wins. */
export function financeMood(input: {
  budgetTotal: number;
  spent: number;
  dayOfMonth: number;
  daysInMonth: number;
  loggedRecently: boolean;
}): Mood {
  if (input.budgetTotal <= 0) return "relaxed";

  const used = input.spent / input.budgetTotal;
  const pace = used / (input.dayOfMonth / input.daysInMonth);

  if (used > 1) return "sad";
  if (used >= MOOD_RULES.worriedUsed) return "worried";
  if (input.dayOfMonth >= MOOD_RULES.paceFromDay && pace > MOOD_RULES.worriedPace) return "worried";
  if (pace <= MOOD_RULES.happyPace && input.loggedRecently) return "happy";
  return "relaxed";
}
