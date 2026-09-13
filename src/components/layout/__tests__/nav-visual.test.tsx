import { describe, it, expect, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithRouter } from "@/test/router-harness";
import {
  BREAKPOINTS,
  isDesktop,
  setViewportWidth,
  visualSnapshot,
} from "@/test/viewport";
import { SideNav } from "@/components/layout/SideNav";
import { BottomNav } from "@/components/layout/BottomNav";
import { MobileNavMenu } from "@/components/layout/MobileNavMenu";
import { BOTTOM_BAR_ITEMS, NAV_ITEMS } from "@/lib/nav";

describe.each(BREAKPOINTS)("nav visual regression at $name", ({ name, width }) => {
  beforeEach(() => setViewportWidth(width));

  it("renders the desktop side nav markup consistently", async () => {
    await renderWithRouter(<SideNav />);
    const nav = screen.getByRole("navigation", { name: "Primary (desktop)" });
    expect(visualSnapshot(nav)).toMatchSnapshot(`side-nav-${name}`);
  });

  it("renders the mobile bottom nav markup consistently", async () => {
    await renderWithRouter(<BottomNav />);
    const nav = screen.getByRole("navigation", { name: "Primary (mobile)" });
    expect(visualSnapshot(nav)).toMatchSnapshot(`bottom-nav-${name}`);
  });

  it("renders the mobile menu panel markup consistently", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<MobileNavMenu />);
    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const nav = await screen.findByRole("navigation", { name: "All sections" });
    expect(visualSnapshot(nav)).toMatchSnapshot(`mobile-menu-${name}`);
  });

  it("keeps the mobile/desktop visibility contract for this width", async () => {
    const { unmount } = await renderWithRouter(<SideNav />);
    const sideNav = screen.getByRole("navigation", { name: "Primary (desktop)" });
    // Side nav is hidden below lg and shown at lg and up.
    expect(sideNav.className).toContain("hidden");
    expect(sideNav.className).toContain("lg:flex");
    unmount();

    await renderWithRouter(<BottomNav />);
    const bottomNav = screen.getByRole("navigation", { name: "Primary (mobile)" });
    // Bottom nav is fixed and safe-area aware on mobile, hidden on desktop.
    expect(bottomNav.className).toContain("fixed");
    expect(bottomNav.className).toContain("safe-bottom");
    expect(bottomNav.className).toContain("lg:hidden");

    // Sanity: exactly one primary nav is intended per width class.
    expect(isDesktop(width)).toBe(width >= 1024);
  });

  it("lays out every bottom-bar item without truncation loss", async () => {
    await renderWithRouter(<BottomNav />);
    const list = screen.getByRole("navigation", { name: "Primary (mobile)" }).querySelector("ul")!;
    // The bottom bar holds a subset of the primary destinations, one equal column each.
    expect(list.style.gridTemplateColumns).toBe(
      `repeat(${BOTTOM_BAR_ITEMS.length}, minmax(0, 1fr))`,
    );
    expect(BOTTOM_BAR_ITEMS.length).toBeLessThanOrEqual(NAV_ITEMS.length);
    for (const link of screen.getAllByRole("link")) {
      // Long labels must clip inside the cell, never push the row wider.
      expect(link.querySelector("span")?.className).toContain("truncate");
      expect(link.className).toMatch(/min-h-\[3\.25rem\]/);
    }
  });
});
