import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  consumeAiRateLimit,
  resetAiRateLimits,
  RateLimitError,
  AI_RATE_LIMIT_CAPACITY,
  AI_RATE_LIMIT_REFILL_INTERVAL_MS,
} from '@/lib/rate-limit';

describe('AI rate limiter', () => {
  const originalCapacity = process.env.AI_RATE_LIMIT_CAPACITY;
  const originalInterval = process.env.AI_RATE_LIMIT_REFILL_INTERVAL_MS;

  beforeEach(() => {
    resetAiRateLimits();
    delete process.env.AI_RATE_LIMIT_CAPACITY;
    delete process.env.AI_RATE_LIMIT_REFILL_INTERVAL_MS;
  });

  afterEach(() => {
    resetAiRateLimits();
    if (originalCapacity === undefined) delete process.env.AI_RATE_LIMIT_CAPACITY;
    else process.env.AI_RATE_LIMIT_CAPACITY = originalCapacity;
    if (originalInterval === undefined) delete process.env.AI_RATE_LIMIT_REFILL_INTERVAL_MS;
    else process.env.AI_RATE_LIMIT_REFILL_INTERVAL_MS = originalInterval;
  });

  it('allows the burst capacity then rejects with 429 and retry-after', () => {
    const now = 1_000_000;
    for (let i = 0; i < AI_RATE_LIMIT_CAPACITY; i += 1) {
      const { remaining } = consumeAiRateLimit('u_1', 'ws_1', now);
      expect(remaining).toBe(AI_RATE_LIMIT_CAPACITY - 1 - i);
    }
    try {
      consumeAiRateLimit('u_1', 'ws_1', now);
      expect.fail('expected RateLimitError');
    } catch (err) {
      expect(err).toBeInstanceOf(RateLimitError);
      const limit = err as RateLimitError;
      expect(limit.status).toBe(429);
      expect(limit.retryAfterSeconds).toBe(
        Math.ceil(AI_RATE_LIMIT_REFILL_INTERVAL_MS / 1000),
      );
    }
  });

  it('refills one token per interval and caps at capacity', () => {
    process.env.AI_RATE_LIMIT_CAPACITY = '2';
    process.env.AI_RATE_LIMIT_REFILL_INTERVAL_MS = '1000';
    const start = 1_000_000;
    consumeAiRateLimit('u_1', 'ws_1', start);
    consumeAiRateLimit('u_1', 'ws_1', start);
    expect(() => consumeAiRateLimit('u_1', 'ws_1', start + 999)).toThrow(RateLimitError);
    expect(consumeAiRateLimit('u_1', 'ws_1', start + 1000).remaining).toBe(0);
    expect(() => consumeAiRateLimit('u_1', 'ws_1', start + 1000)).toThrow(RateLimitError);
    // Long idle time refills only up to capacity.
    expect(consumeAiRateLimit('u_1', 'ws_1', start + 100_000).remaining).toBe(1);
  });

  it('tracks separate buckets per workspace and user', () => {
    process.env.AI_RATE_LIMIT_CAPACITY = '1';
    consumeAiRateLimit('u_1', 'ws_1', 0);
    expect(() => consumeAiRateLimit('u_1', 'ws_1', 0)).toThrow(RateLimitError);
    expect(consumeAiRateLimit('u_2', 'ws_1', 0).remaining).toBe(0);
    expect(consumeAiRateLimit('u_1', 'ws_2', 0).remaining).toBe(0);
  });

  it('reset clears all buckets', () => {
    process.env.AI_RATE_LIMIT_CAPACITY = '1';
    consumeAiRateLimit('u_1', 'ws_1', 0);
    resetAiRateLimits();
    expect(consumeAiRateLimit('u_1', 'ws_1', 0).remaining).toBe(0);
  });
});
