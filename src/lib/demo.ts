/** The public demo account. Its data is rebuilt by resetDemo (demo-reset.ts). */
export const DEMO_EMAIL = "demo@dailyrecap.com";
/** Not a secret: the welcome page signs visitors in with it. */
export const DEMO_PASSWORD = "demo1234";

export function isDemoEmail(email: string): boolean {
  return email === DEMO_EMAIL;
}
