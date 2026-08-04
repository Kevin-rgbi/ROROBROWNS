import { scryptSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyAdminPassword } from "@/lib/auth/password";

describe("administrator password verification", () => {
  const password = "correct-horse-battery-staple";
  const salt = "fixed-test-salt";
  const encoded = `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;

  it("accepts the matching password", () => {
    expect(verifyAdminPassword(password, encoded)).toBe(true);
  });

  it("rejects wrong, short, and malformed credentials", () => {
    expect(verifyAdminPassword("this-is-the-wrong-password", encoded)).toBe(false);
    expect(verifyAdminPassword("too-short", encoded)).toBe(false);
    expect(verifyAdminPassword(password, "not-a-valid-hash")).toBe(false);
  });
});
