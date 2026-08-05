import type { OpportunitySubtype, OpportunityType, SourceKind, SourceType } from "@/lib/domain";

const OPPORTUNITY_TYPE_BY_SUBTYPE: Record<OpportunitySubtype, OpportunityType> = {
  internship: "Internship",
  job: "Early Career",
  fellowship: "Fellowship",
  reu: "Research",
  research_program: "Research",
  accelerator: "Accelerator",
  incubator: "Accelerator",
  venture_studio: "Accelerator",
  founder_program: "Accelerator",
  scholarship: "Scholarship",
  grant: "Scholarship",
  hackathon: "Hackathon",
  pitch_competition: "Competition",
  conference: "Conference",
  event: "Conference",
  leadership_program: "University Program",
  student_ambassador: "University Program",
  innovation_program: "University Program",
  educational_program: "University Program",
  showcase: "Conference",
  government_program: "University Program",
  other: "Other",
};

const SOURCE_TYPE_BY_KIND: Record<SourceKind, SourceType> = {
  greenhouse: "greenhouse",
  lever: "lever",
  ashby: "ashby",
  custom_json: "custom-json",
  custom_html: "custom-html",
  program_page: "custom-html",
  listing_page: "custom-html",
  rss: "custom-html",
  sitemap: "custom-html",
  calendar: "custom-html",
  newsroom: "custom-html",
  search_query: "custom-json",
};

export function legacyOpportunityType(subtype: OpportunitySubtype): OpportunityType {
  return OPPORTUNITY_TYPE_BY_SUBTYPE[subtype];
}

export function legacySourceType(kind: SourceKind): SourceType {
  return SOURCE_TYPE_BY_KIND[kind];
}
