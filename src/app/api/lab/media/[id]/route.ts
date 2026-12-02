import { getLabMedia } from '@/features/lab/data/store';

// Serves photos uploaded through the lab studio's Server Action, read from the
// lab database with Drizzle. Ids are random UUIDs, so responses can be cached.
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const media = await getLabMedia(params.id);
  if (!media) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(media.bytes), {
    headers: {
      'Content-Type': media.mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
