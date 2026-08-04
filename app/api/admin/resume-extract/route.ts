import { apiError, internalError, requireApiAdmin } from "@/lib/api";
import { extractResumeFile, ResumeFileError } from "@/lib/resume/file-extraction";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if ("error" in auth) return auth.error;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError("Upload the resume as multipart form data", 400, "INVALID_FORM_DATA");
  }

  const resume = formData.get("resume");
  if (!(resume instanceof File)) return apiError("Choose a resume file to upload", 422, "RESUME_REQUIRED");

  try {
    const extracted = await extractResumeFile(resume);
    return Response.json({
      data: {
        ...extracted,
        fileName: resume.name,
      },
    });
  } catch (error) {
    if (error instanceof ResumeFileError) return apiError(error.message, 422, error.code);
    if (error instanceof TypeError && /encoded data was not valid/i.test(error.message)) {
      return apiError("The text file must use UTF-8 encoding", 422, "INVALID_TEXT_ENCODING");
    }
    return internalError(error);
  }
}
