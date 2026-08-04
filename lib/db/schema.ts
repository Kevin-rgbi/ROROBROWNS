import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { APPLICATION_STATUSES, KEYWORD_CATEGORIES, OPPORTUNITY_TYPES, REMOTE_STATUSES, SOURCE_TYPES } from "@/lib/domain";
import type { ScoreReason } from "@/lib/domain";

export const applicationStatusEnum = pgEnum("application_status", APPLICATION_STATUSES);
export const remoteStatusEnum = pgEnum("remote_status", REMOTE_STATUSES);
export const opportunityTypeEnum = pgEnum("opportunity_type", OPPORTUNITY_TYPES);
export const sourceTypeEnum = pgEnum("source_type", SOURCE_TYPES);
export const keywordCategoryEnum = pgEnum("keyword_category", KEYWORD_CATEGORIES);
export const refreshStatusEnum = pgEnum("refresh_status", ["running", "completed", "completed_with_errors", "failed"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const opportunities = pgTable(
  "opportunities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    externalId: text("external_id"),
    company: text("company").notNull(),
    position: text("position").notNull(),
    description: text("description").notNull(),
    shortDescription: text("short_description"),
    location: text("location"),
    remoteStatus: remoteStatusEnum("remote_status").default("Unspecified").notNull(),
    employmentType: text("employment_type"),
    opportunityType: opportunityTypeEnum("opportunity_type").default("Other").notNull(),
    semester: text("semester"),
    programYear: integer("program_year"),
    requiredGraduationYear: text("required_graduation_year"),
    requiredMajor: text("required_major"),
    minimumGpa: numeric("minimum_gpa", { precision: 3, scale: 2, mode: "number" }),
    eligibility: text("eligibility"),
    freshmanEligible: boolean("freshman_eligible").default(false).notNull(),
    sophomoreEligible: boolean("sophomore_eligible").default(false).notNull(),
    paid: boolean("paid"),
    deadline: timestamp("deadline", { withTimezone: true }),
    datePosted: timestamp("date_posted", { withTimezone: true }),
    dateDiscovered: timestamp("date_discovered", { withTimezone: true }).defaultNow().notNull(),
    lastVerified: timestamp("last_verified", { withTimezone: true }).defaultNow().notNull(),
    sourceName: text("source_name").notNull(),
    sourceType: sourceTypeEnum("source_type").notNull(),
    sourceUrl: text("source_url").notNull(),
    applyUrl: text("apply_url").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    dedupeKey: text("dedupe_key").notNull(),
    matchScore: integer("match_score").default(0).notNull(),
    scoreReasons: jsonb("score_reasons").$type<ScoreReason[]>().default([]).notNull(),
    applicationStatus: applicationStatusEnum("application_status").default("Not Reviewed").notNull(),
    privateNotes: text("private_notes"),
    isActive: boolean("is_active").default(true).notNull(),
    isDevelopmentSeed: boolean("is_development_seed").default(false).notNull(),
    contentHash: text("content_hash").notNull(),
    missingCheckCount: integer("missing_check_count").default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("opportunities_canonical_url_unique").on(table.canonicalUrl),
    index("opportunities_dedupe_key_idx").on(table.dedupeKey),
    index("opportunities_active_score_idx").on(table.isActive, table.matchScore),
    index("opportunities_deadline_idx").on(table.deadline),
  ],
);

export const sources = pgTable(
  "sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    company: text("company").notNull(),
    sourceType: sourceTypeEnum("source_type").notNull(),
    sourceUrl: text("source_url").notNull(),
    boardToken: text("board_token"),
    enabled: boolean("enabled").default(true).notNull(),
    priority: integer("priority").default(0).notNull(),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    lastSuccessfulAt: timestamp("last_successful_at", { withTimezone: true }),
    failureCount: integer("failure_count").default(0).notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("sources_name_unique").on(table.name), index("sources_enabled_priority_idx").on(table.enabled, table.priority)],
);

export const opportunitySources = pgTable(
  "opportunity_sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    opportunityId: uuid("opportunity_id")
      .notNull()
      .references(() => opportunities.id, { onDelete: "cascade" }),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
    sourceName: text("source_name").notNull(),
    sourceUrl: text("source_url").notNull(),
    discoveredUrl: text("discovered_url").notNull(),
    isOfficial: boolean("is_official").default(true).notNull(),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).defaultNow().notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
    contentHash: text("content_hash").notNull(),
  },
  (table) => [
    uniqueIndex("opportunity_sources_opportunity_url_unique").on(table.opportunityId, table.discoveredUrl),
    index("opportunity_sources_source_idx").on(table.sourceId),
    index("opportunity_sources_seen_idx").on(table.lastSeenAt),
  ],
);

