import { createClient } from "@supabase/supabase-js";

// ─── Browser client (uses VITE_ env vars, anon key) ───────────────────────────
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string) ?? "";
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) ?? "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ─── Server-side admin client (service role, bypasses RLS) ───────────────────
// Only call this inside server functions (createServerFn handlers).
export function createAdminClient() {
  // On the server, Vite env vars are available via process.env
  const url =
    (typeof process !== "undefined" && process.env.VITE_SUPABASE_URL) || supabaseUrl;
  const serviceKey =
    (typeof process !== "undefined" && process.env.SUPABASE_SERVICE_ROLE_KEY) || "";
  if (!url || !serviceKey) {
    throw new Error(
      "Supabase admin credentials not configured. Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
