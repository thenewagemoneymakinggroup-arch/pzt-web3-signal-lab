import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

/**
 * Account-level persistence for saved views. Rows are user-scoped by RLS, so the
 * same layouts follow the signed-in user across devices and app restarts.
 */
const viewSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  pinned: z.boolean(),
  lastAppliedAt: z.number().nullable(),
  config: z.custom<Json>((v) => v !== undefined),
});

export const listSavedViews = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("saved_views")
      .select("id, name, config, pinned, is_applied, sort_index, last_applied_at")
      .eq("user_id", context.userId)
      .order("sort_index", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      pinned: row.pinned,
      applied: row.is_applied,
      lastAppliedAt: row.last_applied_at ? Date.parse(row.last_applied_at) : null,
      config: (row.config ?? {}) as Json,
    }));
  });

/** Dates and invitations per saved view, for the Views dashboard. */
export const listViewsOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [views, shares] = await Promise.all([
      context.supabase
        .from("saved_views")
        .select("id, name, created_at, updated_at, last_applied_at, pinned, is_applied")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false }),
      context.supabase
        .from("saved_view_shares")
        .select("id, view_id, shared_with_email, role, accepted_at, created_at")
        .eq("owner_id", context.userId),
    ]);
    if (views.error) throw new Error(views.error.message);
    if (shares.error) throw new Error(shares.error.message);

    const byView = new Map<
      string,
      { id: string; email: string; role: string; accepted: boolean; invitedAt: number }[]
    >();
    for (const row of shares.data ?? []) {
      const list = byView.get(row.view_id) ?? [];
      list.push({
        id: row.id,
        email: row.shared_with_email,
        role: row.role,
        accepted: row.accepted_at !== null,
        invitedAt: Date.parse(row.created_at),
      });
      byView.set(row.view_id, list);
    }

    return (views.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      pinned: row.pinned,
      applied: row.is_applied,
      createdAt: Date.parse(row.created_at),
      updatedAt: Date.parse(row.updated_at),
      lastAppliedAt: row.last_applied_at ? Date.parse(row.last_applied_at) : null,
      invited: byView.get(row.id) ?? [],
    }));
  });

/** Replaces the user's saved views with the given list (delete removed, upsert the rest). */
export const syncSavedViews = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({ views: z.array(viewSchema).max(500), activeViewId: z.string().uuid().nullable() })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const ids = data.views.map((v) => v.id);
    const { error: deleteError } = ids.length
      ? await context.supabase
          .from("saved_views")
          .delete()
          .eq("user_id", context.userId)
          .not("id", "in", `(${ids.join(",")})`)
      : await context.supabase.from("saved_views").delete().eq("user_id", context.userId);
    if (deleteError) throw new Error(deleteError.message);

    if (ids.length) {
      const { error } = await context.supabase.from("saved_views").upsert(
        data.views.map((view, index) => ({
          id: view.id,
          user_id: context.userId,
          name: view.name,
          config: view.config as Json,
          pinned: view.pinned,
          is_applied: view.id === data.activeViewId,
          sort_index: index,
          last_applied_at: view.lastAppliedAt ? new Date(view.lastAppliedAt).toISOString() : null,
        })),
        { onConflict: "id" },
      );
      if (error) throw new Error(error.message);
    }
    return { synced: ids.length };
  });
