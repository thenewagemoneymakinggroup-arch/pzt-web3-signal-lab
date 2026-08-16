import axe, { type AxeResults, type RunOptions } from "axe-core";
import { expect } from "vitest";

/** Rules that need real layout/painting and are meaningless in jsdom. */
const JSDOM_DISABLED = ["color-contrast"] as const;

export async function runAxe(container: Element, options: RunOptions = {}): Promise<AxeResults> {
  return axe.run(container, {
    rules: JSDOM_DISABLED.reduce<Record<string, { enabled: boolean }>>((acc, id) => {
      acc[id] = { enabled: false };
      return acc;
    }, {}),
    ...options,
  });
}

export function formatViolations(results: AxeResults): string {
  return results.violations
    .map(
      (v) =>
        `[${v.impact ?? "unknown"}] ${v.id}: ${v.help}\n  ${v.nodes
          .map((n) => n.target.join(" "))
          .join("\n  ")}`,
    )
    .join("\n\n");
}

export async function expectNoAxeViolations(container: Element, options?: RunOptions) {
  const results = await runAxe(container, options);
  expect(formatViolations(results), formatViolations(results)).toBe("");
  return results;
}
