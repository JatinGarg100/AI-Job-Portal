import { Request, Response } from 'express';
import { getCandidateProfileId, getCandidateProfileByUserId } from '../models/profile.model.js';
import { getActiveResume, getCandidateSkills } from '../models/resume.model.js';
import { getJobById, getJobSkills } from '../models/job.model.js';
import {
  calculateMatchScore,
  calculateMissingSkills,
} from '../services/matching.service.js';
import { analyzeMatch } from '../services/gemini.service.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Parses a positive integer from a route param. Returns null on bad input. */
function parseId(param: string | string[] | undefined): number | null {
  if (!param) return null;
  const raw = Array.isArray(param) ? param[0] : param;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Resolves candidateProfileId from req.user.id.
 * Returns null if the user has no candidate profile.
 */
async function resolveCandidateProfileId(userId: number): Promise<number | null> {
  return getCandidateProfileId(userId);
}

// ---------------------------------------------------------------------------
// matchHandler  —  POST /api/ai/match/:jobId
// ---------------------------------------------------------------------------

/**
 * Returns a deterministic match score between the authenticated candidate and
 * the requested job. Optionally enriched with Gemini qualitative analysis;
 * explanation and learning_suggestions are null if Gemini is unavailable.
 *
 * Response shape:
 *   { success: true, data: { match_score, missing_skills, explanation, learning_suggestions } }
 */
export async function matchHandler(req: Request, res: Response): Promise<void> {
  try {
    // 1. Authenticated user
    const userId = req.user!.id;

    // 2. Resolve candidate profile
    const candidateProfileId = await resolveCandidateProfileId(userId);
    if (candidateProfileId === null) {
      res.status(400).json({
        success: false,
        message: 'Candidate profile not found. Please complete your profile first.',
      });
      return;
    }

    // 3. Active resume — required to produce a meaningful score
    const activeResume = await getActiveResume(candidateProfileId);
    if (activeResume === null) {
      res.status(400).json({
        success: false,
        message: 'An active resume is required. Please upload your resume first.',
      });
      return;
    }

    // 4. Validate jobId from route param
    const jobId = parseId(req.params.jobId);
    if (jobId === null) {
      res.status(400).json({ success: false, message: 'Invalid job ID.' });
      return;
    }

    // 5. Fetch job
    const job = await getJobById(jobId);
    if (job === null) {
      res.status(404).json({ success: false, message: 'Job not found.' });
      return;
    }

    // 6. Reject closed jobs
    if (job.status !== 'open') {
      res.status(422).json({
        success: false,
        message: 'This job is closed and no longer accepting applications.',
      });
      return;
    }

    // 7. Fetch skills for both sides
    const candidateSkills = await getCandidateSkills(candidateProfileId);
    const jobSkills        = await getJobSkills(jobId);

    // 8. Resolve full candidate profile (needed for experience / education / location)
    const candidateProfile = await getCandidateProfileByUserId(userId);

    // 9. Deterministic match score — never from req.body
    const { score: matchScore } = calculateMatchScore(
      {
        location:            candidateProfile?.location            ?? null,
        years_of_experience: candidateProfile?.years_of_experience ?? null,
        education_level:     candidateProfile?.education_level     ?? null,
      },
      candidateSkills,
      {
        location:            job.location,
        job_type:            job.job_type,
        experience_required: job.experience_required ?? null,
        education_required:  job.education_required,
      },
      jobSkills
    );

    // 10. Missing skills
    const missingSkills = calculateMissingSkills(candidateSkills, jobSkills);

    // 11. Optional Gemini enrichment — non-blocking; null on any failure
    const geminiResult = await analyzeMatch({
      jobTitle:        job.title,
      jobDescription:  job.description ?? null,
      requiredSkills:  jobSkills.map((s) => s.name),
      candidateSkills: candidateSkills.map((s) => s.name),
      missingSkills:   missingSkills.map((s) => s.name),
      matchScore,
    });

    res.json({
      success: true,
      data: {
        match_score:          matchScore,
        missing_skills:       missingSkills.map((s) => ({ id: s.id, name: s.name })),
        explanation:          geminiResult?.explanation          ?? null,
        learning_suggestions: geminiResult?.learning_suggestions ?? null,
      },
    });
  } catch (err) {
    throw err;  // propagate to Express global error handler
  }
}
