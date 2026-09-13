import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

/**
 * Sharing saved views with other people. A share row links one saved view to an
 * invited email address; row-level security lets the invited person read the
 * owner's view once the invitation exists, so the same layouts show up on
 * Discover, PZT AI and Profile for everyone invited.
 */

/** Invitations the signed-in user has sent, grouped per saved view. */
export const listSharesSent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("saved_view_shares")
      .select("id, view_id, shared_with_email, role, accepted_at, created_at")
      .eq("owner_id", context.userId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      viewId: row.view_id,
      email: row.shared_with_email,
      role: row.role as "viewer" | "editor",
      accepted: row.accepted_at !== null,
    }));
  });

/** Saved views other people shared with the signed-in user. */
export const listSharedWithMe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = ((context.claims as Record<string, unknown>)?.["email"] as string | undefined) ?? "";
    const { data: shares, error } = await context.supabase
      .from("saved_view_shares")
      .select("id, view_id, role, owner_id, shared_with_user_id, accepted_at")
      .neq("owner_id", context.userId);
    if (error) throw new Error(error.message);
    const rows = shares ?? [];
    if (rows.length === 0) return [];

    // Claim invitations addressed to this email so they survive an email change.
    const unclaimed = rows.filter((r) => r.shared_with_user_id !== context.userId).map((r) => r.id);
    if (unclaimed.length > 0 && email) {
      await context.supabase
        .from("saved_view_shares")
        .update({ shared_with_user_id: context.userId, accepted_at: new Date().toISOString() })
        .in("id", unclaimed);
    }

    const { data: views, error: viewsError } = await context.supabase
      .from("saved_views")
      .select("id, name, config, pinned, last_applied_at")
      .in(
        "id",
        rows.map((r) => r.view_id),
      );
    if (viewsError) throw new Error(viewsError.message);

    const roleById = new Map(rows.map((r) => [r.view_id, r.role as "viewer" | "editor"]));
    return (views ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      pinned: row.pinned,
      lastAppliedAt: row.last_applied_at ? Date.parse(row.last_applied_at) : null,
      config: (row.config ?? {}) as Json,
      role: roleById.get(row.id) ?? ("viewer" as const),
    }));
  });

/** Invites one person (by email) to a saved view the caller owns. */
export const shareView = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        viewId: z.string().uuid(),
        email: z.string().trim().email().max(200),
        role: z.enum(["viewer", "editor"]).default("viewer"),
        viewName: z.string().trim().max(200).optional(),
        shareUrl: z.string().url().max(4000).optional(),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const recipient = data.email.toLowerCase();
    const { error } = await context.supabase.from("saved_view_shares").upsert(
      {
        view_id: data.viewId,
        owner_id: context.userId,
        shared_with_email: recipient,
        role: data.role,
      },
      { onConflict: "view_id,shared_with_email" },
    );
    if (error) throw new Error(error.message);

    // Let the invited person know by email. A failed send must not undo the
    // invitation itself — the share row is what grants access.
    try {
      const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
      const inviterEmail =
        ((context.claims as Record<string, unknown>)?.["email"] as string | undefined) ??
        "A PZT Web3 Signal Lab user";
      await sendTemplateEmail("view-invite", recipient, {
        idempotencyKey: `view-invite-${data.viewId}-${recipient}`,
        templateData: {
          viewName: data.viewName ?? "a saved view",
          inviterEmail,
          role: data.role,
          shareUrl: data.shareUrl,
        },
      });
    } catch (sendError) {
      console.error("Shared view invitation email failed", sendError);
      return { shared: true, emailed: false };
    }
    return { shared: true, emailed: true };
  });

/**
 * Tells everyone invited to a view that its filters or description changed, so
 * they can open the latest version instead of an outdated copy.
 */
export const notifyViewUpdated = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        viewId: z.string().uuid(),
        viewName: z.string().trim().max(200),
        description: z.string().trim().max(400).default(""),
        changeSummary: z.string().trim().max(400).default("The filters were updated."),
        shareUrl: z.string().url().max(4000).optional(),
        revision: z.string().trim().max(80).optional(),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { data: shares, error } = await context.supabase
      .from("saved_view_shares")
      .select("shared_with_email")
      .eq("view_id", data.viewId)
      .eq("owner_id", context.userId);
    if (error) throw new Error(error.message);
    const recipients = (shares ?? []).map((row) => row.shared_with_email);
    if (recipients.length === 0) return { notified: 0 };

    const ownerEmail =
      ((context.claims as Record<string, unknown>)?.["email"] as string | undefined) ??
      "A PZT Web3 Signal Lab user";
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    let notified = 0;
    for (const recipient of recipients) {
      try {
        await sendTemplateEmail("view-updated", recipient, {
          idempotencyKey: `view-updated-${data.viewId}-${recipient}-${data.revision ?? Date.now()}`,
          templateData: {
            viewName: data.viewName,
            ownerEmail,
            description: data.description,
            changeSummary: data.changeSummary,
            shareUrl: data.shareUrl,
          },
        });
        notified += 1;
      } catch (sendError) {
        console.error("Shared view update email failed", sendError);
      }
    }
    return { notified };
  });

/** Removes an invitation the caller created. */
export const revokeShare = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ shareId: z.string().uuid() }).parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("saved_view_shares")
      .delete()
      .eq("id", data.shareId)
      .eq("owner_id", context.userId);
    if (error) throw new Error(error.message);
    return { revoked: true };
  });
