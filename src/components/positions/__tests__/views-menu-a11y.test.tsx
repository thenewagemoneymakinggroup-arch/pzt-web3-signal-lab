import { useRef, useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expectNoAxeViolations } from "@/test/axe";
import {
  focusTrapNext,
  nextHighlight,
  shouldAnnounce,
} from "@/lib/positions-views-helpers";
import {
  summarizeImportConflicts,
  viewsExportFilename,
  VIEWS_FILE_VERSION,
} from "@/lib/positions-views-io";

const VIEWS = [
  { id: "v1", name: "Open longs" },
  { id: "v2", name: "Closed trades" },
  { id: "v3", name: "Gold basket" },
];

/**
 * Test harness mirroring the accessibility contract of the Views menu:
 * roving highlight via aria-activedescendant, a Tab focus trap driven by
 * focusTrapNext, and a de-duplicated aria-live status region.
 */
function ViewsMenuHarness() {
  const contentRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef({ text: "", at: 0 });
  const [status, setStatus] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [highlight, setHighlight] = useState(0);
  const [active, setActive] = useState(false);

  const announce = (text: string) => {
    if (!shouldAnnounce(text, lastRef.current, Date.now())) return;
    lastRef.current = { text, at: Date.now() };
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
            const nodes = Array.from(
              contentRef.current?.querySelectorAll<HTMLElement>('input, button') ?? [],
            );
            event.preventDefault();
            const current = nodes.indexOf(document.activeElement as HTMLElement);
            const next = focusTrapNext(nodes.length, current, event.shiftKey);
            if (next >= 0) nodes[next]?.focus();
            return;
          }
          if (
            event.key === "ArrowDown" ||
            event.key === "ArrowUp" ||
            event.key === "Home" ||
            event.key === "End"
          ) {
            event.preventDefault();
            const next = nextHighlight(event.key, highlight, active, VIEWS.length);
            setHighlight(next);
            setActive(true);
            announce(`${VIEWS[next]!.name}, ${next + 1} of ${VIEWS.length}`);
          }
        }}
      >
        <label htmlFor="views-search">Search saved views</label>
        <input
          id="views-search"
          type="search"
          aria-activedescendant={active ? `view-option-${VIEWS[highlight]!.id}` : undefined}
        />
        <ul>
          {VIEWS.map((view, index) => (
            <li key={view.id}>
              <button
                id={`view-option-${view.id}`}
                type="button"
                aria-current={active && index === highlight ? "true" : undefined}
                onClick={() => announce(`Applied saved view ${view.name}.`)}
              >
                {view.name}
              </button>
            </li>
          ))}
        </ul>
        <button type="button">Export views</button>
      </div>
      <p role="status" aria-live="polite">
        {status}
      </p>
      <p data-testid="log">{log.length}</p>
    </div>
  );
}

describe("Views menu accessibility", () => {
  it("has no axe violations", async () => {
    const { container } = render(<ViewsMenuHarness />);
    await expectNoAxeViolations(container);
  });

  it("traps Tab focus inside the menu and wraps at both ends", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuHarness />);
    const search = screen.getByRole("searchbox", { name: /search saved views/i });
    const exportButton = screen.getByRole("button", { name: "Export views" });
    search.focus();

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open longs" }));

    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(search);

    // Wrapping backwards from the first node lands on the last focusable node.
    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(exportButton);

    await user.tab();
    expect(document.activeElement).toBe(search);
  });

  it("moves the roving highlight and points aria-activedescendant at it", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuHarness />);
    const search = screen.getByRole("searchbox", { name: /search saved views/i });
    search.focus();

    await user.keyboard("{ArrowDown}");
    expect(search).toHaveAttribute("aria-activedescendant", "view-option-v1");
    await user.keyboard("{ArrowDown}");
    expect(search).toHaveAttribute("aria-activedescendant", "view-option-v2");
    await user.keyboard("{End}");
    expect(search).toHaveAttribute("aria-activedescendant", "view-option-v3");
    expect(screen.getByRole("button", { name: "Gold basket" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await user.keyboard("{Home}");
    expect(search).toHaveAttribute("aria-activedescendant", "view-option-v1");
    expect(screen.getByRole("status")).toHaveTextContent("Open longs, 1 of 3");
  });

  it("de-duplicates identical aria-live announcements for one action", async () => {
    const user = userEvent.setup();
    render(<ViewsMenuHarness />);
    const apply = screen.getByRole("button", { name: "Closed trades" });

    await user.click(apply);
    await user.click(apply);
    await user.click(apply);

    expect(screen.getByRole("status")).toHaveTextContent("Applied saved view Closed trades.");
    // Repeated identical messages inside the dedupe window announce once.
    expect(screen.getByTestId("log")).toHaveTextContent("1");
  });
});

describe("Views export and conflict summaries", () => {
  it("builds a versioned, dated export filename", () => {
    const name = viewsExportFilename(3, new Date("2026-08-20T10:00:00Z"));
    expect(name).toBe(`pzt-saved-views-v${VIEWS_FILE_VERSION}-2026-08-20-3-views.json`);
    expect(viewsExportFilename(1, new Date("2026-08-20T10:00:00Z"))).toContain("1-view.json");
  });

  it("summarises skipped versus rekeyed views with their new ids", () => {
    expect(summarizeImportConflicts([], [])).toMatch(/No conflicts/);
    const summary = summarizeImportConflicts(
      [{ entry: "“Dupe”", detail: "repeated entry" }],
      [{ name: "Gold basket", fromId: "v3", toId: "v3--2" }],
    );
    expect(summary).toContain("1 entry skipped");
    expect(summary).toContain("“Gold basket” moved from id v3 to v3--2");
  });
});
