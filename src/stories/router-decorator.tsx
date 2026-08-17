import type { ReactNode } from "react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { NAV_ITEMS } from "@/lib/nav";

/**
 * Wraps a story in a real (memory-history) TanStack router so <Link> children
 * resolve and active state / aria-current behave exactly like in the app.
 */
export function withRouter(ui: ReactNode, initialPath = "/") {
  const rootRoute = createRootRoute({ component: () => <>{ui}</> });

  const childRoutes = NAV_ITEMS.map((item) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path: item.to,
      component: () => null,
    }),
  );

  const router = createRouter({
    routeTree: rootRoute.addChildren(childRoutes),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });

  return <RouterProvider router={router as never} />;
}

/** Viewport presets matching the shell's responsive contract. */
export const NAV_VIEWPORTS = {
  smallPhone320: { name: "Small phone (320px)", styles: { width: "320px", height: "640px" } },
  phone375: { name: "Phone (375px)", styles: { width: "375px", height: "700px" } },
  phone414: { name: "Phone (414px)", styles: { width: "414px", height: "765px" } },
  tablet768: { name: "Tablet (768px)", styles: { width: "768px", height: "1024px" } },
  laptop1024: { name: "Laptop (1024px)", styles: { width: "1024px", height: "768px" } },
  desktop1440: { name: "Desktop (1440px)", styles: { width: "1440px", height: "900px" } },
  wide1920: { name: "Wide (1920px)", styles: { width: "1920px", height: "1080px" } },
};
