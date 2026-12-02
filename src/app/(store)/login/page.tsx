'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { CONTAINER } from '@/features/lab/components/StateViews';
import { safeNextPath } from '@/lib/protected-paths';
import { EASE, FadeImage, RevealWords } from '@/features/lab/components/motion';
import { PHOTOS } from '@/features/lab/photos';

// Form children cascade in, each one rising out of a soft blur.
const cascade = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.07, delayChildren: 0.25 } },
};
const rise = {
  hidden: { opacity: 0, y: 18, filter: 'blur(8px)' },
  shown: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.8, ease: EASE } },
};

/* ── Google Logo SVG ── */
function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

// Loaded on demand: lib/supabase-browser throws at import when env vars are missing,
// which would otherwise take the whole page down in local previews.
const getSupabase = async () => (await import('@/lib/supabase-browser')).createBrowserClient();

const field =
  'mt-2 block h-12 w-full rounded-2xl border border-lab-line bg-lab-paper px-4 text-[15px] text-lab-ink placeholder:text-lab-muted/60 transition-[border-color,box-shadow] duration-300 focus:border-lab-teal focus:outline-none focus:ring-4 focus:ring-lab-teal/15 disabled:opacity-60';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      const supabase = await getSupabase();
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        // Back to /dashboard (the URL allow-listed in Supabase). The middleware
        // exchanges the returned PKCE code for a session cookie.
        options: { redirectTo: `${window.location.origin}/dashboard` },
      });
      if (authError) throw authError;
    } catch (err) {
      setError((err as Error).message || 'Google sign-in is unavailable right now.');
      setGoogleLoading(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = await getSupabase();
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
      // Return to the protected page that sent the user here (?next=/admin, …).
      window.location.href = safeNextPath(new URLSearchParams(window.location.search).get('next'));
    } catch (err) {
      setError((err as Error).message || 'Sign-in is unavailable right now.');
      setLoading(false);
    }
  };

  const busy = loading || googleLoading;

  return (
    <main className={`${CONTAINER} pt-8 sm:pt-12`}>
      <div className="lab-lift grid overflow-hidden rounded-[32px] bg-lab-surface lg:grid-cols-2">
        <div className="relative hidden min-h-[640px] overflow-hidden lg:block">
          <motion.div className="absolute inset-0" initial={{ scale: 1.12 }} animate={{ scale: 1 }} transition={{ duration: 12, ease: 'easeOut' }}>
            <FadeImage photo={PHOTOS.hands} sizes="50vw" priority className="absolute inset-0" />
          </motion.div>
          <div className="absolute inset-0 bg-gradient-to-t from-[rgb(10_26_23/0.85)] via-[rgb(10_26_23/0.15)] to-transparent" />
          <div className="absolute bottom-0 p-12 text-lab-on-dark">
            <p className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-peach">The studio</p>
            <RevealWords
              as="p"
              delay={0.3}
              lines={[{ text: 'Where the floor' }, { text: 'is kept honest.', className: 'italic text-lab-peach' }]}
              className="mt-4 font-display text-[3.2rem] leading-[1]"
            />
          </div>
        </div>

        <motion.div initial="hidden" animate="shown" variants={cascade} className="flex flex-col justify-center px-6 py-14 sm:px-14">
          <motion.p variants={rise} className="text-[12px] font-semibold uppercase tracking-[0.24em] text-lab-rose-ink">
            Staff sign-in
          </motion.p>
          <motion.h1 variants={rise} className="mt-3 text-[clamp(3rem,5vw,4rem)] leading-none">
            Welcome back
          </motion.h1>
          <motion.p variants={rise} className="mt-3 text-[15px] text-lab-muted">
            Sign in to manage stock, prices and photos.
          </motion.p>

          <motion.button
            variants={rise}
            type="button"
            onClick={handleGoogleLogin}
            disabled={busy}
            className="mt-9 flex h-12 w-full items-center justify-center gap-3 rounded-full border border-lab-line bg-white text-[15px] font-semibold text-[#102925] transition-all duration-300 hover:-translate-y-0.5 hover:border-lab-ink hover:shadow-md active:scale-[0.98] disabled:opacity-60"
          >
            {googleLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon className="h-5 w-5" />}
            Continue with Google
          </motion.button>

          <motion.div variants={rise} className="my-7 flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-lab-muted">
            <span className="h-px flex-1 bg-lab-line" />
            or with email
            <span className="h-px flex-1 bg-lab-line" />
          </motion.div>

          <motion.form variants={rise} onSubmit={handleEmailLogin} className="space-y-5">
            <label className="block text-sm font-semibold">
              Email address
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                placeholder="you@furnitureops.com"
                className={field}
              />
            </label>
            <label className="block text-sm font-semibold">
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
                placeholder="••••••••"
                className={field}
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="lab-btn flex h-12 w-full items-center justify-center gap-2 rounded-full bg-lab-btn text-[15px] font-semibold text-lab-on-btn disabled:pointer-events-none disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </motion.form>

          <p aria-live="assertive" className="mt-4 min-h-[1.25rem] text-sm text-lab-danger">
            {error}
          </p>

          <motion.p variants={rise} className="mt-6 text-sm text-lab-muted">
            Just browsing?{' '}
            <Link href="/shop" className="lab-link font-semibold text-lab-ink">
              Shop the collection →
            </Link>
          </motion.p>
        </motion.div>
      </div>
    </main>
  );
}
