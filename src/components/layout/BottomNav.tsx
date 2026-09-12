import { Link } from "@tanstack/react-router";
import { BOTTOM_BAR_ITEMS } from "@/lib/nav";
import { useNavKeyboard } from "@/hooks/use-nav-keyboard";

export function BottomNav() {
  const onKeyDown = useNavKeyboard("horizontal");

  return (
    <nav
      aria-label="Primary (mobile)"
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-md lg:hidden"
    >
      <ul
        onKeyDown={onKeyDown}
        className="grid"
        style={{ gridTemplateColumns: `repeat(${BOTTOM_BAR_ITEMS.length}, minmax(0, 1fr))` }}
      >
        {BOTTOM_BAR_ITEMS.map((item) => (
          <li key={item.to} className="min-w-0">
            <Link
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              activeProps={{ "aria-current": "page", className: "text-gold" }}
              inactiveProps={{ className: "text-muted-foreground" }}
              className="flex min-h-[3.25rem] flex-col items-center justify-center gap-1 rounded-md px-0.5 py-2 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold"
            >
              <item.icon aria-hidden className="size-5 shrink-0" />
              <span className="w-full truncate text-center text-[0.625rem] leading-none font-medium">
                {item.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
