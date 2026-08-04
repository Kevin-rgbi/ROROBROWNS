import { LSPACE_FALL_2026_CLOSES_AT } from "@/lib/opportunity-cycles";

export type FeaturedOpportunity = {
  id: "lspace" | "nvidia-ignite" | "google-step";
  organization: string;
  name: string;
  status: "Applications open" | "Coming soon";
  watchLabel: string;
  headline: string;
  description: string;
  eligibility: string;
  primaryAction: {
    label: string;
    href: string;
  };
  secondaryAction: {
    label: string;
    href: string;
  };
  availableUntil?: string;
};

export const FEATURED_OPPORTUNITIES: readonly FeaturedOpportunity[] = [
  {
    id: "lspace",
    organization: "Arizona State University + NASA",
    name: "L’SPACE Program Applications",
    status: "Applications open",
    watchLabel: "Fall 2026 applications",
    headline: "Turn classroom skills into a NASA-style mission.",
    description:
      "L’SPACE gives undergraduate students a virtual path into mission design, proposal writing, and space-workforce experience.",
    eligibility: "Current undergraduate students",
    primaryAction: {
      label: "Open L’SPACE applications",
      href: "https://lspace-applications.asu.edu/",
    },
    secondaryAction: {
      label: "Explore L’SPACE programs",
      href: "https://www.lspace.asu.edu/our-programs",
    },
    availableUntil: LSPACE_FALL_2026_CLOSES_AT,
  },
  {
    id: "nvidia-ignite",
    organization: "NVIDIA",
    name: "NVIDIA Ignite",
    status: "Coming soon",
    watchLabel: "Next summer cycle watch",
    headline: "Get an early start in accelerated computing.",
    description:
      "Ignite is NVIDIA’s immersive 12-week summer pre-internship, pairing freshmen and sophomores with technical experts and real projects.",
    eligibility: "Current freshmen and sophomores",
    primaryAction: {
      label: "View NVIDIA Ignite",
      href: "https://www.nvidia.com/en-us/about-nvidia/careers/university-recruiting/",
    },
    secondaryAction: {
      label: "Search NVIDIA roles",
      href: "https://jobs.nvidia.com/careers",
    },
  },
  {
    id: "google-step",
    organization: "Google",
    name: "Google STEP",
    status: "Coming soon",
    watchLabel: "Next posting cycle watch",
    headline: "Build software with mentorship from Google engineers.",
    description:
      "STEP—the Student Training in Engineering Program—is an early-undergraduate software engineering opportunity. The monitor is watching Google’s official internship listings for its next posting.",
    eligibility: "Early undergraduate students",
    primaryAction: {
      label: "Watch Google internships",
      href: "https://www.google.com/about/careers/applications/internships",
    },
    secondaryAction: {
      label: "Search Google student roles",
      href: "https://www.google.com/about/careers/applications/jobs/results/?employment_type=INTERN",
    },
  },
] as const;

export function getFeaturedOpportunities(now = new Date()): readonly FeaturedOpportunity[] {
  return FEATURED_OPPORTUNITIES.filter((opportunity) => !opportunity.availableUntil || now <= new Date(opportunity.availableUntil));
}
