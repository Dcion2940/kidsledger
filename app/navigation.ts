import {
  BarChart3,
  PiggyBank,
  Wallet,
  CalendarDays,
  ReceiptText,
} from "lucide-react";
export const HOUSEHOLD_STAGING_ONLY =
  import.meta.env.VITE_HOUSEHOLD_STAGING === "true";
export const APP_NAVIGATION = (
  [
    {
      id: "DASHBOARD",
      label: "帳務總覽",
      icon: BarChart3,
      activeClass: "bg-blue-50 text-blue-600",
    },
    {
      id: "INVESTMENTS",
      label: "股票投資",
      icon: PiggyBank,
      activeClass: "bg-orange-50 text-orange-600",
    },
    {
      id: "FAMILY_CASH",
      label: "家庭現金",
      icon: Wallet,
      activeClass: "bg-emerald-50 text-emerald-600",
    },
    {
      id: "CALENDAR",
      label: "家庭行事曆",
      icon: CalendarDays,
      activeClass: "bg-violet-50 text-violet-600",
    },
    {
      id: "HOUSEHOLD_LEDGER",
      label: "家庭帳本",
      icon: ReceiptText,
      activeClass: "bg-teal-50 text-teal-700",
    },
  ] as const
).filter((item) => !HOUSEHOLD_STAGING_ONLY || item.id === "HOUSEHOLD_LEDGER");
