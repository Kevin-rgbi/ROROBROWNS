import { BrainCircuit } from "lucide-react";
import { ResumeReviewWorkspace } from "@/components/admin/resume-review-workspace";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { getSearchProfile } from "@/lib/search-profile";

export const dynamic = "force-dynamic";

export default async function ResumeReviewPage() {
  const profile = await getSearchProfile();
  return (
    <AppShell>
      <PageHeader
        eyebrow="Qwen career workspace"
        title="Turn your resume into a sharper search."
        description="Get an evidence-based resume review, preview a tailored opportunity profile, and choose when to apply it."
        actions={<Badge variant="secondary"><BrainCircuit className="size-3.5" />Qwen 3.7 Plus</Badge>}
      />
      <ResumeReviewWorkspace initialProfile={profile} />
    </AppShell>
  );
}
