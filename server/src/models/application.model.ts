import pool from '../config/database.js';
import { RowDataPacket, OkPacket } from 'mysql2/promise';

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

export type ApplicationStatus =
  | 'applied'
  | 'under_review'
  | 'shortlisted'
  | 'interview'
  | 'selected'
  | 'rejected'
  | 'withdrawn';

export const VALID_APPLICATION_STATUSES: ReadonlySet<ApplicationStatus> = new Set([
  'applied',
  'under_review',
  'shortlisted',
  'interview',
  'selected',
  'rejected',
  'withdrawn',
]);

/** Full applications row returned after insert. */
export interface ApplicationRow extends RowDataPacket {
  id: number;
  candidate_id: number;   // → candidate_profiles.id
  job_id: number;
  resume_id: number;
  status: ApplicationStatus;
  match_score: number | null;
  cover_note: string | null;
  applied_at: Date;
}

/** Application enriched with job + company info — for candidate-facing list. */
export interface CandidateApplicationRow extends RowDataPacket {
  id: number;
  job_id: number;
  job_title: string;
  company_name: string;
  resume_id: number;
  match_score: number | null;
  cover_note: string | null;
  status: ApplicationStatus;
  applied_at: Date;
}

/** Application enriched with candidate profile info — for recruiter-facing list. */
export interface RecruiterApplicationRow extends RowDataPacket {
  id: number;
  candidate_id: number;    // candidate_profiles.id
  candidate_name: string | null;
  candidate_location: string | null;
  candidate_experience: number | null;
  candidate_education: string | null;
  resume_id: number;
  match_score: number | null;
  cover_note: string | null;
  status: ApplicationStatus;
  applied_at: Date;
}

/** Status transition history row for application timeline. */
export interface ApplicationStatusHistoryRow extends RowDataPacket {
  id: number;
  application_id: number;
  previous_status: ApplicationStatus | null;
  new_status: ApplicationStatus;
  changed_by: number;
  changed_by_name?: string | null;
  changed_at: Date;
  note: string | null;
}

/** A saved job enriched with job and company details. */
export interface SavedJobRow extends RowDataPacket {
  job_id: number;
  title: string;
  company_name: string;
  location: string | null;
  job_type: string;
  salary_range: string | null;
  status: 'open' | 'closed';
  created_at: Date;
  saved_at: Date;
  // Populated after the batch skills fetch
  required_skills: Array<{ id: number; name: string }>;
}

// ---------------------------------------------------------------------------
// applyToJob
// ---------------------------------------------------------------------------

/**
 * Inserts a new row into `applications`.
 *
 * - candidateProfileId MUST be `candidate_profiles.id`, never `users.id`.
 * - match_score is pre-computed by the caller (calculateMatchScore); the model
 *   never calculates it.
 * - Duplicate applications (same candidate_id + job_id) will cause MySQL to
 *   throw error code 1062 — the caller/controller is responsible for catching
 *   that and returning HTTP 409.
 *
 * Returns the inserted ApplicationRow.
 */
export async function applyToJob(
  candidateProfileId: number,
  jobId: number,
  resumeId: number,
  matchScore: number | null,
  coverNote: string | null,
  userId?: number
): Promise<ApplicationRow> {
  const [result] = await pool.query<OkPacket>(
    `INSERT INTO applications
       (candidate_id, job_id, resume_id, match_score, cover_note)
     VALUES (?, ?, ?, ?, ?)`,
    [candidateProfileId, jobId, resumeId, matchScore, coverNote]
  );

  // Automatically insert initial history record
  let actorId = userId;
  if (!actorId) {
    const [cpRows] = await pool.query<Array<{ user_id: number } & RowDataPacket>>(
      'SELECT user_id FROM candidate_profiles WHERE id = ?',
      [candidateProfileId]
    );
    actorId = cpRows[0]?.user_id;
  }

  if (actorId) {
    await pool.query(
      `INSERT INTO application_status_history
         (application_id, previous_status, new_status, changed_by, note)
       VALUES (?, NULL, 'applied', ?, 'Application submitted by candidate')`,
      [result.insertId, actorId]
    );
  }

  const [rows] = await pool.query<ApplicationRow[]>(
    'SELECT * FROM applications WHERE id = ?',
    [result.insertId]
  );
  return rows[0];
}

