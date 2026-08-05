import type { OpportunityInput } from "@/lib/domain";
import { cleanText } from "@/lib/normalization/parsers";

export type DiscoveryKeywordGroup = "software" | "ai-data" | "biomedical" | "programs";

const COMMON_OPPORTUNITY_KEYWORDS = [
  "intern",
  "internship",
  "externship",
  "fellowship",
  "undergraduate",
  "undergrad",
  "student researcher",
  "student intern",
  "early career",
  "early talent",
  "early identification",
  "emerging talent",
  "university program",
  "apprenticeship",
  "co-op",
  "freshman",
  "sophomore",
  "underclassman",
  "rising sophomore",
  "rising junior",
  "applications open",
  "expression of interest",
  "request for applications",
  "call for applications",
  "innovation fellowship",
  "clinical innovation",
  "biomedical entrepreneurship",
  "accelerator",
  "incubator",
  "venture studio",
  "founder program",
  "scholarship",
  "grant",
  "travel award",
  "pitch competition",
  "innovation challenge",
  "hackathon",
  "demo day",
  "leadership program",
  "student ambassador",
  "selective cohort",
] as const;

export const DISCOVERY_KEYWORD_GROUPS = {
  software: {
    opportunityKeywords: ["software intern", "engineering intern", "student developer"],
    subjectKeywords: [
      "software engineering",
      "software developer",
      "backend",
      "back-end",
      "full-stack",
      "full stack",
      "frontend",
      "front-end",
      "mobile",
      "ios",
      "platform engineering",
      "cloud engineering",
      "data engineering",
      "scientific software",
      "research software",
      "research engineer",
      "developer tools",
      "open source",
    ],
  },
  "ai-data": {
    opportunityKeywords: ["research intern", "data science intern", "machine learning intern", "student researcher"],
    subjectKeywords: [
      "artificial intelligence",
      "machine learning",
      "applied ai",
      "data science",
      "computer vision",
      "natural language processing",
      "nlp",
      "large language model",
      "llm",
      "mlops",
      "responsible ai",
      "geospatial",
      "civic technology",
      "data visualization",
      "statistical modeling",
    ],
  },
  biomedical: {
    opportunityKeywords: ["research intern", "research assistant", "summer research", "research program"],
    subjectKeywords: [
      "bioinformatics",
      "computational biology",
      "computational genomics",
      "computational oncology",
      "biomedical informatics",
      "clinical informatics",
      "medical ai",
      "medical imaging",
      "precision medicine",
      "clinical nlp",
      "scientific computing",
      "drug discovery",
      "cheminformatics",
      "computational chemistry",
      "cancer genomics",
      "health data",
      "biostatistics",
    ],
  },
  programs: {
    opportunityKeywords: [
      "research experiences for undergraduates",
      "reu",
      "research assistantship",
      "scholarship",
      "travel grant",
      "student grant",
      "poster competition",
      "student research competition",
      "hackathon",
      "conference",
      "accelerator",
      "challenge",
      "academy",
      "program application",
      "student program",
      "mission program",
      "founder program",
      "incubator",
      "venture studio",
      "innovation fellowship",
      "clinical innovation program",
      "biomedical entrepreneurship",
      "grant application",
      "travel award",
      "pitch competition",
      "innovation challenge",
      "demo day",
      "leadership program",
      "student ambassador",
      "selective cohort",
    ],
    subjectKeywords: [
      "computer science",
      "software",
      "data science",
      "machine learning",
      "artificial intelligence",
      "technology",
      "engineering",
      "stem",
      "research",
      "biomedical",
      "biotechnology",
      "aerospace",
      "space science",
      "conference",
      "poster",
      "healthcare innovation",
      "entrepreneurship",
      "startup",
      "founder",
      "leadership",
    ],
  },
} as const satisfies Record<DiscoveryKeywordGroup, { opportunityKeywords: readonly string[]; subjectKeywords: readonly string[] }>;

function unique(values: readonly string[]) {
  return [...new Set(values)];
}

