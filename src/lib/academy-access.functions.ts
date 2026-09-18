import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Invitation-only access to the learner portal. A signed-in person may read
 * lessons only when one of these is true:
 *  - an invitation was addressed to their email address,
 *  - they already have recorded lesson results (an existing learner),
 *  - they have invited other learners themselves (a mentor),
 *  - they redeemed the academy access code.
 * Everyone else sees the request-access screen. Access is checked on the
 * server, never in the browser.
 */

const emailOf = (claims: unknown) =>
  ((claims as Record<string, unknown>)?.["email"] as string | undefined)?.toLowerCase().trim() ?? "";

export const getAcademyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = emailOf(context.claims);

    const [granted, invited, progress, sent] = await Promise.all([
      context.supabase
        .from("academy_access")
        .select("granted_via")
        .eq("user_id", context.userId)
        .maybeSingle(),
      email
        ? context.supabase.from("academy_invites").select("id").eq("email", email).limit(1)
        : Promise.resolve({ data: [] as { id: string }[] }),
      context.supabase.from("academy_progress").select("id").eq("user_id", context.userId).limit(1),
      context.supabase
        .from("academy_invites")
        .select("id")
        .eq("inviter_id", context.userId)
        .limit(1),
    ]);

    const reason = granted.data
      ? granted.data.granted_via === "code"
        ? ("code" as const)
        : ("invitation" as const)
      : (invited.data?.length ?? 0) > 0
        ? ("invitation" as const)
        : (progress.data?.length ?? 0) > 0
          ? ("learner" as const)
          : (sent.data?.length ?? 0) > 0
            ? ("mentor" as const)
            : null;

    return { allowed: reason !== null, reason, email };
  });

export const redeemAcademyAccessCode = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ code: z.string().trim().min(1).max(120) }).parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const expected = (process.env["ACADEMY_ACCESS_CODE"] ?? "").trim();
    if (!expected) return { allowed: false as const, message: "No access code is configured yet." };
    if (data.code.trim().toLowerCase() !== expected.toLowerCase()) {
      return { allowed: false as const, message: "That access code is not recognised." };
    }

    const { error } = await context.supabase.from("academy_access").upsert(
      {
        user_id: context.userId,
        email: emailOf(context.claims),
        granted_via: "code",
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);
    return { allowed: true as const, message: "Access granted — the lessons are open." };
  });
