import { vi } from "vitest";

export type Breakpoint = { name: string; width: number };

/** Common device widths the shell must render correctly at. */
export const BREAKPOINTS: Breakpoint[] = [
  { name: "small-phone-320", width: 320 },
  { name: "phone-375", width: 375 },
  { name: "phone-414", width: 414 },
  { name: "tablet-768", width: 768 },
  { name: "laptop-1024", width: 1024 },
  { name: "desktop-1440", width: 1440 },
  { name: "wide-1920", width: 1920 },
];

/**
 * jsdom has no layout engine, so we emulate viewport width by setting
 * innerWidth and answering matchMedia for min-width / max-width queries.
 */
export function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", { value: width, configurable: true });

  window.matchMedia = ((query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    let matches = true;
    if (min) matches = matches && width >= Number(min[1]);
    if (max) matches = matches && width <= Number(max[1]);
    if (!min && !max) matches = false;

    return {
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
  }) as typeof window.matchMedia;

  window.dispatchEvent(new Event("resize"));
}

/** Tailwind `lg` is the shell's mobile/desktop switch point. */
export const DESKTOP_MIN_WIDTH = 1024;
export const isDesktop = (width: number) => width >= DESKTOP_MIN_WIDTH;

/**
 * Normalizes markup for stable visual snapshots: strips generated ids and
 * collapses whitespace so diffs only surface real structural/style changes.
 */
export function visualSnapshot(el: HTMLElement) {
  return el.outerHTML
    .replace(/(id|for|aria-controls|aria-labelledby|aria-describedby)="[^"]*"/g, '$1="[dynamic]"')
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .trim();
}