export function keywordsForGroups(groups: readonly DiscoveryKeywordGroup[]) {
  return {
    opportunityKeywords: unique([
      ...COMMON_OPPORTUNITY_KEYWORDS,
      ...groups.flatMap((group) => DISCOVERY_KEYWORD_GROUPS[group].opportunityKeywords),
    ]),
    subjectKeywords: unique(groups.flatMap((group) => DISCOVERY_KEYWORD_GROUPS[group].subjectKeywords)),
  };
}

const defaults = keywordsForGroups(["software", "ai-data", "biomedical", "programs"]);

export const DEFAULT_OPPORTUNITY_KEYWORDS = defaults.opportunityKeywords;
export const DEFAULT_SUBJECT_KEYWORDS = unique([
  ...defaults.subjectKeywords,
  "product management",
  "health technology",
  "healthcare technology",
  "clinical research",
  "agentic systems",
  "forward deployed",
  "fintech",
  "defense technology",
  "mechanical engineering",
  "biomedical engineering",
  "aeronautics",
  "astronautics",
  "space exploration",
  "space systems",
  "spacecraft",
  "satellite",
  "planetary science",
  "mission design",
  "robotics",
  "nasa",
  "l'space",
  "lspace",
  "public-interest technology",
  "startup",
]);

const BIOMEDICAL_TERMS = [
  "biomedical",
  "biology",
  "cancer",
  "oncology",
  "clinical",
  "genomic",
  "genetic",
  "medicine",
  "drug discovery",
  "patient",
];

const COMPUTING_TERMS = [
  "software",
  "comput",
  "data",
  "machine learning",
  "artificial intelligence",
  " ai ",
  "model",
  "algorithm",
  "python",
  "statistic",
  "informatics",
  "simulation",
  "visualization",
  "image processing",
];

export function hasBiomedicalComputingSignal(value: string) {
  const text = ` ${cleanText(value).toLowerCase()} `;
  return BIOMEDICAL_TERMS.some((term) => text.includes(term)) && COMPUTING_TERMS.some((term) => text.includes(term));
}

function containsKeyword(text: string, keyword: string) {
  const term = cleanText(keyword).toLowerCase();
  if (!term) return false;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(text);
}

export function matchesKeywords(
  input: OpportunityInput,
  opportunityKeywords = DEFAULT_OPPORTUNITY_KEYWORDS,
  subjectKeywords = DEFAULT_SUBJECT_KEYWORDS,
) {
  const title = cleanText(input.position).toLowerCase();
  const body = cleanText(input.description).toLowerCase();
  const text = `${title} ${body}`;
  const titleOpportunity = opportunityKeywords.some((keyword) => containsKeyword(title, keyword));
  const professionalTitle = /\b(?:director|manager|senior|staff|principal|lead|head|vice president|research engineer|research scientist)\b/.test(title);
  if (!titleOpportunity && professionalTitle) return false;
  const explicitUndergraduateContext = /\b(?:undergraduate|undergrad|freshm[ae]n|sophomore|underclassm[ae]n|college students?|currently enrolled)\b.{0,80}\b(?:intern(?:ship)?|research|program|scholarship|fellowship|grant|competition|challenge)\b|\b(?:intern(?:ship)?|research|program|scholarship|fellowship|grant|competition|challenge)\b.{0,80}\b(?:undergraduate|undergrad|freshm[ae]n|sophomore|underclassm[ae]n|college students?|currently enrolled)\b/.test(body);
  const bodyOpportunity = ["custom-html", "custom-json"].includes(input.sourceType)
    && explicitUndergraduateContext
    && opportunityKeywords.some((keyword) => containsKeyword(body, keyword));
  return (titleOpportunity || bodyOpportunity) && subjectKeywords.some((keyword) => containsKeyword(text, keyword));
}

export function matchesDiscoveryGroups(input: OpportunityInput, groups: readonly DiscoveryKeywordGroup[]) {
  const keywords = keywordsForGroups(groups);
  if (!matchesKeywords(input, keywords.opportunityKeywords, keywords.subjectKeywords)) return false;
  if (groups.length === 1 && groups[0] === "biomedical") {
    return hasBiomedicalComputingSignal(`${input.position} ${input.description}`);
  }
  return true;
}
