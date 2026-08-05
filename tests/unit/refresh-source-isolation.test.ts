import { describe, expect, it } from "vitest";
import { runSourceTasksIsolated } from "@/lib/refresh/source-result";

describe("refresh source isolation", () => {
  it("completes healthy sources after another source fails", async () => {
    const completed: string[] = [];
    const results = await runSourceTasksIsolated([
      { name: "Broken source", run: async () => { throw new Error("blocked"); } },
      { name: "Healthy source", run: async () => { completed.push("Healthy source"); return 2; } },
    ]);
    expect(completed).toContain("Healthy source");
    expect(results).toEqual([
      expect.objectContaining({ name: "Broken source", status: "failed" }),
      expect.objectContaining({ name: "Healthy source", status: "completed", value: 2 }),
    ]);
  });
});
