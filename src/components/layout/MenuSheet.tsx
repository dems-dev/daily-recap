"use client";

import { useTranslations } from "next-intl";
import { signOut, useSession } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { LanguagePicker, ThemePicker } from "@/components/layout/PreferencePickers";
import { navLabelKey, VISIBLE_NAV } from "@/components/layout/Sidebar";
import { useCloseWatcher } from "@/hooks/use-close-watcher";
import { useMe } from "@/hooks/use-me";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** Groups with only a page or two on mobile, shown together under "more". */
const MERGED = ["overview", "insights", "system"];

function menuGroups(exclude: string[], showAssistant: boolean) {
  const groups = VISIBLE_NAV.map((g) => ({
    ...g,
    items: g.items.filter((i) => !exclude.includes(i.href) && (i.key !== "assistant" || showAssistant)),
  })).filter((g) => g.items.length > 0);

  return [
    ...groups.filter((g) => !MERGED.includes(g.key)),
    { key: "more", items: groups.filter((g) => MERGED.includes(g.key)).flatMap((g) => g.items) },
  ];
}

/** The full-height mobile menu. `exclude` holds the pages that have their own bottom nav slot. */
export function MenuSheet({
  open,
  onOpenChange,
  exclude,
  isActive,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exclude: string[];
  isActive: (href: string) => boolean;
}) {
  const t = useTranslations("Navigation");
  const { data: session } = useSession();
  const { data: me } = useMe(open);
  useCloseWatcher(open, () => onOpenChange(false));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="content-start gap-6 max-md:h-[calc(100dvh-env(safe-area-inset-top))] max-md:max-h-none">
        <DialogTitle className="text-2xl font-bold">{t("menu")}</DialogTitle>

        <nav aria-label={t("menu")} className="space-y-5">
          {menuGroups(exclude, !!me?.aiEnabled).map((group) => (
            <section key={group.key} aria-labelledby={`menu-${group.key}`}>
              <h3 id={`menu-${group.key}`} className="mb-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
                {t(group.key)}
              </h3>
              <ul className="grid grid-cols-4 gap-x-1 gap-y-2">
                {group.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => onOpenChange(false)}
                        aria-current={active ? "page" : undefined}
                        className="flex h-full flex-col items-center gap-1.5 rounded-xl px-0.5 py-1.5 text-center text-xs leading-tight font-medium outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
                      >
                        <span
                          className={cn(
                            "flex size-12 items-center justify-center rounded-2xl",
                            active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                          )}
                        >
                          <item.icon className="size-5" aria-hidden />
                        </span>
                        {t(navLabelKey(item))}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>

        <div className="space-y-3 border-t pt-5">
          <ThemePicker />
          <LanguagePicker />
        </div>

        <div className="flex items-center gap-3 border-t pt-5">
          <Avatar className="size-10">
            <AvatarFallback className="bg-primary text-primary-foreground">{session?.user?.name?.charAt(0) || "U"}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-semibold">{session?.user?.name}</span>
            <span className="truncate text-xs text-muted-foreground">{session?.user?.email}</span>
          </div>
          <Button variant="outline" className="h-11 gap-2" onClick={() => signOut({ redirectTo: "/login" })}>
            <LogOut aria-hidden /> {t("logout")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
