import { useCallback, type KeyboardEvent } from "react";

type Orientation = "vertical" | "horizontal";

/**
 * Arrow-key roving movement inside a nav list. Tab order stays natural
 * (every link is tabbable); arrows/Home/End add faster keyboard travel.
 */
export function useNavKeyboard(orientation: Orientation = "vertical") {
  const nextKey = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
  const prevKey = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";

  return useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const keys = [nextKey, prevKey, "Home", "End"];
      if (!keys.includes(event.key)) return;

      const container = event.currentTarget;
      const items = Array.from(container.querySelectorAll<HTMLElement>("a[href]"));
      if (items.length === 0) return;

      const current = items.indexOf(document.activeElement as HTMLElement);
      let index = current;

      if (event.key === "Home") index = 0;
      else if (event.key === "End") index = items.length - 1;
      else if (current === -1) index = 0;
      else if (event.key === nextKey) index = (current + 1) % items.length;
      else index = (current - 1 + items.length) % items.length;

      event.preventDefault();
      items[index]?.focus();
    },
    [nextKey, prevKey],
  );
}
