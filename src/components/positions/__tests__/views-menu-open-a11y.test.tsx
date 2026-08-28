import { useRef, useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expectNoAxeViolations } from "@/test/axe";
import {
  edgeAnnouncement,
  focusTrapNext,
  highlightAnnouncement,
} from "@/lib/positions-views-helpers";

const NAMES = ["Open longs", "Closed trades", "Gold basket"];

/**
 * Harness mirroring the open Views menu contract that this change adds:
 * Up/Down clamp at both ends with a single "beginning/end of list"
 * announcement, Enter/Space only announces when the applied view changes, and
 * the filtered empty state answers arrows and Enter/Space with one
 * "no saved views" message without moving focus.
 */
function OpenViewsMenu() {
  const contentRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const appliedRef = useRef<string | null>(null);

  const matches = NAMES.filter((n) => n.toLowerCase().includes(search.trim().toLowerCase()));
  const empty = matches.length === 0;
  const emptyMessage = `No saved views match “${search}”. Nothing to highlight or apply — press Escape or Alt plus C to clear the filter.`;

  const lastRef = useRef("");
  const announce = (text: string) => {
    if (lastRef.current === text) return;
    lastRef.current = text;
    setStatus(text);
    setLog((prev) => [...prev, text]);
  };

  return (
    <div>
      <div
        ref={contentRef}
        role="group"
        aria-label="Saved views"
        onKeyDown={(event) => {
          if (event.key === "Tab") {
            event.preventDefault();
            const nodes = Array.from(
              contentRef.current?.querySelectorAll<HTMLElement>("input, button") ?? [],
            );
            const current = nodes.indexOf(document.activeElement as HTMLElement);
            const next = focusTrapNext(nodes.length, current, event.shiftKey);
            if (next >= 0) nodes[next]?.focus();
            return;
          }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (empty) {
              announce(emptyMessage);
              return;
            }
            const down = event.key === "ArrowDown";
            if (active && (down ? highlight >= matches.length - 1 : highlight <= 0)) {
              announce(
                edgeAnnouncement(
                  down ? "end" : "start",
                  highlight,
                  matches.length,
                  matches[highlight] ?? "",
                ),
              );
              return;
            }
            const next = active ? highlight + (down ? 1 : -1) : down ? 0 : matches.length - 1;
            setActive(true);
            setHighlight(next);
            announce(highlightAnnouncement(next, matches.length, matches[next] ?? ""));
            return;
          }
          if (event.key === "Enter" || event.key === " ") {
            if (event.key === " " && (event.target as HTMLElement).tagName === "INPUT") return;
            event.preventDefault();
            if (empty) {
              announce(emptyMessage);
              return;
            }
            if (!active) return;
            const name = matches[highlight] ?? "";
            if (appliedRef.current === name) return;
            appliedRef.current = name;
            announce(`Saved view “${name}” applied. Undo is available.`);
          }
        }}
      >
        <label htmlFor="open-views-search">Search saved views</label>
        <input
          id="open-views-search"
          type="search"
          value={search}
          aria-activedescendant={
            active && !empty ? `open-view-${matches[highlight]}` : undefined
          }
          onChange={(event) => setSearch(event.target.value)}
        />
        <ul>
          {matches.map((name, index) => (
            <li key={name}>
              <button
                id={`open-view-${name}`}
                type="button"
                aria-current={active && index === highlight ? "true" : undefined}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
        {empty ? (
          <button type="button" onClick={() => setSearch("")}>
            Clear filter
          </button>
        ) : null}
        <p role="status" aria-live="polite">
          {status}
        </p>
        <ul data-testid="log">
          {log.map((entry, i) => (
            <li key={`${entry}-${i}`}>{entry}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const entries = () =>
  Array.from(screen.getByTestId("log").querySelectorAll("li")).map((li) => li.textContent ?? "");

describe("Open Views menu accessibility", () => {
  it("has no axe violations while the menu is open", async () => {
    const { container } = render(<OpenViewsMenu />);
    await expectNoAxeViolations(container);
  });

  it("has no axe violations in the filtered empty state", async () => {
    const user = userEvent.setup();
    const { container } = render(<OpenViewsMenu />);
    await user.type(screen.getByRole("searchbox", { name: /search saved views/i }), "zzz");
    expect(screen.queryByRole("button", { name: "Clear filter" })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("keeps Tab order inside the menu and wraps at both ends", async () => {
    const user = userEvent.setup();
    render(<OpenViewsMenu />);
    const search = screen.getByRole("searchbox", { name: /search saved views/i });
    search.focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open longs" }));
    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(search);
    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Gold basket" }));
  });

  it("clamps Up/Down at both ends with a single edge announcement", async () => {
    const user = userEvent.setup();
    render(<OpenViewsMenu />);
    screen.getByRole("searchbox", { name: /search saved views/i }).focus();

    // Down to the last row, then extra Downs clamp there and announce once.
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("status")).toHaveTextContent(/End of the saved views list/);
    expect(entries().filter((e) => /End of the saved views list/.test(e))).toHaveLength(1);

    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(screen.getByRole("status")).toHaveTextContent(/Beginning of the saved views list/);
    expect(entries().filter((e) => /Beginning of the saved views/.test(e))).toHaveLength(1);
  });

  it("announces an applied view only when the activated view changes", async () => {
    const user = userEvent.setup();
    render(<OpenViewsMenu />);
    const search = screen.getByRole("searchbox", { name: /search saved views/i });
    search.focus();

    await user.keyboard("{ArrowDown}{Enter}{Enter}{Enter}");
    expect(entries().filter((e) => /applied/.test(e))).toHaveLength(1);

    await user.keyboard("{ArrowDown}{Enter}");
    const applied = entries().filter((e) => /applied/.test(e));
    expect(applied).toHaveLength(2);
    expect(applied[1]).toContain("Closed trades");
  });

  it("gives the empty state one message for arrows and Enter without moving focus", async () => {
    const user = userEvent.setup();
    render(<OpenViewsMenu />);
    const search = screen.getByRole("searchbox", { name: /search saved views/i });
    await user.type(search, "zzz");
    search.focus();

    await user.keyboard("{ArrowDown}{ArrowUp}{ArrowDown}{Enter}");
    expect(search).toHaveFocus();
    expect(search).not.toHaveAttribute("aria-activedescendant");
    expect(entries().filter((e) => /No saved views match/.test(e))).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent(/No saved views match/);
  });
});
