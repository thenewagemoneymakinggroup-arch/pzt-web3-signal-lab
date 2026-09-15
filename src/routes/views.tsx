import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bookmark, Check, History, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/layout/AppShell";
import { Panel, SectionHeader } from "@/components/common/panels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";
import { listViewsOverview } from "@/lib/saved-views.functions";
import { revokeShare, shareView } from "@/lib/saved-view-sharing.functions";
import { listViewHistory } from "@/lib/saved-view-history.functions";
import { usePositionsViewPrefs } from "@/lib/positions-view-prefs";
import { buildShareLink } from "@/lib/view-share-link";

export const Route = createFileRoute("/views")({
  head: () => ({
    meta: [
      { title: "Views dashboard — PZT Web3 Signal Lab" },
      {
        name: "description",
        content:
          "All your saved views in one place: invite people by email, see when each view was applied, and remove access at any time.",
      },
      { property: "og:title", content: "Views dashboard — PZT Web3 Signal Lab" },
      {
        property: "og:description",
        content: "Saved views with invitations, activity and access control.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ViewsDashboardPage,
});

type Row = Awaited<ReturnType<typeof listViewsOverview>>[number];
type HistoryEntry = Awaited<ReturnType<typeof listViewHistory>>[number];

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
 * Overview of every saved view on the account: dates, the people invited to it,
 * recent activity, and the controls to invite someone or remove their access.
 */
function ViewsDashboardPage() {
  const load = useServerFn(listViewsOverview);
  const loadHistory = useServerFn(listViewHistory);
  const invite = useServerFn(shareView);
  const revoke = useServerFn(revokeShare);
  const { prefs } = usePositionsViewPrefs();
  const [rows, setRows] = useState<Row[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<Record<string, { email: string; role: "viewer" | "editor" }>>(
    {},
  );
  const [busy, setBusy] = useState("");

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    (async () => {
      try {
        const [data, entries] = await Promise.all([load(), loadHistory().catch(() => [])]);
        if (cancelled) return;
        setRows(data);
        setHistory(entries);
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
  }, [load, loadHistory, attempt]);

  const isApplied = (row: Row) => prefs.activeViewId === row.id || row.applied;

  const shareLinkFor = (row: Row) => {
    const view = prefs.savedViews.find((v) => v.id === row.id);
    if (!view || typeof window === "undefined") return undefined;
    return buildShareLink(view, window.location.origin);
  };

  const sendInvite = async (row: Row) => {
    const entry = draft[row.id];
    const email = (entry?.email ?? "").trim();
    if (!email) {
      toast.error("Enter the email address of the person you want to invite");
      return;
    }
    setBusy(row.id);
    try {
      const result = await invite({
        data: {
          viewId: row.id,
          email,
          role: entry?.role ?? "viewer",
          viewName: row.name,
          shareUrl: shareLinkFor(row),
        },
      });
      setDraft((prev) => ({ ...prev, [row.id]: { email: "", role: entry?.role ?? "viewer" } }));
      toast.success(
        result.emailed
          ? `${email} was invited to “${row.name}” and emailed the link`
          : `${email} now has access to “${row.name}”. The email could not be sent yet — the invitation still works.`,
      );
      refresh();
    } catch {
      toast.error("That invitation could not be created. Check the address and try again.");
    } finally {
      setBusy("");
    }
  };

  const removeAccess = async (row: Row, shareId: string, email: string) => {
    setBusy(shareId);
    try {
      await revoke({ data: { shareId } });
      toast.success(`${email} no longer has access to “${row.name}”`);
      refresh();
    } catch {
      toast.error("Access could not be removed. Please try again.");
    } finally {
      setBusy("");
    }
  };

  return (
    <PageContainer
      eyebrow="Views"
      title="Views dashboard"
      description="Every saved view with its dates, the people it is shared with, and recent activity."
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
              <Button size="sm" variant="outline" className="justify-self-start" onClick={refresh}>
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
                  className="grid min-w-0 gap-3 rounded-md border border-border px-4 py-3"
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

                  <div className="min-w-0">
                    <p className="text-label flex items-center gap-2 text-muted-foreground">
                      <Users aria-hidden className="size-4 shrink-0" />
                      People with access
                    </p>
                    {row.invited.length === 0 ? (
                      <p className="text-support mt-1 text-muted-foreground">No one invited yet</p>
                    ) : (
                      <ul className="mt-2 grid gap-2">
                        {row.invited.map((person) => (
                          <li
                            key={person.id}
                            className="flex min-w-0 flex-wrap items-center gap-2 rounded-md bg-elevated/40 px-3 py-2"
                          >
                            <span className="min-w-0 flex-1 truncate text-sm">{person.email}</span>
                            <span className="text-support shrink-0 text-muted-foreground">
                              {person.role === "editor" ? "Can edit" : "Can view"} ·{" "}
                              {person.accepted ? "opened" : "invited"} {dateLabel(person.invitedAt)}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy === person.id}
                              aria-label={`Remove ${person.email}'s access to ${row.name}`}
                              onClick={() => void removeAccess(row, person.id, person.email)}
                            >
                              <Trash2 aria-hidden className="size-3" />
                              Remove access
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <form
                    className="flex min-w-0 flex-wrap items-end gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void sendInvite(row);
                    }}
                  >
                    <div className="min-w-0 flex-1 basis-48">
                      <Label htmlFor={`invite-${row.id}`} className="text-support">
                        Invite by email
                      </Label>
                      <Input
                        id={`invite-${row.id}`}
                        type="email"
                        inputMode="email"
                        placeholder="name@example.com"
                        value={draft[row.id]?.email ?? ""}
                        onChange={(event) =>
                          setDraft((prev) => ({
                            ...prev,
                            [row.id]: {
                              email: event.target.value,
                              role: prev[row.id]?.role ?? "viewer",
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="min-w-0 basis-36">
                      <Label htmlFor={`role-${row.id}`} className="text-support">
                        Access
                      </Label>
                      <Select
                        value={draft[row.id]?.role ?? "viewer"}
                        onValueChange={(value) =>
                          setDraft((prev) => ({
                            ...prev,
                            [row.id]: {
                              email: prev[row.id]?.email ?? "",
                              role: value as "viewer" | "editor",
                            },
                          }))
                        }
                      >
                        <SelectTrigger id={`role-${row.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="viewer">Can view</SelectItem>
                          <SelectItem value="editor">Can edit</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button type="submit" size="sm" disabled={busy === row.id}>
                      Send invite
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>

      <Panel as="section" aria-labelledby="views-activity-heading" className="min-w-0">
        <SectionHeader
          id="views-activity-heading"
          title="View activity"
          description="The most recent times a view was applied on this account, newest first."
        />
        <div className="mt-4 min-w-0">
          {history.length === 0 ? (
            <p className="text-support text-muted-foreground">
              No activity recorded yet. Applying a view from the Views menu adds an entry here.
            </p>
          ) : (
            <ul className="grid min-w-0 gap-2">
              {history.slice(0, 20).map((entry) => (
                <li key={entry.id} className="flex min-w-0 items-center gap-2">
                  <History aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate text-sm">{entry.name}</span>
                  <span className="text-support shrink-0 text-muted-foreground">
                    {dateLabel(entry.appliedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
    </PageContainer>
  );
}
