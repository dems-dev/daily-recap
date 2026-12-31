import { describe, expect, it } from "vitest";
import {
  bmi,
  bmiCategory,
  goalFor,
  goalForCategory,
  isMinor,
  idealWeightRange,
  bmr,
  tdee,
  targetCalories,
  macros,
  ageFromBirthYear,
  ACTIVITY_FACTORS,
} from "./body-insights";

describe("bmi", () => {
  it("computes weight / height²", () => {
    expect(bmi(80, 178)).toBeCloseTo(25.25, 1);
    expect(bmi(60, 170)).toBeCloseTo(20.76, 1);
  });
});

describe("bmiCategory", () => {
  it("classifies on the standard WHO cut-offs", () => {
    expect(bmiCategory(18.4)).toBe("underweight");
    expect(bmiCategory(18.5)).toBe("normal");
    expect(bmiCategory(24.9)).toBe("normal");
    expect(bmiCategory(25)).toBe("overweight");
    expect(bmiCategory(29.9)).toBe("overweight");
    expect(bmiCategory(30)).toBe("obese");
  });
});

describe("goalForCategory", () => {
  it("maps a category to a recommendation goal", () => {
    expect(goalForCategory("underweight")).toBe("gain");
    expect(goalForCategory("normal")).toBe("maintain");
    expect(goalForCategory("overweight")).toBe("lose");
    expect(goalForCategory("obese")).toBe("lose");
  });
});

describe("idealWeightRange", () => {
  it("uses BMI 18.5–24.9 for the height", () => {
    const r = idealWeightRange(178);
    expect(r.min).toBeCloseTo(58.6, 1);
    expect(r.max).toBeCloseTo(78.9, 1);
    expect(r.min).toBeLessThan(r.max);
  });
});

describe("bmr (Mifflin–St Jeor)", () => {
  it("adds 5 for males, subtracts 161 for females", () => {
    expect(bmr("male", 80, 178, 30)).toBeCloseTo(1767.5, 1);
    expect(bmr("female", 80, 178, 30)).toBeCloseTo(1601.5, 1);
    // The only difference between the sexes is the +5 / −161 constant (166 apart).
    expect(bmr("male", 80, 178, 30) - bmr("female", 80, 178, 30)).toBeCloseTo(166, 1);
  });
});

describe("tdee", () => {
  it("multiplies BMR by the activity factor", () => {
    expect(tdee(1767.5, "moderate")).toBeCloseTo(1767.5 * ACTIVITY_FACTORS.moderate, 1);
    expect(tdee(1767.5, "sedentary")).toBeLessThan(tdee(1767.5, "veryActive"));
  });
});

describe("targetCalories", () => {
  it("applies a deficit, surplus, or maintenance", () => {
    expect(targetCalories(2700, "lose")).toBe(2200);
    expect(targetCalories(2700, "gain")).toBe(3000);
    expect(targetCalories(2700, "maintain")).toBe(2700);
  });
  it("never goes below a 1200 floor when losing", () => {
    expect(targetCalories(1500, "lose")).toBe(1200);
  });
});

describe("macros", () => {
  it("is protein-forward and roughly adds up to the calorie target", () => {
    const m = macros(2000, 80);
    expect(m.protein).toBe(144); // 1.8 g/kg
    expect(m.fat).toBe(56); // 25% of kcal
    expect(m.carbs).toBe(230);
    const kcal = m.protein * 4 + m.carbs * 4 + m.fat * 9;
    expect(Math.abs(kcal - 2000)).toBeLessThanOrEqual(10);
  });
  it("never returns negative carbs", () => {
    expect(macros(800, 120).carbs).toBeGreaterThanOrEqual(0);
  });
});

describe("ageFromBirthYear", () => {
  it("is the whole-year difference", () => {
    expect(ageFromBirthYear(1996, new Date("2026-10-07T00:00:00Z"))).toBe(30);
    expect(ageFromBirthYear(2030, new Date("2026-10-07T00:00:00Z"))).toBe(0); // clamped
  });
});

describe("goalFor", () => {
  it("never aims below a healthy weight: BMI 17.3 with a 40 kg target gains", () => {
    expect(bmi(50, 170)).toBeCloseTo(17.3, 1);
    expect(goalFor(50, 170, 40)).toBe("gain");
  });
  it("counts a target below the healthy range as the bottom of that range", () => {
    // 170 cm: the range starts at 53.5 kg.
    expect(goalFor(60, 170, 45)).toBe("lose");
    expect(goalFor(53.8, 170, 45)).toBe("maintain");
  });
  it("never says lose under BMI 18.5, whatever the target", () => {
    const { min } = idealWeightRange(170);
    for (let weight = 35; weight < min; weight += 0.5) {
      for (const target of [undefined, 30, 45, 53, 60]) expect(goalFor(weight, 170, target)).not.toBe("lose");
    }
  });
  it("follows a healthy target, and the BMI category without one", () => {
    expect(goalFor(70, 170, 65)).toBe("lose");
    expect(goalFor(60, 170, 65)).toBe("gain");
    expect(goalFor(65.3, 170, 65)).toBe("maintain");
    expect(goalFor(60, 170)).toBe("maintain");
  });
  it("needs a weight, and a height or a target", () => {
    expect(goalFor(null, 170, 60)).toBeNull();
    expect(goalFor(60, null)).toBeNull();
    expect(goalFor(60, null, 55)).toBe("lose");
  });
  it("an adult with BMI 28 and no target gets the same numbers as before", () => {
    const weight = 81;
    expect(bmi(weight, 170)).toBeCloseTo(28, 1);
    const goal = goalFor(weight, 170);
    expect(goal).toBe("lose");
    // BMR 1727.5 x 1.55 - 500
    const calories = targetCalories(tdee(bmr("male", weight, 170, 30), "moderate"), goal!);
    expect(calories).toBeCloseTo(2177.6, 1);
    expect(macros(calories, weight)).toEqual({ protein: 146, fat: 60, carbs: 263 });
  });
});

describe("isMinor", () => {
  const now = new Date("2026-10-07T00:00:00Z");
  it("is true at 17 and false at 18", () => {
    expect(isMinor(2009, now)).toBe(true);
    expect(isMinor(2008, now)).toBe(false);
  });
  it("is false without a birth year", () => {
    expect(isMinor(undefined, now)).toBe(false);
  });
});
