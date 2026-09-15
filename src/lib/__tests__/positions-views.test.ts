import { describe, expect, it } from "vitest";
import {
  clampHighlight,
  nextHighlight,
  shouldAnnounce,
  validateViewName,
} from "@/lib/positions-views-helpers";
import { buildViewsFile, parseViewsFileStrict } from "@/lib/positions-views-io";
import { DEFAULT_REPORT, type SavedView
  DEFAULT_DEFI,
} from "@/lib/positions-view-prefs";

const view = (id: string, name: string): SavedView => ({
  id,
  name,
  description: "",
  report: DEFAULT_REPORT,
  defi: DEFAULT_DEFI,
  sortKey: "created_at",
  sortDir: "desc",
  statusFilter: "all",
  search: "",
  hiddenColumns: [],
  columnOrder: [],
  pinned: false,
  lastAppliedAt: null,
});

describe("aria-live de-duplication", () => {
  it("suppresses identical text inside the same action window", () => {
    const last = { text: "Applied saved view “Longs”.", at: 1_000 };
    expect(shouldAnnounce("Applied saved view “Longs”.", last, 1_200)).toBe(false);
  });

  it("re-announces the same text after the window passes", () => {
    const last = { text: "Undo available.", at: 1_000 };
    expect(shouldAnnounce("Undo available.", last, 3_000)).toBe(true);
  });

  it("always announces different text", () => {
    const last = { text: "Highlighted “A”.", at: 1_000 };
    expect(shouldAnnounce("Highlighted “B”.", last, 1_010)).toBe(true);
  });
});

describe("views menu keyboard navigation", () => {
  it("starts at the first result on ArrowDown and the last on ArrowUp", () => {
    expect(nextHighlight("ArrowDown", 0, false, 3)).toBe(0);
    expect(nextHighlight("ArrowUp", 0, false, 3)).toBe(2);
  });

  it("wraps around in both directions", () => {
    expect(nextHighlight("ArrowDown", 2, true, 3)).toBe(0);
    expect(nextHighlight("ArrowUp", 0, true, 3)).toBe(2);
  });

  it("jumps to first and last with Home and End", () => {
    expect(nextHighlight("Home", 2, true, 3)).toBe(0);
    expect(nextHighlight("End", 0, true, 3)).toBe(2);
  });

  it("moves by a page with PageUp and PageDown", () => {
    expect(nextHighlight("PageDown", 0, true, 30, 5)).toBe(5);
    expect(nextHighlight("PageUp", 20, true, 30, 5)).toBe(15);
  });

  it("pages clamp to the list bounds", () => {
    expect(nextHighlight("PageDown", 28, true, 30, 5)).toBe(29);
    expect(nextHighlight("PageUp", 1, true, 30, 5)).toBe(0);
  });

  it("starts at the top for PageDown when the highlight is not yet active", () => {
    expect(nextHighlight("PageDown", 0, false, 30, 5)).toBe(0);
  });

  it("starts at the bottom for PageUp when the highlight is not yet active", () => {
    expect(nextHighlight("PageUp", 0, false, 30, 5)).toBe(29);
  });

  it("is safe with no results", () => {
    expect(nextHighlight("ArrowDown", 0, true, 0)).toBe(0);
  });
});

describe("rename validation", () => {
  const views = [view("a", "Longs"), view("b", "Closed risk")];

  it("rejects an empty name", () => {
    const result = validateViewName("   ", views, "a");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/cannot be empty/i);
  });

  it("rejects a duplicate name regardless of case", () => {
    const result = validateViewName("closed RISK", views, "a");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/already called/i);
  });

  it("rejects an unchanged name", () => {
    const result = validateViewName("Longs", views, "a");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/already the name/i);
  });

  it("accepts a new unique name", () => {
    expect(validateViewName("  Longs by P/L  ", views, "a")).toEqual({
      ok: true,
      name: "Longs by P/L",
    });
  });
});

