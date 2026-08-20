import { Link } from "@tanstack/react-router";
import { Bell, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WalletButton } from "@/components/wallet/WalletButton";
import { MobileNavMenu } from "@/components/layout/MobileNavMenu";
import { AuthButton } from "@/components/auth/AuthButton";

export function AppHeader() {
  return (
    <header
      role="banner"
      aria-label="PZT Web3 Signal Lab"
      className="safe-top sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-md"
    >
      <div className="page-container grid h-[var(--header-h)] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
        <MobileNavMenu />
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          aria-label="PZT Web3 Signal Lab home"
        >
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center rounded-md border border-gold/40 bg-navy text-[0.7rem] font-semibold tracking-tight text-gold"
          >
            PZT
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm leading-tight font-semibold sm:text-[0.95rem]">
              Web3 Signal Lab
            </span>
            <span className="hidden truncate text-[0.65rem] text-muted-foreground sm:block">
              PZT Global Holdings Limited
            </span>
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <search role="search" aria-label="Site search" className="relative hidden md:block">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Search markets and intelligence"
              placeholder="Search markets, assets, signals"
              className="h-10 w-56 pl-9 lg:w-72"
            />
          </search>
          <Button variant="ghost" size="icon" aria-label="Search" className="size-10 md:hidden">
            <Search aria-hidden className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Notifications" className="size-10">
            <Bell aria-hidden className="size-4" />
          </Button>
          <AuthButton />
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
