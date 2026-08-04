import type { OpportunityType, RemoteStatus } from "@/lib/domain";

const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  bull: "•",
  gt: ">",
  hellip: "…",
  ldquo: "\"",
  lsquo: "'",
  lt: "<",
  mdash: "—",
  nbsp: " ",
  ndash: "–",
  quot: "\"",
  rdquo: "\"",
  rsquo: "'",
};

const MOJIBAKE_REPLACEMENTS: Array<[string, string]> = [
  ["‚Äô", "'"],
  ["‚Äò", "'"],
  ["‚Äú", "\""],
  ["‚Äù", "\""],
  ["‚Äì", "–"],
  ["‚Äî", "—"],
  ["‚Ä¶", "…"],
  ["â€™", "'"],
  ["â€˜", "'"],
  ["â€œ", "\""],
  ["â€�", "\""],
  ["â€", "\""],
  ["â€“", "–"],
  ["â€”", "—"],
  ["â€¦", "…"],
  ["Â·", "·"],
  ["Â ", " "],
  ["Â ", " "],
  ["Â", ""],
  ["Ã©", "é"],
  ["Ã¨", "è"],
  ["Ã¡", "á"],
  ["Ã³", "ó"],
  ["Ãº", "ú"],
  ["Ã±", "ñ"],
  ["Ã¼", "ü"],
  ["Ã¶", "ö"],
  ["Ã‰", "É"],
  ["√©", "é"],
  ["√®", "è"],
  ["√°", "á"],
  ["√≥", "ó"],
  ["√∫", "ú"],
  ["√±", "ñ"],
  ["√º", "ü"],
  ["√∂", "ö"],
  ["√â", "É"],
];

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const DESCRIPTION_TAGS = new Set(["p", "br", "ul", "ol", "li", "strong", "em", "h2", "h3"]);

function decodeHtmlEntities(value: string) {
  let text = value;
  for (let i = 0; i < 2; i += 1) {
    text = text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, entity: string) => {
      if (entity.startsWith("#x")) {
        const codePoint = Number.parseInt(entity.slice(2), 16);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }
      if (entity.startsWith("#")) {
        const codePoint = Number.parseInt(entity.slice(1), 10);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }
      return HTML_ENTITIES[entity.toLowerCase()] ?? match;
    });
  }
  return text;
}

export function normalizeTextEncoding(value: string) {
  let text = decodeHtmlEntities(value);
  for (const [bad, good] of MOJIBAKE_REPLACEMENTS) text = text.replaceAll(bad, good);
  return text.normalize("NFKC");
}

