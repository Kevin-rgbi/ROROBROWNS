import { scryptSync, timingSafeEqual } from "node:crypto";

export function verifyAdminPassword(password: string, encodedHash: string | undefined) {
  if (!encodedHash || password.length < 16) return false;
  const [algorithm, salt, expectedHex] = encodedHash.split(":");
  if (algorithm !== "scrypt" || !salt || !expectedHex || !/^[a-f0-9]+$/i.test(expectedHex) || expectedHex.length % 2 !== 0) return false;
  try {
    const expected = Buffer.from(expectedHex, "hex");
    const candidate = scryptSync(password, salt, expected.length);
    return expected.length > 0 && timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}
