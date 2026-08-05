import type { SourceKind, SourceType } from "@/lib/domain";
import { getDb } from "@/lib/db";
import { refreshSourceResults } from "@/lib/db/schema";

const fallbackKind: Record<SourceType, SourceKind> = {
  greenhouse: "greenhouse",
  lever: "lever",
  ashby: "ashby",
  "custom-json": "custom_json",
  "custom-html": "custom_html",
};

export function resolvedSourceKind(source: { sourceKind?: SourceKind | null; sourceType: SourceType }) {
  return source.sourceKind ?? fallbackKind[source.sourceType];
}

export async function recordRefreshSourceResult(
  database: ReturnType<typeof getDb>,
  input: typeof refreshSourceResults.$inferInsert,
) {
  await database.insert(refreshSourceResults).values(input);
}

export async function runSourceTasksIsolated<T>(tasks: Array<{ name: string; run: () => Promise<T> }>) {
  return Promise.all(tasks.map(async (task) => {
    try {
      return { name: task.name, status: "completed" as const, value: await task.run() };
    } catch (error) {
      return { name: task.name, status: "failed" as const, error: error instanceof Error ? error.message : "Unknown source error" };
    }
  }));
}
