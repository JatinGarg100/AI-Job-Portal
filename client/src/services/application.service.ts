import api from './api.js';
import type { ApiResponse, Application, ApplicationStatus, Job, Skill, ApplicationTimelineData } from '../types/index.js';

// ---------------------------------------------------------------------------
// Response types specific to this service
// ---------------------------------------------------------------------------

/**
 * A saved job as returned by GET /api/applications/saved.
 * Matches the SavedJobRow shape produced by application.model.getSavedJobs().
 */
export interface SavedJob {
  job_id: number;
  title: string;
  company_name: string;
  location: string | null;
  job_type: Job['job_type'];
  salary_range: string | null;
  status: 'open' | 'closed';
  created_at: string;
  saved_at: string;
  required_skills: Skill[];
}

/**
 * An applicant row as returned by GET /api/applications/job/:id.
 * Matches the RecruiterApplicationRow shape from application.model.
 */
export interface RecruiterApplicant {
  id: number;
  candidate_id: number;
  candidate_name: string | null;
  candidate_location: string | null;
  candidate_experience: number | null;
  candidate_education: string | null;
  resume_id: number;
  match_score: number | null;
  cover_note: string | null;
  status: ApplicationStatus;
  applied_at: string;
}

// ---------------------------------------------------------------------------
// API functions
// ---------------------------------------------------------------------------

/**
 * Apply to a job.
 *
 * Only the optional cover_note is sent — the backend derives candidate_id,
 * resume_id, and match_score from the authenticated user's profile.
 */
export async function applyToJob(
  jobId: number,
  coverNote?: string
): Promise<ApiResponse<Application>> {
  const body: { cover_note?: string } = {};
  if (coverNote?.trim()) body.cover_note = coverNote.trim();
  const { data } = await api.post(`/applications/${jobId}`, body);
  return data;
}

/**
 * Get the authenticated candidate's own applications.
 * GET /api/applications/mine
 */
export async function getMyApplications(): Promise<ApiResponse<Application[]>> {
  const { data } = await api.get('/applications/mine');
  return data;
}

/**
 * Get the authenticated candidate's saved jobs.
 * GET /api/applications/saved
 */
export async function getSavedJobs(): Promise<ApiResponse<SavedJob[]>> {
  const { data } = await api.get('/applications/saved');
  return data;
}

/**
 * Save a job for the authenticated candidate.
 * POST /api/applications/save/:id
 */
export async function saveJob(jobId: number): Promise<ApiResponse<void>> {
  const { data } = await api.post(`/applications/save/${jobId}`);
  return data;
}

/**
 * Remove a saved job for the authenticated candidate.
 * DELETE /api/applications/save/:id
 */
export async function unsaveJob(jobId: number): Promise<ApiResponse<void>> {
  const { data } = await api.delete(`/applications/save/${jobId}`);
  return data;
}

/**
 * Get applicants for a job (recruiter only).
 * GET /api/applications/job/:id
 * The backend verifies the recruiter owns the job before returning data.
 */
export async function getJobApplicants(
  jobId: number
): Promise<ApiResponse<RecruiterApplicant[]>> {
  const { data } = await api.get(`/applications/job/${jobId}`);
  return data;
}

/**
 * Update the status of an application (recruiter only).
 * PATCH /api/applications/:id/status
 */
export async function updateApplicationStatus(
  applicationId: number,
  status: ApplicationStatus,
  note?: string
): Promise<ApiResponse<Application>> {
  const { data } = await api.patch(`/applications/${applicationId}/status`, {
    status,
    note: note?.trim() || undefined,
  });
  return data;
}

/**
 * Get the status timeline history for an application.
 * GET /api/applications/:id/timeline
 */
export async function getApplicationTimeline(
  applicationId: number
): Promise<ApiResponse<ApplicationTimelineData>> {
  const { data } = await api.get(`/applications/${applicationId}/timeline`);
  return data;
}

/**
 * Withdraw an application (candidate only).
 * PATCH /api/applications/:id/withdraw
 */
export async function withdrawApplication(
  applicationId: number,
  note?: string
): Promise<ApiResponse<Application>> {
  const { data } = await api.patch(`/applications/${applicationId}/withdraw`, {
    note: note?.trim() || undefined,
  });
  return data;
}