// ---------------------------------------------------------------------------
// getApplicationsByCandidate
// ---------------------------------------------------------------------------

/**
 * Returns all applications for the given candidate, joined with job and
 * company data.  Sorted newest first (applied_at DESC).
 *
 * Only returns rows where applications.candidate_id = candidateProfileId
 * (candidate_profiles.id — never users.id).
 */
export async function getApplicationsByCandidate(
  candidateProfileId: number
): Promise<CandidateApplicationRow[]> {
  const [rows] = await pool.query<CandidateApplicationRow[]>(
    `SELECT
       a.id,
       a.job_id,
       j.title          AS job_title,
       cp.company_name,
       a.resume_id,
       a.match_score,
       a.cover_note,
       a.status,
       a.applied_at
     FROM applications a
     JOIN jobs             j  ON a.job_id     = j.id
     JOIN company_profiles cp ON j.company_id = cp.id
     WHERE a.candidate_id = ?
     ORDER BY a.applied_at DESC`,
    [candidateProfileId]
  );
  return rows;
}

// ---------------------------------------------------------------------------
// getApplicationsByJob
// ---------------------------------------------------------------------------

/**
 * Returns all applications for the given job, joined with candidate profile
 * data.  Sorted by match_score DESC (highest match shown first) per Phase 6
 * requirements.
 *
 * Intended for recruiter use — the controller must verify that the requesting
 * user owns the job before calling this function.
 */
export async function getApplicationsByJob(
  jobId: number
): Promise<RecruiterApplicationRow[]> {
  const [rows] = await pool.query<RecruiterApplicationRow[]>(
    `SELECT
       a.id,
       a.candidate_id,
       cand.full_name       AS candidate_name,
       cand.location        AS candidate_location,
       cand.years_of_experience AS candidate_experience,
       cand.education_level AS candidate_education,
       a.resume_id,
       a.match_score,
       a.cover_note,
       a.status,
       a.applied_at
     FROM applications a
     JOIN candidate_profiles cand ON a.candidate_id = cand.id
     WHERE a.job_id = ?
     ORDER BY a.match_score DESC`,
    [jobId]
  );
  return rows;
}

// ---------------------------------------------------------------------------
// updateApplicationStatus
// ---------------------------------------------------------------------------

/**
 * Updates the status of a single application row.
 *
 * Rejects unknown status values before executing SQL so an invalid value never
 * reaches the database.
 *
 * The caller (controller) is responsible for verifying that the requesting
 * recruiter owns the job the application belongs to.
 *
 * Returns the updated ApplicationRow, or null if the application does not exist.
 */
export async function updateApplicationStatus(
  applicationId: number,
  status: string,
  changedBy?: number,
  note?: string | null
): Promise<ApplicationRow | null> {
  if (!VALID_APPLICATION_STATUSES.has(status as ApplicationStatus)) {
    throw new Error(
      `Invalid application status "${status}". ` +
      `Must be one of: ${[...VALID_APPLICATION_STATUSES].join(', ')}`
    );
  }

  const [existingRows] = await pool.query<ApplicationRow[]>(
    'SELECT * FROM applications WHERE id = ?',
    [applicationId]
  );
  const currentApp = existingRows[0];
  if (!currentApp) {
    return null;
  }

  // Only update and insert history if the status actually changed
  if (currentApp.status !== status) {
    await pool.query(
      'UPDATE applications SET status = ? WHERE id = ?',
      [status, applicationId]
    );

    if (changedBy) {
      await pool.query(
        `INSERT INTO application_status_history
           (application_id, previous_status, new_status, changed_by, note)
         VALUES (?, ?, ?, ?, ?)`,
        [applicationId, currentApp.status, status, changedBy, note || null]
      );
    }
  }

  const [rows] = await pool.query<ApplicationRow[]>(
    'SELECT * FROM applications WHERE id = ?',
    [applicationId]
  );
  return rows[0] ?? null;
}

