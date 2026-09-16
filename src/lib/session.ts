import { supabase } from "@/integrations/supabase/client";

/**
 * True when someone is signed in. Account-only server calls check this first so
 * a signed-out visitor never triggers an unauthorised request.
 */
export async function hasSession() {
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}
