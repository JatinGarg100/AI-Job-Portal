import { Request, Response } from 'express';
import { getCompanyByUserId } from '../models/company.model.js';
import {
  createJob,
  getJobById,
  getJobsByRecruiter,
  updateJob,
  softDeleteJob,
  upsertJobSkills,
  getJobSkills,
  searchJobs,
} from '../models/job.model.js';

const VALID_JOB_TYPES = new Set(['full-time', 'part-time', 'internship', 'remote']);

const VALID_EDUCATION_LEVELS = new Set([
  'high_school',
  'bachelors',
  'masters',
  'phd',
  'other',
  'any',
]);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Parses an integer from a route param; returns null on invalid input. */
function parseId(param: string | string[] | undefined): number | null {
  if (!param) return null;
  const raw = Array.isArray(param) ? param[0] : param;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ---------------------------------------------------------------------------
// createJob  —  POST /api/jobs
// ---------------------------------------------------------------------------

export async function createJobHandler(req: Request, res: Response): Promise<void> {
  const recruiterId = req.user!.id;

  // Resolve company — never trust company_id from client
  const company = await getCompanyByUserId(recruiterId);
  if (company === null) {
    res.status(422).json({
      success: false,
      message: 'You must create a company profile before posting a job',
    });
    return;
  }

  const {
    title,
    description,
    location,
    job_type,
    salary_range,
    experience_required,
    education_required,
    skills,
  } = req.body;

  // Required fields
  if (!title || typeof title !== 'string' || !title.trim()) {
    res.status(422).json({ success: false, message: 'title is required' });
    return;
  }

  // Optional enum: job_type
  if (job_type !== undefined && !VALID_JOB_TYPES.has(job_type)) {
    res.status(422).json({
      success: false,
      message: `job_type must be one of: ${[...VALID_JOB_TYPES].join(', ')}`,
    });
    return;
  }

  // Optional enum: education_required
  if (education_required !== undefined && !VALID_EDUCATION_LEVELS.has(education_required)) {
    res.status(422).json({
      success: false,
      message: `education_required must be one of: ${[...VALID_EDUCATION_LEVELS].join(', ')}`,
    });
    return;
  }

  // Optional numeric: experience_required
  if (
    experience_required !== undefined &&
    experience_required !== null &&
    (!Number.isInteger(experience_required) || experience_required < 0)
  ) {
    res.status(422).json({
      success: false,
      message: 'experience_required must be a non-negative integer',
    });
    return;
  }

  const job = await createJob({
    company_id:          company.id,
    recruiter_id:        recruiterId,
    title:               title.trim(),
    description:         description         ?? null,
    location:            location            ?? null,
    job_type:            job_type            ?? 'full-time',
    salary_range:        salary_range        ?? null,
    experience_required: experience_required ?? null,
    education_required:  education_required  ?? 'any',
  });

  // Process skills if supplied
  const skillNames: string[] = Array.isArray(skills) ? skills.filter(
    (s: unknown): s is string => typeof s === 'string'
  ) : [];

  if (skillNames.length > 0) {
    await upsertJobSkills(job.id, skillNames);
  }

  const requiredSkills = await getJobSkills(job.id);

  res.status(201).json({
    success: true,
    message: 'Job created',
    data: { ...job, required_skills: requiredSkills },
  });
}

// ---------------------------------------------------------------------------
// getMyJobs  —  GET /api/jobs/mine
// ---------------------------------------------------------------------------

export async function getMyJobs(req: Request, res: Response): Promise<void> {
  const recruiterId = req.user!.id;

  const jobs = await getJobsByRecruiter(recruiterId);

  res.json({ success: true, data: jobs });
}

// ---------------------------------------------------------------------------
// getJob  —  GET /api/jobs/:id
// ---------------------------------------------------------------------------

export async function getJob(req: Request, res: Response): Promise<void> {
  const jobId = parseId(req.params.id);
  if (jobId === null) {
    res.status(400).json({ success: false, message: 'Invalid job ID' });
    return;
  }

  const job = await getJobById(jobId);
  if (job === null) {
    res.status(404).json({ success: false, message: 'Job not found' });
    return;
  }

  const requiredSkills = await getJobSkills(jobId);

  res.json({ success: true, data: { ...job, required_skills: requiredSkills } });
}

// ---------------------------------------------------------------------------
// updateJobHandler  —  PUT /api/jobs/:id
// ---------------------------------------------------------------------------

export async function updateJobHandler(req: Request, res: Response): Promise<void> {
  const jobId = parseId(req.params.id);
  if (jobId === null) {
    res.status(400).json({ success: false, message: 'Invalid job ID' });
    return;
  }

  const job = await getJobById(jobId);
  if (job === null) {
    res.status(404).json({ success: false, message: 'Job not found' });
    return;
  }

  // Ownership check — never trust recruiter_id from client
  if (job.recruiter_id !== req.user!.id) {
    res.status(403).json({ success: false, message: 'Forbidden' });
    return;
  }

  const {
    title,
    description,
    location,
    job_type,
    salary_range,
    experience_required,
    education_required,
    skills,
  } = req.body;

  // Optional enum: job_type
  if (job_type !== undefined && !VALID_JOB_TYPES.has(job_type)) {
    res.status(422).json({
      success: false,
      message: `job_type must be one of: ${[...VALID_JOB_TYPES].join(', ')}`,
    });
    return;
  }

  // Optional enum: education_required
  if (education_required !== undefined && !VALID_EDUCATION_LEVELS.has(education_required)) {
    res.status(422).json({
      success: false,
      message: `education_required must be one of: ${[...VALID_EDUCATION_LEVELS].join(', ')}`,
    });
    return;
  }

  // Optional numeric: experience_required
  if (
    experience_required !== undefined &&
    experience_required !== null &&
    (!Number.isInteger(experience_required) || experience_required < 0)
  ) {
    res.status(422).json({
      success: false,
      message: 'experience_required must be a non-negative integer',
    });
    return;
  }

  const updated = await updateJob(jobId, {
    title:               title               ?? undefined,
    description:         description         ?? null,
    location:            location            ?? null,
    job_type:            job_type            ?? undefined,
    salary_range:        salary_range        ?? null,
    experience_required: experience_required ?? null,
    education_required:  education_required  ?? undefined,
  });

  // Replace skills if supplied
  if (Array.isArray(skills)) {
    const skillNames = skills.filter((s: unknown): s is string => typeof s === 'string');
    await upsertJobSkills(jobId, skillNames);
  }

  const requiredSkills = await getJobSkills(jobId);

  res.json({
    success: true,
    message: 'Job updated',
    data: { ...updated, required_skills: requiredSkills },
  });
}

// ---------------------------------------------------------------------------
// deleteJobHandler  —  DELETE /api/jobs/:id
// ---------------------------------------------------------------------------

export async function deleteJobHandler(req: Request, res: Response): Promise<void> {
  const jobId = parseId(req.params.id);
  if (jobId === null) {
    res.status(400).json({ success: false, message: 'Invalid job ID' });
    return;
  }

  const job = await getJobById(jobId);
  if (job === null) {
    res.status(404).json({ success: false, message: 'Job not found' });
    return;
  }

  // Ownership check
  if (job.recruiter_id !== req.user!.id) {
    res.status(403).json({ success: false, message: 'Forbidden' });
    return;
  }

  const closed = await softDeleteJob(jobId);

  res.json({ success: true, message: 'Job closed', data: closed });
}

// ---------------------------------------------------------------------------
// getJobSkillsHandler  —  GET /api/jobs/:id/skills
// ---------------------------------------------------------------------------

export async function getJobSkillsHandler(req: Request, res: Response): Promise<void> {
  const jobId = parseId(req.params.id);
  if (jobId === null) {
    res.status(400).json({ success: false, message: 'Invalid job ID' });
    return;
  }

  const job = await getJobById(jobId);
  if (job === null) {
    res.status(404).json({ success: false, message: 'Job not found' });
    return;
  }

  const skills = await getJobSkills(jobId);

  res.json({ success: true, data: skills });
}

// ---------------------------------------------------------------------------
// searchJobsHandler  —  GET /api/jobs
// ---------------------------------------------------------------------------

const DEFAULT_PAGE  = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT     = 100;

/**
 * Parses a positive integer from a query-string value.
 * Returns the default if the input is missing, non-numeric, or non-positive.
 * Clamps the result to [1, max].
 */
function parsePositiveInt(raw: unknown, defaultVal: number, max: number): number {
  if (raw === undefined || raw === null || raw === '') return defaultVal;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return defaultVal;
  return Math.min(n, max);
}

export async function searchJobsHandler(req: Request, res: Response): Promise<void> {
  const { keyword, job_type, location } = req.query as Record<string, string | undefined>;

  // Validate / sanitise pagination params
  const page  = parsePositiveInt(req.query.page,  DEFAULT_PAGE,  Number.MAX_SAFE_INTEGER);
  const limit = parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);

  // Validate job_type against the allowed enum (ignore unknown values rather than erroring)
  const validJobType =
    job_type && VALID_JOB_TYPES.has(job_type) ? job_type : undefined;

  const { jobs, total } = await searchJobs({
    keyword:  keyword?.trim() || undefined,
    job_type: validJobType,
    location: location?.trim() || undefined,
    page,
    limit,
  });

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  res.json({
    success: true,
    data: {
      jobs,
      pagination: { page, limit, total, totalPages },
    },
  });
}
