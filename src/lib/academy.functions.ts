import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Academy progress is stored per signed-in user and per lesson. Results are
 * recorded from real quiz attempts only — nothing is estimated or simulated.
 */

export const listAcademyProgress = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("academy_progress")
      .select("lesson_id, completed, quiz_score, quiz_total, updated_at")
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      lessonId: row.lesson_id,
      completed: row.completed,
      score: row.quiz_score,
      total: row.quiz_total,
      updatedAt: Date.parse(row.updated_at),
    }));
  });

export const recordLessonResult = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        lessonId: z.string().trim().min(1).max(120),
        completed: z.boolean(),
        score: z.number().int().min(0).max(100),
        total: z.number().int().min(0).max(100),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("academy_progress").upsert(
      {
        user_id: context.userId,
        lesson_id: data.lessonId,
        completed: data.completed,
        quiz_score: data.score,
        quiz_total: data.total,
      },
      { onConflict: "user_id,lesson_id" },
    );
    if (error) throw new Error(error.message);
    return { recorded: true };
  });

export const resetAcademyProgress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("academy_progress")
      .delete()
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { reset: true };
  });