// ---------------------------------------------------------------------------
// withdrawApplication
// ---------------------------------------------------------------------------

export type WithdrawResult =
  | { success: true; data: ApplicationRow; recruiterId: number; jobTitle: string }
  | { success: false; code: 'NOT_FOUND'; message: string }
  | { success: false; code: 'FORBIDDEN'; message: string }
  | { success: false; code: 'ALREADY_WITHDRAWN'; message: string }
  | { success: false; code: 'TERMINAL_STATE'; message: string };

/**
 * Safely withdraws an application on behalf of an authenticated candidate.
 * Verifies application ownership and checks eligibility.
 * Runs status change and history insertion within a database transaction.
 */
export async function withdrawApplication(
  applicationId: number,
  candidateProfileId: number,
  userId: number,
  note: string | null = 'Application withdrawn by candidate'
): Promise<WithdrawResult> {
  const [rows] = await pool.query<
    Array<{
      id: number;
      candidate_id: number;
      job_id: number;
      resume_id: number;
      status: ApplicationStatus;
      match_score: number | null;
      cover_note: string | null;
      applied_at: Date;
      recruiter_id: number;
      job_title: string;
    } & RowDataPacket>
  >(
    `SELECT a.*, j.recruiter_id, j.title AS job_title
     FROM applications a
     JOIN jobs j ON a.job_id = j.id
     WHERE a.id = ?`,
    [applicationId]
  );

  const app = rows[0];
  if (!app) {
    return { success: false, code: 'NOT_FOUND', message: 'Application not found.' };
  }

  if (app.candidate_id !== candidateProfileId) {
    return { success: false, code: 'FORBIDDEN', message: 'You are not authorized to withdraw this application.' };
  }

  if (app.status === 'withdrawn') {
    return { success: false, code: 'ALREADY_WITHDRAWN', message: 'This application has already been withdrawn.' };
  }

  if (app.status === 'selected') {
    return {
      success: false,
      code: 'TERMINAL_STATE',
      message: 'Cannot withdraw an application that has already received an offer or been selected.',
    };
  }

  if (app.status === 'rejected') {
    return {
      success: false,
      code: 'TERMINAL_STATE',
      message: 'Cannot withdraw an application that has already been closed or not selected.',
    };
  }

  // Atomic database transaction
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    await connection.query(
      'UPDATE applications SET status = ? WHERE id = ?',
      ['withdrawn', applicationId]
    );

    await connection.query(
      `INSERT INTO application_status_history
         (application_id, previous_status, new_status, changed_by, note)
       VALUES (?, ?, 'withdrawn', ?, ?)`,
      [applicationId, app.status, userId, note || 'Application withdrawn by candidate']
    );

    await connection.commit();

    const [updatedRows] = await pool.query<ApplicationRow[]>(
      'SELECT * FROM applications WHERE id = ?',
      [applicationId]
    );

    return {
      success: true,
      data: updatedRows[0],
      recruiterId: app.recruiter_id,
      jobTitle: app.job_title,
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

// ---------------------------------------------------------------------------
// getApplicationTimeline & recordStatusHistory
// ---------------------------------------------------------------------------

/**
 * Returns complete timeline history entries for an application, sorted chronologically.
 */
export async function getApplicationTimeline(
  applicationId: number
): Promise<ApplicationStatusHistoryRow[]> {
  const [rows] = await pool.query<ApplicationStatusHistoryRow[]>(
    `SELECT
       ash.id,
       ash.application_id,
       ash.previous_status,
       ash.new_status,
       ash.changed_by,
       COALESCE(cp.full_name, com.company_name, u.email) AS changed_by_name,
       ash.changed_at,
       ash.note
     FROM application_status_history ash
     JOIN users u ON ash.changed_by = u.id
     LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
     LEFT JOIN company_profiles com ON com.user_id = u.id
     WHERE ash.application_id = ?
     ORDER BY ash.changed_at ASC, ash.id ASC`,
    [applicationId]
  );
  return rows;
}

/**
 * Manually records a status history entry.
 */
export async function recordStatusHistory(
  applicationId: number,
  previousStatus: ApplicationStatus | null,
  newStatus: ApplicationStatus,
  changedBy: number,
  note: string | null = null
): Promise<void> {
  await pool.query(
    `INSERT INTO application_status_history
       (application_id, previous_status, new_status, changed_by, note)
     VALUES (?, ?, ?, ?, ?)`,
    [applicationId, previousStatus, newStatus, changedBy, note]
  );
}

// ---------------------------------------------------------------------------
// getSavedJobs
// ---------------------------------------------------------------------------

/**
 * Returns the jobs saved by the given candidate, enriched with job and company
 * details, sorted newest-saved first.
 *
 * Required skills are fetched in a single batch query (no N+1).
 */
export async function getSavedJobs(
  candidateProfileId: number
): Promise<SavedJobRow[]> {
  type SavedJobBaseRow = SavedJobRow & RowDataPacket;

  const [jobRows] = await pool.query<SavedJobBaseRow[]>(
    `SELECT
       j.id           AS job_id,
       j.title,
       cp.company_name,
       j.location,
       j.job_type,
       j.salary_range,
       j.status,
       j.created_at,
       sj.saved_at
     FROM saved_jobs sj
     JOIN jobs             j  ON sj.job_id     = j.id
     JOIN company_profiles cp ON j.company_id  = cp.id
     WHERE sj.candidate_id = ?
     ORDER BY sj.saved_at DESC`,
    [candidateProfileId]
  );

  if (jobRows.length === 0) return [];

  // Batch-fetch skills for all saved jobs (single IN query — no N+1)
  type SkillWithJobId = RowDataPacket & { job_id: number; id: number; name: string };
  const jobIds = jobRows.map((j) => j.job_id);
  const placeholders = jobIds.map(() => '?').join(', ');
  const [skillRows] = await pool.query<SkillWithJobId[]>(
    `SELECT js.job_id, s.id, s.name
     FROM job_skills js
     JOIN skills s ON js.skill_id = s.id
     WHERE js.job_id IN (${placeholders})
     ORDER BY s.name`,
    jobIds
  );

  const skillsByJob = new Map<number, Array<{ id: number; name: string }>>();
  for (const row of skillRows) {
    if (!skillsByJob.has(row.job_id)) skillsByJob.set(row.job_id, []);
    skillsByJob.get(row.job_id)!.push({ id: row.id, name: row.name });
  }

  return jobRows.map((j) => ({
    ...j,
    required_skills: skillsByJob.get(j.job_id) ?? [],
  })) as SavedJobRow[];
}

// ---------------------------------------------------------------------------
// saveJob
// ---------------------------------------------------------------------------

/**
 * Saves a job for the given candidate.
 *
 * Uses INSERT IGNORE to silently ignore duplicate saves (the composite PK
 * already enforces uniqueness — re-saving the same job is a no-op).
 *
 * candidateProfileId MUST be candidate_profiles.id, never users.id.
 */
export async function saveJob(
  candidateProfileId: number,
  jobId: number
): Promise<void> {
  await pool.query(
    'INSERT IGNORE INTO saved_jobs (candidate_id, job_id) VALUES (?, ?)',
    [candidateProfileId, jobId]
  );
}

// ---------------------------------------------------------------------------
// unsaveJob
// ---------------------------------------------------------------------------

/**
 * Removes the saved relationship between the given candidate and job.
 *
 * The WHERE clause is scoped to candidateProfileId so a candidate can only
 * remove their own saved jobs — never another candidate's.
 */
export async function unsaveJob(
  candidateProfileId: number,
  jobId: number
): Promise<void> {
  await pool.query(
    'DELETE FROM saved_jobs WHERE candidate_id = ? AND job_id = ?',
    [candidateProfileId, jobId]
  );
}
