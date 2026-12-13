/**
 * Rate limiter for login attempts.
 *
 * Primary protection: failed attempts are counted per (client IP, email) pair.
 * Requires deployment behind a trusted reverse proxy (e.g., Vercel, nginx, Cloudflare)
 * that sanitizes incoming x-forwarded-for / x-real-ip headers and sets them only
 * from trusted connections.
 *
 * Counting per pair (not per email alone) means nobody can lock another person out of their account,
 * and logging into your own account doesn't reset the count for anyone else's.
 * Counts are kept in memory, so they apply per server instance and reset on a redeploy.
 */

// Per (IP, email) limits (primary protection)
const PAIR_MAX_ATTEMPTS = 5;
const PAIR_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

type AttemptRecord = {
  count: number;
  firstAttempt: number;
};

const pairAttempts = new Map<string, AttemptRecord>();

/**
 * Extract client IP from request headers.
 * ONLY SAFE when deployed behind a trusted reverse proxy that sanitizes
 * x-forwarded-for and x-real-ip headers. On Vercel, these headers are set
 * by the platform and can be trusted.
 */
function getClientIp(req: Request): string {
  // Vercel sets x-forwarded-for with the client IP as the first entry
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  // Some proxies use x-real-ip
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  // Fallback for local development
  return "unknown";
}

/** Normalize email for consistent tracking (lowercase, trimmed). */
function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Key for the blocking limit: one client trying one account. */
function pairKey(req: Request, email: string): string {
  return `${getClientIp(req)}:${normalizeEmail(email)}`;
}

/** Clean up old entries periodically. */
function cleanup(attempts: Map<string, AttemptRecord>, windowMs: number) {
  const now = Date.now();
  for (const [key, record] of attempts.entries()) {
    if (now - record.firstAttempt > windowMs) {
      attempts.delete(key);
    }
  }
}

/** Record a failed login attempt for this (IP, email) pair (used for blocking). */
export function recordFailedAttempt(req: Request, email: string): void {
  const key = pairKey(req, email);
  const now = Date.now();
  const record = pairAttempts.get(key);

  if (!record || now - record.firstAttempt > PAIR_WINDOW_MS) {
    pairAttempts.set(key, { count: 1, firstAttempt: now });
  } else {
    record.count++;
  }

  if (pairAttempts.size > 1000) cleanup(pairAttempts, PAIR_WINDOW_MS);
}

/** Seconds until this (IP, email) pair may try again, or 0 if it isn't blocked. */
export function retryAfterSeconds(req: Request, email: string): number {
  const key = pairKey(req, email);
  const record = pairAttempts.get(key);
  if (!record) return 0;
  const remainingMs = record.firstAttempt + PAIR_WINDOW_MS - Date.now();
  if (remainingMs <= 0) {
    pairAttempts.delete(key);
    return 0;
  }
  return record.count >= PAIR_MAX_ATTEMPTS ? Math.ceil(remainingMs / 1000) : 0;
}

/** Check if this (IP, email) pair has used up its attempts (blocking). */
export function isRateLimited(req: Request, email: string): boolean {
  return retryAfterSeconds(req, email) > 0;
}

/** Clear this (IP, email) pair only (e.g., after a successful login). */
export function resetAttempts(req: Request, email: string): void {
  pairAttempts.delete(pairKey(req, email));
}
