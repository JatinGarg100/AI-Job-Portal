import { Request, Response } from 'express';
import { getCandidateProfileId, getCandidateProfileByUserId } from '../models/profile.model.js';
import { getActiveResume, getCandidateSkills } from '../models/resume.model.js';
import { getJobById, getJobSkills } from '../models/job.model.js';
import {
  applyToJob,
  getApplicationsByCandidate,
  getApplicationsByJob,
  updateApplicationStatus,
  withdrawApplication,
  getApplicationTimeline,
  recordStatusHistory,
  getSavedJobs,
  saveJob,
  unsaveJob,
  VALID_APPLICATION_STATUSES,
} from '../models/application.model.js';
import { createNotification } from '../models/notification.model.js';
import { calculateMatchScore } from '../services/matching.service.js';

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

/** Returns true when err is a MySQL duplicate-entry error (code 1062). */
function isDuplicateEntryError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === 'ER_DUP_ENTRY'
  );
}

// ---------------------------------------------------------------------------
// applyHandler  —  POST /api/applications/:id
// ---------------------------------------------------------------------------

export async function applyHandler(req: Request, res: Response): Promise<void> {
  try {
    // a. Authenticated user ID from JWT
    const userId = req.user!.id;

    // b. Resolve candidate profile
    const candidateProfileId = await resolveCandidateProfileId(userId);

    // c. No profile → 400
    if (candidateProfileId === null) {
      res.status(400).json({
        success: false,
        message: 'Candidate profile not found. Please complete your profile before applying.',
      });
      return;
    }

    // d. Active resume
    const activeResume = await getActiveResume(candidateProfileId);

    // e. No active resume → 400
    if (activeResume === null) {
      res.status(400).json({
        success: false,
        message: 'An active resume is required to apply for a job. Please upload your resume first.',
      });
      return;
    }

    // f. Validate jobId from route param
    const jobId = parseId(req.params.id);
    if (jobId === null) {
      res.status(400).json({ success: false, message: 'Invalid job ID.' });
      return;
    }

    // g. Fetch job
    const job = await getJobById(jobId);

    // h. Job not found → 404
    if (job === null) {
      res.status(404).json({ success: false, message: 'Job not found.' });
      return;
    }

    // i. Closed job → 422
    if (job.status !== 'open') {
      res.status(422).json({
        success: false,
        message: 'This job is no longer accepting applications.',
      });
      return;
    }

    // j. Candidate skills
    const candidateSkills = await getCandidateSkills(candidateProfileId);

    // k. Job skills
    const jobSkills = await getJobSkills(jobId);

    // l. Deterministic match score — never from req.body
    const candidateProfile = await getCandidateProfileByUserId(userId);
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

    // n. Optional cover note — never trust candidate_id/resume_id/match_score from body
    const coverNote: string | null =
      typeof req.body.cover_note === 'string' && req.body.cover_note.trim()
        ? req.body.cover_note.trim()
        : null;

    // m. Insert application
    const application = await applyToJob(
      candidateProfileId,
      jobId,
      activeResume.id,
      matchScore,
      coverNote,
      userId
    );

    // Create notification for recruiter
    try {
      await createNotification(
        job.recruiter_id,
        'New Candidate Application',
        `A candidate has applied for your "${job.title}" position.`,
        'new_application',
        application.id
      );
    } catch {
      // Non-blocking notification creation
    }

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully.',
      data: application,
    });
  } catch (err) {
    // o. Duplicate application → 409
    if (isDuplicateEntryError(err)) {
      res.status(409).json({
        success: false,
        message: 'You have already applied for this job.',
      });
      return;
    }
    throw err;  // propagate to Express global error handler
  }
}

// ---------------------------------------------------------------------------
// getMyApplicationsHandler  —  GET /api/applications/mine
// ---------------------------------------------------------------------------

export async function getMyApplicationsHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const candidateProfileId = await resolveCandidateProfileId(req.user!.id);

    if (candidateProfileId === null) {
      res.json({ success: true, data: [] });
      return;
    }

    const applications = await getApplicationsByCandidate(candidateProfileId);
    res.json({ success: true, data: applications });
  } catch (err) {
    throw err;
  }
}

// ---------------------------------------------------------------------------
// getSavedJobsHandler  —  GET /api/applications/saved
// ---------------------------------------------------------------------------

export async function getSavedJobsHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const candidateProfileId = await resolveCandidateProfileId(req.user!.id);

    if (candidateProfileId === null) {
      res.json({ success: true, data: [] });
      return;
    }

    const saved = await getSavedJobs(candidateProfileId);
    res.json({ success: true, data: saved });
  } catch (err) {
    throw err;
  }
}

