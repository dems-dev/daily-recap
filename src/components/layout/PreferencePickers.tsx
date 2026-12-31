"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { Flag } from "@/components/ui/flag";
import { usePathname, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string; icon: React.ReactNode };

function Segmented({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option[];
  value: string | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-xl bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4 [&_svg]:shrink-0",
            o.value === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Applies at once and is remembered on this device. Only render it on the client: the server does not know the theme. */
export function ThemePicker() {
  const t = useTranslations("Header");
  const { theme, setTheme } = useTheme();

  return (
    <Segmented
      label={t("theme")}
      value={theme}
      onChange={setTheme}
      options={[
        { value: "light", label: t("light"), icon: <Sun aria-hidden /> },
        { value: "dark", label: t("dark"), icon: <Moon aria-hidden /> },
        { value: "system", label: t("systemShort"), icon: <Monitor aria-hidden /> },
      ]}
    />
  );
}

/** Switches the page language, like the desktop header. The language saved in the profile stays as it is. */
export function LanguagePicker() {
  const t = useTranslations("Header");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  return (
    <Segmented
      label={t("language")}
      value={locale}
      onChange={(next) => router.replace(pathname, { locale: next as "id" | "en" })}
      options={[
        { value: "id", label: "Indonesia", icon: <Flag country="id" /> },
        { value: "en", label: "English", icon: <Flag country="gb" /> },
      ]}
    />
  );
}
