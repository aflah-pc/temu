import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SERVER_CONFIG, isSupabaseConfigured } from "./config";

let browserClient: SupabaseClient | null = null;

/**
 * Optional browser-side Supabase client (only uses public anon key).
 * Returns null gracefully when Supabase is not configured.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  if (!browserClient) {
    browserClient = createClient(url, anonKey);
  }
  return browserClient;
}

/**
 * Optional server-side Supabase client. Uses service role key when explicitly
 * provided for server API routes, otherwise falls back to anon key.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  const key =
    SERVER_CONFIG.supabaseServiceRoleKey || SERVER_CONFIG.supabaseAnonKey;
  return createClient(SERVER_CONFIG.supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
