"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, Plus, type LucideIcon } from "lucide-react";
import { MenuSheet } from "@/components/layout/MenuSheet";
import { NAV, navLabelKey } from "@/components/layout/Sidebar";
import { useQuickAdd } from "@/components/quick-add/QuickAddProvider";
import { Link, usePathname } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** Pages with their own slot. Everything else is in the menu. */
const TAB_HREFS = ["/", "/finance", "/recap"];
const TABS = TAB_HREFS.map((href) => NAV.flatMap((g) => g.items).find((i) => i.href === href)!);

const slotClass = (active: boolean) =>
  cn(
    "flex h-full min-w-0 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
    active ? "text-primary" : "text-muted-foreground"
  );

function Slot({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <>
      <Icon className="size-6" aria-hidden />
      <span className="max-w-full truncate">{label}</span>
    </>
  );
}

export function BottomNav() {
  const t = useTranslations("Navigation");
  const tQuick = useTranslations("QuickAdd");
  const pathname = usePathname();
  const { openQuickAdd } = useQuickAdd();
  // The page the menu was opened on, so any navigation closes it, including the browser's own back.
  const [menuPath, setMenuPath] = useState<string | null>(null);

  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

  const tabs = TABS.map((item) => {
    const active = isActive(item.href);
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={slotClass(active)}>
        <Slot icon={item.icon} label={t(navLabelKey(item))} />
      </Link>
    );
  });

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/90 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="grid h-16 grid-cols-5 items-center gap-1">
        {tabs.slice(0, 2)}
        <button
          type="button"
          onClick={() => openQuickAdd()}
          aria-label={tQuick("title")}
          className="mx-auto -mt-6 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background outline-none transition-transform focus-visible:ring-ring active:scale-95"
        >
          <Plus className="size-7" aria-hidden />
        </button>
        {tabs.slice(2)}
        <button
          type="button"
          onClick={() => setMenuPath(pathname)}
          aria-haspopup="dialog"
          className={slotClass(!TAB_HREFS.some(isActive))}
        >
          <Slot icon={Menu} label={t("menu")} />
        </button>
      </div>
      <MenuSheet
        open={menuPath === pathname}
        onOpenChange={(open) => setMenuPath(open ? pathname : null)}
        exclude={TAB_HREFS}
        isActive={isActive}
      />
    </nav>
  );
}
