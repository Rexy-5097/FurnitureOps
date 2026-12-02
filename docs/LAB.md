# FurnitureOps Lab (`/lab`)

A sandboxed redesign that lives next to the production app. It runs on mock data,
so it needs **no Supabase or Upstash keys**, and it does not change `/`, `/dashboard`,
`/login`, `/admin` or the existing `/api/*` routes.

## Design direction

The storefront follows a soft retail layout: a dark green utility bar, a cream header,
a deep plum hero with a pill search and quick links, a cut-out category grid, white
product cards on cream, three promo cards, sage/sand benefit tiles, a sage newsletter
band and a dark green footer. Type pairs Cormorant Garamond (headings, wordmark, prices,
italic accents) with Manrope (UI and body), both self-hosted via `next/font`. Colours are tokens in `src/features/lab/lab.css`; light is the
default and dark is opt-in from the header.

All names, copy and imagery are FurnitureOps' own; no third-party brand assets are used.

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
