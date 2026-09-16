import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Panel, SectionHeader, StatusDot } from "@/components/common/panels";
import { CURRICULUM } from "@/lib/academy/curriculum";
import { useAcademyProgress } from "@/lib/academy-progress";
import { academyLeaderboard } from "@/lib/academy-invites.functions";
import { hasSession } from "@/lib/session";

/**
 * The signed-in learner's own Academy standing: lessons passed, recorded
 * assessment score and their rank on the shared leaderboard. Everything shown
 * is a recorded result — nothing is estimated.
 */
export function LearnerProgressPanel() {
  const { records, completedCount, lessonCount, percent, loading, error } = useAcademyProgress();
  const loadBoard = useServerFn(academyLeaderboard);
  const [rank, setRank] = useState<number | null>(null);
  const [learners, setLearners] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await hasSession())) return;
      try {
        const board = await loadBoard();
        if (cancelled) return;
        const index = board.findIndex((row) => row.isMe);
        setRank(index >= 0 ? index + 1 : null);
        setLearners(board.length);
      } catch {
        if (!cancelled) setRank(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadBoard]);

  const list = Object.values(records);
  const score = list.reduce((sum, r) => sum + r.score, 0);
  const total = list.reduce((sum, r) => sum + r.total, 0);

  const stats: [string, string, string][] = [
    ["Lessons passed", `${completedCount}/${lessonCount}`, `${percent}% of the curriculum`],
    ["Assessment score", total > 0 ? `${score}/${total}` : "—", "Best recorded attempt per lesson"],
    [
      "Leaderboard rank",
      rank ? `#${rank}` : "—",
      learners ? `of ${learners} learners with results` : "Pass an assessment to be ranked",
    ],
    [
      "Modules started",
      String(CURRICULUM.filter((m) => m.lessons.some((l) => records[l.id])).length),
      `of ${CURRICULUM.length} modules`,
    ],
  ];

  return (
    <section aria-labelledby="learner-progress" className="min-w-0">
      <SectionHeader
        id="learner-progress"
        title="Your Academy progress"
        description="Your own recorded lesson results, assessment score and rank. Certificates remain backend-verified and nothing here is a guarantee of any outcome."
        action={
          <StatusDot
            tone={error ? "warning" : "muted"}
            label={error ? "Sign in required" : loading ? "Loading" : "Recorded results"}
          />
        }
      />
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([label, value, hint]) => (
          <Panel key={label} as="div" className="flex min-h-24 flex-col justify-between gap-2">
            <p className="text-label text-muted-foreground">{label}</p>
            <div>
              <p className="text-figure">{value}</p>
              <p className="text-support mt-1 text-muted-foreground">{hint}</p>
            </div>
          </Panel>
        ))}
      </div>
      {error ? (
        <p role="status" className="text-support mt-3 text-muted-foreground">
          {error}
        </p>
      ) : null}
    </section>
  );
}
