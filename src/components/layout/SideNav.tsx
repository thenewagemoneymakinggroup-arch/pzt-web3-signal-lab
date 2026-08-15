import { Link } from "@tanstack/react-router";
import { NAV_ITEMS } from "@/lib/nav";
import { StatusDot } from "@/components/common/panels";
import { useNavKeyboard } from "@/hooks/use-nav-keyboard";

export function SideNav() {
  const onKeyDown = useNavKeyboard("vertical");

  return (
    <nav
      aria-label="Primary (desktop)"
      className="hidden w-64 shrink-0 flex-col justify-between border-r border-border bg-surface/40 lg:sticky lg:top-[var(--header-h)] lg:flex lg:h-[calc(100dvh-var(--header-h))]"
    >
      <ul onKeyDown={onKeyDown} className="flex min-w-0 flex-col gap-1 p-3">
        {NAV_ITEMS.map((item) => (
          <li key={item.to} className="min-w-0">
            <Link
              to={item.to}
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

      <section aria-labelledby="sidenav-system" className="border-t border-border p-4">
        <h2 id="sidenav-system" className="text-label text-muted-foreground">
          System
        </h2>
        <div role="status" aria-live="polite" className="mt-2 flex flex-col gap-1.5">
          <StatusDot tone="warning" label="Data feeds not connected" />
          <StatusDot tone="muted" label="Foundation build" />
        </div>
      </section>
    </nav>
  );
}
