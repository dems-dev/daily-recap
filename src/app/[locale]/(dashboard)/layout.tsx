import { Suspense } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { BottomNav } from "@/components/layout/BottomNav";
import { Header } from "@/components/layout/Header";
import { PageTransition } from "@/components/layout/PageTransition";
import { TodayDate } from "@/components/layout/TodayDate";
import { DataVersionProvider } from "@/hooks/use-json";
import { QuickAddProvider } from "@/components/quick-add/QuickAddProvider";
import { todayKey } from "@/lib/date";
import { getCurrentUser } from "@/lib/session";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DataVersionProvider>
      <QuickAddProvider>
        <div className="app-shell flex h-screen overflow-hidden">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <Header
              date={
                <Suspense>
                  <UserToday />
                </Suspense>
              }
            />
            {/* pb-24 on mobile clears the fixed BottomNav */}
            <main className="flex-1 overflow-y-auto p-4 pb-24 md:p-6 md:pb-6 lg:p-8">
              <PageTransition>{children}</PageTransition>
            </main>
          </div>
          <BottomNav />
        </div>
      </QuickAddProvider>
    </DataVersionProvider>
  );
}

/** Streams in, so looking up the user's timezone does not hold back the page. */
async function UserToday() {
  const user = await getCurrentUser();
  return user && <TodayDate today={todayKey(user.timezone)} timeZone={user.timezone} />;
}
