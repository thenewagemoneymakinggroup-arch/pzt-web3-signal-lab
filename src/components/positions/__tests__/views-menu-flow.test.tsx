import { useEffect, useRef, useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  clampHighlight,
  edgeAnnouncement,
  emptyStateAnnouncement,
  focusTrapNext,
  highlightAnnouncement,
  nextHighlight,
} from "@/lib/positions-views-helpers";

const NAMES = Array.from({ length: 40 }, (_, i) => `View ${String(i + 1).padStart(2, "0")}`);
const ROW_HEIGHT = 44;
const LIST_HEIGHT = 220;

/**
 * End-to-end style harness for the Views menu: open/close focus restoration to
 * the trigger, a Tab focus trap while open, a virtualized list with
 * Ctrl+Home / Ctrl+End jumps that scroll the highlighted row into view,
 * "X of Y" aria-live announcements, empty ↔ non-empty transitions, and Escape
 * that clears the filter in the empty state but otherwise closes the menu.
 */
function ViewsMenuFlow() {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [applied, setApplied] = useState("");
  const lastEmptyRef = useRef<boolean | null>(null);

  const matches = NAMES.filter((n) => n.toLowerCase().includes(search.trim().toLowerCase()));
  const empty = matches.length === 0;

  const lastAnnouncedRef = useRef("");
  const announce = (text: string) => {
    // Deduplicate identical consecutive announcements so rapid key repeats do
    // not make the screen reader repeat itself.
    if (lastAnnouncedRef.current === text) return;
    lastAnnouncedRef.current = text;
    setStatus(text);
    setLog((prev) => [...prev, text]);
  };

  // Empty ↔ non-empty transition announcements (once per transition).
  useEffect(() => {
    if (!open) {
      lastEmptyRef.current = null;
      return;
    }
    if (lastEmptyRef.current === empty) return;
    const first = lastEmptyRef.current === null;
    lastEmptyRef.current = empty;
    if (first) return;
    announce(emptyStateAnnouncement(empty, matches.length, NAMES.length, search));
  }, [open, empty, matches.length, search]);

  // Reopening the menu puts keyboard focus back on the row that was highlighted
  // when it closed and re-announces "Saved view X of Y".
  useEffect(() => {
    if (!open || !active || empty) return;
    const name = matches[clampHighlight(highlight, matches.length)];
    if (!name) return;
    const frame = requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`[data-testid="view-row-${name}"]`)?.focus();
      announce(highlightAnnouncement(highlight, matches.length, name));
    });
    return () => cancelAnimationFrame(frame);
    // Only on open/close transitions.
  }, [open]);

  // Keep the highlight in range and scroll it into view (virtualized rows use
  // measured row height when the row is not rendered).
  useEffect(() => {
    if (!open || !active || empty) return;
    const clamped = clampHighlight(highlight, matches.length);
    if (clamped !== highlight) {
      setHighlight(clamped);
      return;
    }
    const list = listRef.current;
    if (!list) return;
    const top = highlight * ROW_HEIGHT;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + ROW_HEIGHT > list.scrollTop + LIST_HEIGHT)
      list.scrollTop = top + ROW_HEIGHT - LIST_HEIGHT;
  }, [open, active, empty, highlight, matches.length]);

  const closeMenu = () => {
    setOpen(false);
    announce("Views menu closed. Focus returned to the Views button.");
    triggerRef.current?.focus();
  };

  const clearFilter = () => {
    setSearch("");
    announce(`Filter cleared with Escape. ${NAMES.length} saved views shown.`);
  };

  const move = (key: "ArrowDown" | "ArrowUp" | "PageDown" | "PageUp" | "Home" | "End") => {
    if (empty) return;
    const pageSize = Math.max(1, Math.floor(LIST_HEIGHT / ROW_HEIGHT));
    const next = nextHighlight(key, highlight, active, matches.length, pageSize);
    const paging = key === "PageDown" || key === "PageUp";
    if (paging && active && next === highlight) {
      announce(
        edgeAnnouncement(
          key === "PageDown" ? "end" : "start",
          next,
          matches.length,
          matches[next] ?? "",
        ),
      );
      return;
    }
    if (active && next === highlight) return; // index unchanged: stay silent
    setActive(true);
    setHighlight(next);
    announce(highlightAnnouncement(next, matches.length, matches[next] ?? ""));
  };

  return (
    <div
      onClick={(event) => {
        // Outside click (anywhere that is not the menu or the trigger) closes the
        // menu and hands keyboard focus back to the Views button.
        if (!open) return;
        const target = event.target as Node;
        if (contentRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
        closeMenu();
      }}
    >
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>
        Views
      </button>
      <button type="button" data-testid="outside">
        Outside the menu
      </button>
      {open && (
        <div
          ref={contentRef}
          role="group"
          aria-label="Saved views"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              if (empty) clearFilter();
              else closeMenu();
              return;
            }
            if (event.key === "Tab") {
              const nodes = Array.from(
                contentRef.current?.querySelectorAll<HTMLElement>("input, button") ?? [],
              );
              event.preventDefault();
              const current = nodes.indexOf(document.activeElement as HTMLElement);
              const next = focusTrapNext(nodes.length, current, event.shiftKey);
              if (next >= 0) nodes[next]?.focus();
              return;
            }
            if (event.key === "Home" || event.key === "End") {
              event.preventDefault();
              move(event.key);
              return;
            }
            if (event.key === "Enter" || event.key === " ") {
              // Space must still type a space inside the search box.
              if (event.key === " " && (event.target as HTMLElement).tagName === "INPUT")
                return;
              if (empty || !active) return;
              event.preventDefault();
              setApplied(matches[highlight] ?? "");
              announce(
                `Saved view “${matches[highlight]}” applied with ${
                  event.key === "Enter" ? "Enter" : "Space"
                }. Filters, sort order, and visible columns updated.`,
              );
              return;
            }
            if (
              event.key === "ArrowDown" ||
              event.key === "ArrowUp" ||
              event.key === "PageDown" ||
              event.key === "PageUp"
            ) {
              event.preventDefault();
              move(event.key);
            }
          }}
        >
          <p id="views-help">
            Use Up and Down to highlight a saved view, then press Enter or Space to apply it.
          </p>
          <input
            aria-label="Search saved views"
            aria-describedby="views-help"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div ref={listRef} data-testid="views-list" style={{ height: LIST_HEIGHT }}>
            {matches.map((name, index) => (
              <button
                key={name}
                type="button"
                data-testid={`view-row-${name}`}
                aria-describedby="views-help"
                aria-current={active && index === highlight ? "true" : undefined}
                onMouseEnter={() => {
                  // Hover moves the highlight silently — no aria-live message.
                  if (active && highlight === index) return;
                  setActive(true);
                  setHighlight(index);
                }}
              >
                {name}
                {applied === name ? (
                  <span data-testid={`applied-indicator-${name}`}>
                    <span aria-hidden>✓</span> Applied
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          {empty && (
            <button type="button" onClick={clearFilter}>
              Clear filter
            </button>
          )}
          <button type="button" onClick={closeMenu}>
            Close
          </button>
          <p role="status" aria-live="polite">
            {status}
          </p>
          <p data-testid="applied">{applied}</p>
          <ul data-testid="log">
            {log.map((entry, i) => (
              <li key={`${entry}-${i}`}>{entry}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const logEntries = () =>
  Array.from(screen.getByTestId("log").querySelectorAll("li")).map((li) => li.textContent ?? "");

describe("Views menu end-to-end flow", () => {
  it("restores focus to the trigger when the menu closes", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    const trigger = screen.getByRole("button", { name: "Views" });
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("group", { name: "Saved views" })).not.toBeInTheDocument();
  });

  it("keeps Tab focus inside the menu while it is open", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));
    const search = screen.getByLabelText("Search saved views");
    search.focus();
    await user.tab();
    expect(document.activeElement).not.toBe(screen.getByRole("button", { name: "Views" }));
    expect(screen.getByRole("group", { name: "Saved views" })).toContainElement(
      document.activeElement as HTMLElement,
    );
  });

  it("Ctrl+End and Ctrl+Home jump, scroll into view and announce X of Y", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));
    screen.getByLabelText("Search saved views").focus();

    await user.keyboard("{Control>}{End}{/Control}");
    const list = screen.getByTestId("views-list");
    expect(screen.getByRole("status")).toHaveTextContent(
      `Saved view ${NAMES.length} of ${NAMES.length}: “${NAMES[NAMES.length - 1]}”`,
    );
    expect(list.scrollTop).toBeGreaterThan(0);

    await user.keyboard("{Control>}{Home}{/Control}");
    expect(screen.getByRole("status")).toHaveTextContent(`Saved view 1 of ${NAMES.length}`);
    expect(list.scrollTop).toBe(0);
    expect(screen.getByTestId(`view-row-${NAMES[0]}`)).toHaveAttribute("aria-current", "true");
  });

  it("clamps PageUp/PageDown at the edges with a single edge announcement", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));
    screen.getByLabelText("Search saved views").focus();

    await user.keyboard("{Control>}{End}{/Control}");
    await user.keyboard("{PageDown}");
    expect(screen.getByRole("status")).toHaveTextContent(/^End of the saved views list\./);

    await user.keyboard("{Control>}{Home}{/Control}");
    await user.keyboard("{PageUp}");
    expect(screen.getByRole("status")).toHaveTextContent(/^Beginning of the saved views list\./);
  });

  it("announces empty and non-empty transitions after filter changes", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));
    const search = screen.getByLabelText("Search saved views");

    await user.type(search, "zzz");
    expect(logEntries().filter((t) => t.startsWith("No saved views match"))).toHaveLength(1);

    await user.clear(search);
    expect(logEntries().some((t) => /saved views match(es)? again\./.test(t))).toBe(true);
  });

  it("Escape clears the filter in the empty state and otherwise closes the menu", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    const trigger = screen.getByRole("button", { name: "Views" });
    await user.click(trigger);
    const search = screen.getByLabelText("Search saved views");

    await user.type(search, "zzz");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("group", { name: "Saved views" })).toBeInTheDocument();
    expect(search).toHaveValue("");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: "Saved views" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("Escape closes the menu and restores trigger focus without changing the applied view", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    const trigger = screen.getByRole("button", { name: "Views" });

    // Apply a view first so we can prove Escape leaves it untouched.
    await user.click(trigger);
    screen.getByLabelText("Search saved views").focus();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(screen.getByTestId("applied")).toHaveTextContent("View 01");
    await user.click(screen.getByRole("button", { name: "Close" }));

    // Reopen, move the highlight elsewhere, then press Escape.
    await user.click(trigger);
    screen.getByLabelText("Search saved views").focus();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("group", { name: "Saved views" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    expect(screen.getByTestId("applied")).toHaveTextContent("View 01");
  });

  it("keeps the highlight in range when the filter shrinks the list", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));
    const search = screen.getByLabelText("Search saved views");
    search.focus();

    await user.keyboard("{Control>}{End}{/Control}");
    await user.type(search, "View 01");
    expect(screen.getByTestId("view-row-View 01")).toHaveAttribute("aria-current", "true");
  });

  it("changes the highlight with Up/Down and applies the view with Enter", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));
    const search = screen.getByLabelText("Search saved views");
    await user.click(search);
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getByTestId("view-row-View 02")).toHaveAttribute("aria-current", "true");
    await user.keyboard("{ArrowUp}");
    expect(screen.getByTestId("view-row-View 01")).toHaveAttribute("aria-current", "true");
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("applied")).toHaveTextContent("View 01");
    expect(logEntries().at(-1)).toContain("applied with Enter");
  });

  it("does not duplicate X of Y announcements on rapid PageDown/PageUp after a filter change", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));
    const search = screen.getByLabelText("Search saved views");
    await user.type(search, "View 1");
    await user.keyboard("{PageDown}{PageDown}{PageDown}{PageDown}{PageUp}{PageUp}{PageUp}");
    const entries = logEntries().filter((e) => e.startsWith("Saved view"));
    expect(entries.length).toBeGreaterThan(0);
    entries.forEach((entry, i) => {
      if (i > 0) expect(entry).not.toBe(entries[i - 1]);
    });
  });

  it("does not duplicate announcements on rapid Home/End after a filter change", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));
    const search = screen.getByLabelText("Search saved views");
    await user.type(search, "View 2");
    await user.keyboard("{End}{End}{End}{Home}{Home}{End}");
    const entries = logEntries();
    entries.forEach((entry, i) => {
      if (i > 0) expect(entry).not.toBe(entries[i - 1]);
    });
    expect(entries.filter((e) => e.includes("Saved view 1 of")).length).toBeLessThanOrEqual(1);
  });
});

