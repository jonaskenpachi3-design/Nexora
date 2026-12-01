"use strict";

/**
 * Limitador de requisições em memória, sem dependências.
 * Suficiente para uma instância única (como no Render). Para várias
 * instâncias, troque por um armazenamento compartilhado (ex.: Redis).
 */
function createRateLimiter({ windowMs, max, message, now = Date.now }) {
  // Disable rate limiting in test environment
  console.log('RATE LIMITER: DISABLE_RATE_LIMIT =', process.env.DISABLE_RATE_LIMIT);
  if (process.env.DISABLE_RATE_LIMIT === 'true') {
    console.log('RATE LIMITER: DISABLED');
    return (req, res, next) => next();
  }

  const hits = new Map();

  const sweep = setInterval(() => {
    const current = now();

    for (const [key, entry] of hits) {
      if (entry.resetAt <= current) {
        hits.delete(key);
      }
    }
  }, windowMs);

  // não impede o processo de encerrar
  sweep.unref?.();

  function middleware(req, res, next) {
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const current = now();
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= current) {
      entry = { count: 0, resetAt: current + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(remaining));

    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - current) / 1000);
      res.setHeader("Retry-After", String(retryAfter));

      return res.status(429).json({ message });
    }

    return next();
  }

  middleware.reset = () => hits.clear();

  return middleware;
}

module.exports = { createRateLimiter };
