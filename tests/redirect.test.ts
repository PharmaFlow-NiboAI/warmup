import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/current-user";

describe("redirect after login", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/lists")).toBe("/lists");
    expect(safeNext("/lists/abc?x=1")).toBe("/lists/abc?x=1");
  });

  it("falls back to /lists for anything that could leave the site", () => {
    for (const next of [undefined, "", "//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://evil.com", "javascript:alert(1)"]) {
      expect(safeNext(next)).toBe("/lists");
    }
  });

  it("only sends people to list pages", () => {
    expect(safeNext("/signup")).toBe("/lists");
    expect(safeNext("/api/auth/me")).toBe("/lists");
  });

  it("returns something a browser resolves to this site, even for tricky paths", () => {
    const site = "https://warmup-fawn.vercel.app";
    for (const next of ["/.//evil.com", "/..//evil.com", "/lists/..//evil.com", "/./\\evil.com", "/lists/%2F%2Fevil.com", "/lists//evil.com"]) {
      expect(new URL(safeNext(next), site).origin).toBe(site);
    }
  });
});
