import { Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** A card of the Today page: title on the left, a count or link on the right. */
export function TodaySection({
  title,
  aside,
  className,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={className}>
      <CardHeader className="flex min-h-7 flex-row items-center justify-between gap-3">
        <CardTitle className="text-[17px] font-semibold">
          <h2>{title}</h2>
        </CardTitle>
        {aside}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">{children}</CardContent>
    </Card>
  );
}

export function SectionCount({ done, total }: { done: number; total: number }) {
  return total > 0 ? (
    <span className="text-sm font-semibold text-muted-foreground tabular-nums">
      {done}/{total}
    </span>
  ) : null;
}

export function SectionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="-my-2 -mr-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
    </Link>
  );
}

/** Round tick with a 44px touch target. */
export function RoundCheck({ done, label, onToggle }: { done: boolean; label: string; onToggle: (done: boolean) => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={label}
      onClick={() => onToggle(!done)}
      className="group/check -mr-2 grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span
        className={cn(
          "grid size-7 place-items-center rounded-full border-2 transition group-active/check:scale-90",
          done ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50"
        )}
      >
        {done && <Check className="size-4" strokeWidth={3} aria-hidden />}
      </span>
    </button>
  );
}
