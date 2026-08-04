import type { SearchProfileValues } from "@/lib/domain";

export const DEFAULT_SEARCH_PROFILE: SearchProfileValues = {
  name: "Kevin Guillermo",
  profileSummary: "Full-time Hunter College computer science undergraduate and startup builder focused on software engineering, applied AI, LLM agents, data products, civic technology, healthcare, fintech, and biotechnology. U.S. citizen graduating in 2029; authorized to work without sponsorship and potentially eligible to obtain a security clearance.",
  currentUndergraduate: true,
  currentClassYear: "Freshman",
  expectedGraduationYear: 2029,
  gpa: null,
  usWorkAuthorized: true,
  usCitizen: true,
  veteran: false,
  securityClearance: false,
  homeLocation: "New York City",
  locationPreferences: ["New York City", "New York metropolitan area", "Remote in the United States", "Hybrid in New York", "United States"],
  targetTerms: ["Fall 2026", "Winter 2027", "Spring 2027", "Summer 2027", "Fall 2027", "Winter 2028", "Spring 2028"],
  targetRoles: ["Software Engineering Intern", "AI Engineering Intern", "Machine Learning Intern", "Applied AI Intern", "Data Engineering Intern", "Full-Stack Engineering Intern", "Forward Deployed Software Engineer Intern", "Technical Product Intern", "Developer Tools Intern", "Research Engineering Intern", "Civic Technology Intern", "Healthcare Technology Intern", "Fintech Engineering Intern", "Defense Technology Software Intern"],
  interests: ["software engineering", "artificial intelligence", "machine learning", "LLM applications", "agentic systems", "data engineering", "full-stack development", "aerospace", "space systems", "NASA mission design", "robotics", "civic technology", "healthcare technology", "fintech", "biotechnology", "startup product development", "technical project leadership", "customer-facing engineering", "open-source technology"],
  skills: ["Python", "JavaScript", "TypeScript", "full-stack development", "data engineering", "LLM agents", "multi-agent systems", "product development", "technical presentations", "technical team coordination"],
  experienceHighlights: ["Built Pharmachute Technologies", "Built BioStonk", "Built CivicMesh and civic-data projects", "Built LLM agents and multi-agent systems", "Coordinated technical intern teams", "Built and presented startup products"],
  opportunityTypes: ["Internship", "Fellowship", "Research", "Scholarship", "Competition", "Conference", "Accelerator", "Hackathon", "Apprenticeship", "Co-op", "University Program"],
};