// ---------------------------------------------------------------------------
// saveJobHandler  —  POST /api/applications/save/:id
// ---------------------------------------------------------------------------

export async function saveJobHandler(req: Request, res: Response): Promise<void> {
  try {
    const jobId = parseId(req.params.id);
    if (jobId === null) {
      res.status(400).json({ success: false, message: 'Invalid job ID.' });
      return;
    }

    const job = await getJobById(jobId);
    if (job === null) {
      res.status(404).json({ success: false, message: 'Job not found.' });
      return;
    }

    const candidateProfileId = await resolveCandidateProfileId(req.user!.id);
    if (candidateProfileId === null) {
      res.status(400).json({
        success: false,
        message: 'Candidate profile not found.',
      });
      return;
    }

    await saveJob(candidateProfileId, jobId);
    res.json({ success: true, message: 'Job saved.' });
  } catch (err) {
    throw err;
  }
}

// ---------------------------------------------------------------------------
// unsaveJobHandler  —  DELETE /api/applications/save/:id
// ---------------------------------------------------------------------------

export async function unsaveJobHandler(req: Request, res: Response): Promise<void> {
  try {
    const jobId = parseId(req.params.id);
    if (jobId === null) {
      res.status(400).json({ success: false, message: 'Invalid job ID.' });
      return;
    }

    const candidateProfileId = await resolveCandidateProfileId(req.user!.id);
    if (candidateProfileId === null) {
      res.status(400).json({
        success: false,
        message: 'Candidate profile not found.',
      });
      return;
    }

    await unsaveJob(candidateProfileId, jobId);
    res.json({ success: true, message: 'Job removed from saved list.' });
  } catch (err) {
    throw err;
  }
}

// ---------------------------------------------------------------------------
// getJobApplicantsHandler  —  GET /api/applications/job/:id   (recruiter only)
// ---------------------------------------------------------------------------

export async function getJobApplicantsHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const jobId = parseId(req.params.id);
    if (jobId === null) {
      res.status(400).json({ success: false, message: 'Invalid job ID.' });
      return;
    }

    const job = await getJobById(jobId);
    if (job === null) {
      res.status(404).json({ success: false, message: 'Job not found.' });
      return;
    }

    // Ownership check — recruiter must own this job
    if (job.recruiter_id !== req.user!.id) {
      res.status(403).json({ success: false, message: 'Forbidden.' });
      return;
    }

    const applicants = await getApplicationsByJob(jobId);
    res.json({ success: true, data: applicants });
  } catch (err) {
    throw err;
  }
}

// ---------------------------------------------------------------------------
// updateStatusHandler  —  PATCH /api/applications/:id/status  (recruiter only)
// ---------------------------------------------------------------------------

export async function updateStatusHandler(req: Request, res: Response): Promise<void> {
  try {
    const applicationId = parseId(req.params.id);
    if (applicationId === null) {
      res.status(400).json({ success: false, message: 'Invalid application ID.' });
      return;
    }

    const { status } = req.body;

    // Validate status before any DB work
    if (!status || !VALID_APPLICATION_STATUSES.has(status)) {
      res.status(422).json({
        success: false,
        message: `Invalid status. Must be one of: ${[...VALID_APPLICATION_STATUSES].join(', ')}`,
      });
      return;
    }

    // Fetch the application to identify its job, recruiter_id, candidate user_id, and job title
    const [rows] = await (await import('../config/database.js')).default.query<
      Array<{
        id: number;
        job_id: number;
        recruiter_id: number;
        candidate_user_id: number;
        job_title: string;
      } & import('mysql2').RowDataPacket>
    >(
      `SELECT a.id, a.job_id, j.recruiter_id, j.title AS job_title, cp.user_id AS candidate_user_id
       FROM applications a
       JOIN jobs j ON a.job_id = j.id
       JOIN candidate_profiles cp ON a.candidate_id = cp.id
       WHERE a.id = ?`,
      [applicationId]
    );

    if (rows.length === 0) {
      res.status(404).json({ success: false, message: 'Application not found.' });
      return;
    }

    // Ownership check — must own the job
    if (rows[0].recruiter_id !== req.user!.id) {
      res.status(403).json({ success: false, message: 'Forbidden.' });
      return;
    }

    const note = typeof req.body.note === 'string' && req.body.note.trim() ? req.body.note.trim() : null;
    const updated = await updateApplicationStatus(applicationId, status, req.user!.id, note);

    if (updated === null) {
      res.status(404).json({ success: false, message: 'Application not found.' });
      return;
    }

    // Create notification for the candidate
    try {
      const statusLabels: Record<string, string> = {
        applied: 'Submitted',
        under_review: 'Under Review',
        shortlisted: 'Shortlisted',
        interview: 'Interview Stage',
        selected: 'Selected / Offer',
        rejected: 'Archived / Not Selected',
      };
      const label = statusLabels[status] ?? status;
      await createNotification(
        rows[0].candidate_user_id,
        `Application Update: ${rows[0].job_title}`,
        `Your application for "${rows[0].job_title}" has been updated to "${label}".`,
        'application_status_changed',
        applicationId
      );
    } catch {
      // Non-blocking notification creation
    }

    res.json({
      success: true,
      message: 'Application status updated.',
      data: updated,
    });
  } catch (err) {
    throw err;
  }
}

