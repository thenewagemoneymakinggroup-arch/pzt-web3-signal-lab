import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bookmark, Check, Users } from "lucide-react";
import { PageContainer } from "@/components/layout/AppShell";
import { Panel, SectionHeader } from "@/components/common/panels";
import { Button } from "@/components/ui/button";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import { listViewsOverview } from "@/lib/saved-views.functions";
import { usePositionsViewPrefs } from "@/lib/positions-view-prefs";

export const Route = createFileRoute("/views")({
  head: () => ({
    meta: [
      { title: "Views dashboard — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "All your saved views in one place: when each was created, when it was last applied, and who has been invited to it.",
      },
      { property: "og:title", content: "Views dashboard — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Saved views by date, last applied time and invited people.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ViewsDashboardPage,
});

type Row = Awaited<ReturnType<typeof listViewsOverview>>[number];

const dateLabel = (ms: number | null) =>
  ms
    ? new Date(ms).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Never";

/**
 * Overview of every saved view on the account: the date it was created, the last
 * time it was applied, and the people invited to it.
 */
function ViewsDashboardPage() {
  const load = useServerFn(listViewsOverview);
  const { prefs } = usePositionsViewPrefs();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    (async () => {
      try {
        const data = await load();
        if (!cancelled) setRows(data);
      } catch {
        if (!cancelled)
          setError("Your views could not be loaded. Sign in and check your connection, then retry.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load, attempt]);

  const isApplied = (row: Row) => prefs.activeViewId === row.id || row.applied;

  return (
    <PageContainer
      eyebrow="Views"
      title="Views dashboard"
      description="Every saved view with its dates and the people it is shared with."
    >
      <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
        <SavedViewsMenu surface="Views dashboard" />
      </div>

      <Panel as="section" aria-labelledby="views-dashboard-heading" className="min-w-0">
        <h2 id="views-dashboard-heading" className="sr-only">
          Saved views
        </h2>
        <SectionHeader
          title="Saved views"
          description="Newest first. Invited people see the same view on Discover, PZT AI and Profile."
        />
        <div className="mt-4 min-w-0">
          {loading ? (
            <p className="text-support text-muted-foreground">Loading your views…</p>
          ) : error ? (
            <div className="grid gap-2">
              <p role="alert" className="text-support text-destructive">
                {error}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="justify-self-start"
                onClick={() => setAttempt((n) => n + 1)}
              >
                Try again
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <p className="text-support text-muted-foreground">
              No saved views yet. Save one from the Positions table or the Reports page and it will
              show up here.
            </p>
          ) : (
            <ul className="grid min-w-0 gap-3">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="grid min-w-0 gap-2 rounded-md border border-border px-4 py-3"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Bookmark aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
                    {isApplied(row) ? (
                      <span className="text-support flex shrink-0 items-center gap-1 text-primary forced-colors:text-[CanvasText]">
                        <Check aria-hidden className="size-3" />
                        Applied
                      </span>
                    ) : null}
                  </div>
                  <dl className="text-support grid gap-1 text-muted-foreground sm:grid-cols-3">
                    <div className="min-w-0">
                      <dt className="inline">Created: </dt>
                      <dd className="inline">{dateLabel(row.createdAt)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="inline">Last applied: </dt>
                      <dd className="inline">{dateLabel(row.lastAppliedAt)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="inline">Last changed: </dt>
                      <dd className="inline">{dateLabel(row.updatedAt)}</dd>
                    </div>
                  </dl>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Users aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    {row.invited.length === 0 ? (
                      <span className="text-support text-muted-foreground">No one invited yet</span>
                    ) : (
                      <span className="text-support min-w-0 text-muted-foreground">
                        {row.invited
                          .map(
                            (person) =>
                              `${person.email} (${person.role === "editor" ? "can edit" : "can view"}${person.accepted ? "" : ", invited"})`,
                          )
                          .join(" · ")}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
    </PageContainer>
  );
}
