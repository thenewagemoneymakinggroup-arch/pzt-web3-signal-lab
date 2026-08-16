import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithRouter } from "@/test/router-harness";
import { SideNav } from "@/components/layout/SideNav";
import { BottomNav } from "@/components/layout/BottomNav";
import { MobileNavMenu } from "@/components/layout/MobileNavMenu";
import { NAV_ITEMS } from "@/lib/nav";

const labels = NAV_ITEMS.map((i) => i.label);

function at(items: HTMLElement[], index: number): HTMLElement {
  const el = items.at(index);
  if (!el) throw new Error(`No element at index ${index}`);
  return el;
}

function navLinks(navLabel: string) {
  const nav = screen.getByRole("navigation", { name: navLabel });
  return Array.from(nav.querySelectorAll<HTMLElement>("a[href]"));
}

describe("SideNav keyboard navigation (vertical)", () => {
  it("keeps every link in the natural tab order", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<SideNav />);
    const links = navLinks("Primary (desktop)");
    expect(links).toHaveLength(labels.length);

    await user.tab();
    expect(at(links, 0)).toHaveFocus();
    await user.tab();
    expect(at(links, 1)).toHaveFocus();
  });

  it("moves focus with ArrowDown/ArrowUp and wraps around", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<SideNav />);
    const links = navLinks("Primary (desktop)");

    at(links, 0).focus();
    await user.keyboard("{ArrowDown}");
    expect(at(links, 1)).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(at(links, 0)).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(at(links, -1)).toHaveFocus();
  });

  it("jumps to first/last with Home and End", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<SideNav />);
    const links = navLinks("Primary (desktop)");

    at(links, 2).focus();
    await user.keyboard("{End}");
    expect(at(links, -1)).toHaveFocus();
    await user.keyboard("{Home}");
    expect(at(links, 0)).toHaveFocus();
  });

  it("ignores horizontal arrows", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<SideNav />);
    const links = navLinks("Primary (desktop)");

    at(links, 0).focus();
    await user.keyboard("{ArrowRight}");
    expect(at(links, 0)).toHaveFocus();
  });

  it("marks the current route with aria-current", async () => {
    await renderWithRouter(<SideNav />, "/positions");
    await waitFor(() => {
      const current = navLinks("Primary (desktop)").filter(
        (l) => l.getAttribute("aria-current") === "page",
      );
      expect(current).toHaveLength(1);
      expect(at(current, 0)).toHaveAttribute("href", "/positions");
    });
  });
});

describe("BottomNav keyboard navigation (horizontal)", () => {
  it("moves focus with ArrowRight/ArrowLeft and wraps around", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<BottomNav />);
    const links = navLinks("Primary (mobile)");

    at(links, 0).focus();
    await user.keyboard("{ArrowRight}");
    expect(at(links, 1)).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(at(links, 0)).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(at(links, -1)).toHaveFocus();
  });

  it("supports Home and End", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<BottomNav />);
    const links = navLinks("Primary (mobile)");

    at(links, 1).focus();
    await user.keyboard("{End}");
    expect(at(links, -1)).toHaveFocus();
    await user.keyboard("{Home}");
    expect(at(links, 0)).toHaveFocus();
  });

  it("ignores vertical arrows", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<BottomNav />);
    const links = navLinks("Primary (mobile)");

    at(links, 0).focus();
    await user.keyboard("{ArrowDown}");
    expect(at(links, 0)).toHaveFocus();
  });
});

describe("MobileNavMenu focus trapping and Escape", () => {
  const openMenu = async () => {
    const user = userEvent.setup();
    await renderWithRouter(<MobileNavMenu />);
    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    await user.click(toggle);
    const dialog = await screen.findByRole("dialog");
    return { user, toggle, dialog };
  };

  it("focuses the first nav link when opened", async () => {
    const { dialog } = await openMenu();
    const first = dialog.querySelector<HTMLElement>("nav a[href]");
    await waitFor(() => expect(first).toHaveFocus(), { timeout: 2000 });
  });

  it("opens with the keyboard (Enter on the toggle)", async () => {
    const user = userEvent.setup();
    await renderWithRouter(<MobileNavMenu />);
    const toggle = screen.getByRole("button", { name: "Open navigation menu" });
    toggle.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("traps focus inside the panel when tabbing past the last element", async () => {
    const { user, dialog } = await openMenu();
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
    );
    expect(focusables.length).toBeGreaterThan(1);

    at(focusables, -1).focus();
    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);

    at(focusables, 0).focus();
    await user.tab({ shift: true });
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("supports arrow key travel between menu links", async () => {
    const { user, dialog } = await openMenu();
    const links = Array.from(dialog.querySelectorAll<HTMLElement>("nav a[href]"));

    at(links, 0).focus();
    await user.keyboard("{ArrowDown}");
    expect(at(links, 1)).toHaveFocus();
    await user.keyboard("{End}");
    expect(at(links, -1)).toHaveFocus();
  });

  it("closes on Escape and returns focus to the toggle", async () => {
    const { user, toggle } = await openMenu();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(toggle).toHaveFocus());
  });

  it("closes when a nav link is selected", async () => {
    const { user, dialog } = await openMenu();
    const links = Array.from(dialog.querySelectorAll<HTMLElement>("nav a[href]"));
    await user.click(at(links, 1));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
