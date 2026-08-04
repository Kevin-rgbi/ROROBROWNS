export const MAX_RESUME_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_RESUME_TEXT_LENGTH = 50_000;
export const MIN_RESUME_TEXT_LENGTH = 300;

export type ResumeFileKind = "pdf" | "docx" | "txt";

type ResumeFileMetadata = {
  name: string;
  size: number;
  type: string;
};

export class ResumeFileError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = "ResumeFileError";
  }
}

export function detectResumeFileKind(file: Pick<ResumeFileMetadata, "name" | "type">): ResumeFileKind | null {
  const extension = file.name.toLowerCase().split(".").pop();
  if (file.type === "application/pdf" || extension === "pdf") return "pdf";
  if (
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    || extension === "docx"
  ) return "docx";
  if (file.type === "text/plain" || extension === "txt") return "txt";
  return null;
}

export function validateResumeFileMetadata(file: ResumeFileMetadata): ResumeFileKind {
  if (file.size <= 0) throw new ResumeFileError("The selected resume file is empty", "EMPTY_FILE");
  if (file.size > MAX_RESUME_FILE_BYTES) {
    throw new ResumeFileError("Resume files must be 4 MB or smaller", "FILE_TOO_LARGE");
  }
  const kind = detectResumeFileKind(file);
  if (!kind) throw new ResumeFileError("Upload a PDF, DOCX, or TXT resume", "UNSUPPORTED_FILE");
  return kind;
}

export function normalizeResumeText(value: string) {
  return value
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .replaceAll("\u00a0", " ")
    .replaceAll("\u0000", "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function assertFileSignature(bytes: Uint8Array, kind: ResumeFileKind) {
  if (kind === "pdf" && !(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
    throw new ResumeFileError("That file does not appear to be a valid PDF", "INVALID_PDF");
  }
  if (kind === "docx" && !(bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    throw new ResumeFileError("That file does not appear to be a valid DOCX document", "INVALID_DOCX");
  }
  if (kind === "txt" && bytes.slice(0, 2_048).some((byte) => byte === 0)) {
    throw new ResumeFileError("That text file contains unsupported binary data", "INVALID_TEXT");
  }
}

function validateExtractedText(text: string) {
  if (text.length < MIN_RESUME_TEXT_LENGTH) {
    throw new ResumeFileError(
      "The resume needs at least 300 readable characters. If this is a scanned PDF, export it with selectable text or paste the text manually.",
      "TOO_LITTLE_TEXT",
    );
  }
  if (text.length > MAX_RESUME_TEXT_LENGTH) {
    throw new ResumeFileError("The extracted resume text is too long to review", "TEXT_TOO_LONG");
  }
}

export async function extractResumeFile(file: File) {
  const kind = validateResumeFileMetadata(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  assertFileSignature(bytes, kind);

  let rawText = "";
  let pages: number | undefined;

  if (kind === "pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const document = await getDocumentProxy(bytes);
    const extracted = await extractText(document, { mergePages: true });
    rawText = Array.isArray(extracted.text) ? extracted.text.join("\n") : extracted.text;
    pages = extracted.totalPages;
  } else if (kind === "docx") {
    type MammothTextExtractor = {
      extractRawText(input: { buffer: Buffer }): Promise<{ value: string }>;
    };
    const imported = await import("mammoth");
    const mammoth = ("default" in imported ? imported.default : imported) as unknown as MammothTextExtractor;
    rawText = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
  } else {
    rawText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }

  const text = normalizeResumeText(rawText);
  validateExtractedText(text);
  return { text, kind, pages, characters: text.length };
}