// ---------------------------------------------------------------------------
// getApplicationTimelineHandler  —  GET /api/applications/:id/timeline
// ---------------------------------------------------------------------------

export async function getApplicationTimelineHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const applicationId = parseId(req.params.id);
    if (applicationId === null) {
      res.status(400).json({ success: false, message: 'Invalid application ID.' });
      return;
    }

    const [rows] = await (await import('../config/database.js')).default.query<
      Array<{
        id: number;
        status: string;
        applied_at: Date;
        candidate_id: number;
        candidate_user_id: number;
        job_id: number;
        job_title: string;
        recruiter_id: number;
        company_name: string;
      } & import('mysql2').RowDataPacket>
    >(
      `SELECT
         a.id,
         a.status,
         a.applied_at,
         a.candidate_id,
         cp.user_id AS candidate_user_id,
         j.id AS job_id,
         j.title AS job_title,
         j.recruiter_id,
         comp.company_name
       FROM applications a
       JOIN candidate_profiles cp ON a.candidate_id = cp.id
       JOIN jobs j ON a.job_id = j.id
       JOIN company_profiles comp ON j.company_id = comp.id
       WHERE a.id = ?`,
      [applicationId]
    );

    if (rows.length === 0) {
      res.status(404).json({ success: false, message: 'Application not found.' });
      return;
    }

    const appData = rows[0];
    const isCandidateOwner =
      req.user!.role === 'candidate' && req.user!.id === appData.candidate_user_id;
    const isRecruiterOwner =
      req.user!.role === 'recruiter' && req.user!.id === appData.recruiter_id;

    if (!isCandidateOwner && !isRecruiterOwner) {
      res.status(403).json({ success: false, message: 'Forbidden.' });
      return;
    }

    let timeline = await getApplicationTimeline(applicationId);

    // If timeline is empty (legacy application before migration), backfill initial entry
    if (timeline.length === 0) {
      await recordStatusHistory(
        applicationId,
        null,
        'applied',
        appData.candidate_user_id,
        'Application submitted by candidate'
      );
      timeline = await getApplicationTimeline(applicationId);
    }

    res.json({
      success: true,
      data: {
        application_id: appData.id,
        job_id: appData.job_id,
        job_title: appData.job_title,
        company_name: appData.company_name,
        current_status: appData.status,
        applied_at: appData.applied_at,
        timeline,
      },
    });
  } catch (err) {
    throw err;
  }
}

// ---------------------------------------------------------------------------
// withdrawApplicationHandler  —  PATCH /api/applications/:id/withdraw (candidate)
// ---------------------------------------------------------------------------

export async function withdrawApplicationHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const applicationId = parseId(req.params.id);
    if (applicationId === null) {
      res.status(400).json({ success: false, message: 'Invalid application ID.' });
      return;
    }

    const candidateProfileId = await resolveCandidateProfileId(req.user!.id);
    if (candidateProfileId === null) {
      res.status(400).json({
        success: false,
        message: 'Candidate profile not found. Only candidates with profiles can withdraw applications.',
      });
      return;
    }

    const note =
      typeof req.body?.note === 'string' && req.body.note.trim()
        ? req.body.note.trim()
        : 'Application withdrawn by candidate';

    const result = await withdrawApplication(
      applicationId,
      candidateProfileId,
      req.user!.id,
      note
    );

    if (!result.success) {
      const statusCode =
        result.code === 'NOT_FOUND'
          ? 404
          : result.code === 'FORBIDDEN'
          ? 403
          : 400;

      res.status(statusCode).json({
        success: false,
        message: result.message,
      });
      return;
    }

    // Trigger in-app notification to the recruiter
    try {
      await createNotification(
        result.recruiterId,
        `Application Withdrawn: ${result.jobTitle}`,
        `A candidate has withdrawn their application for "${result.jobTitle}".`,
        'application_withdrawn',
        applicationId
      );
    } catch {
      // Non-blocking notification creation
    }

    res.json({
      success: true,
      message: 'Application successfully withdrawn.',
      data: result.data,
    });
  } catch (err) {
    throw err;
  }
}
