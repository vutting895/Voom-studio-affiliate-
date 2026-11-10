import assert from "node:assert/strict";
import { test } from "node:test";
import { createInMemoryRateLimiter } from "../server/ai/requestLimiter.ts";

test("limits concurrent AI requests per authenticated owner and releases the slot once", () => {
  const limiter = createInMemoryRateLimiter({ maxRequests: 10, maxConcurrent: 1 });
  const first = limiter.acquire("owner-1");
  assert.equal(first.allowed, true);
  assert.deepEqual(limiter.acquire("owner-1"), { allowed: false, retryAfterSeconds: 1 });
  if (first.allowed) {
    first.release();
    first.release();
  }
  const second = limiter.acquire("owner-1");
  assert.equal(second.allowed, true);
});

test("caps request frequency per owner while keeping owners isolated", () => {
  let now = 5_000;
  const limiter = createInMemoryRateLimiter({
    windowMs: 60_000,
    maxRequests: 2,
    maxConcurrent: 2,
    now: () => now,
  });
  const a = limiter.acquire("owner-a");
  const b = limiter.acquire("owner-a");
  assert.equal(a.allowed, true);
  assert.equal(b.allowed, true);
  if (a.allowed) a.release();
  if (b.allowed) b.release();
  assert.deepEqual(limiter.acquire("owner-a"), { allowed: false, retryAfterSeconds: 60 });
  assert.equal(limiter.acquire("owner-b").allowed, true);
  now += 60_001;
  assert.equal(limiter.acquire("owner-a").allowed, true);
});

test("preserves active concurrency slots when the request window rolls over", () => {
  let now = 10_000;
  const limiter = createInMemoryRateLimiter({
    windowMs: 1_000,
    maxRequests: 10,
    maxConcurrent: 1,
    now: () => now,
  });
  const first = limiter.acquire("owner-a");
  assert.equal(first.allowed, true);

  now += 1_001;
  assert.deepEqual(limiter.acquire("owner-a"), { allowed: false, retryAfterSeconds: 1 });

  if (first.allowed) first.release();
  const afterRelease = limiter.acquire("owner-a");
  assert.equal(afterRelease.allowed, true);
  if (afterRelease.allowed) afterRelease.release();
});
