import { describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { hashPassword, verifyPassword } from "@/lib/password";
import { ctx, request, sessionCookie, signUp } from "./helpers";

const none = ctx({});

describe("passwords", () => {
  it("are hashed, never stored as typed", async () => {
    await signUp("ama@example.com", "correct horse battery");
    const db = await getDb();
    const [row] = await db.query<{ password_hash: string }>("SELECT password_hash FROM users");
    expect(row.password_hash).not.toContain("correct horse battery");
    expect(row.password_hash.startsWith("scrypt$")).toBe(true);
  });

  it("verify only with the right password", async () => {
    const hash = await hashPassword("s3cret-pass");
    expect(await verifyPassword("s3cret-pass", hash)).toBe(true);
    expect(await verifyPassword("wrong-pass", hash)).toBe(false);
  });
});

describe("sign up", () => {
  it("creates the account and logs the user in", async () => {
    const res = await signup(request("/api/auth/signup", { method: "POST", body: { email: " Kofi@Example.com ", password: "long enough" } }), none);
    expect(res.status).toBe(201);
    expect((await res.json()).user.email).toBe("kofi@example.com");
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
  });

  it("rejects a duplicate account, ignoring case", async () => {
    await signUp("esi@example.com");
    const res = await signup(request("/api/auth/signup", { method: "POST", body: { email: "ESI@example.com", password: "another one" } }), none);
    expect(res.status).toBe(409);
    expect((await res.json()).error.fields.email).toMatch(/already exists/);
  });

  it("explains empty and short fields", async () => {
    const empty = await signup(request("/api/auth/signup", { method: "POST", body: { email: "", password: "" } }), none);
    expect(empty.status).toBe(400);
    expect((await empty.json()).error.fields).toEqual({ email: "Enter your email", password: "Enter a password" });

    const short = await signup(request("/api/auth/signup", { method: "POST", body: { email: "a@b.co", password: "short" } }), none);
    expect((await short.json()).error.fields.password).toBe("Use at least 8 characters");
  });
});

describe("log in and out", () => {
  it("logs in with the right password and gets the same message for any wrong detail", async () => {
    await signUp("yaw@example.com", "right password");

    const ok = await login(request("/api/auth/login", { method: "POST", body: { email: "yaw@example.com", password: "right password" } }), none);
    expect(ok.status).toBe(200);

    const badPassword = await login(request("/api/auth/login", { method: "POST", body: { email: "yaw@example.com", password: "nope nope" } }), none);
    const noAccount = await login(request("/api/auth/login", { method: "POST", body: { email: "nobody@example.com", password: "nope nope" } }), none);
    expect(badPassword.status).toBe(401);
    expect(noAccount.status).toBe(401);
    expect((await badPassword.json()).error.message).toBe((await noAccount.json()).error.message);
  });

  it("explains empty fields", async () => {
    const res = await login(request("/api/auth/login", { method: "POST", body: {} }), none);
    expect(res.status).toBe(400);
    expect((await res.json()).error.fields).toEqual({ email: "Enter your email", password: "Enter your password" });
  });

  it("keeps the session until logout, then rejects it", async () => {
    const { cookie } = await signUp("abena@example.com");
    expect((await me(request("/api/auth/me", { cookie }), none)).status).toBe(200);

    const out = await logout(request("/api/auth/logout", { method: "POST", cookie }), none);
    expect(out.status).toBe(204);
    expect(out.headers.get("set-cookie")).toMatch(/session=;/);

    // The old cookie no longer works, even if someone kept a copy.
    expect((await me(request("/api/auth/me", { cookie }), none)).status).toBe(401);
  });

  it("rejects expired sessions", async () => {
    const { cookie } = await signUp("kwame@example.com");
    const db = await getDb();
    await db.query("UPDATE sessions SET expires_at = now() - interval '1 minute'");
    expect((await me(request("/api/auth/me", { cookie }), none)).status).toBe(401);
  });

  it("rejects made-up cookies", async () => {
    expect((await me(request("/api/auth/me", { cookie: "session=made-up" }), none)).status).toBe(401);
  });
});

describe("request checks", () => {
  it("blocks posts from other websites", async () => {
    const res = await login(
      request("/api/auth/login", { method: "POST", body: { email: "a@b.co", password: "x" }, origin: "https://evil.example" }),
      none,
    );
    expect(res.status).toBe(403);
  });

  it("only accepts JSON", async () => {
    const req = request("/api/auth/login", { method: "POST" });
    expect((await login(req, none)).status).toBe(415);
  });

  it("sets a fresh cookie on each login", async () => {
    await signUp("efua@example.com", "right password");
    const a = await login(request("/api/auth/login", { method: "POST", body: { email: "efua@example.com", password: "right password" } }), none);
    const b = await login(request("/api/auth/login", { method: "POST", body: { email: "efua@example.com", password: "right password" } }), none);
    expect(sessionCookie(a)).not.toBe(sessionCookie(b));
  });
});

describe("login rate limiting", () => {
  const attempt = (ip: string, email: string, password: string) => {
    const req = request("/api/auth/login", { method: "POST", body: { email, password } });
    req.headers.set("x-forwarded-for", ip);
    return login(req, none);
  };

  it("counts and clears failed attempts per (IP, email) pair", async () => {
    await signUp("target@example.com", "right password");
    await signUp("other@example.com", "right password");
    const ip = "203.0.113.7";

    for (let i = 0; i < 4; i++) {
      expect((await attempt(ip, "target@example.com", "wrong password")).status).toBe(401);
    }

    // A success on another account from the same IP must not reset the target's count.
    expect((await attempt(ip, "other@example.com", "right password")).status).toBe(200);
    expect((await attempt(ip, " Target@Example.com ", "wrong password")).status).toBe(401);
    const blocked = await attempt(ip, "target@example.com", "right password");
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);

    // The block covers that pair only.
    expect((await attempt(ip, "other@example.com", "right password")).status).toBe(200);
    expect((await attempt("203.0.113.8", "target@example.com", "right password")).status).toBe(200);
  });

  it("clears a pair's count after that pair logs in", async () => {
    await signUp("reset@example.com", "right password");
    const ip = "203.0.113.9";

    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < 4; i++) {
        expect((await attempt(ip, "reset@example.com", "wrong password")).status).toBe(401);
      }
      expect((await attempt(ip, "reset@example.com", "right password")).status).toBe(200);
    }
  });
});

describe("session cleanup", () => {
  it("removes expired sessions when someone logs in", async () => {
    await signUp("old@example.com");
    const db = await getDb();
    await db.query("UPDATE sessions SET expires_at = now() - interval '1 day'");
    await signUp("new@example.com");
    const rows = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM sessions WHERE expires_at < now()");
    expect(rows[0].n).toBe(0);
  });
});
