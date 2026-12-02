# FurnitureOps Lab (`/lab`)

A sandboxed redesign that lives next to the production app. It runs on mock data,
so it needs **no Supabase or Upstash keys**, and it does not change `/`, `/dashboard`,
`/login`, `/admin` or the existing `/api/*` routes.

## Design direction

An editorial, gallery-like storefront on warm ivory. Type pairs **Cantarell**
(headings, UI, body, prices, the "Furniture" in the wordmark) with **Playwrite FR Trad**
for handwritten accents: every italic line inside a heading, the wordmark's "Ops", the
materials marquee and the footer tagline. Both are self-hosted at build time:
Cantarell through `next/font/google`, Playwrite FR Trad through `next/font/local` from
the `@fontsource/playwrite-fr-trad` package (Next 14.2's Google font list predates it).
Font roles live in `src/features/lab/fonts.ts` and the Type section of `lab.css`.

**Palette.** Four brand colours, used as accents: rose `#d46d7a`, peach `#eea78c`,
mint `#b4cdc2` and teal `#00b49b`. Text and dark surfaces use a deep teal-ink
(`#102925`) derived from the teal, and small text uses darker "ink" variants of the
rose and teal so it passes contrast. All colours are tokens in
`src/features/lab/lab.css`; light is the default and dark is opt-in from the header.

**Home page, top to bottom.** Full-bleed photo hero under a transparent header ·
materials marquee · statement with live counts · "shop by room" photo bento ·
floor favourites · pinned horizontal room gallery · craft story · closing search band
· footer with a four-colour wordmark.

**Motion** (`src/features/lab/components/motion.tsx`, `home-motion.tsx`, Framer Motion):

| Effect | Where |
| --- | --- |
| Hero photo pulls into focus on load; zooms, blurs and darkens as you scroll away | Home hero |
| Headlines reveal word by word out of a mask, de-blurring | Section titles, product name |
| Blur-to-sharp scroll reveals, staggered | Cards, stats, lists |
| Photos fade in from a soft blur once loaded; parallax inside their frames | Bento, craft story, banners |
| Directional motion blur from scroll velocity (SVG `feGaussianBlur`) | Materials marquee, room gallery |
| Vertical scroll drives a horizontal gallery (pinned on large screens, swipe on touch) | "Picture it at home" |
| Header hides on scroll down, returns on scroll up, turns to glass over content | Every page |
| Active nav and filter pills glide between items (`layoutId`) | Header, shop filters |
| Grid re-flows with layout animation when filters change | Shop |

Everything animates `transform`, `opacity` or `filter` only, and
`MotionConfig reducedMotion="user"` (plus CSS `prefers-reduced-motion`) turns movement
off for visitors who ask their OS for less motion.

**Performance rules** (measured with a headless Edge scroll benchmark, desktop and a
4×-throttled phone):

- Parallax and the hero's scroll-away effects are native CSS scroll-driven animations
  (`animation-timeline`, in `lab.css`), so they run on the compositor with no JavaScript
  per frame. Browsers without support show them still.
- Never animate a blur over a photo. Photos reveal with transform/opacity
  (`<Reveal blur={0}>`); the hero's scroll "soften" crossfades to a pre-blurred 64px copy.
- Photos load as a ~1 KB blurred preview and fade to the full image; the preview is
  removed once the photo has settled.
- Motion blur (SVG filter) is attached only while something is moving fast, its strength
  is quantised, and the marquee skips it on touch screens.
- The marquee stops ticking off screen; its soft edges are static overlays, not a mask.
- No full-screen blend modes (the film grain is a plain texture, hidden on phones), and
  the header glass uses a smaller backdrop blur on phones.
- Page changes don't remount the site shell; `main` gets a short CSS settle instead.
- Inertia scrolling (Lenis, `SmoothScroll.tsx`) on mouse/trackpad only, stepped from
  Framer Motion's frame loop; touch keeps native momentum, and studio screens
  (`/dashboard`, `/admin`, `/lab/studio`) keep plain native scrolling.

**Photography.** The home page, shop banner and sign-in page use stock photos from
[Unsplash](https://unsplash.com) (free under the Unsplash licence), listed with alt text
in `src/features/lab/photos.ts` and served through `next/image` with a custom loader
that asks Unsplash's CDN for exactly the width needed, as AVIF/WebP. Product images still come from inventory uploads; pieces without
a photo get the tinted illustration.

## Run it

```bash
pnpm install
pnpm dev
# open http://localhost:3000/lab
```

On a Vercel preview deployment of this branch, open `<preview-url>/lab`.

## Pages

| Route | What to test |
| --- | --- |
| `/lab` | Editorial home (Server Component, ISR, `next/image` with blur placeholders) |
| `/lab/collection` | Search, room filters, sort, in-stock toggle (all in the URL). Open **Lab switches** to slow the network, force a 503, or turn background sync on/off |
| `/lab/collection/[id]` | Click a card for the quick-view modal (intercepting route). Refresh to get the full page (SSG + ISR) |
| `/lab/sign-in` | Pick guest, staff or admin (mock httpOnly cookie session) |
| `/lab/studio` | Protected. Staff can add pieces and change stock; admin can also delete and reset |
| `/lab/bench` | Hooks experiments: React.memo/useCallback, batching, effect cleanup, controlled vs uncontrolled, shallow vs deep copy |
| `/lab/syllabus` | INT252 / INT257 topic → file → "try it" map |
| `/api/lab/inventory` | REST: `GET ?q=&category=&sort=&inStock=1`, `POST` |
| `/api/lab/inventory/:id` | REST: `GET`, `PATCH`, `DELETE` (403 unless admin) |
| `/api/lab/health` | Edge runtime health check |

## Quick test checklist

- [ ] Visiting `/lab/studio` as a guest redirects to `/lab/sign-in?next=/lab/studio`
- [ ] Submitting the empty studio form shows Zod errors under each field
- [ ] A valid piece appears in the ledger, the collection, and at `/lab/collection/<slug>`
- [ ] As staff, there is no delete column; `DELETE /api/lab/inventory/<id>` returns 403
- [ ] As admin, delete asks for confirmation and the row disappears immediately
- [ ] Moodboard hearts persist across reloads; currency switch reformats every price
- [ ] Theme toggle works and is remembered; layout has no sideways scroll at 375 px

## Notes

- Data is in memory (`src/features/lab/data/store.ts`). It resets when the server restarts
  and is per-instance on serverless hosts. That is intentional for a sandbox.
- The lab layout sets `robots: noindex`.
- When the redesign is approved, the components in `src/features/lab` can be wired to
  the real Supabase hooks (`useInventory`) in place of the lab store.

## The live site uses this design

The storefront design now also powers the live site, reading real Supabase inventory:

| Route | Data |
| --- | --- |
| `/` | Storefront home, server-rendered per request from `inventory` (cached 30 s) |
| `/shop` | Server-rendered first paint, then React Query refreshes from `/api/inventory` every 30 s |
| `/shop/[id]` | Product page with `generateMetadata` |
| `/login`, `/dashboard` | Restyled; Supabase sign-in, realtime updates, photo search, uploads and admin tools unchanged |
| `/admin`, `/admin/audit` | Admin console and audit log on real data from `/api/admin/audit-logs` (admins only; 403 shows a notice) |
| 404, root error, root loading | Branded standalone screens (`StandaloneFrame`) |

Shared pieces live in `src/features/lab` (components, tokens, fonts) and `src/features/store`
(server loader and row mapping). `SiteShell` renders both sites; `SiteProvider` gives each its
own product links, price currency (lab INR, live USD) and moodboard.

Live inventory has no category, material or colour columns yet. Category is inferred from the
piece name (`src/features/lab/categories.ts`), colour is a stable tone per id, and empty fields
are hidden. In local development without `SUPABASE_SERVICE_ROLE_KEY`, the store falls back to the
lab sample catalogue and shows a banner; this never happens in production.

## Syllabus coverage additions

| Topic | Where | Try it |
| --- | --- | --- |
| ORM + CRUD (INT257 IV) | Drizzle schema in `src/db/schema.ts`; lab data runs real SQL through Drizzle on PGlite (in-process PostgreSQL) in `src/features/lab/data/repository.ts` | `/lab/studio` |
| File upload via Server Action (INT257 III) | `createItemAction` in `src/features/lab/actions.ts` takes FormData with a photo, validates type/size with Zod, sniffs the real file type, stores it in one transaction; served by `/api/lab/media/[id]` | `/lab/studio` |
| Server-side protected routes (INT257 IV) | Supabase session in cookies via `@supabase/ssr`; `src/middleware.ts` verifies the user before `/dashboard` and `/admin` render | `/dashboard` while signed out |
| Internationalisation (INT257 VI) | `/lab/i18n/[lang]` (en, hi, fr), server dictionaries, Intl formatting, Accept-Language detection in middleware | `/lab/i18n` |
| Redux Toolkit + Axios (INT252 V, VI) | Slice, thunk, memoised selectors and action log in `src/features/lab/redux`; Axios instance with interceptor | `/lab/state` |
| Vite (INT252 I) | Standalone app in `playground/vite-react` | `cd playground/vite-react && pnpm dev` |
| Monitoring + error logging (INT257 V) | `useReportWebVitals` and error boundaries report to `/api/log`, written as JSON logs | Vercel runtime logs |
| Testing (INT257 VI) | `pnpm test` (Vitest, runs in CI) and `pnpm test:e2e` (Playwright, see `playwright.config.ts`) | |

### Auth change to note

The browser Supabase client now stores the session in cookies, so the middleware can check it.
Anyone signed in before this change needs to sign in once more. Google sign-in still returns to
`/dashboard`; the middleware exchanges the returned code for the session cookie, so no Supabase
redirect-URL settings need to change.
