import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

/**
 * History of applied views. Every time a view is applied we append an entry so
 * the user can browse what they looked at before and reopen it with exactly the
 * same filters, columns and applied state.
 */
export const listViewHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("saved_view_history")
      .select("id, view_id, name, description, config, applied_at")
      .eq("user_id", context.userId)
      .order("applied_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      viewId: row.view_id,
      name: row.name,
      description: row.description,
      appliedAt: Date.parse(row.applied_at),
      config: (row.config ?? {}) as Json,
    }));
  });

export const recordViewApplied = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        viewId: z.string().uuid().nullable(),
        name: z.string().trim().min(1).max(80),
        description: z.string().max(240).default(""),
        config: z.custom<Json>((v) => v !== undefined),
      })
      .parse(data),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("saved_view_history").insert({
      user_id: context.userId,
      view_id: data.viewId,
      name: data.name,
      description: data.description,
      config: data.config as Json,
    });
    if (error) throw new Error(error.message);
    return { recorded: true };
  });

export const clearViewHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("saved_view_history")
      .delete()
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { cleared: true };
  });
