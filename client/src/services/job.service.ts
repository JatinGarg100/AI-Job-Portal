import api from './api.js';
import type { ApiResponse, Job, Skill } from '../types/index.js';

// ---------------------------------------------------------------------------
// Search / pagination types
// ---------------------------------------------------------------------------

export interface JobSearchParams {
  keyword?: string;
  job_type?: '' | 'full-time' | 'part-time' | 'internship' | 'remote';
  location?: string;
  page?: number;
  limit?: number;
}

export interface JobSearchResult {
  jobs: Job[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ---------------------------------------------------------------------------
// Request types
// ---------------------------------------------------------------------------

export interface JobFormData {
  title: string;
  description?: string | null;
  skills?: string[];
  location?: string | null;
  job_type?: 'full-time' | 'part-time' | 'internship' | 'remote';
  salary_range?: string | null;
  experience_required?: number | null;
  education_required?: 'high_school' | 'bachelors' | 'masters' | 'phd' | 'other' | 'any';
}

// ---------------------------------------------------------------------------
// API functions
// ---------------------------------------------------------------------------

export async function createJob(jobData: JobFormData): Promise<ApiResponse<Job>> {
  const { data } = await api.post('/jobs', jobData);
  return data;
}

export async function getMyJobs(): Promise<ApiResponse<Job[]>> {
  const { data } = await api.get('/jobs/mine');
  return data;
}

export async function getJobById(id: number): Promise<ApiResponse<Job>> {
  const { data } = await api.get(`/jobs/${id}`);
  return data;
}

export async function updateJob(
  id: number,
  jobData: Partial<JobFormData>
): Promise<ApiResponse<Job>> {
  const { data } = await api.put(`/jobs/${id}`, jobData);
  return data;
}

export async function deleteJob(id: number): Promise<ApiResponse<Job>> {
  const { data } = await api.delete(`/jobs/${id}`);
  return data;
}

export async function getJobSkills(id: number): Promise<ApiResponse<Skill[]>> {
  const { data } = await api.get(`/jobs/${id}/skills`);
  return data;
}

export async function searchJobs(
  params: JobSearchParams
): Promise<ApiResponse<JobSearchResult>> {
  const query: Record<string, string> = {};
  if (params.keyword?.trim())  query.keyword  = params.keyword.trim();
  if (params.job_type)          query.job_type  = params.job_type;
  if (params.location?.trim()) query.location  = params.location.trim();
  if (params.page  != null)    query.page      = String(params.page);
  if (params.limit != null)    query.limit     = String(params.limit);
  const { data } = await api.get('/jobs', { params: query });
  return data;
}
