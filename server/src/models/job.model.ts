import pool from '../config/database.js';
import { RowDataPacket, OkPacket } from 'mysql2/promise';

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

export interface JobRow extends RowDataPacket {
  id: number;
  company_id: number;
  recruiter_id: number;
  title: string;
  description: string | null;
  location: string | null;
  job_type: 'full-time' | 'part-time' | 'internship' | 'remote';
  salary_range: string | null;
  experience_required: number | null;
  education_required: 'high_school' | 'bachelors' | 'masters' | 'phd' | 'other' | 'any';
  status: 'open' | 'closed';
  created_at: Date;
  // Joined fields — present only on queries that JOIN company_profiles
  company_name?: string;
}

export interface JobWithSkills extends JobRow {
  required_skills: SkillRow[];
}

export interface SkillRow extends RowDataPacket {
  id: number;
  name: string;
}

export interface CreateJobData {
  company_id: number;
  recruiter_id: number;
  title: string;
  description: string | null;
  location: string | null;
  job_type: 'full-time' | 'part-time' | 'internship' | 'remote';
  salary_range: string | null;
  experience_required: number | null;
  education_required: 'high_school' | 'bachelors' | 'masters' | 'phd' | 'other' | 'any';
}

export interface UpdateJobData {
  title?: string;
  description?: string | null;
  location?: string | null;
  job_type?: 'full-time' | 'part-time' | 'internship' | 'remote';
  salary_range?: string | null;
  experience_required?: number | null;
  education_required?: 'high_school' | 'bachelors' | 'masters' | 'phd' | 'other' | 'any';
}

// ---------------------------------------------------------------------------
// Job search
// ---------------------------------------------------------------------------

export interface JobSearchParams {
  keyword?: string;
  job_type?: string;
  location?: string;
  page: number;    // 1-based, already validated by caller
  limit: number;   // already validated by caller
}

