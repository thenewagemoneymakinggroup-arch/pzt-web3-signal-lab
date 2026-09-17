import { useId, useState } from "react";
import { Check, ChevronDown, MessageSquare } from "lucide-react";
import { PztAiChat } from "@/components/ai/PztAiChat";
import { Panel } from "@/components/common/panels";
import { LessonLiveFigures } from "@/components/academy/LessonLiveFigures";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isPassing, type Lesson } from "@/lib/academy/curriculum";
import type { LessonRecord } from "@/lib/academy-progress";
import { cn } from "@/lib/utils";
import { markLessonOpen, markQuizAnswered, markQuizSubmitted } from "@/lib/academy-activity";

/**
 * One lesson: reading sections plus its assessment. Answers are checked in the
 * browser and the result is recorded against the account, so progress survives
 * reloads and follows the user between devices.
 */
export function LessonCard({
  lesson,
  record,
  onResult,
  onApplyView,
  viewApplied = false,
}: {
  lesson: Lesson;
  record: LessonRecord | undefined;
  onResult: (score: number, total: number, passed: boolean) => void;
  /** Applies this lesson's practice view across Positions, Discover and Reports. */
  onApplyView?: (() => void) | undefined;
  viewApplied?: boolean | undefined;
}) {
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [checked, setChecked] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const lessonContext = [
    `Lesson: ${lesson.title} (${lesson.level})`,
    lesson.summary,
    ...lesson.sections.map((section) => `${section.heading}: ${section.body}`),
  ].join("\n\n");
  const total = lesson.quiz.length;
  const score = lesson.quiz.filter((q) => answers[q.id] === q.answer).length;
  const passed = record?.completed === true;
  const answeredAll = lesson.quiz.every((q) => answers[q.id] !== undefined);

  const submit = () => {
    setChecked(true);
    const resultPassed = isPassing(score, total);
    markQuizSubmitted(lesson.id, lesson.title, score, total, resultPassed);
    onResult(score, total, resultPassed);
  };

  return (
    <Panel as="article" className="min-w-0">
      <h3 className="min-w-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => {
            const nextOpen = !open;
            setOpen(nextOpen);
            markLessonOpen(lesson.id, lesson.title, total, nextOpen);
          }}
          className="flex w-full min-w-0 items-start gap-3 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <ChevronDown
            aria-hidden
            className={cn(
              "mt-1 size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
          <span className="min-w-0 flex-1">
            <span className="text-card-title block">{lesson.title}</span>
            <span className="text-support mt-1 block text-muted-foreground">{lesson.summary}</span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            {passed ? (
              <span className="text-support flex items-center gap-1 text-positive forced-colors:text-[CanvasText]">
                <Check aria-hidden className="size-3" />
                Passed
              </span>
            ) : null}
            <Badge variant="outline" className="capitalize">
              {lesson.level}
            </Badge>
            <span className="text-support text-muted-foreground">{lesson.minutes} min</span>
          </span>
        </button>
      </h3>

      <div id={bodyId} hidden={!open} className="mt-4 min-w-0">
        {lesson.practice && onApplyView ? (
          <div className="mb-4 flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-gold/30 bg-elevated/40 p-3">
            <div className="min-w-0 flex-1">
              <p className="text-label text-gold">Practice view</p>
              <p className="text-support mt-1 text-muted-foreground">{lesson.practice.note}</p>
            </div>
            <Button
              size="sm"
              variant={viewApplied ? "secondary" : "outline"}
              aria-label={`Apply the practice view for ${lesson.title} on Positions, Discover and Reports`}
              onClick={onApplyView}
            >
              {viewApplied ? <Check aria-hidden className="size-4" /> : null}
              {viewApplied ? "View applied" : "Apply as view"}
            </Button>
          </div>
        ) : null}
        <div className="grid gap-4">
          {lesson.sections.map((section) => (
            <section key={section.heading} className="min-w-0">
              <h4 className="text-label text-gold">{section.heading}</h4>
              <p className="mt-1 max-w-prose text-sm leading-relaxed text-foreground/90">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        {lesson.practice ? <LessonLiveFigures practice={lesson.practice} /> : null}

        <form
          className="mt-6 grid gap-4 rounded-lg border border-border bg-elevated/40 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <p className="text-label text-muted-foreground">
            Assessment — {total} question{total === 1 ? "" : "s"}, {Math.ceil(total * 0.7)} correct
            to pass
          </p>
          {lesson.quiz.map((question, index) => {
            const chosen = answers[question.id];
            const correct = chosen === question.answer;
            return (
              <fieldset key={question.id} className="min-w-0 border-0 p-0">
                <legend className="text-sm font-medium">
                  {index + 1}. {question.question}
                </legend>
                <div className="mt-2 grid gap-2">
                  {question.options.map((option, optionIndex) => (
                    <label
                      key={option}
                      className="flex min-w-0 cursor-pointer items-start gap-2 text-sm"
                    >
                      <input
                        type="radio"
                        name={question.id}
                        value={optionIndex}
                        checked={chosen === optionIndex}
                        onChange={() => {
                          setChecked(false);
                          const next = { ...answers, [question.id]: optionIndex };
                          setAnswers(next);
                          markQuizAnswered(
                            lesson.id,
                            lesson.title,
                            lesson.quiz.filter((item) => next[item.id] !== undefined).length,
                            total,
                          );
                        }}
                        className="mt-1 size-4 shrink-0 accent-[var(--gold,#D4AF37)]"
                      />
                      <span className="min-w-0">{option}</span>
                    </label>
                  ))}
                </div>
                {checked && chosen !== undefined ? (
                  <p
                    className={cn(
                      "text-support mt-2",
                      correct ? "text-positive" : "text-destructive",
                    )}
                  >
                    {correct ? "Correct. " : "Not correct. "}
                    {question.explanation}
                  </p>
                ) : null}
              </fieldset>
            );
          })}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" disabled={!answeredAll}>
              Check answers
            </Button>
            {!answeredAll ? (
              <span className="text-support text-muted-foreground">
                Answer every question to check the assessment.
              </span>
            ) : null}
            {checked ? (
              <span role="status" aria-live="polite" className="text-support">
                {score} of {total} correct —{" "}
                {isPassing(score, total) ? "lesson passed and saved." : "review the lesson and try again."}
              </span>
            ) : null}
          </div>
          {record ? (
            <p className="text-support text-muted-foreground">
              Best recorded result: {record.score} of {record.total}.
            </p>
          ) : null}
        </form>

        <div className="mt-6 min-w-0 rounded-lg border border-border bg-elevated/40 p-4">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-label text-gold">Ask PZT AI about this lesson</p>
              <p className="text-support mt-1 text-muted-foreground">
                Answers stay with this reading and your own positions. Not financial advice.
              </p>
            </div>
            <Button
              size="sm"
              variant={showChat ? "secondary" : "outline"}
              aria-expanded={showChat}
              onClick={() => setShowChat((v) => !v)}
            >
              <MessageSquare aria-hidden className="size-4" />
              {showChat ? "Hide chat" : "Open chat"}
            </Button>
          </div>
          {showChat ? (
            <PztAiChat
              className="mt-4"
              height="h-[22rem]"
              lessonId={lesson.id}
              lessonContext={lessonContext}
              placeholder={`Ask about “${lesson.title}”…`}
              suggestions={[
                `Explain “${lesson.title}” in simpler terms`,
                "What is the main risk here?",
                "How does this apply to my positions?",
              ]}
            />
          ) : null}
        </div>
      </div>
    </Panel>
  );
}
