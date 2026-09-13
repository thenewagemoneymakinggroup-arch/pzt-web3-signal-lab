import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithRouter } from "@/test/router-harness";
import { expectNoAxeViolations, runAxe } from "@/test/axe";
import { SideNav } from "@/components/layout/SideNav";
import { BottomNav } from "@/components/layout/BottomNav";
import { MobileNavMenu } from "@/components/layout/MobileNavMenu";
import { BOTTOM_BAR_ITEMS, NAV_ITEMS } from "@/lib/nav";

const ARIA_RULES = {
  runOnly: {
    type: "tag" as const,
    values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
  },
};

describe("SideNav accessibility", () => {
  it("has no axe violations", async () => {
    const { container } = await renderWithRouter(<SideNav />);
    await expectNoAxeViolations(container, ARIA_RULES);
  });

  it("exposes a labelled navigation landmark with accessible links", async () => {
    await renderWithRouter(<SideNav />);
    const nav = screen.getByRole("navigation", { name: "Primary (desktop)" });
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(NAV_ITEMS.length);
    for (const item of NAV_ITEMS) {
      expect(nav.textContent).toContain(item.label);
    }
    // Icons are decorative and hidden from assistive tech.
    expect(nav.querySelectorAll("svg:not([aria-hidden='true'])")).toHaveLength(0);
  });

  it("keeps a visible focus indicator on every link", async () => {
    await renderWithRouter(<SideNav />);
    for (const link of screen.getAllByRole("link")) {
      expect(link.className).toMatch(/focus-visible:outline/);
    }
  });
});

describe("BottomNav accessibility", () => {
  it("has no axe violations", async () => {
    const { container } = await renderWithRouter(<BottomNav />);
    await expectNoAxeViolations(container, ARIA_RULES);
  });

  it("exposes a labelled mobile navigation landmark", async () => {
    await renderWithRouter(<BottomNav />);
    const nav = screen.getByRole("navigation", { name: "Primary (mobile)" });
    expect(nav.querySelector("ul")).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(BOTTOM_BAR_ITEMS.length);
    expect(nav.querySelectorAll("svg:not([aria-hidden='true'])")).toHaveLength(0);
  });

  it("keeps a visible focus indicator on every link", async () => {
    await renderWithRouter(<BottomNav />);
    for (const link of screen.getAllByRole("link")) {
      expect(link.className).toMatch(/focus-visible:outline/);
    }
  });
});

describe("MobileNavMenu accessibility", () => {
  it("has no axe violations when closed", async () => {
    const { container } = await renderWithRouter(<MobileNavMenu />);
    await expectNoAxeViolations(container, ARIA_RULES);
  });

  it("labels the icon-only toggle and keeps its focus ring", async () => {
    await renderWithRouter(<MobileNavMenu />);
    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    expect(toggle.className).toMatch(/focus-visible:outline/);
  });

  it("has no axe violations when open", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<MobileNavMenu />);
    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog).toBeVisible());
    const results = await runAxe(document.body, ARIA_RULES);
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  it("gives the open panel an accessible name and description", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<MobileNavMenu />);
    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog", { name: /navigation/i });
    expect(dialog).toHaveAttribute("aria-describedby");
    expect(screen.getByRole("navigation", { name: "All sections" })).toBeInTheDocument();
  });
});
