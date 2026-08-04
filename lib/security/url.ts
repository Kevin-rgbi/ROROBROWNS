import { isIP } from "node:net";
import { promises as dns } from "node:dns";

function isPrivateIp(address: string) {
  const lower = address.toLowerCase();
  if (lower === "::1" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80:")) return true;
  if (lower.startsWith("::ffff:")) return isPrivateIp(lower.slice(7));
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || octets.some(Number.isNaN)) return false;
  const [a, b] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

export function parsePublicUrl(value: string) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP and HTTPS URLs are allowed");
  if (url.username || url.password) throw new Error("Source URLs cannot contain credentials");
  if (url.port && !["80", "443"].includes(url.port)) throw new Error("Non-standard source URL ports are not allowed");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "0.0.0.0") {
    throw new Error("Private network source URLs are not allowed");
  }
  if (isIP(host) && isPrivateIp(host)) throw new Error("Private network source URLs are not allowed");
  return url;
}

export async function assertSafePublicUrl(value: string) {
  const url = parsePublicUrl(value);
  if (!isIP(url.hostname)) {
    const records = await dns.lookup(url.hostname, { all: true });
    if (!records.length || records.some((record) => isPrivateIp(record.address))) {
      throw new Error("Source hostname resolves to a private network");
    }
  }
  return url;
}
