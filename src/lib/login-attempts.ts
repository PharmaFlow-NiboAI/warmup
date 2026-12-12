/**
 * Simple in-memory rate limiter for login attempts.
 * Tracks failed attempts by IP address.
 * In production, consider using Redis or a database for distributed deployments.
 */

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

type AttemptRecord = {
  count: number;
  firstAttempt: number;
};

const attempts = new Map<string, AttemptRecord>();

/** Extract client IP from request headers. */
function getClientIp(req: Request): string {
  // Check common proxy headers first
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  // Fallback - in development this might be localhost
  return "unknown";
}

/** Clean up old entries periodically. */
function cleanup() {
  const now = Date.now();
  for (const [ip, record] of attempts.entries()) {
    if (now - record.firstAttempt > WINDOW_MS) {
      attempts.delete(ip);
    }
  }
}

/** Record a failed login attempt for the given IP. */
export function recordFailedAttempt(req: Request): void {
  const ip = getClientIp(req);
  const now = Date.now();
  const record = attempts.get(ip);

  if (!record || now - record.firstAttempt > WINDOW_MS) {
    attempts.set(ip, { count: 1, firstAttempt: now });
  } else {
    record.count++;
  }

  // Cleanup old entries occasionally
  if (attempts.size > 1000) cleanup();
}

/** Check if the IP has exceeded the maximum allowed attempts. */
export function isRateLimited(req: Request): boolean {
  const ip = getClientIp(req);
  const record = attempts.get(ip);
  if (!record) return false;
  if (Date.now() - record.firstAttempt > WINDOW_MS) {
    attempts.delete(ip);
    return false;
  }
  return record.count >= MAX_ATTEMPTS;
}

/** Get remaining attempts for the IP (for informational purposes). */
export function getRemainingAttempts(req: Request): number {
  const ip = getClientIp(req);
  const record = attempts.get(ip);
  if (!record) return MAX_ATTEMPTS;
  if (Date.now() - record.firstAttempt > WINDOW_MS) return MAX_ATTEMPTS;
  return Math.max(0, MAX_ATTEMPTS - record.count);
}

/** Reset attempts for an IP (e.g., after successful login). */
export function resetAttempts(req: Request): void {
  const ip = getClientIp(req);
  attempts.delete(ip);
}