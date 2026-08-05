import { createHash } from "node:crypto";
import type { OpportunityCategory } from "@/lib/domain";

export type ProgramIdentityInput = {
  company: string;
  position: string;
  category?: OpportunityCategory | null;
  location?: string | null;
  cohortYear?: number | null;
};

function normalize(value: string | null | undefined) {
  return (value ?? "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function normalizedProgramTitle(value: string) {
  return normalize(value)
    .replace(/^(?:apply|application|register|expression of interest)\s+/, "")
    .replace(/\b20\d{2}\b/g, "")
    .replace(/\b(?:cohort|applications?|apply now|overview|official)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hash(parts: string[]) {
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

export function createProgramFamilyKey(input: ProgramIdentityInput) {
  return `program-family:v1:${hash([
    normalize(input.company),
    normalizedProgramTitle(input.position),
    normalize(input.category),
    normalize(input.location),
  ])}`;
}

export function createProgramIdentityKey(input: ProgramIdentityInput) {
  return `program:v1:${hash([
    createProgramFamilyKey(input),
    input.cohortYear ? String(input.cohortYear) : "unknown-cycle",
  ])}`;
}
