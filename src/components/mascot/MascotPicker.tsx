"use client";

import { useTranslations } from "next-intl";
import { MascotImage } from "@/components/mascot/MascotImage";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ANIMALS, type Animal } from "@/lib/mascot";
import { cn } from "@/lib/utils";

/** The four baby animals as buttons. Also used in Settings to change the animal. */
export function AnimalOptions({
  value,
  disabled,
  onPick,
}: {
  value?: Animal | null;
  disabled?: boolean;
  onPick: (animal: Animal) => void;
}) {
  const t = useTranslations("Progress");

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {ANIMALS.map((animal) => (
        <button
          key={animal}
          type="button"
          disabled={disabled}
          aria-pressed={value === animal}
          onClick={() => onPick(animal)}
          className={cn(
            "flex flex-col items-center gap-1 rounded-xl border bg-background/50 p-3 text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
            value === animal && "border-primary bg-primary/10"
          )}
        >
          <MascotImage animal={animal} stage="baby" mood="relaxed" size={88} />
          {t(`animal.${animal}`)}
        </button>
      ))}
    </div>
  );
}

export function MascotPicker({ busy, onPick }: { busy: boolean; onPick: (animal: Animal) => void }) {
  const t = useTranslations("Progress");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("pickTitle")}</CardTitle>
        <CardDescription>{t("pickSubtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <AnimalOptions disabled={busy} onPick={onPick} />
      </CardContent>
    </Card>
  );
}
