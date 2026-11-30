import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { can, isRole, LAB_ROLE_COOKIE } from '@/features/lab/auth';
import { supabaseForMiddleware } from '@/lib/supabase-middleware';
import { isProtectedPath } from '@/lib/protected-paths';
import { LOCALE_COOKIE, isLocale, matchLocale } from '@/features/lab/i18n/config';

function applySecurityHeaders(response: NextResponse): NextResponse {
  // 🛡️ Security Headers
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Strict-Transport-Security',
    'max-age=63072000; includeSubDomains; preload'
  );
  response.headers.set('X-DNS-Prefetch-Control', 'off');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()'
  );

  // 🔒 Content-Security-Policy (CSP)
  response.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' https: data: blob:; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' https: wss:; worker-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self';"
  );

  return response;
}

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();
  
  // Extract IP safely: Prefer request.ip (Next.js), then x-real-ip, then x-forwarded-for
  let ip = request.ip ?? 'unknown';
  
  if (ip === 'unknown' || ip === '::1') {
    const xRealIp = request.headers.get('x-real-ip');
    const xForwardedFor = request.headers.get('x-forwarded-for');
    
    if (xRealIp) {
      ip = xRealIp.trim();
    } else if (xForwardedFor) {
      ip = xForwardedFor.split(',')[0].trim();
    }
  }
  const path = request.nextUrl.pathname;

  // 3️⃣ Distributed Rate Limiting (Redis-Backed) — Fail-open when Redis unreachable
  if (path.startsWith('/api/admin') || path.startsWith('/api/inventory') || path.startsWith('/api/auth') || path === '/api/log') {
    try {
      const { ratelimit } = await import('@/lib/rate-limit');
      const result = await ratelimit.limit(ip);
      
      // If Redis is unreachable (timeout), log warning but allow request through
      if ((result as any).reason === 'timeout') {
        console.warn('⚠️ Rate Limit Redis unreachable (timeout) — allowing request through');
        // Fall through — let the request proceed without rate limiting
      } else if (!result.success) {
         const retryAfter = Math.ceil((result.reset - Date.now()) / 1000);
         const res = NextResponse.json(
           { error: 'Too Many Requests - Slow Down' }, 
           { status: 429 }
         );
         res.headers.set('Retry-After', retryAfter.toString());
         res.headers.set('X-RateLimit-Limit', result.limit.toString());
         res.headers.set('X-RateLimit-Remaining', result.remaining.toString());
         res.headers.set('X-RateLimit-Reset', result.reset.toString());
         return applySecurityHeaders(res);
      }
    } catch (err) {
      // If Redis is down, log and allow through (fail-open for dev, add strict mode for prod)
      console.warn('⚠️ Rate Limit Service Unavailable — allowing request through:', err);
    }
  }

  // 2️⃣ Edge-Level Route Protection (Admin APIs Only)
  if (path.startsWith('/api/admin')) {
    // strict method check
    if (request.method !== 'GET' && request.method !== 'POST') {
      return applySecurityHeaders(
        NextResponse.json({ error: 'Method Not Allowed' }, { status: 405 })
      );
    }

    const authHeader = request.headers.get('Authorization');

    if (!authHeader) {
      return applySecurityHeaders(
        NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      );
    }

    // Token verification is handled by the API route, BUT enforce session freshness at edge
    try {
        const tokenParts = authHeader.replace('Bearer ', '').split('.');
        if (tokenParts.length === 3) {
            const payload = JSON.parse(atob(tokenParts[1]));
            const iat = payload.iat;
            const now = Math.floor(Date.now() / 1000);
            
            // 🛡️ Hardening: Admin Actions require session < 30 mins old
            if (iat && (now - iat) > 1800) { 
               return applySecurityHeaders(
                 NextResponse.json({ error: 'Session too old, please re-login' }, { status: 401 })
               );
            }
        }
    } catch (e) {
        // Ignore decode errors here, let API fail it proper.
    }
  }

  // 5️⃣ Protected app routes: /dashboard and /admin need a signed-in Supabase user.
  //    The session lives in cookies (via @supabase/ssr), so it is verified here,
  //    on the server, before the page renders. Admin *rights* are still enforced
  //    by the admin APIs (403 for non-admins).
  if (isProtectedPath(path)) {
    // Google sign-in returns to /dashboard?code=…: exchange the PKCE code for a
    // session cookie here, then continue to the same URL without the code.
    const code = request.nextUrl.searchParams.get('code');
    if (code) {
      const clean = request.nextUrl.clone();
      clean.searchParams.delete('code');
      const redirect = NextResponse.redirect(clean);
      const exchange = supabaseForMiddleware(request, redirect);
      if (exchange) {
        const { error } = await exchange.auth.exchangeCodeForSession(code).catch((e: Error) => ({ error: e }));
        if (!error) return applySecurityHeaders(redirect);
      }
    }

    let signedIn = false;
    const supabase = supabaseForMiddleware(request, response);
    if (supabase) {
      try {
        const { data } = await supabase.auth.getUser(); // verified with Supabase Auth, not just decoded
        signedIn = Boolean(data.user);
      } catch {
        signedIn = false; // auth service unreachable: fail closed for protected pages
      }
    }
    if (!signedIn) {
      const login = new URL('/login', request.url);
      login.searchParams.set('next', path);
      return applySecurityHeaders(NextResponse.redirect(login));
    }
  }

  // 6️⃣ Lab i18n: /lab/i18n (or an unsupported language code) goes to the best
  //    language for this visitor: their saved choice, else Accept-Language.
  const localeMatch = path.match(/^\/lab\/i18n(?:\/([^/]+))?\/?$/);
  if (localeMatch) {
    const requested = localeMatch[1];
    if (isLocale(requested)) {
      // Remember the language the visitor last chose.
      response.cookies.set(LOCALE_COOKIE, requested, { path: '/lab', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
    } else {
      const saved = request.cookies.get(LOCALE_COOKIE)?.value;
      const lang = isLocale(saved) ? saved : matchLocale(request.headers.get('accept-language'));
      return applySecurityHeaders(NextResponse.redirect(new URL(`/lab/i18n/${lang}`, request.url)));
    }
  }

  // 4️⃣ Lab sandbox: protected route + role-based access for /lab/studio
  if (path.startsWith('/lab/studio')) {
    const role = request.cookies.get(LAB_ROLE_COOKIE)?.value;
    if (!can(isRole(role) ? role : 'guest', 'create')) {
      const signIn = new URL('/lab/sign-in', request.url);
      signIn.searchParams.set('next', path);
      if (isRole(role)) signIn.searchParams.set('denied', role);
      return applySecurityHeaders(NextResponse.redirect(signIn));
    }
  }

  // 1️⃣ Apply Security Headers to ALL Responses (Passing through)
  return applySecurityHeaders(response);
}

export const config = {
  matcher: [
    '/api/:path*',
    '/((?!_next/static|_next/image|favicon.ico|robots.txt).*)',
  ],
};
