export interface InMemoryRateLimiterOptions {
  windowMs?: number;
  maxRequests?: number;
  maxConcurrent?: number;
  now?: () => number;
}

export function createInMemoryRateLimiter(options: InMemoryRateLimiterOptions = {}) {
  const windowMs = options.windowMs ?? 60_000;
  const maxRequests = options.maxRequests ?? 10;
  const maxConcurrent = options.maxConcurrent ?? 2;
  const now = options.now ?? Date.now;
  const entries = new Map<string, { windowStart: number; requests: number; active: number }>();

  return {
    acquire(ownerId: string):
      | { allowed: true; release: () => void }
      | { allowed: false; retryAfterSeconds: number } {
      const currentTime = now();
      if (entries.size > 1_000) {
        for (const [key, entry] of entries) {
          if (entry.active === 0 && currentTime - entry.windowStart >= windowMs) entries.delete(key);
        }
      }

      let entry = entries.get(ownerId);
      if (!entry) {
        entry = { windowStart: currentTime, requests: 0, active: 0 };
        entries.set(ownerId, entry);
      } else if (currentTime - entry.windowStart >= windowMs) {
        // Reset only the request budget. In-flight work belongs to the owner across
        // window boundaries and must continue counting toward maxConcurrent.
        entry.windowStart = currentTime;
        entry.requests = 0;
      }

      if (entry.active >= maxConcurrent) return { allowed: false, retryAfterSeconds: 1 };
      if (entry.requests >= maxRequests) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (currentTime - entry.windowStart)) / 1_000)),
        };
      }

      entry.requests += 1;
      entry.active += 1;
      let released = false;
      return {
        allowed: true,
        release: () => {
          if (released) return;
          released = true;
          entry!.active = Math.max(0, entry!.active - 1);
        },
      };
    },
  };
}
