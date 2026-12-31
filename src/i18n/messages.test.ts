import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import en from "../../messages/en.json";
import id from "../../messages/id.json";

const keys = (node: object, prefix = ""): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    value !== null && typeof value === "object" ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`]
  );

describe("messages", () => {
  it("has the same keys in id and en", () => {
    expect(keys(id).sort()).toEqual(keys(en).sort());
  });
});

describe("decimals in insight texts", () => {
  const params = { delta: 1.2, high: 4.5, low: 3.3, good: 4.7, short: 2.6, avg: 4.7, pct: 40, weekday: "Selasa", direction: "higher", days: 5, total: 7 };
  const texts = (locale: "id" | "en") => {
    const t = createTranslator({ locale, messages: { id, en }[locale] });
    return [
      ...(["betterMoodWithHabits", "mostProductiveDay", "weekendMood", "betterMoodAfterSleep", "moreTasksAfterSleep"] as const).map((key) =>
        t(`Analytics.insights.${key}`, params)
      ),
      t("Recap.highlights.moodAvg", params),
    ];
  };

  it("use a comma in Indonesian and a point in English", () => {
    for (const text of texts("id")) {
      expect(text).toMatch(/\d,\d/);
      expect(text).not.toMatch(/\d\.\d/);
    }
    for (const text of texts("en")) {
      expect(text).toMatch(/\d\.\d/);
      expect(text).not.toMatch(/\d,\d/);
    }
  });

  it("leave money, which is already text, alone", () => {
    const t = createTranslator({ locale: "id", messages: id });
    expect(t("Analytics.insights.biggestSpendingDay", { weekday: "Sabtu", pct: 40, avg: "Rp 450.000" })).toContain("(Rp 450.000)");
  });
});
