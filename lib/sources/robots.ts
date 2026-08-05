type RobotsRule = { path: string; allow: boolean };

function selectedRules(value: string, userAgent: string) {
  const groups: Array<{ agents: string[]; rules: RobotsRule[] }> = [];
  let group: { agents: string[]; rules: RobotsRule[] } | null = null;
  for (const rawLine of value.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const key = line.slice(0, separator).trim().toLowerCase();
    const field = line.slice(separator + 1).trim();
    if (key === "user-agent") {
      if (!group || group.rules.length) {
        group = { agents: [], rules: [] };
        groups.push(group);
      }
      group.agents.push(field.toLowerCase());
    } else if ((key === "allow" || key === "disallow") && group && field) {
      group.rules.push({ path: field, allow: key === "allow" });
    }
  }
  const agent = userAgent.toLowerCase();
  const exact = groups.filter((candidate) => candidate.agents.some((value) => agent.includes(value) && value !== "*"));
  const applicable = exact.length ? exact : groups.filter((candidate) => candidate.agents.includes("*"));
  return applicable.flatMap((candidate) => candidate.rules);
}

export function isRobotsAllowed(value: string, path: string, userAgent = "OpportunityMonitor") {
  const matches = selectedRules(value, userAgent)
    .filter((rule) => path.startsWith(rule.path.replace(/\*.*$/, "")))
    .sort((left, right) => right.path.length - left.path.length || Number(right.allow) - Number(left.allow));
  return matches[0]?.allow ?? true;
}

const robotsCache = new Map<string, { value: string | null; expiresAt: number }>();

export async function isUrlAllowedByRobots(
  target: string,
  fetcher: typeof fetch = fetch,
  now = Date.now(),
) {
  const url = new URL(target);
  const origin = url.origin;
  let cached = robotsCache.get(origin);
  if (!cached || cached.expiresAt <= now) {
    try {
      const response = fetcher === fetch
        ? await fetchWithPolicy(`${origin}/robots.txt`, { headers: { "User-Agent": "OpportunityMonitor/1.0", Accept: "text/plain" } }, 0)
        : await fetcher(`${origin}/robots.txt`, { headers: { "User-Agent": "OpportunityMonitor/1.0" } });
      cached = { value: response.ok ? await response.text() : null, expiresAt: now + 6 * 60 * 60 * 1_000 };
    } catch {
      cached = { value: null, expiresAt: now + 60 * 60 * 1_000 };
    }
    robotsCache.set(origin, cached);
  }
  return cached.value === null ? true : isRobotsAllowed(cached.value, `${url.pathname}${url.search}`);
}
import { fetchWithPolicy } from "@/lib/sources/fetch";
