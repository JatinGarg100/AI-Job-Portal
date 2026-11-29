/**
 * matching.service.ts
 *
 * Deterministic resume–job match scoring.
 *
 * Pure functions — no I/O, no database calls, no external API calls.
 * Fully unit-testable and reproducible given the same inputs.
 *
 * Score breakdown (max 100):
 *   Skills:     50 pts  — % of required job skills the candidate holds
 *   Experience: 20 pts  — years_of_experience vs experience_required
 *   Education:  15 pts  — education_level vs education_required (enum rank)
 *   Location:   15 pts  — city/region match or remote
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Minimal candidate fields needed for scoring. */
export interface MatchCandidate {
  location: string | null;
  years_of_experience: number | null;
  education_level: string | null;
}

/** Minimal job fields needed for scoring. */
export interface MatchJob {
  location: string | null;
  job_type: string;
  experience_required: number | null;
  education_required: string;
}

/** A skill record — only the name is used for comparison. */
export interface MatchSkill {
  id: number;
  name: string;
}

/** Per-component breakdown returned alongside the total score. */
export interface MatchScoreBreakdown {
  skills: number;       // 0–50
  experience: number;   // 0–20
  education: number;    // 0–15
  location: number;     // 0–15
}

/** Full result from calculateMatchScore. */
export interface MatchScoreResult {
  score: number;                // 0–100
  breakdown: MatchScoreBreakdown;
}

// ---------------------------------------------------------------------------
// Education rank map
// Uses the actual DB enum values.
// 'other' and unknown values are treated as rank 1 (equivalent to high_school).
// 'any' on the job side means no education requirement.
// ---------------------------------------------------------------------------

const EDU_RANK: Record<string, number> = {
  high_school: 1,
  other:       1,
  bachelors:   2,
  masters:     3,
  phd:         4,
};

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Clamps a number to [0, max]. */
function cap(value: number, max: number): number {
  return Math.min(Math.max(0, value), max);
}

// ---------------------------------------------------------------------------
// Component scorers (each returns a non-negative integer)
// ---------------------------------------------------------------------------

/**
 * Skills component — 0 to 50 pts.
 *
 * Percentage of required job skills matched by the candidate (case-insensitive).
 * If the job requires no skills, the candidate earns full marks (50 pts).
 */
function scoreSkills(candidateSkills: MatchSkill[], jobSkills: MatchSkill[]): number {
  if (jobSkills.length === 0) return 50;

  const candidateSet = new Set(
    candidateSkills.map((s) => s.name.toLowerCase().trim())
  );

  const matched = jobSkills.filter((s) =>
    candidateSet.has(s.name.toLowerCase().trim())
  ).length;

  return cap(Math.round((matched / jobSkills.length) * 50), 50);
}

/**
 * Experience component — 0 to 20 pts.
 *
 * - Either value null  → neutral (10 pts)
 * - Candidate meets or exceeds requirement → 20 pts
 * - Candidate is exactly 1 year below → 10 pts
 * - Candidate is 2+ years below → 0 pts
 */
function scoreExperience(
  candidateYears: number | null,
  requiredYears: number | null
): number {
  if (candidateYears === null || requiredYears === null) return 10;

  const delta = candidateYears - requiredYears;
  if (delta >= 0)  return 20;
  if (delta >= -1) return 10;
  return 0;
}

/**
 * Education component — 0 to 15 pts.
 *
 * - job.education_required is 'any' → full 15 pts
 * - candidate or required level is null/unknown → full 15 pts (benefit of doubt)
 * - candidate rank ≥ required rank → 15 pts
 * - candidate rank is exactly one level below → 7 pts
 * - candidate rank is two or more levels below → 0 pts
 */
function scoreEducation(
  candidateLevel: string | null,
  requiredLevel: string
): number {
  if (!requiredLevel || requiredLevel === 'any') return 15;
  if (!candidateLevel) return 15;

  const candidateRank = EDU_RANK[candidateLevel] ?? 1;
  const requiredRank  = EDU_RANK[requiredLevel]  ?? 1;

  const delta = candidateRank - requiredRank;
  if (delta >= 0)  return 15;
  if (delta === -1) return 7;
  return 0;
}

/**
 * Location component — 0 to 15 pts.
 *
 * - Job is remote (job_type === 'remote' OR job.location === 'remote') → 15 pts
 * - Candidate location matches job location (case-insensitive, trimmed) → 15 pts
 * - Otherwise → 0 pts
 */
function scoreLocation(
  candidateLocation: string | null,
  jobLocation: string | null,
  jobType: string
): number {
  // Remote job — location irrelevant
  if (
    jobType.toLowerCase() === 'remote' ||
    jobLocation?.toLowerCase().trim() === 'remote'
  ) {
    return 15;
  }

  if (!candidateLocation || !jobLocation) return 0;

  return candidateLocation.toLowerCase().trim() ===
    jobLocation.toLowerCase().trim()
    ? 15
    : 0;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Calculates a deterministic 0–100 match score between a candidate and a job.
 *
 * Pure function — no I/O, no database calls, no randomness.
 */
export function calculateMatchScore(
  candidate: MatchCandidate,
  candidateSkills: MatchSkill[],
  job: MatchJob,
  jobSkills: MatchSkill[]
): MatchScoreResult {
  const breakdown: MatchScoreBreakdown = {
    skills:     scoreSkills(candidateSkills, jobSkills),
    experience: scoreExperience(candidate.years_of_experience, job.experience_required),
    education:  scoreEducation(candidate.education_level, job.education_required),
    location:   scoreLocation(candidate.location, job.location, job.job_type),
  };

  const score = cap(
    breakdown.skills + breakdown.experience + breakdown.education + breakdown.location,
    100
  );

  return { score, breakdown };
}

/**
 * Returns the required job skills that the candidate does not have.
 * Comparison is case-insensitive.
 *
 * Pure function — no I/O, no database calls.
 */
export function calculateMissingSkills(
  candidateSkills: MatchSkill[],
  jobSkills: MatchSkill[]
): MatchSkill[] {
  const candidateSet = new Set(
    candidateSkills.map((s) => s.name.toLowerCase().trim())
  );

  return jobSkills.filter(
    (s) => !candidateSet.has(s.name.toLowerCase().trim())
  );
}
