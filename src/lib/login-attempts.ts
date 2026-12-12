/**
 * Rate limiter for login attempts.
 *
 * Primary protection: IP-based rate limiting (keyed by client IP).
 * Requires deployment behind a trusted reverse proxy (e.g., Vercel, nginx, Cloudflare)
 * that sanitizes incoming x-forwarded-for / x-real-ip headers and sets them only
 * from trusted connections.
 *
 * Secondary tracking: per-email attempt tracking for monitoring/alerting only
 * (NOT used for blocking, to prevent account lockout DoS).
 */

// IP-based limits (primary protection)
const IP_MAX_ATTEMPTS = 5;
const IP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

// Email-based tracking (monitoring only - higher threshold, no blocking)
const EMAIL_WINDOW_MS = 60 * 60 * 1000; // 1 hour

type AttemptRecord = {
  count: number;
  firstAttempt: number;
};

const ipAttempts = new Map<string, AttemptRecord>();
const emailAttempts = new Map<string, AttemptRecord>();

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

/** Clean up old entries periodically. */
function cleanup(attempts: Map<string, AttemptRecord>, windowMs: number) {
  const now = Date.now();
  for (const [key, record] of attempts.entries()) {
    if (now - record.firstAttempt > windowMs) {
      attempts.delete(key);
    }
  }
}

/** Record a failed login attempt by IP (used for blocking). */
export function recordFailedAttemptByIp(req: Request): void {
  const ip = getClientIp(req);
  const now = Date.now();
  const record = ipAttempts.get(ip);

  if (!record || now - record.firstAttempt > IP_WINDOW_MS) {
    ipAttempts.set(ip, { count: 1, firstAttempt: now });
  } else {
    record.count++;
  }

  if (ipAttempts.size > 1000) cleanup(ipAttempts, IP_WINDOW_MS);
}

/** Check if the IP has exceeded the maximum allowed attempts (blocking). */
export function isIpRateLimited(req: Request): boolean {
  const ip = getClientIp(req);
  const record = ipAttempts.get(ip);
  if (!record) return false;
  if (Date.now() - record.firstAttempt > IP_WINDOW_MS) {
    ipAttempts.delete(ip);
    return false;
  }
  return record.count >= IP_MAX_ATTEMPTS;
}

/** Reset IP attempts (e.g., after successful login). */
export function resetIpAttempts(req: Request): void {
  const ip = getClientIp(req);
  ipAttempts.delete(ip);
}

/** Record a failed login attempt by email (monitoring only, no blocking). */
export function recordFailedAttemptByEmail(email: string): void {
  const normalized = normalizeEmail(email);
  const now = Date.now();
  const record = emailAttempts.get(normalized);

  if (!record || now - record.firstAttempt > EMAIL_WINDOW_MS) {
    emailAttempts.set(normalized, { count: 1, firstAttempt: now });
  } else {
    record.count++;
  }

  if (emailAttempts.size > 1000) cleanup(emailAttempts, EMAIL_WINDOW_MS);
}

/** Get email attempt count for monitoring/alerting. */
export function getEmailAttemptCount(email: string): number {
  const normalized = normalizeEmail(email);
  const record = emailAttempts.get(normalized);
  if (!record) return 0;
  if (Date.now() - record.firstAttempt > EMAIL_WINDOW_MS) return 0;
  return record.count;
}