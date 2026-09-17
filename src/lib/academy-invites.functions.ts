import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Academy invitations: one learner, one lesson, one email. The invitation email
 * carries a direct link to that lesson's practice view, so the recipient lands
 * on the same filters on Positions, Discover and PZT AI.
 */

export const listAcademyInvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("academy_invites")
      .select("id, email, lesson_id, lesson_title, accepted_at, created_at")
      .eq("inviter_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      email: row.email,
      lessonId: row.lesson_id,
      lessonTitle: row.lesson_title,
      accepted: row.accepted_at !== null,
      invitedAt: Date.parse(row.created_at),
    }));
  });

export const inviteLearner = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        email: z.string().trim().email().max(200),
        lessonId: z.string().trim().min(1).max(120),
        lessonTitle: z.string().trim().min(1).max(200),
        lessonUrl: z.string().url().max(4000),
        academyUrl: z.string().url().max(4000),
        note: z.string().trim().max(300).default(""),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const recipient = data.email.toLowerCase();
    const { error } = await context.supabase.from("academy_invites").upsert(
      {
        inviter_id: context.userId,
        email: recipient,
        lesson_id: data.lessonId,
        lesson_title: data.lessonTitle,
        share_url: data.lessonUrl,
      },
      { onConflict: "inviter_id,email,lesson_id" },
    );
    if (error) throw new Error(error.message);

    try {
      const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
      const inviterEmail =
        ((context.claims as Record<string, unknown>)?.["email"] as string | undefined) ??
        "A PZT Web3 Signal Lab user";
      const result = await sendTemplateEmail("academy-invite", recipient, {
        idempotencyKey: `academy-invite-${data.lessonId}-${recipient}`,
        templateData: {
          lessonTitle: data.lessonTitle,
          inviterEmail,
          lessonUrl: data.lessonUrl,
          academyUrl: data.academyUrl,
          note: data.note,
        },
      });
      return { invited: true, emailed: result.sent !== false };
    } catch (sendError) {
      console.error("Academy invitation email failed", sendError);
      return { invited: true, emailed: false };
    }
  });

export const revokeAcademyInvite = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ inviteId: z.string().uuid() }).parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("academy_invites")
      .delete()
      .eq("id", data.inviteId)
      .eq("inviter_id", context.userId);
    if (error) throw new Error(error.message);
    return { revoked: true };
  });

/**
 * Invitations addressed to the signed-in learner's own email address. This is the
 * in-app inbox: it works whether or not the invitation email was delivered.
 */
export const listMyAcademyInvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const myEmail = ((context.claims as Record<string, unknown>)?.["email"] as string | undefined)
      ?.toLowerCase()
      .trim();
    if (!myEmail) return [];
    const { data, error } = await context.supabase
      .from("academy_invites")
      .select("id, email, lesson_id, lesson_title, share_url, accepted_at, created_at, inviter_id")
      .eq("email", myEmail)
      .neq("inviter_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      lessonId: row.lesson_id,
      lessonTitle: row.lesson_title,
      shareUrl: row.share_url,
      accepted: row.accepted_at !== null,
      invitedAt: Date.parse(row.created_at),
    }));
  });

/** Marks an invitation addressed to the signed-in learner as opened. */
export const acceptAcademyInvite = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ inviteId: z.string().uuid() }).parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("academy_invites")
      .update({ accepted_at: new Date().toISOString() })
      .eq("id", data.inviteId);
    if (error) throw new Error(error.message);
    return { accepted: true };
  });



/** Aggregated real quiz results across learners; labels are masked server-side. */
export const academyLeaderboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("academy_leaderboard");
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      learner: row.learner as string,
      isMe: row.is_me as boolean,
      lessonsPassed: row.lessons_passed as number,
      score: row.quiz_score as number,
      total: row.quiz_total as number,
      lastActivity: row.last_activity ? Date.parse(row.last_activity as string) : null,
    }));
  });
