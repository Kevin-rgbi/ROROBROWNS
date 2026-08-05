import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractProgramFacts } from "@/lib/programs/extraction";
import { parseProgramDates } from "@/lib/programs/dates";

const now = new Date("2026-08-04T12:00:00.000Z");
const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`, "utf8");

describe("structured official program extraction", () => {
  it("keeps expression-of-interest and final application facts separate", () => {
    const facts = extractProgramFacts(
      fixture("program-expression-interest.html"),
      "https://innovation.example.edu/fellowship",
      now,
    );

    expect(facts.title).toBe("Healthcare Innovation Fellowship");
    expect(facts.programApplicationState).toBe("expression_of_interest");
    expect(facts.applicationDeadline?.toISOString()).toBe("2026-09-01T00:00:00.000Z");
    expect(facts.programStartDate?.toISOString()).toBe("2027-01-12T00:00:00.000Z");
    expect(facts.programEndDate?.toISOString()).toBe("2027-05-07T00:00:00.000Z");
    expect(facts.commitmentHoursPerWeek).toBe(10);
    expect(facts.stipendAmount).toBe("$5,000");
    expect(facts.requiresResume).toBe(true);
    expect(facts.requiresEssay).toBe(true);
    expect(facts.educationLevels).toContain("undergraduate");
    expect(facts.contactInformation).toBe("innovation@example.edu");
    expect(facts.officialApplicationUrl).toBe("https://innovation.example.edu/apply");
    expect(facts.expressionOfInterestUrl).toBe("https://innovation.example.edu/interest");
  });

  it("preserves priority and final deadlines independently", () => {
    const facts = extractProgramFacts(
      fixture("program-priority-deadline.html"),
      "https://innovation.example.edu/founders",
      now,
    );

    expect(facts.priorityDeadline?.toISOString()).toBe("2026-08-10T00:00:00.000Z");
    expect(facts.applicationDeadline?.toISOString()).toBe("2026-09-01T00:00:00.000Z");
    expect(facts.rollingAdmissions).toBe(true);
    expect(facts.programApplicationState).toBe("rolling");
    expect(facts.cohortYear).toBe(2026);
  });

  it("never treats interview or information-session dates as the application deadline", () => {
    const facts = extractProgramFacts(
      fixture("program-interview-date.html"),
      "https://research.example.edu/scholars",
      now,
    );

    expect(facts.applicationDeadline?.toISOString()).toBe("2026-08-20T00:00:00.000Z");
    expect(facts.interviewDate?.toISOString()).toBe("2026-09-21T00:00:00.000Z");
    expect(facts.infoSessionDate?.toISOString()).toBe("2026-07-30T00:00:00.000Z");
    expect(facts.applicationDeadline).not.toEqual(facts.interviewDate);
  });

  it("returns date confidence and the supporting source text", () => {
    const dates = parseProgramDates("Priority review by August 10, 2026. Applications close September 1, 2026.", now);
    expect(dates).toHaveLength(2);
    expect(dates[0]).toMatchObject({ type: "priority_deadline", confidence: 0.98 });
    expect(dates[0].sourceText).toContain("Priority review");
    expect(dates[1]).toMatchObject({ type: "application_deadline", confidence: 0.98 });
  });
});
