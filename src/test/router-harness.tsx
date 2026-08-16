import type { ReactNode } from "react";
import {
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  createMemoryHistory,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { NAV_ITEMS } from "@/lib/nav";

/**
 * Renders a component inside a real (memory-history) TanStack router so that
 * <Link> children resolve and active state / aria-current behave as in the app.
 */
export async function renderWithRouter(ui: ReactNode, initialPath = "/") {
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

  const result = render(<RouterProvider router={router as never} />);
  await router.load();
  return { ...result, router };
}
