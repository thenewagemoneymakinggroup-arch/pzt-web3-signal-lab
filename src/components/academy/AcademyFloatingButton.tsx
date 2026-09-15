import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { GraduationCap, Move } from "lucide-react";
import { useAcademyProgress } from "@/lib/academy-progress";

type Point = { x: number; y: number };

const STORAGE_KEY = "pzt.academy-button.position";
const SIZE = 56;
const EDGE = 16;

/** Keeps the button fully on screen at any viewport size. */
function clamp(point: Point): Point {
  const maxX = Math.max(EDGE, window.innerWidth - SIZE - EDGE);
  const maxY = Math.max(EDGE, window.innerHeight - SIZE - EDGE);
  return {
    x: Math.min(Math.max(point.x, EDGE), maxX),
    y: Math.min(Math.max(point.y, EDGE), maxY),
  };
}

/**
 * The floating, movable PZT AI Academy button. It is the only Academy entry
 * point besides the link on More — Academy is deliberately not a permanent
 * bottom-navigation item. It can be dragged with a pointer or moved with the
 * arrow keys, and its position is remembered per device.
 */
export function AcademyFloatingButton() {
  const [position, setPosition] = useState<Point | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hint, setHint] = useState("");
  const offset = useRef<Point>({ x: 0, y: 0 });
  const { percent, completedCount, lessonCount } = useAcademyProgress();

  // Read the saved position after hydration so server and client markup match.
  useEffect(() => {
    const fallback = () => ({
      x: window.innerWidth - SIZE - EDGE,
      y: window.innerHeight - SIZE - (window.innerWidth < 1024 ? 96 : EDGE),
    });
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const saved = raw ? (JSON.parse(raw) as Partial<Point>) : null;
      setPosition(
        clamp(
          typeof saved?.x === "number" && typeof saved?.y === "number"
            ? { x: saved.x, y: saved.y }
            : fallback(),
        ),
      );
    } catch {
      setPosition(clamp(fallback()));
    }
  }, []);

  // Keep it on screen when the viewport is resized or rotated.
  useEffect(() => {
    const onResize = () => setPosition((prev) => (prev ? clamp(prev) : prev));
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  const persist = useCallback((next: Point) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* remembering the position is a convenience only */
    }
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!position) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    offset.current = { x: event.clientX - position.x, y: event.clientY - position.y };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    event.preventDefault();
    setPosition(clamp({ x: event.clientX - offset.current.x, y: event.clientY - offset.current.y }));
  };

  const endDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    setDragging(false);
    if (position) {
      persist(position);
      setHint("Academy button moved.");
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 40 : 12;
    const deltas: Record<string, Point> = {
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
    };
    const delta = deltas[event.key];
    if (!delta || !position) return;
    event.preventDefault();
    const next = clamp({ x: position.x + delta.x, y: position.y + delta.y });
    setPosition(next);
    persist(next);
    setHint(`Academy button moved to ${Math.round(next.x)}, ${Math.round(next.y)} pixels.`);
  };

  if (!position) return null;


  return (
    <div
      className="fixed z-30 flex flex-col items-center gap-1"
      style={{ left: position.x, top: position.y, width: SIZE }}
    >
      <Link
        to="/academy"
        aria-label={`Open PZT AI Academy — ${completedCount} of ${lessonCount} lessons passed`}
        className="relative grid size-14 place-items-center rounded-full border border-gold/50 bg-navy text-gold shadow-[0_0_0_1px_rgba(212,175,55,0.15),0_10px_30px_-10px_rgba(212,175,55,0.55)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold motion-reduce:transition-none motion-reduce:hover:scale-100"
        style={{
          backgroundImage: `conic-gradient(rgba(212,175,55,0.55) ${percent * 3.6}deg, transparent 0deg)`,
        }}
      >
        <span className="grid size-11 place-items-center rounded-full bg-navy">
          <GraduationCap aria-hidden className="size-6" />
        </span>
        <span className="sr-only">PZT AI Academy</span>
        {percent > 0 ? (
          <span
            aria-hidden
            className="absolute -bottom-1 rounded-full border border-gold/50 bg-navy px-1.5 text-[10px] leading-4 text-gold"
          >
            {percent}%
          </span>
        ) : null}
      </Link>
      <button
        type="button"
        aria-label="Move the Academy button. Use the arrow keys, or drag it."
        aria-pressed={dragging}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        className="grid h-6 w-10 touch-none place-items-center rounded-full border border-border bg-surface/90 text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        <Move aria-hidden className="size-3" />
      </button>
      <p role="status" aria-live="polite" className="sr-only">
        {hint}
      </p>
    </div>
  );
}