export const refreshRuns = pgTable(
  "refresh_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    status: refreshStatusEnum("status").default("running").notNull(),
    trigger: text("trigger").default("cron").notNull(),
    lockKey: text("lock_key"),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    durationMs: integer("duration_ms"),
    sourcesChecked: integer("sources_checked").default(0).notNull(),
    opportunitiesFound: integer("opportunities_found").default(0).notNull(),
    insertedCount: integer("inserted_count").default(0).notNull(),
    updatedCount: integer("updated_count").default(0).notNull(),
    inactiveCount: integer("inactive_count").default(0).notNull(),
    errorCount: integer("error_count").default(0).notNull(),
    summary: jsonb("summary").$type<Record<string, unknown>>().default({}).notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("refresh_runs_lock_key_unique").on(table.lockKey), index("refresh_runs_started_idx").on(table.startedAt)],
);

export const refreshErrors = pgTable(
  "refresh_errors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    refreshRunId: uuid("refresh_run_id").references(() => refreshRuns.id, { onDelete: "cascade" }),
    sourceId: uuid("source_id").references(() => sources.id, { onDelete: "set null" }),
    sourceName: text("source_name"),
    code: text("code").default("SOURCE_ERROR").notNull(),
    message: text("message").notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("refresh_errors_run_idx").on(table.refreshRunId)],
);

export const keywords = pgTable(
  "keywords",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    value: text("value").notNull(),
    category: keywordCategoryEnum("category").notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    weight: integer("weight").default(1).notNull(),
    ...timestamps,
  },
  (table) => [uniqueIndex("keywords_value_category_unique").on(table.value, table.category)],
);

export const adminUsers = pgTable(
  "admin_users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    name: text("name"),
    image: text("image"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [uniqueIndex("admin_users_email_unique").on(table.email)],
);

export const notificationSettings = pgTable("notification_settings", {
  id: uuid("id").defaultRandom().primaryKey(),
  emailEnabled: boolean("email_enabled").default(false).notNull(),
  discordEnabled: boolean("discord_enabled").default(false).notNull(),
  highMatchThreshold: integer("high_match_threshold").default(85).notNull(),
  deadlineDays: integer("deadline_days").default(7).notNull(),
  sourceFailureThreshold: integer("source_failure_threshold").default(3).notNull(),
  ...timestamps,
});

export const searchProfiles = pgTable("search_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").default("Primary profile").notNull(),
  profileSummary: text("profile_summary").default("").notNull(),
  currentUndergraduate: boolean("current_undergraduate").default(true).notNull(),
  currentClassYear: text("current_class_year").default("Freshman").notNull(),
  expectedGraduationYear: integer("expected_graduation_year").default(2029).notNull(),
  gpa: numeric("gpa", { precision: 3, scale: 2, mode: "number" }),
  usWorkAuthorized: boolean("us_work_authorized").default(true).notNull(),
  usCitizen: boolean("us_citizen").default(true).notNull(),
  veteran: boolean("veteran").default(false).notNull(),
  securityClearance: boolean("security_clearance").default(false).notNull(),
  homeLocation: text("home_location").default("New York City").notNull(),
  locationPreferences: jsonb("location_preferences").$type<string[]>().default([]).notNull(),
  targetTerms: jsonb("target_terms").$type<string[]>().default([]).notNull(),
  targetRoles: jsonb("target_roles").$type<string[]>().default([]).notNull(),
  interests: jsonb("interests").$type<string[]>().default([]).notNull(),
  skills: jsonb("skills").$type<string[]>().default([]).notNull(),
  experienceHighlights: jsonb("experience_highlights").$type<string[]>().default([]).notNull(),
  opportunityTypes: jsonb("opportunity_types").$type<string[]>().default([]).notNull(),
  lastResumeReviewAt: timestamp("last_resume_review_at", { withTimezone: true }),
  ...timestamps,
});

export const resumeReviews = pgTable(
  "resume_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    searchProfileId: uuid("search_profile_id").references(() => searchProfiles.id, { onDelete: "set null" }),
    model: text("model").notNull(),
    resumeFingerprint: text("resume_fingerprint").notNull(),
    review: jsonb("review").$type<Record<string, unknown>>().notNull(),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("resume_reviews_created_idx").on(table.createdAt)],
);

export type OpportunityRecord = typeof opportunities.$inferSelect;
export type SourceRecord = typeof sources.$inferSelect;
export type OpportunitySourceRecord = typeof opportunitySources.$inferSelect;
