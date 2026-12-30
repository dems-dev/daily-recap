/**
 * The last stage whose animation this visitor saw on the demo account. Kept in
 * the tab instead of the database, so every visit gets the animation once.
 * sessionStorage can throw when the browser blocks it.
 */
const KEY = "demo-seen-stage";

/** -1 when nothing was shown yet. */
export function readDemoSeenStage(): number {
  try {
    const stage = Number(sessionStorage.getItem(KEY) ?? -1);
    return Number.isInteger(stage) ? stage : -1;
  } catch {
    return -1;
  }
}

export function writeDemoSeenStage(stage: number) {
  try {
    sessionStorage.setItem(KEY, String(stage));
  } catch {
    // The animation may show again on the next page; nothing else is lost.
  }
}
