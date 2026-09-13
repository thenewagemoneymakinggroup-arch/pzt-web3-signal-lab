import { createFileRoute, redirect } from "@tanstack/react-router";

/** Legacy path. The Bot screen became PZT AI (Autonomous LP and Copy LP). */
export const Route = createFileRoute("/bot")({
  beforeLoad: () => {
    throw redirect({ to: "/pzt-ai", replace: true });
  },
});
