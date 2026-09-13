import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { AppHeader } from "@/components/layout/AppHeader";
import { SideNav } from "@/components/layout/SideNav";
import { BottomNav } from "@/components/layout/BottomNav";
import { AcademyFloatingButton } from "@/components/academy/AcademyFloatingButton";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isNavigating = useRouterState({ select: (s) => s.status !== "idle" });
  const mainRef = useRef<HTMLElement>(null);
  const isFirstRender = useRef(true);
  const [routeAnnouncement, setRouteAnnouncement] = useState("");

  useEffect(() => {
    if (isNavigating) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    let frame = 0;
    let attempts = 0;

    const focusHeading = () => {
      const main = mainRef.current;
      if (!main) return;
      // Route content may still be streaming in; retry for a few frames.
      const heading = main.querySelector<HTMLElement>("h1[tabindex]");
      if (!heading && attempts < 15) {
        attempts += 1;
        frame = requestAnimationFrame(focusHeading);
        return;
      }
      (heading ?? main).focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "auto" });
      const label = heading?.textContent?.trim() || "New page";
      setRouteAnnouncement(`${label} page loaded. Focus moved to the page heading.`);
    };

    frame = requestAnimationFrame(focusHeading);
    return () => cancelAnimationFrame(frame);
  }, [pathname, isNavigating]);

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-background">
      <AppHeader />
      <div className="mx-auto flex w-full max-w-[110rem] flex-1 min-w-0">
        <SideNav />
        <main
          ref={mainRef}
          id="main"
          role="main"
          aria-label="Main content"
          tabIndex={-1}
          className="min-w-0 flex-1 pb-[calc(var(--nav-bottom-h)+env(safe-area-inset-bottom,0px)+1.5rem)] focus:outline-none lg:pb-12"
        >
          {children}
        </main>
      </div>
      <BottomNav />
      <AcademyFloatingButton />
      <div aria-live="polite" aria-atomic="true" role="status" className="sr-only">
        {routeAnnouncement}
      </div>
    </div>
  );
}

export function PageContainer({
  title,
  eyebrow,
  description,
  actions,
  children,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="page-container py-[var(--space-section)]">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          {eyebrow ? <p className="text-label text-gold">{eyebrow}</p> : null}
          <h1
            tabIndex={-1}
            className="text-page-title mt-2 text-foreground outline-none focus:outline-none"
          >
            {title}
          </h1>
          {description ? (
            <p className="text-support mt-2 max-w-prose text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex min-w-0 flex-wrap gap-2 sm:justify-end">{actions}</div> : null}
      </div>
      <div className="gold-rule mt-5 h-px w-full" />
      <div className="mt-[var(--space-section)] flex flex-col gap-[var(--space-section)]">
        {children}
      </div>
    </div>
  );
}
