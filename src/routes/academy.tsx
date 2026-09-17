import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { PageContainer } from "@/components/layout/AppShell";
import { PztAiChat } from "@/components/ai/PztAiChat";
import { EmptyState, Panel, PlaceholderBlock, SectionHeader } from "@/components/common/panels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LessonCard } from "@/components/academy/LessonCard";
import { AcademyLeaderboard } from "@/components/academy/AcademyLeaderboard";
import { AcademyLiveDashboard } from "@/components/academy/AcademyLiveDashboard";
import { CURRICULUM, findLesson } from "@/lib/academy/curriculum";
import { useAcademyProgress } from "@/lib/academy-progress";
import { useLessonViews } from "@/lib/academy/lesson-views";
import { SavedViewsMenu } from "@/components/views/SavedViewsMenu";

export const Route = createFileRoute("/academy")({
  head: () => ({
    meta: [
      { title: "PZT AI Academy — Web3, DeFi & Risk Lessons" },
      {
        name: "description",
        content:
          "Read lessons on crypto, DeFi, liquidity provision and risk, take the assessment for each one, and track your progress on your account.",
      },
      { property: "og:title", content: "PZT AI Academy — Web3, DeFi & Risk Lessons" },
      {
        property: "og:description",
        content:
          "Lessons with assessments and recorded progress across crypto foundations, DeFi mechanics, risk management and reading AI analysis.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AcademyPage,
});

function AcademyPage() {
  const { records, percent, completedCount, lessonCount, loading, error, save, reset } =
    useAcademyProgress();
  const lessonViews = useLessonViews();

  const onResult = (lessonId: string, score: number, total: number, passed: boolean) => {
    void save(lessonId, score, total, passed).then((ok) => {
      const lesson = findLesson(lessonId);
      if (!ok || !lesson) return;
      if (passed) toast.success(`“${lesson.title}” passed — ${score} of ${total} correct`);
      else toast.message(`${score} of ${total} correct — result saved, you can retake it`);
    });
  };

  return (
    <PageContainer
      eyebrow="PZT AI Academy"
      title="Learn the markets you operate in"
      description="Every lesson is versioned with the app and carries its level, reading time and assessment. Nothing here is financial advice and no outcome is guaranteed."
      actions={
        <>
          <Badge variant="outline" className="self-center border-gold/40 text-gold">
            {lessonCount} lessons
          </Badge>
          <SavedViewsMenu surface="Academy" />
        </>
      }
    >
      <AcademyLiveDashboard
        records={records}
        completedCount={completedCount}
        lessonCount={lessonCount}
        percent={percent}
        signedOut={error.includes("Sign in")}
      />

      <section aria-labelledby="progress" className="min-w-0">
        <SectionHeader
          id="progress"
          title="Your progress"
          description="Progress is recorded from your own assessment results, never estimated."
          action={
            completedCount > 0 ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void reset().then((ok) => {
                    if (ok) toast.success("Academy progress cleared");
                  });
                }}
              >
                Reset progress
              </Button>
            ) : null
          }
        />
        <Panel as="div" className="mt-4">
          {loading ? (
            <p className="text-support text-muted-foreground">Loading your progress…</p>
          ) : error ? (
            <p role="alert" className="text-support text-destructive">
              {error}
            </p>
          ) : completedCount === 0 ? (
            <EmptyState
              title="No lessons passed yet"
              description="Open any lesson below, read it, then pass its assessment to record progress on your account."
            />
          ) : null}
          <div className="mt-2 grid gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-figure">{percent}%</p>
              <p className="text-support text-muted-foreground">
                {completedCount} of {lessonCount} lessons passed
              </p>
            </div>
            <div
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Academy completion"
              className="h-2 w-full overflow-hidden rounded-full bg-elevated"
            >
              <div
                className="h-full rounded-full bg-gold transition-[width] motion-reduce:transition-none"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        </Panel>
      </section>

      {CURRICULUM.map((module) => (
        <section key={module.id} aria-labelledby={`module-${module.id}`} className="min-w-0">
          <SectionHeader
            id={`module-${module.id}`}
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
                viewApplied={lessonViews.isApplied(lesson)}
                onApplyView={
                  lesson.practice
                    ? () => {
                        const view = lessonViews.apply(lesson);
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

      <div className="grid min-w-0 grid-cols-1 gap-[var(--space-section)] lg:grid-cols-2">
        <section aria-labelledby="mentor" className="min-w-0">
          <SectionHeader
            id="mentor"
            title="AI Mentor"
            description="Explains APR, APY, impermanent loss, ranges, fees, volatility and exit conditions using your own positions and Discover selection. Nothing here is financial advice and no outcome is guaranteed."
          />
          <Panel as="div" className="mt-4">
            <PztAiChat
              suggestions={[
                "Explain impermanent loss with a simple example",
                "How do I size a liquidity position sensibly?",
                "What does APR mean for a concentrated pool?",
              ]}
            />
          </Panel>
        </section>

        <section aria-labelledby="certificates" className="min-w-0">
          <SectionHeader
            id="certificates"
            title="Certificates"
            description="Certificates carry a unique ID, holder, level, issue date and verification reference. Certification is not a licence or authorisation to trade."
          />
          <Panel as="div" className="mt-4">
            <PlaceholderBlock
              title="Certificate issuance pending"
              note="Certificates are issued and verified by the backend only, against recorded assessment results and payment."
              height="lg"
            />
          </Panel>
        </section>
      </div>
    </PageContainer>
  );
}
