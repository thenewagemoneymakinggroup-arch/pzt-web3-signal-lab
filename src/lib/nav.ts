import {
  LayoutDashboard,
  Wallet,
  Compass,
  Bot,
  UserRound,
  MoreHorizontal,
  BarChart3,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  description: string;
};

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Home",
    to: "/",
    icon: LayoutDashboard,
    description: "Market, portfolio and signal overview",
  },
  {
    label: "Positions",
    to: "/positions",
    icon: Wallet,
    description: "Open exposure and monitoring",
  },
  {
    label: "Discover",
    to: "/discover",
    icon: Compass,
    description: "Market intelligence and research",
  },
  {
    label: "Reports",
    to: "/reports",
    icon: BarChart3,
    description: "Performance reporting with saved views",
  },
  { label: "Bot", to: "/bot", icon: Bot, description: "Autonomy and risk controls" },
  { label: "Account", to: "/account", icon: UserRound, description: "Profile, wallets, security" },
  { label: "More", to: "/more", icon: MoreHorizontal, description: "Academy, referrals, support" },
];
