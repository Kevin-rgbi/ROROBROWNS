import { assertSafePublicUrl } from "@/lib/security/url";

const lastRequestByHost = new Map<string, number>();
const USER_AGENT = "OpportunityMonitor/1.0 (+https://github.com/Kevin-rgbi/opportunity-monitor; respectful-public-source-client)";

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithPolicy(url: string, options: RequestInit = {}, retries = 2) {
  const parsed = await assertSafePublicUrl(url);
  const previous = lastRequestByHost.get(parsed.hostname) ?? 0;
  const delay = Math.max(0, 750 - (Date.now() - previous));
  if (delay) await wait(delay);

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      lastRequestByHost.set(parsed.hostname, Date.now());
      const response = await fetch(parsed, {
        ...options,
        cache: "no-store",
        redirect: "error",
        headers: { Accept: "application/json, text/html;q=0.9", "User-Agent": USER_AGENT, ...options.headers },
        signal: controller.signal,
      });
      if (!response.ok) {
        if (response.status === 429 || response.status >= 500) throw new Error(`Source returned retryable HTTP ${response.status}`);
        throw new Error(`Source returned HTTP ${response.status}`);
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < retries) await wait(400 * 2 ** attempt + Math.floor(Math.random() * 150));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Source request failed");
}

export async function fetchJson<T>(url: string) {
  const response = await fetchWithPolicy(url, { headers: { Accept: "application/json" } });
  return (await response.json()) as T;
}
