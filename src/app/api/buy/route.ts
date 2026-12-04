import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import { lockIdempotency } from '@/lib/idempotency';
import { QUEUE_KEY, drainQueue, getQueueRedis } from '@/lib/inventory-queue';

// Leave room for the queue drain that runs after the 202 response is sent.
export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { itemId, quantity, actorId } = body;

    // 1. Idempotency Check (Prevent duplicate queuing)
    const idempotency = await lockIdempotency(req, body);
    if (!idempotency.locked) {
      return idempotency.response!;
    }

    // 2. Validate Payload
    if (!itemId || !quantity || !actorId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const idempotencyKey = req.headers.get('Idempotency-Key');
    const redis = getQueueRedis();

    // 3A. Backpressure Check
    const queueLen = await redis.llen(QUEUE_KEY);
    if (queueLen > 10000) {
       console.warn('Queue Saturation', { reason: 'Backpressure Limit Exceeded', count: queueLen });
       return NextResponse.json(
         { error: 'System overloaded, please retry later' },
         { status: 503, headers: { 'Retry-After': '30' } }
       );
    }

    // 3. Enqueue to Redis List (or Stream)
    // We push a JSON job to the list
    const job = {
      item_id: itemId,
      quantity,
      actor_id: actorId,
      idempotency_key: idempotencyKey,
      timestamp: Date.now(),
      retry_count: 0 // Resilience: Init retry count
    };

    await redis.lpush(QUEUE_KEY, JSON.stringify(job));

    // 3B. Process the queue right away, after the response is sent. This replaces
    // the always-on worker: no server has to poll Redis. Anything not finished
    // here is picked up by the scheduled /api/worker/drain run.
    waitUntil(
      drainQueue({ deadlineMs: 20_000 }).catch((error) => {
        console.error('Inline queue drain failed:', error);
      }),
    );

    // 4. Return Accepted (202)
    // The client should poll or listen to Realtime for actual completion.
    return NextResponse.json(
      { status: 'processing', message: 'Order queued for processing' },
      { status: 202 }
    );

  } catch (err: any) {
    console.error('Queue Error:', err);
    return NextResponse.json({ error: 'System busy, please retry' }, { status: 500 });
  }
}