export interface JobSearchResult {
  jobs: JobWithSkills[];
  total: number;
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------

/**
 * Inserts a new job row and returns the created job (with company_name joined).
 */
export async function createJob(data: CreateJobData): Promise<JobRow> {
  const [result] = await pool.query<OkPacket>(
    `INSERT INTO jobs
       (company_id, recruiter_id, title, description, location, job_type,
        salary_range, experience_required, education_required)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.company_id,
      data.recruiter_id,
      data.title,
      data.description,
      data.location,
      data.job_type,
      data.salary_range,
      data.experience_required,
      data.education_required,
    ]
  );

  return getJobByIdOrThrow(result.insertId);
}

/**
 * Returns a single job by ID with company_name joined, or null if not found.
 */
export async function getJobById(jobId: number): Promise<JobRow | null> {
  const [rows] = await pool.query<JobRow[]>(
    `SELECT j.*, cp.company_name
     FROM jobs j
     JOIN company_profiles cp ON j.company_id = cp.id
     WHERE j.id = ?`,
    [jobId]
  );
  return rows[0] ?? null;
}

/**
 * Returns all jobs for a recruiter (any status), each including required skills.
 * Returns an empty array when the recruiter has no jobs.
 */
export async function getJobsByRecruiter(recruiterId: number): Promise<JobWithSkills[]> {
  const [jobRows] = await pool.query<JobRow[]>(
    `SELECT j.*, cp.company_name
     FROM jobs j
     JOIN company_profiles cp ON j.company_id = cp.id
     WHERE j.recruiter_id = ?
     ORDER BY j.created_at DESC`,
    [recruiterId]
  );

  if (jobRows.length === 0) return [];

  // Fetch required skills for all returned jobs in a single query
  const jobIds = jobRows.map((j) => j.id);
  const placeholders = jobIds.map(() => '?').join(', ');
  const [skillRows] = await pool.query<(SkillRow & { job_id: number })[]>(
    `SELECT js.job_id, s.id, s.name
     FROM job_skills js
     JOIN skills s ON js.skill_id = s.id
     WHERE js.job_id IN (${placeholders})
     ORDER BY s.name`,
    jobIds
  );

  // Group skills by job_id
  const skillsByJob = new Map<number, SkillRow[]>();
  for (const row of skillRows) {
    const { job_id, ...skill } = row;
    if (!skillsByJob.has(job_id)) skillsByJob.set(job_id, []);
    skillsByJob.get(job_id)!.push(skill as SkillRow);
  }

  return jobRows.map((job) => ({
    ...job,
    required_skills: skillsByJob.get(job.id) ?? [],
  })) as JobWithSkills[];
}

/**
 * Updates editable fields of a job and returns the updated row.
 * Ownership is NOT checked here — the controller is responsible.
 */
export async function updateJob(jobId: number, data: UpdateJobData): Promise<JobRow> {
  await pool.query(
    `UPDATE jobs
     SET title               = COALESCE(?, title),
         description         = ?,
         location            = ?,
         job_type            = COALESCE(?, job_type),
         salary_range        = ?,
         experience_required = ?,
         education_required  = COALESCE(?, education_required)
     WHERE id = ?`,
    [
      data.title               ?? null,
      data.description         ?? null,
      data.location            ?? null,
      data.job_type            ?? null,
      data.salary_range        ?? null,
      data.experience_required ?? null,
      data.education_required  ?? null,
      jobId,
    ]
  );

  return getJobByIdOrThrow(jobId);
}

/**
 * Soft-deletes a job by setting status = 'closed'.
 * Does NOT physically delete the row — preserves application history.
 * Ownership is NOT checked here — the controller is responsible.
 */
export async function softDeleteJob(jobId: number): Promise<JobRow> {
  await pool.query(
    "UPDATE jobs SET status = 'closed' WHERE id = ?",
    [jobId]
  );
  return getJobByIdOrThrow(jobId);
}

// ---------------------------------------------------------------------------
// Job skills
// ---------------------------------------------------------------------------

/**
 * Replaces the required skills for a job with the supplied list.
 * Each name is normalised to lowercase and trimmed; duplicates are removed.
 * Upserts skills into the catalogue, then rebuilds job_skills for this job.
 * If skillNames is empty, all existing job_skills rows are removed.
 * Runs inside a transaction so the replacement is atomic.
 */
export async function upsertJobSkills(jobId: number, skillNames: string[]): Promise<void> {
  // Normalise: lowercase, trim, deduplicate, drop empty strings
  const normalised = [
    ...new Set(
      skillNames
        .map((s) => s.toLowerCase().trim())
        .filter((s) => s.length > 0)
    ),
  ];

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Remove existing job_skills for this job
    await conn.query('DELETE FROM job_skills WHERE job_id = ?', [jobId]);

    if (normalised.length > 0) {
      // Upsert each skill name into the catalogue (no-op if it already exists)
      const skillPlaceholders = normalised.map(() => '(?)').join(', ');
      await conn.query(
        `INSERT INTO skills (name) VALUES ${skillPlaceholders}
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        normalised
      );

      // Resolve skill IDs for the normalised names
      const idPlaceholders = normalised.map(() => '?').join(', ');
      const [skillRows] = await conn.query<SkillRow[]>(
        `SELECT id FROM skills WHERE name IN (${idPlaceholders})`,
        normalised
      );

      // Insert job_skills rows
      const jsPairs = skillRows.flatMap((s) => [jobId, s.id]);
      const jsPlaceholders = skillRows.map(() => '(?, ?)').join(', ');
      await conn.query(
        `INSERT INTO job_skills (job_id, skill_id) VALUES ${jsPlaceholders}`,
        jsPairs
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Returns the skills required by a job, ordered alphabetically.
 * Returns an empty array when no skills are linked.
 */
export async function getJobSkills(jobId: number): Promise<SkillRow[]> {
  const [rows] = await pool.query<SkillRow[]>(
    `SELECT s.id, s.name
     FROM job_skills js
     JOIN skills s ON js.skill_id = s.id
     WHERE js.job_id = ?
     ORDER BY s.name`,
    [jobId]
  );
  return rows;
}

/**
 * Searches open jobs with optional keyword / job_type / location filters.
 * Returns a paginated result set plus the total count for the matching query.
 *
 * All user-controlled values are passed as parameterized placeholders.
 * Skill data is fetched in a single follow-up query (no N+1).
 */
export async function searchJobs(params: JobSearchParams): Promise<JobSearchResult> {
  const { keyword, job_type, location, page, limit } = params;
  const offset = (page - 1) * limit;

  // Build WHERE clauses and bind values dynamically.
  const conditions: string[] = ["j.status = 'open'"];
  const binds: unknown[] = [];

  if (keyword) {
    conditions.push('(j.title LIKE ? OR j.description LIKE ?)');
    const like = `%${keyword}%`;
    binds.push(like, like);
  }

  if (job_type) {
    conditions.push('j.job_type = ?');
    binds.push(job_type);
  }

  if (location) {
    conditions.push('j.location LIKE ?');
    binds.push(`%${location}%`);
  }

  const where = conditions.join(' AND ');

  // Count total matching rows (for pagination metadata)
  const [countRows] = await pool.query<(RowDataPacket & { total: number })[]>(
    `SELECT COUNT(*) AS total
     FROM jobs j
     LEFT JOIN company_profiles cp ON j.company_id = cp.id
     WHERE ${where}`,
    binds
  );
  const total = countRows[0]?.total ?? 0;

  if (total === 0) return { jobs: [], total: 0 };

  // Fetch the page of job rows
  const [jobRows] = await pool.query<JobRow[]>(
    `SELECT j.*, cp.company_name
     FROM jobs j
     LEFT JOIN company_profiles cp ON j.company_id = cp.id
     WHERE ${where}
     ORDER BY j.created_at DESC
     LIMIT ? OFFSET ?`,
    [...binds, limit, offset]
  );

  if (jobRows.length === 0) return { jobs: [], total };

  // Batch-fetch skills for all returned jobs (single query, no N+1)
  const jobIds = jobRows.map((j) => j.id);
  const placeholders = jobIds.map(() => '?').join(', ');
  const [skillRows] = await pool.query<(SkillRow & { job_id: number })[]>(
    `SELECT js.job_id, s.id, s.name
     FROM job_skills js
     JOIN skills s ON js.skill_id = s.id
     WHERE js.job_id IN (${placeholders})
     ORDER BY s.name`,
    jobIds
  );

  const skillsByJob = new Map<number, SkillRow[]>();
  for (const row of skillRows) {
    const { job_id, ...skill } = row;
    if (!skillsByJob.has(job_id)) skillsByJob.set(job_id, []);
    skillsByJob.get(job_id)!.push(skill as SkillRow);
  }

  const jobs = jobRows.map((job) => ({
    ...job,
    required_skills: skillsByJob.get(job.id) ?? [],
  })) as JobWithSkills[];

  return { jobs, total };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Fetches a job by ID and throws if not found.
 * Used internally after INSERT/UPDATE to return the current DB state.
 */
async function getJobByIdOrThrow(jobId: number): Promise<JobRow> {
  const job = await getJobById(jobId);
  if (!job) throw new Error(`Job ${jobId} not found after write`);
  return job;
}
