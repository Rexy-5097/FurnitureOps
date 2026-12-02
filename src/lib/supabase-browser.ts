import { createBrowserClient as createSsrBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@/types/database';

// Client-side Supabase client for the browser.
// Uses the public ANON key, strictly for RLS-protected access.
// NEVER use the service role key here.
//
// Built with @supabase/ssr so the session is kept in cookies (not only in
// localStorage). That lets the Next.js middleware verify the user on the
// server and protect /dashboard and /admin before any page renders.

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export function createBrowserClient(): SupabaseClient<Database, 'public'> {
  // @supabase/ssr returns one shared instance per browser tab. PKCE flow,
  // auto-refresh and session detection from the URL are on by default.
  return createSsrBrowserClient<Database, 'public'>(supabaseUrl, supabaseAnonKey) as unknown as SupabaseClient<Database, 'public'>;
}
