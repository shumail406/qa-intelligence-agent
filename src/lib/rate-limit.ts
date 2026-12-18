/**
 * In-process token bucket for AI-call routes, keyed by workspace + user.
 * Ollama is local and free, but serializing bursts protects the dev machine
 * from accidental pile-ups. Single-process only; adequate for local-first.
 */
export const AI_RATE_LIMIT_CAPACITY = 8;
export const AI_RATE_LIMIT_REFILL_INTERVAL_MS = 10_000;

type Bucket = { tokens: number; updatedAt: number };

const buckets = new Map<string, Bucket>();

export class RateLimitError extends Error {
  readonly status = 429;
  readonly retryAfterSeconds: number;

  constructor(retryAfterMs: number) {
    const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
    super(`too many AI requests; retry in ${seconds}s`);
    this.name = 'RateLimitError';
    this.retryAfterSeconds = seconds;
  }
}

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

/**
 * Consume one token for the (workspace, user) bucket and return the remaining
 * burst budget. Throws RateLimitError(429) when the bucket is empty.
 */
export function consumeAiRateLimit(
  userId: string,
  workspaceId: string,
  now: number = Date.now(),
): { remaining: number } {
  const capacity = envInt('AI_RATE_LIMIT_CAPACITY', AI_RATE_LIMIT_CAPACITY);
  const refillIntervalMs = envInt(
    'AI_RATE_LIMIT_REFILL_INTERVAL_MS',
    AI_RATE_LIMIT_REFILL_INTERVAL_MS,
  );
  const key = `${workspaceId}:${userId}`;
  const bucket = buckets.get(key) ?? { tokens: capacity, updatedAt: now };

  const elapsed = Math.max(0, now - bucket.updatedAt);
  const refills = Math.floor(elapsed / refillIntervalMs);
  if (refills > 0) {
    bucket.tokens = Math.min(capacity, bucket.tokens + refills);
    bucket.updatedAt += refills * refillIntervalMs;
  }

  if (bucket.tokens < 1) {
    buckets.set(key, bucket);
    const retryAfterMs = Math.max(1, refillIntervalMs - Math.max(0, now - bucket.updatedAt));
    throw new RateLimitError(retryAfterMs);
  }

  bucket.tokens -= 1;
  buckets.set(key, bucket);
  return { remaining: bucket.tokens };
}

export function resetAiRateLimits(): void {
  buckets.clear();
}
