import { NextResponse } from 'next/server';
import { z } from 'zod';
import { logger } from '@/lib/logger';

// Receives browser telemetry (web vitals, client errors) and writes it as
// structured JSON logs, visible in Vercel's runtime logs or any log drain.
export const dynamic = 'force-dynamic';

const MAX_BYTES = 4 * 1024;
const path = z.string().max(300);

const EventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('web-vital'),
    name: z.enum(['CLS', 'FCP', 'FID', 'INP', 'LCP', 'TTFB', 'Next.js-hydration', 'Next.js-route-change-to-render', 'Next.js-render']),
    value: z.number().finite(),
    rating: z.string().max(30).optional(),
    id: z.string().max(100),
    path,
  }),
  z.object({
    type: z.literal('client-error'),
    message: z.string().max(500),
    digest: z.string().max(100).optional(),
    source: z.string().max(60).optional(),
    path,
  }),
]);

export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: 'Payload too large' }, { status: 413 });

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const parsed = EventSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid event' }, { status: 422 });

  const event = parsed.data;
  if (event.type === 'web-vital') {
    logger.info('web-vital', { route: event.path, details: { name: event.name, value: event.value, rating: event.rating } });
  } else {
    logger.error('client-error', { route: event.path, details: { message: event.message, digest: event.digest, source: event.source } });
  }
  return new NextResponse(null, { status: 204 });
}
