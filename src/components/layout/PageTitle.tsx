"use client";

import { useParams, usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { NAV, navLabelKey } from "@/components/layout/Sidebar";

const APP_NAME = "Daily Recap";

/** Message keys for the pages that are not in the menu. */
const OTHER_PAGES: Record<string, string> = {
  "/login": "Auth.login",
  "/register": "Auth.register",
  "/welcome": "Landing.tagline",
  "/health/workout/records": "Workout.records.title",
};

/** Message key for a path, with or without its locale prefix. Null when no page matches. */
export function pageTitleKey(pathname: string): string | null {
  const path = pathname.replace(/^\/(id|en)(?=\/|$)/, "").replace(/\/$/, "") || "/";
  const item = NAV.flatMap((group) => group.items).find((i) => i.href === path);
  return item ? `Navigation.${navLabelKey(item)}` : (OTHER_PAGES[path] ?? null);
}

/**
 * The browser tab title. Nearly every page is a client component and cannot export
 * metadata, so this renders the only <title>: do not set `title` in a metadata export.
 */
export function PageTitle() {
  const t = useTranslations();
  const pathname = usePathname();
  // Only the [...rest] catch-all, which renders the 404 page, has this param.
  const { rest } = useParams();
  const key = rest ? "NotFound.title" : pageTitleKey(pathname);

  return <title>{key ? `${t(key)} | ${APP_NAME}` : APP_NAME}</title>;
}
