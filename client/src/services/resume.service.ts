import api from './api.js';
import type { ApiResponse, AtsBreakdown, Skill } from '../types/index.js';

interface ResumeRecord {
  id: number;
  file_name: string;
  score: number;
  scoreBreakdown?: AtsBreakdown | null;
  is_active: boolean;
  uploaded_at: string;
}

interface UploadResumeResponse {
  resume: ResumeRecord;
  detectedSkills: Skill[];
  analysisStatus: 'pending' | 'unavailable';
}

interface ActiveResumeResponse {
  resume: ResumeRecord;
  detectedSkills: Skill[];
}

interface AnalysisResponse {
  status: 'pending' | 'complete' | 'unavailable' | 'no_resume' | 'error';
  strengths?: string[];
  weaknesses?: string[];
  suggestions?: string[];
  summary?: string;
  analysed_at?: string;
  scoreBreakdown?: AtsBreakdown | null;
}

export async function uploadResume(file: File): Promise<ApiResponse<UploadResumeResponse>> {
  const formData = new FormData();
  formData.append('resume', file);
  const { data } = await api.post('/resume/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function getActiveResume(): Promise<ApiResponse<ActiveResumeResponse | null>> {
  const { data } = await api.get('/resume/active');
  return data;
}

export async function getAnalysis(): Promise<ApiResponse<AnalysisResponse>> {
  const { data } = await api.get('/resume/analysis');
  return data;
}

export async function retryAnalysis(): Promise<ApiResponse<AnalysisResponse>> {
  const { data } = await api.post('/resume/analysis/retry');
  return data;
}
