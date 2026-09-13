import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { PageContainer } from "@/components/layout/AppShell";
import { Panel, SectionHeader } from "@/components/common/panels";
import { Button } from "@/components/ui/button";
import { usePositionsViewPrefs, type SavedView } from "@/lib/positions-view-prefs";
import { decodeSharedView, SHARE_PARAM } from "@/lib/view-share-link";

export const Route = createFileRoute("/view")({
  head: () => ({
    meta: [
      { title: "Open a shared view — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "Open a saved view someone shared with you and apply it across Discover, PZT AI, Profile, Reports and Positions.",
      },
      { property: "og:title", content: "Open a shared view — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Apply a shared saved view instantly, with its filters and report settings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>) => ({
    [SHARE_PARAM]: typeof search[SHARE_PARAM] === "string" ? (search[SHARE_PARAM] as string) : "",
  }),
  component: SharedViewPage,
});

/**
 * Landing page for a shared view link. The whole view travels inside the link, so
 * anyone who opens it gets the same filters, columns and report settings applied
 * everywhere — nothing to export or import.
 */
function SharedViewPage() {
  const token = Route.useSearch()[SHARE_PARAM];
  const navigate = useNavigate();
  const { prefs, setPrefs, hydrated } = usePositionsViewPrefs();
  const [applied, setApplied] = useState<SavedView | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hydrated || applied || failed) return;
    const shared = decodeSharedView(token);
    if (!shared) {
      setFailed(true);
      return;
    }
    // Keep an existing view with the same name instead of creating a duplicate.
    const existing = prefs.savedViews.find((v) => v.name === shared.name);
    const view: SavedView = { ...shared, id: existing?.id ?? shared.id, lastAppliedAt: Date.now() };
    setPrefs((prev) => ({
      ...prev,
      sortKey: view.sortKey,
      sortDir: view.sortDir,
      statusFilter: view.statusFilter,
      search: view.search,
      hiddenColumns: view.hiddenColumns,
      columnOrder: view.columnOrder,
      activeViewId: view.id,
      lastAppliedViewName: view.name,
      savedViews: existing
        ? prev.savedViews.map((v) => (v.id === view.id ? view : v))
        : [...prev.savedViews, view],
    }));
    setApplied(view);
    toast.success(`“${view.name}” is now applied`);
  }, [hydrated, token, applied, failed, prefs.savedViews, setPrefs]);

  return (
    <PageContainer
      eyebrow="Shared view"
      title={applied ? `“${applied.name}” is ready` : "Opening a shared view"}
      description={
        applied
          ? "It has been added to your Views menu and applied across the app."
          : "Reading the link you opened."
      }
    >
      <Panel as="section" aria-labelledby="shared-view-heading">
        <h1 id="shared-view-heading" className="sr-only">
          Open a shared view
        </h1>
        {failed ? (
          <>
            <SectionHeader
              title="This link could not be read"
              description="It may have been cut short when it was copied. Ask for the link again, or import a views file instead."
            />
            <p role="alert" className="text-support mt-2 text-destructive">
              The shared view in this link is not readable.
            </p>
            <div className="mt-4">
              <Button asChild variant="outline">
                <Link to="/discover">Go to Discover</Link>
              </Button>
            </div>
          </>
        ) : applied ? (
          <>
            <SectionHeader
              title={applied.name}
              description={
                applied.description ||
                "Filters, columns and report settings from this view are now in use."
              }
            />
            <p role="status" aria-live="polite" className="text-support mt-2 text-muted-foreground">
              “{applied.name}” is applied. You will see it ticked as Applied in the Views menu on
              Discover, PZT AI, Profile, Reports and Positions.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => void navigate({ to: "/discover" })}>Open Discover</Button>
              <Button variant="outline" onClick={() => void navigate({ to: "/reports" })}>
                Open Reports
              </Button>
            </div>
          </>
        ) : (
          <p role="status" aria-live="polite" className="text-support text-muted-foreground">
            Applying the shared view…
          </p>
        )}
      </Panel>
    </PageContainer>
  );
}