function stripUnsafeBlocks(value: string) {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

function stripHtml(value: string) {
  return stripUnsafeBlocks(value).replace(/<[^>]*>/g, " ");
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;");
}

export function cleanText(value: string) {
  return stripHtml(normalizeTextEncoding(value)).replace(/\s+/g, " ").trim();
}

export function sanitizeDescription(value: string) {
  const placeholders: string[] = [];
  const placeholderPrefix = "__SAFE_OPPORTUNITY_TAG_";
  const withPlaceholders = stripUnsafeBlocks(normalizeTextEncoding(value)).replace(/<\/?([a-z0-9]+)(?:\s[^>]*)?>/gi, (match, rawTag: string) => {
    const tag = rawTag.toLowerCase();
    if (!DESCRIPTION_TAGS.has(tag)) return " ";
    const safeTag = match.startsWith("</") ? `</${tag}>` : tag === "br" ? "<br>" : `<${tag}>`;
    const token = `${placeholderPrefix}${placeholders.length}__`;
    placeholders.push(safeTag);
    return token;
  });
  const escaped = escapeHtml(withPlaceholders.replace(/<[^>]*>/g, " "));
  return placeholders.reduce((html, tag, index) => html.replaceAll(`${placeholderPrefix}${index}__`, tag), escaped).replace(/\s+/g, " ").trim();
}

export function inferRemoteStatus(text: string): RemoteStatus {
  const value = cleanText(text).toLowerCase();
  const hybridSignal = /\b(hybrid|anchor days?|office days?|designated days?|in[- ]office|in the office|attend (?:the )?office|commut(?:e|ing)|[1-5]\s+days?\s+(?:a|per)\s+week\s+(?:in|at) (?:the )?office)\b/.test(value);
  const onsiteSignal = /\b(on[- ]?site|onsite|in[- ]person|office[- ]based|work from (?:our|the) office|must be located in|based in (?:new york|san francisco|london|warsaw|krakow|boston|seattle))\b/.test(value);
  const remoteSignal = /\b(remote|virtual|online program|work from home|distributed|anywhere in (?:the )?u\.?s\.?|fully remote|remote[- ]first)\b/.test(value);
  if (hybridSignal) return "Hybrid";
  if (remoteSignal && !onsiteSignal) return "Remote";
  if (onsiteSignal) return "On-site";
  return "Unspecified";
}

export function inferOpportunityType(titleOrText: string, description = ""): OpportunityType {
  const title = cleanText(titleOrText).toLowerCase();
  const body = cleanText(description).toLowerCase();
  const value = `${title} ${body}`;
  if (/\bintern(ship)?s?\b/.test(title)) return "Internship";
  if (/\bextern(ship)?s?\b/.test(title)) return "Externship";
  if (/\bco-?ops?\b/.test(title)) return "Co-op";
  if (/\bapprentice(ship)?s?\b/.test(title)) return "Apprenticeship";
  if (/\bfellow(ship)?s?\b/.test(title)) return "Fellowship";
  if (/\b(student researcher|research assistant|researcher)\b/.test(title)) return "Research";
  if (/\b(scholarship|student grant|travel grant|tuition award)\b/.test(title)) return "Scholarship";
  if (/\b(competition|challenge|prize)\b/.test(title)) return "Competition";
  if (/\b(conference|summit|symposium)\b/.test(title)) return "Conference";
  if (/\baccelerator\b/.test(title)) return "Accelerator";
  if (/\bhackathon\b/.test(title)) return "Hackathon";
  if (/\b(early career|emerging talent|new grad(uate)?)\b/.test(title)) return "Early Career";
  if (/\b(university program|undergraduate program|campus program|student program|program application|academy)\b/.test(title)) return "University Program";
  if (/\bintern(ship)?s?\b/.test(value)) return "Internship";
  if (/\bextern(ship)?s?\b/.test(value)) return "Externship";
  if (/\bco-?ops?\b/.test(value)) return "Co-op";
  if (/\bapprentice(ship)?s?\b/.test(value)) return "Apprenticeship";
  if (/\bfellow(ship)?s?\b/.test(value)) return "Fellowship";
  if (/\b(research|student researcher)\b/.test(value)) return "Research";
  if (/\b(early career|emerging talent|new grad(uate)?)\b/.test(value)) return "Early Career";
  if (/\b(university program|undergraduate program|campus program|student program|program application|academy)\b/.test(value)) return "University Program";
  return "Other";
}

export function parseGpa(text: string) {
  const normalized = cleanText(text);
  const match = normalized.match(/(?:minimum|min\.?|at least|required)?\s*(?:cumulative\s*)?gpa\s*(?:of|:|>=?|at least)?\s*([0-4](?:\.\d{1,2})?)(?:\s*\/\s*4(?:\.0)?)?/i)
    ?? normalized.match(/([0-4](?:\.\d{1,2})?)(?:\s*\/\s*4(?:\.0)?)?\s*(?:minimum\s*)?(?:cumulative\s*)?gpa/i);
  if (!match) return null;
  const value = Number(match[1]);
  return value <= 4.5 ? value : null;
}

export function parseGraduationYear(text: string) {
  const years = splitSentences(cleanText(text))
    .filter((sentence) => /\b(class of|graduat(?:e|es|ed|ing|ion)|expected grad|degree completion|completion date)\b/i.test(sentence))
    .flatMap((sentence) => [...sentence.matchAll(/\b(20(?:2[6-9]|3[0-5]))\b/g)].map((match) => match[1]));
  if (!years.length) return null;
  return [...new Set(years)].join(", ");
}

export function parseEligibility(text: string) {
  const value = cleanText(text).toLowerCase();
  const upperclassOnly = /\b(juniors? (?:and|or) seniors? only|must be (?:a )?(?:junior|senior)|current (?:junior|senior)s? only)\b/.test(value);
  const allUndergrads = /\b(undergraduate students?|all class years|any class year|first[- ]years? through seniors?)\b/.test(value);
  return {
    freshmanEligible: !upperclassOnly && (allUndergrads || /\b(freshm[ae]n|first[- ]years?)\b/.test(value)),
    sophomoreEligible: !upperclassOnly && (allUndergrads || /\b(sophomores?|second[- ]years?)\b/.test(value)),
  };
}

export function parseSemester(text: string) {
  const value = cleanText(text);
  const match = value.match(/\b(fall|winter|spring|summer)\s+(20(?:2[6-9]|3[0-5]))\b/i)
    ?? value.match(/\b(20(?:2[6-9]|3[0-5]))\s+(fall|winter|spring|summer)\b/i);
  if (!match) return null;
  const term = Number(match[1]) ? match[2] : match[1];
  const year = Number(match[1]) ? match[1] : match[2];
  return `${term[0].toUpperCase()}${term.slice(1).toLowerCase()} ${year}`;
}

export function parseDeadline(text: string, now = new Date()) {
  const value = cleanText(text);
  const datePattern = String.raw`([A-Z][a-z]{2,8}\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+20\d{2})?|\d{1,2}[/-]\d{1,2}[/-](?:20)?\d{2}|20\d{2}-\d{1,2}-\d{1,2})`;
  const match = value.match(new RegExp(String.raw`(?:deadline(?: to apply)?|apply by|applications? close(?:s)?|closes|submit by|due by|last day to apply|apply no later than)\s*(?:is|:|-)?\s*${datePattern}`, "i"));
  if (!match) return null;
  const date = parseDateValue(match[1], now);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getFullYear() < 2020 || date.getFullYear() > 2035) return null;
  return date;
}

