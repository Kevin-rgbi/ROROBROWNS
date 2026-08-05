import type { SourceKind, SourceType } from "@/lib/domain";
import { getDb } from "@/lib/db";
import { sources } from "@/lib/db/schema";

export type CuratedSourceCategory = "government" | "research" | "biomedical" | "industry" | "early-career" | "funding";
export type DiscoveryKeywordGroup = "software" | "ai-data" | "biomedical" | "programs";

export type CuratedSourceDefinition = {
  name: string;
  company: string;
  sourceType: SourceType;
  sourceKind?: SourceKind;
  organization?: string;
  sourceUrl: string;
  boardToken?: string;
  priority: number;
  category: CuratedSourceCategory;
  locationScope: readonly string[];
  keywordGroups: readonly DiscoveryKeywordGroup[];
  detailPageLimit?: number;
  allowedDomains?: readonly string[];
  includePatterns?: readonly string[];
  excludePatterns?: readonly string[];
  crawlDepth?: number;
  refreshIntervalHours?: number;
  parser?: string;
  keywordHints?: readonly string[];
  metadata?: Record<string, unknown>;
  enabledByDefault: boolean;
};

const BASE_CURATED_SOURCES = [
  {
    name: "NSF Research Experiences for Undergraduates",
    company: "National Science Foundation",
    sourceType: "custom-html",
    sourceUrl: "https://www.nsf.gov/funding/initiatives/reu",
    priority: 96,
    category: "government",
    locationScope: ["United States"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 8,
    enabledByDefault: true,
  },
  {
    name: "NASA Internships",
    company: "NASA",
    sourceType: "custom-html",
    sourceUrl: "https://www.nasa.gov/learning-resources/internship-programs/",
    priority: 98,
    category: "government",
    locationScope: ["United States"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 8,
    enabledByDefault: true,
  },
  {
    name: "NASA Pathways",
    company: "NASA",
    sourceType: "custom-html",
    sourceUrl: "https://www.nasa.gov/careers/pathways/",
    priority: 96,
    category: "government",
    locationScope: ["United States"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "JPL Student Programs",
    company: "NASA Jet Propulsion Laboratory",
    sourceType: "custom-html",
    sourceUrl: "https://www.jpl.nasa.gov/edu/internships/apply/",
    priority: 97,
    category: "government",
    locationScope: ["California", "United States"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 8,
    enabledByDefault: false,
  },
  {
    name: "NIH Summer Internship Program",
    company: "National Institutes of Health",
    sourceType: "custom-html",
    sourceUrl: "https://www.training.nih.gov/research-training/pb/sip/",
    priority: 97,
    category: "government",
    locationScope: ["United States"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 8,
    enabledByDefault: true,
  },
  {
    name: "NCI Student Training",
    company: "National Cancer Institute",
    sourceType: "custom-html",
    sourceUrl: "https://www.cancer.gov/grants-training/training/at-nci/students",
    priority: 96,
    category: "government",
    locationScope: ["Maryland", "United States"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 8,
    enabledByDefault: false,
  },
  {
    name: "DOE Science Undergraduate Laboratory Internships",
    company: "U.S. Department of Energy",
    sourceType: "custom-html",
    sourceUrl: "https://science.osti.gov/wdts/suli",
    priority: 96,
    category: "government",
    locationScope: ["United States"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "ORISE Undergraduate Opportunities",
    company: "Oak Ridge Institute for Science and Education",
    sourceType: "custom-html",
    sourceUrl: "https://orise.orau.gov/internships-fellowships/undergraduates.html",
    priority: 94,
    category: "government",
    locationScope: ["United States"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    detailPageLimit: 10,
    enabledByDefault: true,
  },
  {
    name: "NSA Student Programs",
    company: "National Security Agency",
    sourceType: "custom-html",
    sourceUrl: "https://www.nsa.gov/Careers/Student-Programs/",
    priority: 91,
    category: "government",
    locationScope: ["United States"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 6,
    enabledByDefault: false,
  },
  {
    name: "USAJobs Early Careers",
    company: "U.S. Federal Government",
    sourceType: "custom-html",
    sourceUrl: "https://help.usajobs.gov/early-careers",
    priority: 90,
    category: "government",
    locationScope: ["United States", "Remote"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 8,
    enabledByDefault: true,
  },
  {
    name: "CUNY Undergraduate Research Opportunities",
    company: "City University of New York",
    sourceType: "custom-html",
    sourceUrl: "https://www.cuny.edu/financial-aid/scholarships/prestigious-scholarships/undergraduate-research-opportunities/",
    priority: 95,
    category: "research",
    locationScope: ["New York City"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 10,
    enabledByDefault: true,
  },
  {
    name: "City Tech Undergraduate Research",
    company: "New York City College of Technology",
    sourceType: "custom-html",
    sourceUrl: "https://www.citytech.cuny.edu/research/undergradute-research.aspx",
    priority: 95,
    category: "research",
    locationScope: ["New York City"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    detailPageLimit: 8,
    enabledByDefault: true,
  },
  {
    name: "Queens College Undergraduate Research",
    company: "Queens College",
    sourceType: "custom-html",
    sourceUrl: "https://www.qc.cuny.edu/academics/ougr/",
    priority: 93,
    category: "research",
    locationScope: ["New York City"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    detailPageLimit: 8,
    enabledByDefault: true,
  },
  {
    name: "BMCC Student Research Opportunities",
    company: "Borough of Manhattan Community College",
    sourceType: "custom-html",
    sourceUrl: "https://www.bmcc.cuny.edu/academics/faculty-affairs/research-and-scholarly-inquiry/student-research-opportunities/",
    priority: 92,
    category: "research",
    locationScope: ["New York City"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 8,
    enabledByDefault: true,
  },
  {
    name: "MSK Student Programs",
    company: "Memorial Sloan Kettering Cancer Center",
    sourceType: "custom-html",
    sourceUrl: "https://www.mskcc.org/education-training/high-school-college",
    priority: 99,
    category: "biomedical",
    locationScope: ["New York City"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 10,
    enabledByDefault: false,
  },
  {
    name: "Cold Spring Harbor Undergraduate Research Program",
    company: "Cold Spring Harbor Laboratory",
    sourceType: "custom-html",
    sourceUrl: "https://www.cshl.edu/education/undergraduate-research-program/",
    priority: 98,
    category: "biomedical",
    locationScope: ["Long Island", "New York"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "Rockefeller SURF",
    company: "The Rockefeller University",
    sourceType: "custom-html",
    sourceUrl: "https://www.rockefeller.edu/education-and-training/surf/application-information/",
    priority: 98,
    category: "biomedical",
    locationScope: ["New York City"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "Weill Cornell Undergraduate Summer Research",
    company: "Weill Cornell Medicine",
    sourceType: "custom-html",
    sourceUrl: "https://gradschool.weill.cornell.edu/academics/undergraduate-summer-research-programs",
    priority: 97,
    category: "biomedical",
    locationScope: ["New York City"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 8,
    enabledByDefault: true,
  },
  {
    name: "Broad Summer Research Program",
    company: "Broad Institute of MIT and Harvard",
    sourceType: "custom-html",
    sourceUrl: "https://www.broadinstitute.org/bsrp/broad-summer-research-program-bsrp",
    priority: 96,
    category: "biomedical",
    locationScope: ["Cambridge", "Massachusetts"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "Fred Hutch Pathways Undergraduate Researchers",
    company: "Fred Hutchinson Cancer Center",
    sourceType: "custom-html",
    sourceUrl: "https://www.fredhutch.org/en/education-training/undergraduate-students/pathways-undergraduate-researchers.html",
    priority: 95,
    category: "biomedical",
    locationScope: ["Seattle", "Washington"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "Fred Hutch Summer Undergraduate Research",
    company: "Fred Hutchinson Cancer Center",
    sourceType: "custom-html",
    sourceUrl: "https://www.fredhutch.org/en/education-training/undergraduate-students/summer-undergraduate-research-program.html",
    priority: 94,
    category: "biomedical",
    locationScope: ["Seattle", "Washington"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "MD Anderson UPWARDS Summer Program",
    company: "MD Anderson Cancer Center",
    sourceType: "custom-html",
    sourceUrl: "https://www.mdanderson.org/education-training/research-training/early-career-pathway-programs/summer-research-programs/programs/upwards-summer-program.html",
    priority: 92,
    category: "biomedical",
    locationScope: ["Houston", "Texas"],
    keywordGroups: ["biomedical", "programs"],
    detailPageLimit: 5,
    enabledByDefault: false,
  },
  {
    name: "St Jude Undergraduate Opportunities",
    company: "St. Jude Children's Research Hospital",
    sourceType: "custom-html",
    sourceUrl: "https://www.stjude.org/education-training/research-training/undergraduate.html",
    priority: 93,
    category: "biomedical",
    locationScope: ["Memphis", "Tennessee"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    detailPageLimit: 8,
    enabledByDefault: false,
  },
  {
    name: "Recursion Greenhouse",
    company: "Recursion",
    sourceType: "greenhouse",
    sourceUrl: "https://job-boards.greenhouse.io/recursionpharmaceuticals",
    boardToken: "recursionpharmaceuticals",
    priority: 92,
    category: "industry",
    locationScope: ["New York City", "United States", "Remote"],
    keywordGroups: ["software", "ai-data", "biomedical"],
    enabledByDefault: true,
  },
  {
    name: "Benchling Ashby",
    company: "Benchling",
    sourceType: "ashby",
    sourceUrl: "https://jobs.ashbyhq.com/benchling",
    boardToken: "benchling",
    priority: 90,
    category: "industry",
    locationScope: ["United States"],
    keywordGroups: ["software", "ai-data", "biomedical"],
    enabledByDefault: true,
  },
  {
    name: "insitro Careers",
    company: "insitro",
    sourceType: "custom-html",
    sourceUrl: "https://www.insitro.com/join-us/",
    priority: 89,
    category: "industry",
    locationScope: ["United States"],
    keywordGroups: ["software", "ai-data", "biomedical"],
    detailPageLimit: 8,
    enabledByDefault: false,
  },
  {
    name: "Tempus AI Careers",
    company: "Tempus AI",
    sourceType: "custom-html",
    sourceUrl: "https://www.tempus.com/careers/",
    priority: 89,
    category: "industry",
    locationScope: ["New York City", "United States"],
    keywordGroups: ["software", "ai-data", "biomedical"],
    detailPageLimit: 8,
    enabledByDefault: false,
  },
  {
    name: "Schrodinger Careers",
    company: "Schrödinger",
    sourceType: "custom-html",
    sourceUrl: "https://www.schrodinger.com/careers/",
    priority: 88,
    category: "industry",
    locationScope: ["New York City", "United States"],
    keywordGroups: ["software", "ai-data", "biomedical"],
    detailPageLimit: 8,
    enabledByDefault: false,
  },
  {
    name: "Formation Bio Careers",
    company: "Formation Bio",
    sourceType: "custom-html",
    sourceUrl: "https://formation.bio/careers",
    priority: 87,
    category: "industry",
    locationScope: ["New York City", "United States"],
    keywordGroups: ["software", "ai-data", "biomedical"],
    detailPageLimit: 8,
    enabledByDefault: false,
  },
  {
    name: "ASU L'SPACE Applications",
    company: "ASU L'SPACE",
    sourceType: "custom-html",
    sourceUrl: "https://lspace-applications.asu.edu/frontpage",
    priority: 99,
    category: "early-career",
    locationScope: ["Remote", "United States"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "ASU L'SPACE Programs",
    company: "ASU L'SPACE",
    sourceType: "custom-html",
    sourceUrl: "https://www.lspace.asu.edu/our-programs",
    priority: 100,
    category: "early-career",
    locationScope: ["Remote", "United States"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "Google Student Internships",
    company: "Google",
    sourceType: "custom-html",
    sourceUrl: "https://www.google.com/about/careers/applications/internships",
    priority: 95,
    category: "early-career",
    locationScope: ["New York City", "United States"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 10,
    enabledByDefault: true,
  },
  {
    name: "NVIDIA University Recruiting",
    company: "NVIDIA",
    sourceType: "custom-html",
    sourceUrl: "https://www.nvidia.com/en-us/about-nvidia/careers/university-recruiting/",
    priority: 94,
    category: "early-career",
    locationScope: ["United States"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 10,
    enabledByDefault: false,
  },
  {
    name: "MLH Fellowship",
    company: "Major League Hacking",
    sourceType: "custom-html",
    sourceUrl: "https://fellowship.mlh.io/",
    priority: 92,
    category: "early-career",
    locationScope: ["Remote"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 8,
    enabledByDefault: false,
  },
  {
    name: "NASA Space Apps Challenge",
    company: "NASA Space Apps",
    sourceType: "custom-html",
    sourceUrl: "https://www.spaceappschallenge.org/about/",
    priority: 90,
    category: "early-career",
    locationScope: ["New York City", "Remote", "Global"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 6,
    enabledByDefault: true,
  },
  {
    name: "ACM Student Research Competition",
    company: "Association for Computing Machinery",
    sourceType: "custom-html",
    sourceUrl: "https://src.acm.org/",
    priority: 89,
    category: "funding",
    locationScope: ["United States", "Global"],
    keywordGroups: ["software", "ai-data", "programs"],
    detailPageLimit: 10,
    enabledByDefault: false,
  },
  {
    name: "CUNY Scholarships and Fellowships",
    company: "City University of New York",
    sourceType: "custom-html",
    sourceUrl: "https://www.cuny.edu/financial-aid/scholarships/",
    priority: 91,
    category: "funding",
    locationScope: ["New York City"],
    keywordGroups: ["programs"],
    detailPageLimit: 10,
    enabledByDefault: true,
  },
  {
    name: "Hunter College Undergraduate Research",
    company: "Hunter College",
    sourceType: "custom-html",
    sourceKind: "listing_page",
    sourceUrl: "https://www.hunter.cuny.edu/students/opportunities/research/",
    priority: 99,
    category: "research",
    locationScope: ["New York City"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    allowedDomains: ["www.hunter.cuny.edu", "hunter.cuny.edu"],
    includePatterns: ["research", "fellowship", "program", "opportunit", "funding", "award"],
    excludePatterns: ["/faculty/", "/news/", "/about/", "/privacy"],
    detailPageLimit: 12,
    refreshIntervalHours: 48,
    enabledByDefault: true,
  },
  {
    name: "Hunter College Research Programs",
    company: "Hunter College",
    sourceType: "custom-html",
    sourceKind: "listing_page",
    sourceUrl: "https://www.hunter.cuny.edu/artsci/psychology/undergraduate/research/research-programs/",
    priority: 98,
    category: "biomedical",
    locationScope: ["New York City"],
    keywordGroups: ["ai-data", "biomedical", "programs"],
    allowedDomains: ["www.hunter.cuny.edu", "hunter.cuny.edu"],
    includePatterns: ["research", "program", "apply", "endure", "standout", "marc"],
    excludePatterns: ["/faculty/", "/news/", "/about/"],
    detailPageLimit: 10,
    refreshIntervalHours: 48,
    enabledByDefault: true,
  },
  {
    name: "Stony Brook URECA Funding Opportunities",
    company: "Stony Brook University",
    sourceType: "custom-html",
    sourceKind: "listing_page",
    sourceUrl: "https://www.stonybrook.edu/ureca/funding-opportunities/",
    priority: 94,
    category: "research",
    locationScope: ["Long Island", "New York"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    allowedDomains: ["www.stonybrook.edu", "stonybrook.edu", "llrc.stonybrook.edu"],
    includePatterns: ["ureca", "funding", "opportunit", "research", "fellowship", "summer"],
    excludePatterns: ["/faculty/", "/about/", "/contact/"],
    detailPageLimit: 12,
    refreshIntervalHours: 48,
    enabledByDefault: true,
  },
  {
    name: "NYU Startup Accelerator Program",
    company: "New York University",
    sourceType: "custom-html",
    sourceKind: "program_page",
    sourceUrl: "https://entrepreneur.nyu.edu/resource/startup-accelerator-program/",
    priority: 94,
    category: "early-career",
    locationScope: ["New York City"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    allowedDomains: ["entrepreneur.nyu.edu"],
    detailPageLimit: 1,
    refreshIntervalHours: 24,
    enabledByDefault: true,
  },
  {
    name: "Yale Tsai CITY Programs",
    company: "Yale University",
    sourceType: "custom-html",
    sourceKind: "listing_page",
    sourceUrl: "https://city.yale.edu/programs",
    priority: 89,
    category: "early-career",
    locationScope: ["New Haven", "Connecticut"],
    keywordGroups: ["software", "ai-data", "programs"],
    allowedDomains: ["city.yale.edu"],
    includePatterns: ["program", "accelerator", "fellowship", "launch-pad", "joiner", "innovation"],
    excludePatterns: ["past-program", "news", "about", "privacy"],
    detailPageLimit: 10,
    refreshIntervalHours: 48,
    enabledByDefault: true,
  },
  {
    name: "Cornell Tech Runway Startups",
    company: "Cornell Tech",
    sourceType: "custom-html",
    sourceKind: "program_page",
    sourceUrl: "https://tech.cornell.edu/impact/runway/",
    priority: 88,
    category: "early-career",
    locationScope: ["New York City"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    allowedDomains: ["tech.cornell.edu"],
    detailPageLimit: 1,
    refreshIntervalHours: 24,
    enabledByDefault: false,
  },
  {
    name: "Columbia Entrepreneurship Programs",
    company: "Columbia University",
    sourceType: "custom-html",
    sourceKind: "listing_page",
    sourceUrl: "https://entrepreneurship.columbia.edu/what-we-do/",
    priority: 88,
    category: "early-career",
    locationScope: ["New York City"],
    keywordGroups: ["software", "ai-data", "programs"],
    allowedDomains: ["entrepreneurship.columbia.edu", "business.columbia.edu", "www.cc-seas.columbia.edu"],
    includePatterns: ["startup", "venture", "program", "competition", "jade", "lab"],
    excludePatterns: ["student-groups", "news", "about", "privacy"],
    detailPageLimit: 10,
    refreshIntervalHours: 48,
    enabledByDefault: false,
  },
  {
    name: "Stanford Biodesign Innovation Fellowship",
    company: "Stanford University",
    sourceType: "custom-html",
    sourceKind: "program_page",
    sourceUrl: "https://biodesign.stanford.edu/programs/fellowships/innovation-fellowships.html",
    priority: 87,
    category: "biomedical",
    locationScope: ["Stanford", "California"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    allowedDomains: ["biodesign.stanford.edu"],
    detailPageLimit: 1,
    refreshIntervalHours: 24,
    enabledByDefault: true,
  },
  {
    name: "Activate Fellowship Applications",
    company: "Activate",
    sourceType: "custom-html",
    sourceKind: "program_page",
    sourceUrl: "https://activate.org/apply",
    priority: 86,
    category: "early-career",
    locationScope: ["New York City", "United States", "Remote"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    allowedDomains: ["activate.org"],
    detailPageLimit: 1,
    refreshIntervalHours: 24,
    enabledByDefault: true,
  },
  {
    name: "Creative Destruction Lab Applications",
    company: "Creative Destruction Lab",
    sourceType: "custom-html",
    sourceKind: "program_page",
    sourceUrl: "https://creativedestructionlab.com/application-triage/",
    priority: 83,
    category: "early-career",
    locationScope: ["United States", "Global"],
    keywordGroups: ["software", "ai-data", "biomedical", "programs"],
    allowedDomains: ["creativedestructionlab.com"],
    detailPageLimit: 1,
    refreshIntervalHours: 48,
    enabledByDefault: true,
  },
  {
    name: "Entrepreneurs Roundtable Accelerator Applications",
    company: "Entrepreneurs Roundtable Accelerator",
    sourceType: "custom-html",
    sourceKind: "program_page",
    sourceUrl: "https://www.eranyc.com/apply/",
    priority: 82,
    category: "early-career",
    locationScope: ["New York City"],
    keywordGroups: ["software", "ai-data", "programs"],
    allowedDomains: ["www.eranyc.com", "eranyc.com"],
    detailPageLimit: 1,
    refreshIntervalHours: 24,
    enabledByDefault: true,
  },
] as const satisfies readonly CuratedSourceDefinition[];

export type ResolvedCuratedSourceDefinition = CuratedSourceDefinition & {
  sourceKind: SourceKind;
  allowedDomains: readonly string[];
  refreshIntervalHours: number;
};

const DEFAULT_SOURCE_KIND: Record<SourceType, SourceKind> = {
  greenhouse: "greenhouse",
  lever: "lever",
  ashby: "ashby",
  "custom-json": "custom_json",
  "custom-html": "custom_html",
};

export const CURATED_SOURCES: readonly ResolvedCuratedSourceDefinition[] = BASE_CURATED_SOURCES.map((definition) => {
  const source: CuratedSourceDefinition = definition;
  const sourceKind = source.sourceKind ?? DEFAULT_SOURCE_KIND[source.sourceType];
  return {
    ...source,
    sourceKind,
    allowedDomains: source.allowedDomains ?? [new URL(source.sourceUrl).hostname],
    refreshIntervalHours: source.refreshIntervalHours ?? (["listing_page", "sitemap", "calendar"].includes(sourceKind) ? 48 : 24),
  };
});

export function getCuratedSourceMetadata(sourceName: string) {
  return CURATED_SOURCES.find((source) => source.name === sourceName);
}

type SourceInsert = typeof sources.$inferInsert;
type SourceUpdate = Pick<SourceInsert,
  | "company"
  | "sourceType"
  | "sourceKind"
  | "organization"
  | "sourceUrl"
  | "boardToken"
  | "priority"
  | "parser"
  | "categoryHints"
  | "keywordHints"
  | "allowedDomains"
  | "includePatterns"
  | "excludePatterns"
  | "crawlDepth"
  | "detailPageLimit"
  | "refreshIntervalHours"
  | "metadata"
  | "updatedAt"
>;

export function sourceInsertValues(source: CuratedSourceDefinition): SourceInsert {
  const sourceKind = source.sourceKind ?? ({
    greenhouse: "greenhouse",
    lever: "lever",
    ashby: "ashby",
    "custom-json": "custom_json",
    "custom-html": "custom_html",
  } as const)[source.sourceType];
  return {
    name: source.name,
    company: source.company,
    sourceType: source.sourceType,
    sourceKind,
    organization: source.organization ?? source.company,
    sourceUrl: source.sourceUrl,
    boardToken: source.boardToken ?? null,
    enabled: source.enabledByDefault,
    priority: source.priority,
    parser: source.parser ?? null,
    categoryHints: [source.category],
    keywordHints: [...(source.keywordHints ?? [])],
    allowedDomains: [...(source.allowedDomains ?? [new URL(source.sourceUrl).hostname])],
    includePatterns: [...(source.includePatterns ?? [])],
    excludePatterns: [...(source.excludePatterns ?? [])],
    crawlDepth: source.crawlDepth ?? 1,
    detailPageLimit: source.detailPageLimit ?? 20,
    refreshIntervalHours: source.refreshIntervalHours ?? 24,
    metadata: source.metadata ?? {},
  };
}

export function sourceConflictUpdateValues(source: CuratedSourceDefinition, updatedAt = new Date()): SourceUpdate {
  const insert = sourceInsertValues(source);
  return {
    company: insert.company,
    sourceType: insert.sourceType,
    sourceKind: insert.sourceKind,
    organization: insert.organization,
    sourceUrl: insert.sourceUrl,
    boardToken: insert.boardToken,
    priority: insert.priority,
    parser: insert.parser,
    categoryHints: insert.categoryHints,
    keywordHints: insert.keywordHints,
    allowedDomains: insert.allowedDomains,
    includePatterns: insert.includePatterns,
    excludePatterns: insert.excludePatterns,
    crawlDepth: insert.crawlDepth,
    detailPageLimit: insert.detailPageLimit,
    refreshIntervalHours: insert.refreshIntervalHours,
    metadata: insert.metadata,
    updatedAt,
  };
}

export interface CuratedSourceRegistryStore {
  upsert(insert: SourceInsert, update: SourceUpdate): Promise<void>;
}

type Database = ReturnType<typeof getDb>;

export function createDrizzleCuratedSourceRegistryStore(database: Database): CuratedSourceRegistryStore {
  return {
    async upsert(insert, update) {
      await database
        .insert(sources)
        .values(insert)
        .onConflictDoUpdate({ target: sources.name, set: update });
    },
  };
}

export async function syncCuratedSources(target: Database | CuratedSourceRegistryStore, updatedAt = new Date()) {
  const store = "upsert" in target ? target : createDrizzleCuratedSourceRegistryStore(target);
  for (const source of CURATED_SOURCES) {
    await store.upsert(sourceInsertValues(source), sourceConflictUpdateValues(source, updatedAt));
  }
}
