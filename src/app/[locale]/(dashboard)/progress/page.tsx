import { Suspense } from "react";
import { ProgressView } from "@/components/mascot/ProgressView";
import { Skeleton } from "@/components/ui/skeleton";
import { redirect } from "@/i18n/routing";
import { todayKey } from "@/lib/date";
import { materializeRecurring } from "@/lib/recurring-server";
import { getCurrentUser } from "@/lib/session";
import { getProgress } from "@/lib/xp-server";

/** Rendered on the server, like the dashboard. */
export default async function ProgressPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;

  return (
    <Suspense fallback={<ProgressSkeleton />}>
      <ProgressContent locale={locale} />
    </Suspense>
  );
}

async function ProgressContent({ locale }: { locale: string }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect({ href: "/login", locale });
    return null;
  }

  await materializeRecurring(user.id, todayKey(user.timezone));
  return <ProgressView progress={await getProgress(user.id)} />;
}

function ProgressSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Skeleton className="h-10 w-40" />
      <Skeleton className="h-40 rounded-xl" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