describe("Views menu help text, hover and outside click", () => {
  it("describes Up/Down highlight and Enter/Space apply via aria-describedby", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));

    const search = screen.getByLabelText("Search saved views");
    expect(search).toHaveAttribute("aria-describedby", expect.stringContaining("views-help"));
    const help = document.getElementById("views-help");
    expect(help).toHaveTextContent(
      /Use Up and Down to highlight a saved view, then press Enter or Space to apply it\./,
    );
    expect(screen.getByTestId("view-row-View 01")).toHaveAttribute(
      "aria-describedby",
      "views-help",
    );
  });

  it("hover moves the highlight without any aria-live announcement", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));

    await user.hover(screen.getByTestId("view-row-View 03"));
    expect(screen.getByTestId("view-row-View 03")).toHaveAttribute("aria-current", "true");
    expect(logEntries()).toHaveLength(0);

    // Re-hovering the same row and a neighbour never emits "Saved view X of Y".
    await user.hover(screen.getByTestId("view-row-View 03"));
    await user.hover(screen.getByTestId("view-row-View 04"));
    expect(screen.getByTestId("view-row-View 04")).toHaveAttribute("aria-current", "true");
    expect(logEntries().filter((e) => e.startsWith("Saved view"))).toHaveLength(0);

    // Keyboard navigation still announces once, from the hovered position.
    screen.getByLabelText("Search saved views").focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("status")).toHaveTextContent("Saved view 5 of 40: “View 05”");
    expect(logEntries().filter((e) => e.startsWith("Saved view"))).toHaveLength(1);
  });

  it("clicking outside closes the menu and returns focus to the Views trigger", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    const trigger = screen.getByRole("button", { name: "Views" });
    await user.click(trigger);
    expect(screen.getByRole("group", { name: "Saved views" })).toBeInTheDocument();

    await user.click(screen.getByTestId("outside"));
    expect(screen.queryByRole("group", { name: "Saved views" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("Tab and Shift+Tab cycle inside the open menu and never escape to the page behind", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    await user.click(screen.getByRole("button", { name: "Views" }));
    const menu = screen.getByRole("group", { name: "Saved views" });
    const trigger = screen.getByRole("button", { name: "Views" });
    const outside = screen.getByTestId("outside");

    screen.getByLabelText("Search saved views").focus();
    const seen: (HTMLElement | null)[] = [];
    for (let i = 0; i < 8; i += 1) {
      await user.tab();
      const activeEl = document.activeElement as HTMLElement;
      seen.push(activeEl);
      expect(menu).toContainElement(activeEl);
      expect(activeEl).not.toBe(trigger);
      expect(activeEl).not.toBe(outside);
      expect(activeEl).not.toBe(document.body);
    }
    expect(seen.length).toBe(8);

    for (let i = 0; i < 10; i += 1) {
      await user.keyboard("{Shift>}{Tab}{/Shift}");
      const activeEl = document.activeElement as HTMLElement;
      expect(menu).toContainElement(activeEl);
      expect(activeEl).not.toBe(trigger);
      expect(activeEl).not.toBe(outside);
    }

    // Wrapping backwards past the first node lands on the last focusable node.
    screen.getByLabelText("Search saved views").focus();
    await user.keyboard("{Shift>}{Tab}{/Shift}");
    const nodes = Array.from(menu.querySelectorAll<HTMLElement>("input, button"));
    expect(document.activeElement).toBe(nodes[nodes.length - 1]);
    await user.tab();
    expect(document.activeElement).toBe(nodes[0]);
  });
  it("outside click closes the menu and restores focus even after filtering and hovering", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    const trigger = screen.getByRole("button", { name: "Views" });
    await user.click(trigger);

    const search = screen.getByLabelText("Search saved views");
    await user.type(search, "View 1");
    await user.hover(screen.getByTestId("view-row-View 12"));
    expect(screen.getByTestId("view-row-View 12")).toHaveAttribute("aria-current", "true");

    await user.click(screen.getByTestId("outside"));
    expect(screen.queryByRole("group", { name: "Saved views" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("reopening the menu restores focus to the same highlighted row after tabbing around", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    const trigger = screen.getByRole("button", { name: "Views" });
    await user.click(trigger);

    const search = screen.getByLabelText("Search saved views");
    search.focus();
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(screen.getByTestId("view-row-View 03")).toHaveAttribute("aria-current", "true");

    // Tab around inside the menu, then close and reopen it.
    await user.tab();
    await user.tab();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    const row = screen.getByTestId("view-row-View 03");
    expect(row).toHaveAttribute("aria-current", "true");
    await waitFor(() => expect(row).toHaveFocus());
    expect(screen.getByRole("status")).toHaveTextContent(
      `Saved view 3 of ${NAMES.length}: “View 03”`,
    );
  });
}

  it("keeps the check icon and Applied label visible after closing and reopening the menu", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuFlow />);
    const trigger = screen.getByRole("button", { name: "Views" });
    await user.click(trigger);

    const search = screen.getByLabelText("Search saved views");
    search.focus();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("applied")).toHaveTextContent("View 02");
    expect(screen.getByTestId("applied-indicator-View 02")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    const indicator = screen.getByTestId("applied-indicator-View 02");
    expect(indicator).toBeVisible();
    expect(indicator).toHaveTextContent("Applied");
    expect(screen.getByTestId("applied")).toHaveTextContent("View 02");
  });
});
