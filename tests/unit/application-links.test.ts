import { describe, expect, it } from "vitest";
import { chooseApplicationLink, rankApplicationLinks } from "@/lib/sources/application-links";

describe("application link selection", () => {
  it("prefers a Google Form over a general details page", () => {
    const result = chooseApplicationLink([
      { url: "https://example.org/opportunities/fellowship", label: "Learn more" },
      { url: "https://forms.gle/AbCdEf123", label: "Student interest form" },
    ]);

    expect(result).toEqual({
      candidate: { url: "https://forms.gle/AbCdEf123", label: "Student interest form" },
      confident: true,
    });
  });

  it("prefers an explicitly labeled application link", () => {
    const result = chooseApplicationLink([
      { url: "https://example.org/jobs/42", label: "View details" },
      { url: "https://example.org/jobs/42/start", label: "Apply now" },
    ]);

    expect(result?.candidate.url).toBe("https://example.org/jobs/42/start");
    expect(result?.confident).toBe(true);
  });

  it("drops non-http and unrelated navigation links", () => {
    const ranked = rankApplicationLinks([
      { url: "mailto:jobs@example.org", label: "Contact us" },
      { url: "https://example.org/privacy", label: "Privacy" },
      { url: "https://example.org/jobs/42", label: "Opportunity details" },
    ]);

    expect(ranked.map(({ candidate }) => candidate.url)).toEqual(["https://example.org/jobs/42"]);
  });

  it("does not mistake newsletter signup for a program application", () => {
    const result = chooseApplicationLink([
      { url: "https://example.edu/programs/summer-research", label: "Program details" },
      { url: "https://example.edu/newsletter-signup", label: "Sign up" },
    ]);

    expect(result?.candidate.url).toBe("https://example.edu/programs/summer-research");
  });

  it("does not mistake subscriber or general admissions links for a program application", () => {
    const result = chooseApplicationLink([
      { url: "https://example.edu/programs/reu", label: "Program details" },
      { url: "https://service.govdelivery.com/accounts/EXAMPLE/subscriber/new", label: "Sign up" },
      { url: "https://example.edu/admissions/undergraduate/apply", label: "Apply" },
      { url: "https://example.edu/register-to-vote", label: "Register to vote" },
      { url: "https://college.example.edu/apply", label: "Apply" },
      { url: "https://college.example.edu/ga/applying", label: "Click here to apply" },
      { url: "https://support.example.edu/support/tickets/new", label: "Submit a ticket" },
    ]);

    expect(result?.candidate.url).toBe("https://example.edu/programs/reu");
    expect(result?.confident).toBe(false);
  });
});
