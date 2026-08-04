import { describe, expect, it } from "vitest";
import { notificationSettingsSchema, opportunityQuerySchema } from "@/lib/validation/schemas";

describe("100-point score validation", () => {
  it("accepts the new default notification threshold", () => {
    expect(notificationSettingsSchema.safeParse({
      emailEnabled: false,
      discordEnabled: false,
      highMatchThreshold: 85,
      deadlineDays: 14,
      sourceFailureThreshold: 3,
    }).success).toBe(true);
  });

  it("accepts opportunity filters through 100 but rejects values above the scale", () => {
    expect(opportunityQuerySchema.safeParse({ minScore: "100" }).success).toBe(true);
    expect(opportunityQuerySchema.safeParse({ minScore: "101" }).success).toBe(false);
  });
});
