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
});
