/**
 * Dependency-free path helpers shared by the middleware and the login page.
 * Kept separate from supabase-middleware.ts so the browser bundle doesn't
 * pull in the Supabase server client.
 */

/** Paths that need a signed-in Supabase user before they render. */
export const PROTECTED_PREFIXES = ['/dashboard', '/admin'] as const;

export const isProtectedPath = (path: string) =>
  PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

/** Only same-site, path-only redirects are allowed after sign-in. */
export const safeNextPath = (next: string | null | undefined, fallback = '/dashboard') =>
  next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : fallback;
