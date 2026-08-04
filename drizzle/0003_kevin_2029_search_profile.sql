ALTER TABLE "search_profiles" ALTER COLUMN "us_citizen" SET DEFAULT true;

UPDATE "search_profiles"
SET
  "name" = 'Kevin Guillermo',
  "profile_summary" = 'Full-time Hunter College computer science undergraduate and startup builder focused on software engineering, applied AI, LLM agents, data products, civic technology, healthcare, fintech, and biotechnology. U.S. citizen graduating in 2029; authorized to work without sponsorship and potentially eligible to obtain a security clearance.',
  "gpa" = NULL,
  "us_work_authorized" = true,
  "us_citizen" = true,
  "current_undergraduate" = true,
  "current_class_year" = 'Freshman',
  "expected_graduation_year" = 2029,
  "home_location" = 'New York City',
  "location_preferences" = '["New York City", "New York metropolitan area", "Remote in the United States", "Hybrid in New York", "United States"]'::jsonb,
  "target_terms" = '["Fall 2026", "Winter 2027", "Spring 2027", "Summer 2027", "Fall 2027", "Winter 2028", "Spring 2028"]'::jsonb,
  "target_roles" = '["Software Engineering Intern", "AI Engineering Intern", "Machine Learning Intern", "Applied AI Intern", "Data Engineering Intern", "Full-Stack Engineering Intern", "Forward Deployed Software Engineer Intern", "Technical Product Intern", "Developer Tools Intern", "Research Engineering Intern", "Civic Technology Intern", "Healthcare Technology Intern", "Fintech Engineering Intern", "Defense Technology Software Intern"]'::jsonb,
  "interests" = '["software engineering", "artificial intelligence", "machine learning", "LLM applications", "agentic systems", "data engineering", "full-stack development", "civic technology", "healthcare technology", "fintech", "biotechnology", "startup product development", "technical project leadership", "customer-facing engineering", "open-source technology"]'::jsonb,
  "skills" = '["Python", "JavaScript", "TypeScript", "full-stack development", "data engineering", "LLM agents", "multi-agent systems", "product development", "technical presentations", "technical team coordination"]'::jsonb,
  "experience_highlights" = '["Built Pharmachute Technologies", "Built BioStonk", "Built CivicMesh and civic-data projects", "Built LLM agents and multi-agent systems", "Coordinated technical intern teams", "Built and presented startup products"]'::jsonb,
  "opportunity_types" = '["Internship", "Fellowship", "Research", "Apprenticeship", "Co-op", "University Program"]'::jsonb,
  "updated_at" = now();

INSERT INTO "search_profiles" (
  "name", "profile_summary", "current_undergraduate", "current_class_year", "expected_graduation_year", "gpa",
  "us_work_authorized", "us_citizen", "veteran", "security_clearance", "home_location", "location_preferences",
  "target_terms", "target_roles", "interests", "skills", "experience_highlights", "opportunity_types"
)
SELECT
  'Kevin Guillermo',
  'Full-time Hunter College computer science undergraduate and startup builder focused on software engineering, applied AI, LLM agents, data products, civic technology, healthcare, fintech, and biotechnology. U.S. citizen graduating in 2029; authorized to work without sponsorship and potentially eligible to obtain a security clearance.',
  true, 'Freshman', 2029, NULL, true, true, false, false, 'New York City',
  '["New York City", "New York metropolitan area", "Remote in the United States", "Hybrid in New York", "United States"]'::jsonb,
  '["Fall 2026", "Winter 2027", "Spring 2027", "Summer 2027", "Fall 2027", "Winter 2028", "Spring 2028"]'::jsonb,
  '["Software Engineering Intern", "AI Engineering Intern", "Machine Learning Intern", "Applied AI Intern", "Data Engineering Intern", "Full-Stack Engineering Intern", "Forward Deployed Software Engineer Intern", "Technical Product Intern", "Developer Tools Intern", "Research Engineering Intern", "Civic Technology Intern", "Healthcare Technology Intern", "Fintech Engineering Intern", "Defense Technology Software Intern"]'::jsonb,
  '["software engineering", "artificial intelligence", "machine learning", "LLM applications", "agentic systems", "data engineering", "full-stack development", "civic technology", "healthcare technology", "fintech", "biotechnology", "startup product development", "technical project leadership", "customer-facing engineering", "open-source technology"]'::jsonb,
  '["Python", "JavaScript", "TypeScript", "full-stack development", "data engineering", "LLM agents", "multi-agent systems", "product development", "technical presentations", "technical team coordination"]'::jsonb,
  '["Built Pharmachute Technologies", "Built BioStonk", "Built CivicMesh and civic-data projects", "Built LLM agents and multi-agent systems", "Coordinated technical intern teams", "Built and presented startup products"]'::jsonb,
  '["Internship", "Fellowship", "Research", "Apprenticeship", "Co-op", "University Program"]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM "search_profiles");
