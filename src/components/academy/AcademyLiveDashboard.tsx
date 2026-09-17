import { Activity, BookOpen, CheckCircle2, ListChecks } from "lucide-react";
import { Panel, SectionHeader, StatusDot } from "@/components/common/panels";
import { useAcademyActivity } from "@/lib/academy-activity";
import type { LessonRecord } from "@/lib/academy-progress";

function savedLabel(savedAt: number | null) {
  if (!savedAt) return "Waiting for activity";
  return `Saved ${new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}

export function AcademyLiveDashboard({
  records,
  completedCount,
  lessonCount,
  percent,
  signedOut,
}: {
  records: Record<string, LessonRecord>;
  completedCount: number;
  lessonCount: number;
  percent: number;
  signedOut: boolean;
}) {
  const activity = useAcademyActivity();
  const lessons = Object.values(activity.lessons);
  const current = activity.currentLessonId ? activity.lessons[activity.currentLessonId] : undefined;
  const answered = lessons.reduce((sum, lesson) => sum + lesson.answered, 0);
  const totalQuestions = lessons.reduce((sum, lesson) => sum + lesson.total, 0);
  const recordedScore = Object.values(records).reduce((sum, record) => sum + record.score, 0);
  const recordedTotal = Object.values(records).reduce((sum, record) => sum + record.total, 0);
  const status = signedOut
    ? { tone: "warning" as const, label: "Sign in to save" }
    : activity.saveStatus === "saving"
      ? { tone: "muted" as const, label: "Saving to account" }
      : activity.saveStatus === "error"
        ? { tone: "warning" as const, label: "Save needs attention" }
        : { tone: "positive" as const, label: savedLabel(activity.savedAt) };

  const stats = [
    {
      label: "Curriculum",
      value: `${completedCount}/${lessonCount}`,
      hint: `${percent}% passed`,
      icon: CheckCircle2,
    },
    {
      label: "Current reading",
      value: current?.title ?? "None open",
      hint: current?.open ? "Reading now" : lessons.length > 0 ? "Last viewed lesson" : "Open a lesson to begin",
      icon: BookOpen,
    },
    {
      label: "Answers this visit",
      value: totalQuestions > 0 ? `${answered}/${totalQuestions}` : "—",
      hint: lessons.length > 0 ? `${lessons.length} lesson${lessons.length === 1 ? "" : "s"} active` : "No questions answered yet",
      icon: ListChecks,
    },
    {
      label: "Recorded score",
      value: recordedTotal > 0 ? `${recordedScore}/${recordedTotal}` : "—",
      hint: "Best saved attempt per lesson",
      icon: Activity,
    },
  ];

  return (
    <section aria-labelledby="academy-live-dashboard" className="min-w-0">
      <SectionHeader
        id="academy-live-dashboard"
        title="Live learning dashboard"
        description="Reading and quiz activity updates immediately. Recorded scores remain tied to your account."
        action={<StatusDot tone={status.tone} label={status.label} />}
      />
      <div aria-live="polite" className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, hint, icon: Icon }) => (
          <Panel key={label} as="div" className="flex min-h-28 flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-label text-muted-foreground">{label}</p>
              <Icon aria-hidden className="size-4 text-gold" />
            </div>
            <div className="min-w-0">
              <p className="text-card-title line-clamp-2 break-words">{value}</p>
              <p className="text-support mt-1 text-muted-foreground">{hint}</p>
            </div>
          </Panel>
        ))}
      </div>
    </section>
  );
}