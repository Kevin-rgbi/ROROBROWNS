import { describe, expect, it } from "vitest";
import { isCronAuthorized } from "@/lib/security/cron";

describe("cron authorization", () => {
  it("accepts an exact bearer secret", () => expect(isCronAuthorized("Bearer secret-value", "secret-value")).toBe(true));
  it("rejects missing, malformed, and incorrect credentials", () => {
    expect(isCronAuthorized(null, "secret-value")).toBe(false);
    expect(isCronAuthorized("secret-value", "secret-value")).toBe(false);
    expect(isCronAuthorized("Bearer wrong", "secret-value")).toBe(false);
  });
});
