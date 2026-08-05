import { cleanText } from "@/lib/normalization/parsers";
import { LSPACE_FALL_2026_CLOSES_AT } from "@/lib/opportunity-cycles";

type ActivityInput = {
  position: string;
  description: string;
  eligibility?: string | null;
  deadline?: Date | null;
  applicationDeadline?: Date | null;
  programApplicationState?: string | null;
};

const CLOSED_SIGNAL = /\b(?:applications?|application window|submissions?|registration)\b[^.!?]{0,100}\b(?:are|is|has been)?\s*(?:now\s+)?closed\b|\b(?:are|is|has been)\s+now\s+closed\b|\bno longer accepting\b|\bposition has been filled\b|\bjob is no longer available\b/i;
const LSPACE_FALL_2026_APPLICATION = /\bl['’]?space program application\s*-\s*fall 2026\b/i;

function dateKeyInNewYork(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function deadlineDateKey(deadline: Date) {
  return [
    deadline.getUTCFullYear(),
    String(deadline.getUTCMonth() + 1).padStart(2, "0"),
    String(deadline.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

export function hasClosedOpportunitySignal(input: Pick<ActivityInput, "position" | "description" | "eligibility">) {
  return CLOSED_SIGNAL.test(cleanText(`${input.position}. ${input.description} ${input.eligibility ?? ""}`));
}

export function isOpportunityCurrentlyActive(input: ActivityInput, now = new Date()) {
  if (input.programApplicationState === "closed") return false;
  if (hasClosedOpportunitySignal(input)) return false;
  if (LSPACE_FALL_2026_APPLICATION.test(cleanText(input.position)) && now > new Date(LSPACE_FALL_2026_CLOSES_AT)) return false;
  const deadline = input.applicationDeadline ?? input.deadline;
  if (deadline && deadlineDateKey(deadline) < dateKeyInNewYork(now)) return false;
  return true;
}
