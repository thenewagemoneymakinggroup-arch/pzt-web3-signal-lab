import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mail, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, Panel, SectionHeader, StatusDot } from "@/components/common/panels";
import { Badge } from "@/components/ui/badge";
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
import {
  academyLeaderboard,
  inviteLearner,
  listAcademyInvites,
  revokeAcademyInvite,
} from "@/lib/academy-invites.functions";
import { ALL_LESSONS, findLesson } from "@/lib/academy/curriculum";
import { useLessonViews } from "@/lib/academy/lesson-views";
import { buildShareLink } from "@/lib/view-share-link";
import { hasSession } from "@/lib/session";
import { useAcademyActivity } from "@/lib/academy-activity";

type Standing = Awaited<ReturnType<typeof academyLeaderboard>>[number];
type Invite = Awaited<ReturnType<typeof listAcademyInvites>>[number];

const dateLabel = (ms: number | null) =>
  ms
    ? new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short" })
    : "—";

/** How often the recorded scores are re-read so ranks stay current. */
const LIVE_REFRESH_MS = 20_000;

const timeLabel = (ms: number) =>
  new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/**
 * Leaderboard of recorded assessment results across learners, plus the form that
 * invites a new learner straight into one lesson's practice view.
 */
export function AcademyLeaderboard() {
  const loadBoard = useServerFn(academyLeaderboard);
  const loadInvites = useServerFn(listAcademyInvites);
  const sendInvite = useServerFn(inviteLearner);
  const removeInvite = useServerFn(revokeAcademyInvite);
  const lessonViews = useLessonViews();
  const academyActivity = useAcademyActivity();

  const [standings, setStandings] = useState<Standing[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [email, setEmail] = useState("");
  const [lessonId, setLessonId] = useState(ALL_LESSONS[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    if (!(await hasSession())) {
      setState("signed-out");
      return;
    }
    try {
      const [board, sent] = await Promise.all([loadBoard(), loadInvites()]);
      setStandings(board);
      setInvites(sent);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [loadBoard, loadInvites]);

  useEffect(() => {
    void refresh().then(() => setUpdatedAt(Date.now()));
  }, [refresh, academyActivity.revision]);

  // Live score feed: re-reads the recorded results on a short interval so a rank
  // change by any learner appears without a reload. Paused while the tab is hidden.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      void refresh().then(() => setUpdatedAt(Date.now()));
    };
    const timer = window.setInterval(tick, LIVE_REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const lesson = findLesson(lessonId);
    if (!lesson || !email.trim()) return;
    setSending(true);
    try {
      const view = lessonViews.apply(lesson) ?? lessonViews.findFor(lesson);
      const origin = window.location.origin;
      const result = await sendInvite({
        data: {
          email: email.trim(),
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          lessonUrl: view ? buildShareLink(view, origin) : `${origin}/academy`,
          academyUrl: `${origin}/academy`,
          note: note.trim(),
        },
      });
      setEmail("");
      setNote("");
      await refresh();
      const recipient = email.trim();
      if (result.emailed) toast.success(`Invitation sent to ${recipient}`);
      else
        toast.message("Learner invited — the email could not be delivered yet", {
          description: "Sending starts once your sender domain finishes verifying.",
        });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the invitation");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-[var(--space-section)] lg:grid-cols-2">
      <section aria-labelledby="leaderboard" className="min-w-0">
        <SectionHeader
          id="leaderboard"
          title="Leaderboard"
          description="Ranked on lessons passed, then total assessment score. Updates on its own as results are recorded — only recorded results appear and names are shortened for privacy."
          action={
            <StatusDot
              tone={state === "ready" ? "positive" : "muted"}
              label={
                state === "ready" && updatedAt
                  ? `Live · updated ${timeLabel(updatedAt)}`
                  : "Live scores"
              }
            />
          }
        />
        <Panel as="div" className="mt-4 min-w-0">
          {state === "loading" ? (
            <p className="text-support text-muted-foreground">Loading the leaderboard…</p>
          ) : state === "signed-out" ? (
            <p className="text-support text-muted-foreground">
              Sign in to see the leaderboard and invite learners.
            </p>
          ) : state === "error" ? (
            <p role="alert" className="text-support text-destructive">
              The leaderboard could not be loaded. Try again in a moment.
            </p>
          ) : standings.length === 0 ? (
            <EmptyState
              title="No results recorded yet"
              description="Pass a lesson assessment to appear here — nothing is estimated or simulated."
            />
          ) : (
            <ol className="grid gap-2">
              {standings.map((row, index) => (
                <li
                  key={`${row.learner}-${index}`}
                  className={`flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 ${
                    row.isMe ? "border-gold/50 bg-elevated" : "border-border"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden className="text-support text-muted-foreground w-5 shrink-0">
                      {index + 1}
                    </span>
                    {index === 0 ? (
                      <Trophy aria-hidden className="size-4 shrink-0 text-gold" />
                    ) : null}
                    <span className="truncate text-support">{row.learner}</span>
                    {row.isMe ? (
                      <Badge variant="outline" className="border-gold/40 text-gold">
                        You
                      </Badge>
                    ) : null}
                  </span>
                  <span className="text-support text-muted-foreground shrink-0">
                    {row.lessonsPassed} passed · {row.score}/{row.total} · {dateLabel(row.lastActivity)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </section>

      <section aria-labelledby="invite-learner" className="min-w-0">
        <SectionHeader
          id="invite-learner"
          title="Invite a learner"
          description="The invitation email carries a direct link to the lesson's practice view, so it opens with the same filters they will use."
        />
        <Panel as="div" className="mt-4 min-w-0">
          <form onSubmit={submit} className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="learner-email">Email address</Label>
              <Input
                id="learner-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="learner@example.com"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="learner-lesson">Lesson</Label>
              <Select value={lessonId} onValueChange={setLessonId}>
                <SelectTrigger id="learner-lesson">
                  <SelectValue placeholder="Choose a lesson" />
                </SelectTrigger>
                <SelectContent>
                  {ALL_LESSONS.map((lesson) => (
                    <SelectItem key={lesson.id} value={lesson.id}>
                      {lesson.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="learner-note">Short note (optional)</Label>
              <Input
                id="learner-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Start here before we look at pools together."
              />
            </div>
            <Button type="submit" disabled={sending || state !== "ready"} className="justify-center">
              <Mail aria-hidden className="size-4" />
              {sending ? "Sending…" : "Send invitation"}
            </Button>
          </form>

          <div className="mt-4 grid gap-2">
            <p className="text-support text-muted-foreground">Invitations sent</p>
            {invites.length === 0 ? (
              <p className="text-support text-muted-foreground">No invitations yet.</p>
            ) : (
              <ul className="grid gap-2">
                {invites.map((invite) => (
                  <li
                    key={invite.id}
                    className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-support">{invite.email}</span>
                      <span className="text-support text-muted-foreground block truncate">
                        {invite.lessonTitle ?? "Academy"} · {invite.accepted ? "joined" : "invited"}{" "}
                        {dateLabel(invite.invitedAt)}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        void removeInvite({ data: { inviteId: invite.id } }).then(() => {
                          toast.success(`Invitation to ${invite.email} removed`);
                          void refresh();
                        });
                      }}
                    >
                      <Trash2 aria-hidden className="size-4" />
                      <span className="sr-only">Remove invitation to {invite.email}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
      </section>
    </div>
  );
}
