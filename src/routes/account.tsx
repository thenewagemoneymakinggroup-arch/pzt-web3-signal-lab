import { createFileRoute, redirect } from "@tanstack/react-router";

/** Legacy path. The Account screen is now Profile. */
export const Route = createFileRoute("/account")({
  beforeLoad: () => {
    throw redirect({ to: "/profile", replace: true });
  },
});
