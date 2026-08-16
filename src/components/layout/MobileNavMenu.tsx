import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NAV_ITEMS } from "@/lib/nav";
import { useNavKeyboard } from "@/hooks/use-nav-keyboard";

export function MobileNavMenu() {
  const [open, setOpen] = useState(false);
  const onKeyDown = useNavKeyboard("vertical");

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open navigation menu"
          className="size-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold lg:hidden"
        >
          <Menu aria-hidden className="size-4" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-[85vw] max-w-80 bg-background p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          const content = event.currentTarget as HTMLElement | null;
          if (!content) return;
          setTimeout(() => {
            content.querySelector<HTMLElement>("nav a[href]")?.focus();
          }, 60);
        }}
      >
        <SheetHeader className="border-b border-border p-4 text-left">
          <SheetTitle className="text-base">Navigation</SheetTitle>
          <SheetDescription className="text-xs">
            Jump to any section of the Signal Lab.
          </SheetDescription>
        </SheetHeader>
        <nav aria-label="All sections" className="p-3">
          <ul className="flex min-w-0 flex-col gap-1" onKeyDown={onKeyDown}>
            {NAV_ITEMS.map((item) => (
              <li key={item.to} className="min-w-0">
                <Link
                  to={item.to}
                  onClick={() => setOpen(false)}
                  activeOptions={{ exact: item.to === "/" }}
                  activeProps={{
                    "aria-current": "page",
                    className: "bg-elevated text-foreground border-border-strong",
                  }}
                  inactiveProps={{ className: "text-muted-foreground border-transparent" }}
                  className="flex min-h-11 min-w-0 items-center gap-3 rounded-lg border px-3 py-2 transition-colors hover:bg-elevated/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  <item.icon aria-hidden className="size-4 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{item.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {item.description}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