describe("saved views import safety", () => {
  it("throws a readable error for non-JSON files", () => {
    expect(() => parseViewsFileStrict("not json at all")).toThrow(/not valid JSON/i);
  });

  it("throws when the document has no views list", () => {
    expect(() => parseViewsFileStrict(JSON.stringify({ kind: "x" }))).toThrow(/views/i);
  });

  it("round-trips an export", () => {
    const parsed = parseViewsFileStrict(buildViewsFile([view("a", "Longs")]));
    expect(parsed.views).toHaveLength(1);
    expect(parsed.schemaVersion).toBe(2);
  });

  it("skips repeated entries and rekeys conflicting duplicate ids", () => {
    const file = JSON.stringify({
      kind: "pzt.positions.views",
      schemaVersion: 2,
      views: [view("dup", "Longs"), view("dup", "Longs"), view("dup", "Shorts")],
    });
    const parsed = parseViewsFileStrict(file);
    expect(parsed.views.map((v) => v.id)).toEqual(["dup", "dup--2"]);
    expect(parsed.problems.some((p) => /duplicate id/i.test(p.detail))).toBe(true);
    expect(parsed.warnings.some((w) => /rekeyed/i.test(w))).toBe(true);
  });

  it("migrates legacy bare-array files", () => {
    const legacy = JSON.stringify([{ id: "old", name: "Legacy view" }]);
    const parsed = parseViewsFileStrict(legacy);
    expect(parsed.schemaVersion).toBe(0);
    expect(parsed.views[0]!.name).toBe("Legacy view");
    expect(parsed.warnings.length).toBeGreaterThan(0);
  });
});

describe("paging navigation across filter and empty-list changes", () => {
  it("clamps at the end and start instead of wrapping", () => {
    // 10 rows, page of 4: paging down from 8 clamps to the last index.
    expect(nextHighlight("PageDown", 8, true, 10, 4)).toBe(9);
    expect(nextHighlight("PageDown", 9, true, 10, 4)).toBe(9);
    expect(nextHighlight("PageUp", 1, true, 10, 4)).toBe(0);
    expect(nextHighlight("PageUp", 0, true, 10, 4)).toBe(0);
  });

  it("keeps the index inside a shorter list after the search filter narrows results", () => {
    // Highlight was on row 7, filter now leaves 3 matches.
    expect(nextHighlight("PageDown", 7, true, 3, 5)).toBe(2);
    expect(nextHighlight("PageUp", 7, true, 3, 5)).toBe(2);
    // Filter reset to 0 so the highlight restarts from the top.
    expect(nextHighlight("PageDown", 0, false, 3, 5)).toBe(0);
    expect(nextHighlight("PageUp", 0, false, 3, 5)).toBe(2);
  });

  it("returns 0 while the filtered list is empty and resumes once it is non-empty", () => {
    expect(nextHighlight("PageDown", 4, true, 0, 5)).toBe(0);
    expect(nextHighlight("PageUp", 4, true, 0, 5)).toBe(0);
    expect(nextHighlight("Home", 4, true, 0, 5)).toBe(0);
    expect(nextHighlight("End", 4, true, 0, 5)).toBe(0);
    // List becomes non-empty again (6 matches) with no active highlight.
    expect(nextHighlight("PageDown", 0, false, 6, 3)).toBe(0);
    expect(nextHighlight("End", 0, false, 6, 3)).toBe(5);
    expect(nextHighlight("Home", 5, true, 6, 3)).toBe(0);
  });

  it("treats a clamped page move as no index change so only one edge announcement fires", () => {
    const last = nextHighlight("PageDown", 9, true, 10, 4);
    expect(last === 9).toBe(true);
    const first = nextHighlight("PageUp", 0, true, 10, 4);
    expect(first === 0).toBe(true);
  });
});

describe("Ctrl+Home / Ctrl+End jumps across filter changes", () => {
  it("jumps to the first and last match regardless of the current index", () => {
    expect(nextHighlight("Home", 7, true, 10)).toBe(0);
    expect(nextHighlight("End", 0, true, 10)).toBe(9);
    // Works without an active highlight too.
    expect(nextHighlight("Home", 0, false, 10)).toBe(0);
    expect(nextHighlight("End", 0, false, 10)).toBe(9);
  });

  it("clamps an out-of-range highlight after the search filter narrows the list", () => {
    expect(clampHighlight(9, 3)).toBe(2);
    expect(clampHighlight(0, 3)).toBe(0);
    expect(clampHighlight(-4, 3)).toBe(0);
    expect(clampHighlight(2, 3)).toBe(2);
  });

  it("resolves End against the filtered count, not the previous one", () => {
    // Was 20 matches with the highlight at 19; filter now leaves 4.
    const clamped = clampHighlight(19, 4);
    expect(clamped).toBe(3);
    expect(nextHighlight("End", clamped, true, 4)).toBe(3);
    expect(nextHighlight("Home", clamped, true, 4)).toBe(0);
  });

  it("collapses to index 0 while the list is empty and re-resolves once matches return", () => {
    expect(clampHighlight(5, 0)).toBe(0);
    expect(nextHighlight("End", 5, true, 0)).toBe(0);
    expect(nextHighlight("Home", 5, true, 0)).toBe(0);
    // Filter cleared: 12 matches again.
    expect(nextHighlight("End", 0, true, 12)).toBe(11);
    expect(clampHighlight(11, 12)).toBe(11);
  });
});
