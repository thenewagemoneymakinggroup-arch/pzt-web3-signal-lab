import {
  LayoutDashboard,
  Wallet,
  Compass,
  BrainCircuit,
  Target,
  UserRound,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  description: string;
  /**
   * Whether the item appears in the compact mobile bottom bar. Seven items do
   * not fit at 320px, so Profile is reached from the header, the slide-out menu
   * and More instead of the bottom bar.
   */
  bottomBar: boolean;
};

/**
 * The single canonical list of primary destinations. Every navigation surface
 * (bottom bar, sidebar, slide-out menu) renders from this list so no
 * duplicate navigation systems can drift apart.
 */
export const NAV_ITEMS: NavItem[] = [
  {
    label: "Home",
    to: "/",
    icon: LayoutDashboard,
    description: "Intelligence dashboard and primary search",
    bottomBar: true,
  },
  {
    label: "Positions",
    to: "/positions",
    icon: Wallet,
    description: "Unified position centre and monitoring",
    bottomBar: true,
  },
  {
    label: "Discover",
    to: "/discover",
    icon: Compass,
    description: "Crypto, forex and DeFi research",
    bottomBar: true,
  },
  {
    label: "PZT AI",
    to: "/pzt-ai",
    icon: BrainCircuit,
    description: "Autonomous LP and Copy LP",
    bottomBar: true,
  },
  {
    label: "PZT Picks",
    to: "/picks",
    icon: Target,
    description: "AI-identified market opportunities",
    bottomBar: true,
  },
  {
    label: "Profile",
    to: "/profile",
    icon: UserRound,
    description: "Account, wallets, security, entitlements",
    bottomBar: false,
  },
  {
    label: "More",
    to: "/more",
    icon: MoreHorizontal,
    description: "Academy, subscription, support",
    bottomBar: true,
  },
];

export const BOTTOM_BAR_ITEMS = NAV_ITEMS.filter((item) => item.bottomBar);
