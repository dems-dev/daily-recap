"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/routing";

export default function NotFound() {
  const t = useTranslations("NotFound");

  return (
    <main className="app-shell flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-primary/10 text-primary" aria-hidden>
        <Compass className="size-8" />
      </span>
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{t("description")}</p>
      </div>
      <Button className="h-11 gap-2 px-5" nativeButton={false} render={<Link href="/" />}>
        <ArrowLeft className="size-4" /> {t("back")}
      </Button>
    </main>
  );
}
