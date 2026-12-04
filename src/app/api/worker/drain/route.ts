import { NextResponse } from 'next/server';
import { drainQueue } from '@/lib/inventory-queue';

/**
 * Scheduled queue drain — the free replacement for the always-on worker.
 *
 * Called by Vercel Cron (GET, daily on the Hobby plan) and by the GitHub
 * Actions workflow `.github/workflows/drain-queue.yml` (every 15 minutes).
 * Most orders never wait for this: `/api/buy` already drains the queue right
 * after enqueuing. This run only picks up jobs that were left behind.
 *
 * Auth: `Authorization: Bearer <CRON_SECRET>`. Vercel Cron sends this header
 * automatically when the CRON_SECRET environment variable is set.
 */

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function authorized(req: Request): boolean | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null; // not configured
  return req.headers.get('authorization') === `Bearer ${secret}`;
}

async function handle(req: Request) {
  const auth = authorized(req);
  if (auth === null) {
    return NextResponse.json({ error: 'Queue drain is not configured (CRON_SECRET missing)' }, { status: 503 });
  }
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await drainQueue({ deadlineMs: 50_000 });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error('Scheduled queue drain failed:', error);
    return NextResponse.json({ ok: false, error: 'Drain failed' }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
