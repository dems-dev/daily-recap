import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import id from "../../../messages/id.json";
import { NAV } from "./Sidebar";
import { pageTitleKey } from "./PageTitle";

const lookup = (messages: object, key: string) =>
  key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);

/** Message key of the <h1> on each page. The dashboard is missing because its heading is the greeting. */
const HEADINGS: Record<string, string> = {
  "/recap": "Recap.pageTitle",
  "/progress": "Progress.pageTitle",
  "/finance": "Finance.title",
  "/productivity/todos": "Todos.pageTitle",
  "/productivity/habits": "Habits.pageTitle",
  "/productivity/goals": "Productivity.goalsTitle",
  "/productivity/pomodoro": "Productivity.pomodoroTitle",
  "/mind/journal": "Journal.pageTitle",
  "/mind/meditation": "Meditation.title",
  "/health/workout": "Workout.title",
  "/health/nutrition": "Nutrition.title",
  "/health/sleep": "Sleep.pageTitle",
  "/health/body": "Health.bodyTitle",
  "/learning/books": "Learning.booksTitle",
  "/learning/skills": "Learning.skillsTitle",
  "/learning/til": "Learning.tilTitle",
  "/assistant": "Assistant.pageTitle",
  "/analytics": "Analytics.pageTitle",
  "/settings": "Settings.pageTitle",
};

describe("page names", () => {
  it("are the same in the menu, the tab and the heading", () => {
    const paths = NAV.flatMap((g) => g.items.map((i) => i.href)).filter((href) => href !== "/");
    for (const messages of [id, en])
      for (const path of paths)
        expect(lookup(messages, HEADINGS[path]), path).toBe(lookup(messages, pageTitleKey(path)!));
  });
});

describe("pageTitleKey", () => {
  it("tells the workout page and its records apart", () => {
    expect(pageTitleKey("/id/health/workout")).toBe("Navigation.workout");
    expect(pageTitleKey("/id/health/workout/records")).toBe("Workout.records.title");
    expect(lookup(id, "Navigation.workout")).not.toBe(lookup(id, "Workout.records.title"));
  });

  it("ignores the locale prefix and a trailing slash", () => {
    for (const path of ["/", "/id", "/en", "/en/"]) expect(pageTitleKey(path)).toBe("Navigation.dashboard");
    expect(pageTitleKey("/en/recap/")).toBe("Navigation.recap");
  });

  it("uses the same label as the menu for finance", () => {
    expect(pageTitleKey("/id/finance")).toBe("Navigation.transactions");
  });

  it("covers the pages outside the menu", () => {
    expect(pageTitleKey("/id/login")).toBe("Auth.login");
    expect(pageTitleKey("/id/register")).toBe("Auth.register");
    expect(pageTitleKey("/en/welcome")).toBe("Landing.tagline");
  });

  it("matches nothing for unknown paths, including children of known ones", () => {
    for (const path of ["/id/nope", "/id/health", "/id/finance/x", "/identity"]) expect(pageTitleKey(path)).toBeNull();
  });

  it("points at text that exists in both languages", () => {
    const paths = [...NAV.flatMap((g) => g.items.map((i) => i.href)), "/login", "/register", "/welcome", "/health/workout/records"];
    for (const messages of [id, en])
      for (const path of paths) expect(lookup(messages, pageTitleKey(path)!), path).toEqual(expect.any(String));
  });
});
