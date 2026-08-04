import { describe, expect, it } from "vitest";
import {
  detectResumeFileKind,
  extractResumeFile,
  MAX_RESUME_FILE_BYTES,
  normalizeResumeText,
  ResumeFileError,
  validateResumeFileMetadata,
} from "@/lib/resume/file-extraction";

describe("resume file ingestion", () => {
  it("accepts PDF, DOCX, and text resumes by MIME type or extension", () => {
    expect(detectResumeFileKind({ name: "resume", type: "application/pdf" })).toBe("pdf");
    expect(detectResumeFileKind({ name: "Kevin.Resume.DOCX", type: "" })).toBe("docx");
    expect(detectResumeFileKind({ name: "resume.txt", type: "application/octet-stream" })).toBe("txt");
  });

  it("rejects unsupported and oversized uploads before parsing", () => {
    expect(() => validateResumeFileMetadata({ name: "resume.pages", size: 1_000, type: "" }))
      .toThrowError(new ResumeFileError("Upload a PDF, DOCX, or TXT resume", "UNSUPPORTED_FILE"));
    expect(() => validateResumeFileMetadata({ name: "resume.pdf", size: MAX_RESUME_FILE_BYTES + 1, type: "application/pdf" }))
      .toThrow("Resume files must be 4 MB or smaller");
  });

  it("normalizes extracted text without flattening resume sections", () => {
    expect(normalizeResumeText("  EDUCATION\r\n\r\n\r\n Hunter\u00a0College \t \r\n\u0000EXPERIENCE  "))
      .toBe("EDUCATION\n\nHunter College\nEXPERIENCE");
  });

  it("extracts and validates a readable text resume", async () => {
    const resumeText = [
      "Kevin Guillermo",
      "EDUCATION",
      "Hunter College, Computer Science, expected graduation 2029.",
      "EXPERIENCE",
      "Built software engineering and machine learning projects using TypeScript and Python.",
      "Created data pipelines, full-stack applications, and AI-assisted product prototypes.",
      "SKILLS",
      "TypeScript, JavaScript, Python, SQL, React, Next.js, machine learning, data engineering.",
    ].join("\n\n");
    const file = new File([resumeText], "resume.txt", { type: "text/plain" });

    await expect(extractResumeFile(file)).resolves.toMatchObject({
      text: resumeText,
      kind: "txt",
      characters: resumeText.length,
    });
  });
});
