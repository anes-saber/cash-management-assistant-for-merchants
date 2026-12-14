import {
  CalendarClock,
  ChartCandlestick,
  ClipboardCheck,
  Info,
  LayoutDashboard,
  Lightbulb,
  type LucideIcon,
  ReceiptText,
  TrendingUp,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/forecast", label: "Forecast", icon: TrendingUp },
  { href: "/ledger", label: "Ledger", icon: ReceiptText },
  { href: "/schedule", label: "Schedule", icon: CalendarClock },
  { href: "/scenario", label: "Scenario", icon: ChartCandlestick },
  { href: "/recommendations", label: "Recommendations", icon: Lightbulb },
  { href: "/evaluation", label: "Evaluation", icon: ClipboardCheck },
  { href: "/about", label: "About", icon: Info },
];
