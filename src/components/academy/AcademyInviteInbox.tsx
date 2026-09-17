import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Inbox } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, Panel, SectionHeader, StatusDot } from "@/components/common/panels";
import { Button } from "@/components/ui/button";
import {
  acceptAcademyInvite,
  listMyAcademyInvites,
} from "@/lib/academy-invites.functions";
import { findLesson } from "@/lib/academy/curriculum";
import { useLessonViews } from "@/lib/academy/lesson-views";
import { hasSession } from "@/lib/session";

type MyInvite = Awaited<ReturnType<typeof listMyAcademyInvites>>[number];

const REFRESH_MS = 30_000;

const dateLabel = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * In-app inbox for invitations addressed to the signed-in learner. Opening one
 * applies the lesson's practice view, so the same applied check appears on
 * Positions, Discover and Reports even when no invitation email was delivered.
 */
export function AcademyInviteInbox() {
  const loadMine = useServerFn(listMyAcademyInvites);
  const accept = useServerFn(acceptAcademyInvite);
  const lessonViews = useLessonViews();

  const [invites, setInvites] = useState<MyInvite[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "signed-out" | "error">("loading");

  const refresh = useCallback(async () => {
    if (!(await hasSession())) {
      setState("signed-out");
      return;
    }
    try {
      setInvites(await loadMine());
      setState("ready");
    } catch {
      setState("error");
    }
  }, [loadMine]);

  useEffect(() => {
    void refresh();
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      void refresh();
    };
    const timer = window.setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  const open = async (invite: MyInvite) => {
    const lesson = invite.lessonId ? findLesson(invite.lessonId) : null;
    if (lesson) {
      const view = lessonViews.apply(lesson);
      if (view)
        toast.success(`“${view.name}” applied — open Discover, Positions or Reports to see it`);
    } else {
      toast.message("Lesson opened", { description: "This lesson has no practice view." });
    }
    try {
      await accept({ data: { inviteId: invite.id } });
      await refresh();
    } catch {
      /* the view is applied either way */
    }
  };

  const pending = invites.filter((invite) => !invite.accepted).length;

  return (
    <section aria-labelledby="invite-inbox" className="min-w-0">
      <SectionHeader
        id="invite-inbox"
        title="Your invitations"
        description="Invitations sent to your email address land here as well, so you can open a lesson and its practice view without waiting for an email."
        action={
          <StatusDot
            tone={pending > 0 ? "positive" : "muted"}
            label={
              state === "ready"
                ? pending > 0
                  ? `${pending} waiting`
                  : "No new invitations"
                : "Invitations"
            }
          />
        }
      />
      <Panel as="div" className="mt-4 min-w-0">
        {state === "loading" ? (
          <p className="text-support text-muted-foreground">Checking your invitations…</p>
        ) : state === "signed-out" ? (
          <p className="text-support text-muted-foreground">
            Sign in to see invitations sent to your email address.
          </p>
        ) : state === "error" ? (
          <p role="alert" className="text-support text-destructive">
            Your invitations could not be loaded. Try again in a moment.
          </p>
        ) : invites.length === 0 ? (
          <EmptyState
            title="No invitations yet"
            description="When another learner invites you to a lesson, it appears here straight away."
          />
        ) : (
          <ul className="grid gap-2">
            {invites.map((invite) => {
              const lesson = invite.lessonId ? findLesson(invite.lessonId) : null;
              const applied = lesson ? lessonViews.isApplied(lesson) : false;
              return (
                <li
                  key={invite.id}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
                >
                  <span className="flex min-w-0 items-start gap-2">
                    <Inbox aria-hidden className="mt-0.5 size-4 shrink-0 text-gold" />
                    <span className="min-w-0">
                      <span className="block truncate text-support">
                        {invite.lessonTitle ?? "Academy lesson"}
                      </span>
                      <span className="text-support text-muted-foreground block truncate">
                        {invite.accepted ? "opened" : "invited"} {dateLabel(invite.invitedAt)}
                      </span>
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={applied ? "secondary" : "outline"}
                      onClick={() => {
                        void open(invite);
                      }}
                    >
                      {applied ? (
                        <>
                          <Check aria-hidden className="size-4" /> View applied
                        </>
                      ) : (
                        "Open lesson view"
                      )}
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                      <Link to="/discover">Discover</Link>
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </section>
  );
}
