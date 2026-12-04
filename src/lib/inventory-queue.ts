import 'server-only';
import { Redis } from '@upstash/redis';
import { getServiceSupabase } from '@/lib/supabase';
import { logger } from '@/lib/logger';

/**
 * Serverless queue consumer for purchase jobs.
 *
 * This is the same processing that `scripts/inventory-worker.ts` does in a
 * long-running loop, packaged so it can run inside a Vercel function instead:
 *   - `/api/buy` calls it via `waitUntil` right after enqueuing an order, so
 *     orders are applied within about a second without an always-on server.
 *   - `/api/worker/drain` calls it on a schedule (Vercel Cron and GitHub
 *     Actions) to pick up anything left behind, e.g. after a timeout.
 *
 * Redis is only touched when there is work, which keeps usage far inside the
 * Upstash free tier (the polling worker spends ~86k commands/day while idle).
 */

export const QUEUE_KEY = 'inventory:buy:queue';
export const DLQ_KEY = 'inventory:buy:dlq';

const BATCH_SIZE = 50;
const MAX_RETRIES = 3;

export type PurchaseJob = {
  item_id: string;
  quantity: number;
  actor_id: string;
  idempotency_key: string | null;
  timestamp: number;
  retry_count: number;
};

export type DrainResult = {
  processed: number;
  failed: number;
  deadLettered: number;
  remaining: number;
  stoppedEarly: boolean;
};

let redisClient: Redis | null = null;

export function getQueueRedis(): Redis {
  if (!redisClient) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) {
      throw new Error('UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required for the purchase queue');
    }
    redisClient = new Redis({ url, token });
  }
  return redisClient;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function parseJob(raw: unknown): PurchaseJob | null {
  try {
    const job = (typeof raw === 'string' ? JSON.parse(raw) : raw) as PurchaseJob;
    if (!job || typeof job.item_id !== 'string' || typeof job.quantity !== 'number') return null;
    return job;
  } catch {
    return null;
  }
}

/**
 * Applies one purchase with optimistic concurrency: the update only succeeds
 * if `quantity_available` is still the value we read, so two concurrent
 * buyers can never both take the last unit. Retries a few times on conflict.
 */
async function applyPurchase(job: PurchaseJob): Promise<void> {
  // The generated Database types predate some columns, so this mirrors the
  // worker script and talks to the tables untyped.
  const supabase = getServiceSupabase() as any;

  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: current, error: readError } = await supabase
      .from('inventory')
      .select('quantity_available, quantity_sold')
      .eq('id', job.item_id)
      .single();

    if (readError || !current) throw new Error('Item not found');
    if (current.quantity_available < job.quantity) throw new Error('Insufficient stock');

    const { data: updated, error: updateError } = await supabase
      .from('inventory')
      .update({
        quantity_available: current.quantity_available - job.quantity,
        quantity_sold: (current.quantity_sold || 0) + job.quantity,
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.item_id)
      .eq('quantity_available', current.quantity_available)
      .select()
      .single();

    if (!updateError && updated) {
      const { error: auditError } = await supabase.from('audit_logs').insert({
        action: 'STOCK_DECREMENT_WORKER',
        actor_id: job.actor_id,
        details: { item_id: job.item_id, quantity: job.quantity, new_stock: updated.quantity_available },
      });
      if (auditError) {
        logger.error('Audit log insert failed', { action: 'queue.audit', details: { message: auditError.message } });
      }

      if (job.idempotency_key) {
        await supabase
          .from('idempotency_keys')
          .update({ response_status: 200, response_body: updated })
          .eq('key', job.idempotency_key);
      }
      return;
    }

    await sleep(Math.random() * 100); // jitter before retrying the conflict
  }

  throw new Error('Concurrency exhaustion');
}

/** Errors that will never succeed on retry go straight to the dead-letter queue. */
const isPermanent = (message: string) => message === 'Item not found' || message === 'Insufficient stock';

/**
 * Drains the purchase queue until it is empty or `deadlineMs` passes.
 * Safe to run concurrently: each job is popped atomically by exactly one caller.
 */
export async function drainQueue({ deadlineMs = 8000 }: { deadlineMs?: number } = {}): Promise<DrainResult> {
  const redis = getQueueRedis();
  const stopAt = Date.now() + deadlineMs;
  const result: DrainResult = { processed: 0, failed: 0, deadLettered: 0, remaining: 0, stoppedEarly: false };

  while (Date.now() < stopAt) {
    const pipeline = redis.pipeline();
    for (let i = 0; i < BATCH_SIZE; i++) pipeline.rpop(QUEUE_KEY);
    const popped = (await pipeline.exec()).filter((value) => value !== null);
    if (popped.length === 0) break;

    const jobs: PurchaseJob[] = [];
    for (const raw of popped) {
      const job = parseJob(raw);
      if (job) jobs.push(job);
      else {
        await redis.lpush(DLQ_KEY, JSON.stringify({ raw, error: 'PARSE_ERROR', failed_at: Date.now() }));
        result.deadLettered++;
      }
    }

    // Same item order every time, so concurrent drains contend predictably.
    jobs.sort((a, b) => a.item_id.localeCompare(b.item_id));

    for (const job of jobs) {
      try {
        await applyPurchase(job);
        result.processed++;
      } catch (error) {
        const message = (error as Error).message;
        result.failed++;
        const retryCount = (job.retry_count || 0) + 1;
        if (isPermanent(message) || retryCount >= MAX_RETRIES) {
          await redis.lpush(DLQ_KEY, JSON.stringify({ ...job, retry_count: retryCount, error: message, failed_at: Date.now() }));
          result.deadLettered++;
        } else {
          await redis.lpush(QUEUE_KEY, JSON.stringify({ ...job, retry_count: retryCount }));
        }
        logger.warn('Purchase job failed', {
          action: 'queue.job_failed',
          details: { item_id: job.item_id, error: message, retry_count: retryCount },
        });
      }
    }

    if (popped.length < BATCH_SIZE) break; // queue was emptied by this batch
  }

  result.remaining = await redis.llen(QUEUE_KEY);
  result.stoppedEarly = result.remaining > 0 && Date.now() >= stopAt;
  if (result.processed || result.failed) {
    logger.info('Purchase queue drained', { action: 'queue.drain', details: { ...result } });
  }
  return result;
}
