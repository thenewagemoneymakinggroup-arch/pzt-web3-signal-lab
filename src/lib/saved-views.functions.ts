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
