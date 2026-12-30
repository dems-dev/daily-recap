"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PawPrint } from "lucide-react";
import { useFailureToast } from "@/components/common";
import { AnimalOptions } from "@/components/mascot/MascotPicker";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { sendJson, useJson } from "@/hooks/use-json";
import { useRouter } from "@/i18n/routing";
import type { Animal } from "@/lib/mascot";
import type { Progress } from "@/lib/xp-server";

/** Change the animal. XP and stage stay, so nothing hatches again. */
export function MascotSettings() {
  const t = useTranslations("Progress");
  const tc = useTranslations("Common");
  const router = useRouter();
  const onFail = useFailureToast();
  const { data, reload } = useJson<Progress>("/api/progress");
  const [busy, setBusy] = useState(false);

  const change = async (animal: Animal) => {
    if (animal === data?.animal) return;
    setBusy(true);
    try {
      await sendJson("/api/progress", "PATCH", { animal });
      toast.add({ title: tc("saved"), type: "success" });
      reload();
      router.refresh();
    } catch (err) {
      onFail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PawPrint className="size-4" aria-hidden /> {t("changeAnimal")}
        </CardTitle>
        <CardDescription>{t("changeAnimalHint")}</CardDescription>
      </CardHeader>
      <CardContent>
        <AnimalOptions value={data?.animal} disabled={busy || !data} onPick={change} />
      </CardContent>
    </Card>
  );
}
