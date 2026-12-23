import type { NextFunction, Request, Response } from "express";
import { ENV } from "./env";

type RateLimitOptions = { windowMs: number; max: number };

type Bucket = { count: number; resetAt: number };

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly windowMs: number;
  private readonly max: number;
  private lastSweep = 0;

  constructor({ windowMs, max }: RateLimitOptions) {
    if (windowMs <= 0 || max <= 0)
      throw new Error("Rate-limit window and max must be positive");
    this.windowMs = windowMs;
    this.max = max;
  }

  check(
    key: string,
    now = Date.now()
  ): { allowed: boolean; remaining: number; resetAt: number } {
    // Periodic sweep so spoofed/rotating keys cannot grow the map forever.
    if (now - this.lastSweep >= this.windowMs) {
      this.clearExpired(now);
      this.lastSweep = now;
    }
    const current = this.buckets.get(key);
    if (!current || current.resetAt <= now) {
      const next = { count: 1, resetAt: now + this.windowMs };
      this.buckets.set(key, next);
      return { allowed: true, remaining: this.max - 1, resetAt: next.resetAt };
    }
    if (current.count >= this.max)
      return { allowed: false, remaining: 0, resetAt: current.resetAt };
    current.count += 1;
    return {
      allowed: true,
      remaining: this.max - current.count,
      resetAt: current.resetAt,
    };
  }

  clearExpired(now = Date.now()) {
    this.buckets.forEach((bucket, key) => {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    });
  }

  get size() {
    return this.buckets.size;
  }
}

export const apiRateLimiter = new RateLimiter({ windowMs: 60_000, max: 120 });
export const storageRateLimiter = new RateLimiter({
  windowMs: 60_000,
  max: 300,
});

/**
 * Resolve the client IP honouring only `trustProxyHops` trusted proxies.
 * With 0 hops (default) X-Forwarded-For is ignored completely, so a direct
 * client cannot rotate it to dodge rate limits. With N hops, the client is
 * the entry N steps back from the socket in the XFF chain.
 */
export function resolveClientIp(
  forwardedFor: string | string[] | undefined,
  socketIp: string | undefined,
  trustProxyHops: number
): string {
  const socket = socketIp || "unknown";
  if (trustProxyHops <= 0) return socket;
  const header = Array.isArray(forwardedFor)
    ? forwardedFor.join(",")
    : forwardedFor;
  if (!header) return socket;
  const chain = header
    .split(",")
    .map(part => part.trim())
    .filter(Boolean);
  chain.push(socket);
  const index = Math.max(0, chain.length - 1 - trustProxyHops);
  return chain[index] || socket;
}

export function getRequestKey(req: Request) {
  return resolveClientIp(
    req.headers["x-forwarded-for"],
    req.socket?.remoteAddress || req.ip,
    ENV.trustProxyHops
  );
}

export function contentSecurityPolicy(isProduction: boolean): string {
  if (!isProduction) {
    // Vite dev server: HMR needs inline/eval scripts and a websocket.
    return [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' https: data: blob:",
      "connect-src 'self' ws: wss: https:",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
    ].join("; ");
  }
  // Analytics origin allowlisted only when explicitly configured
  // (ANALYTICS_ORIGIN, https origin only); otherwise script-src stays 'self'.
  const analytics = /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(
    ENV.analyticsOrigin
  )
    ? ` ${ENV.analyticsOrigin}`
    : "";
  return [
    "default-src 'self'",
    `script-src 'self'${analytics}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' https: data: blob:",
    `connect-src 'self'${analytics}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  res.setHeader(
    "Content-Security-Policy",
    contentSecurityPolicy(ENV.isProduction)
  );
  if (ENV.isProduction) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }
  next();
}

function rateLimitMiddleware(limiter: RateLimiter, limit: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = limiter.check(getRequestKey(req));
    res.setHeader("X-RateLimit-Limit", String(limit));
    res.setHeader("X-RateLimit-Remaining", String(result.remaining));
    res.setHeader(
      "X-RateLimit-Reset",
      String(Math.ceil(result.resetAt / 1000))
    );
    if (!result.allowed) {
      res
        .status(429)
        .json({ error: "Too many requests. Please try again shortly." });
      return;
    }
    next();
  };
}

export const apiRateLimit = rateLimitMiddleware(apiRateLimiter, 120);
export const storageRateLimit = rateLimitMiddleware(storageRateLimiter, 300);