export function inferPaid(text: string): boolean | null {
  const value = cleanText(text);
  if (/\b(unpaid|volunteer)\b/i.test(value)) return false;
  if (/\b(paid|salary|hourly|compensation|stipend|wage|rate)\b/i.test(value)) return true;
  return null;
}

export function parseRequiredMajor(text: string) {
  const value = cleanText(text);
  const match = value.match(/\b(?:major(?:ing)? in|degree in|pursuing (?:a )?(?:bachelor'?s|master'?s|degree) in|studying)\s+([^.;]{2,180})/i)
    ?? value.match(/\b((?:computer science|software engineering|data science|mechanical engineering|electrical engineering|biomedical engineering|engineering|mathematics|statistics|business|biology|chemistry)(?:\s*(?:,|or|and)\s*(?:computer science|software engineering|data science|mechanical engineering|electrical engineering|biomedical engineering|engineering|mathematics|statistics|business|biology|chemistry))*\s*(?:majors?|degrees?|students?)?)\b/i)
    ?? value.match(/\b(computer science|software engineering|data science|mechanical engineering|electrical engineering|biomedical engineering|engineering|mathematics|statistics|business|biology|chemistry|related technical field)s?\b/i);
  if (!match) return null;
  return cleanText(match[1]).replace(/\s+(?:required|preferred|or related field).*$/i, " or related field").slice(0, 500);
}

export function extractEligibilitySummary(text: string) {
  const snippets = splitSentences(cleanText(text))
    .filter((sentence) => /\b(requirements?|qualifications?|eligib(?:le|ility)|must|currently|enrolled|enrollment|undergraduate|graduate|student|freshm[ae]n|sophomore|junior|senior|class of|graduat(?:e|es|ed|ing|ion)|degree|major|gpa|authorized|authorization|visa|sponsor|citizen|permanent resident|veteran|military|law student|jd\b|ph\.?d|doctoral|master'?s|mba|medical student|md\b|work location|based in|hybrid|on[- ]?site|polish university|united kingdom|uk only)\b/i.test(sentence))
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 12 && sentence.length <= 320);
  const unique = [...new Set(snippets)].slice(0, 8);
  return unique.length ? unique.join(" ") : null;
}

function splitSentences(text: string) {
  return text
    .replace(/[•·]/g, ". ")
    .split(/(?<=[.!?])\s+|\s+-\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function parseDateValue(value: string, now: Date) {
  const normalized = value.replace(/(\d)(st|nd|rd|th)/gi, "$1").replace(/,/g, "").trim();
  const isoMatch = normalized.match(/^(20\d{2})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) return new Date(Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3])));

  const slashMatch = normalized.match(/^(\d{1,2})[/-](\d{1,2})[/-]((?:20)?\d{2})$/);
  if (slashMatch) {
    const year = slashMatch[3].length === 2 ? Number(`20${slashMatch[3]}`) : Number(slashMatch[3]);
    return new Date(Date.UTC(year, Number(slashMatch[1]) - 1, Number(slashMatch[2])));
  }

  const monthMatch = normalized.match(/^([A-Z][a-z]{2,8})\.?\s+(\d{1,2})(?:\s+(20\d{2}))?$/i);
  if (monthMatch) {
    const month = MONTHS[monthMatch[1].replace(/\.$/, "").toLowerCase()];
    if (month === undefined) return new Date(Number.NaN);
    const year = monthMatch[3] ? Number(monthMatch[3]) : now.getUTCFullYear();
    const date = new Date(Date.UTC(year, month, Number(monthMatch[2])));
    if (!monthMatch[3] && date < new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))) {
      date.setUTCFullYear(now.getUTCFullYear() + 1);
    }
    return date;
  }

  return new Date(Number.NaN);
}
