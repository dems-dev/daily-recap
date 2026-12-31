import {
  Briefcase,
  Bus,
  Clapperboard,
  Gift,
  GraduationCap,
  HeartPulse,
  Laptop,
  Receipt,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  salary: Briefcase,
  freelance: Laptop,
  business: Store,
  investment: TrendingUp,
  gift: Gift,
  food: Utensils,
  transport: Bus,
  shopping: ShoppingBag,
  bills: Receipt,
  entertainment: Clapperboard,
  health: HeartPulse,
  education: GraduationCap,
  family: Users,
};

/** A category in a soft 40px circle: green for income, orange for spending. */
export function CategoryIcon({ category, type }: { category: string; type: string }) {
  const Icon = ICONS[category] ?? Wallet;
  return (
    <span
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full",
        type === "income"
          ? "bg-green-600/10 text-green-700 dark:text-green-400"
          : "bg-orange-600/10 text-orange-700 dark:text-orange-400"
      )}
    >
      <Icon className="size-5" aria-hidden />
    </span>
  );
}
