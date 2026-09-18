import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageContainer } from "@/components/layout/AppShell";
import { Panel, SectionHeader, StatusDot } from "@/components/common/panels";
import { Button } from "@/components/ui/button";
import { AcademyLeaderboard } from "@/components/academy/AcademyLeaderboard";
import { AcademyAccessGate } from "@/components/academy/AcademyAccessGate";
import { AcademyInviteInbox } from "@/components/academy/AcademyInviteInbox";
import { LearnerProgressPanel } from "@/components/academy/LearnerProgressPanel";
import { LessonCard } from "@/components/academy/LessonCard";
import { CURRICULUM, ALL_LESSONS, findLesson } from "@/lib/academy/curriculum";
import { useAcademyProgress } from "@/lib/academy-progress";
import { useLessonViews } from "@/lib/academy/lesson-views";

export const Route = createFileRoute("/learn")({
  head: () => ({
    meta: [
      { title: "Learner portal — PZT Web3 Signal Lab Academy" },
      {
        name: "description",
        content:
          "Join the PZT Academy: read structured DeFi lessons, take assessments, track your own recorded progress and invite other learners. Educational only, no outcome is guaranteed.",
      },
      { property: "og:title", content: "Learner portal — PZT Academy" },
      {
        property: "og:description",
        content:
          "Sign up, follow the DeFi curriculum, track recorded assessment results and invite other learners.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LearnPage,
});

function LearnPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const { apply, isApplied } = useLessonViews();
  const { records, save } = useAcademyProgress();
  const firstPractice = ALL_LESSONS.find((lesson) => lesson.practice) ?? null;

  const onResult = (lessonId: string, score: number, total: number, passed: boolean) => {
    void save(lessonId, score, total, passed).then((ok) => {
      const lesson = findLesson(lessonId);
      if (!ok || !lesson) return;
      if (passed) toast.success(`“${lesson.title}” passed — ${score} of ${total} correct`);
      else toast.message(`${score} of ${total} correct — result saved, you can retake it`);
    });
  };

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) setSignedIn(Boolean(data.session));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const applied = firstPractice ? isApplied(firstPractice) : false;

  return (
    <PageContainer
      eyebrow="Academy"
      title="Learner portal"
      description="Sign up, work through the curriculum, see your own recorded results and invite other learners. Everything here is educational: no signal, score or lesson is a promise of any outcome."
    >
      <section aria-labelledby="join" className="min-w-0">
        <SectionHeader
          id="join"
          title="Your learner account"
          description="Lesson results and assessment scores are recorded on your own account, so your progress and rank stay the same on any device."
          action={
            <StatusDot
              tone={signedIn ? "positive" : "muted"}
              label={signedIn === null ? "Checking" : signedIn ? "Signed in" : "Not signed in"}
            />
          }
        />
        <Panel as="div" className="mt-4 flex flex-col gap-4">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <GraduationCap aria-hidden className="mt-0.5 size-5 shrink-0 text-gold" />
              <div className="min-w-0">
                <p className="text-card-title">
                  {signedIn
                    ? "You are signed in — your results are being recorded."
                    : "Create a learner account to keep your results."}
                </p>
                <p className="text-support mt-1 text-muted-foreground">
                  {CURRICULUM.length} modules · {ALL_LESSONS.length} lessons with readings and
                  assessments.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {signedIn ? (
                <Button asChild className="h-11 w-full sm:w-auto">
                  <Link to="/academy">Open the Academy</Link>
                </Button>
              ) : (
                <>
                  <Button asChild className="h-11 w-full sm:w-auto">
                    <Link to="/auth" search={{ redirect: "/learn" }}>
                      Sign up or sign in
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="h-11 w-full sm:w-auto">
                    <Link to="/academy">Browse the lessons</Link>
                  </Button>
                </>
              )}
            </div>
          </div>

          {firstPractice ? (
            <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-border-strong bg-elevated/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-card-title">Practice view: {firstPractice.title}</p>
                <p className="text-support mt-1 text-muted-foreground">
                  Applies the lesson&apos;s filters as a saved view, so it appears with the same
                  applied check on Positions, Discover and Reports.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={applied ? "secondary" : "outline"}
                  className="h-11 w-full sm:w-auto"
                  onClick={() => {
                    const view = apply(firstPractice);
                    if (view) toast.success(`Applied “${view.name}”`);
                  }}
                >
                  {applied ? (
                    <>
                      <Check aria-hidden className="size-4" /> View applied
                    </>
                  ) : (
                    "Apply as view"
                  )}
                </Button>
                <Button asChild variant="ghost" className="h-11 w-full sm:w-auto">
                  <Link to="/discover">Open on Discover</Link>
                </Button>
              </div>
            </div>
          ) : null}
        </Panel>
      </section>

      <AcademyAccessGate>
      <AcademyInviteInbox />

      <LearnerProgressPanel />

      {CURRICULUM.map((module) => (
        <section key={module.id} aria-labelledby={`learn-${module.id}`} className="min-w-0">
          <SectionHeader
            id={`learn-${module.id}`}
            title={module.title}
            description={module.description}
          />
          <div className="mt-4 grid gap-3">
            {module.lessons.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                record={records[lesson.id]}
                onResult={(score, total, passed) => onResult(lesson.id, score, total, passed)}
                viewApplied={isApplied(lesson)}
                onApplyView={
                  lesson.practice
                    ? () => {
                        const view = apply(lesson);
                        if (view)
                          toast.success(
                            `“${view.name}” applied — open Positions, Discover or Reports to see it`,
                          );
                      }
                    : undefined
                }
              />
            ))}
          </div>
        </section>
      ))}

      <AcademyLeaderboard />
      </AcademyAccessGate>
    </PageContainer>
  );
}
