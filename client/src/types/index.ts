// Shared TypeScript interfaces — expanded in later phases as needed

export interface User {
  id: number;
  email: string;
  role: 'candidate' | 'recruiter';
}

export interface Job {
  id: number;
  company_id: number;
  recruiter_id: number;
  title: string;
  description: string;
  location: string;
  job_type: 'full-time' | 'part-time' | 'internship' | 'remote';
  salary_range?: string;
  experience_required?: number;
  education_required: 'high_school' | 'bachelors' | 'masters' | 'phd' | 'other' | 'any';
  status: 'open' | 'closed';
  created_at: string;
  // Joined fields
  company_name?: string;
  required_skills?: Array<string | Skill>;
}

export type ApplicationStatus =
  | 'applied'
  | 'under_review'
  | 'shortlisted'
  | 'interview'
  | 'selected'
  | 'rejected'
  | 'withdrawn';

export interface Application {
  id: number;
  candidate_id: number;
  job_id: number;
  resume_id: number;
  status: ApplicationStatus;
  match_score: number | null;
  cover_note?: string;
  applied_at: string;
  // Joined fields
  job_title?: string;
  company_name?: string;
}

export interface AtsBreakdown {
  contactInformation: number;
  resumeStructure: number;
  skillsCoverage: number;
  experienceContent: number;
  achievements: number;
  education: number;
  keywordCompatibility: number;
  readability: number;
  lengthBalance: number;
}

export interface Resume {
  id: number;
  candidate_id: number;
  file_path: string;
  file_name: string;
  score: number;
  scoreBreakdown?: AtsBreakdown | null;
  is_active: boolean;
  uploaded_at: string;
}

export interface ResumeAnalysis {
  id: number;
  resume_id: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  summary: string;
  analysed_at: string;
}

export interface Skill {
  id: number;
  name: string;
}

export interface CandidateProfile {
  id: number;
  user_id: number;
  full_name: string;
  phone?: string;
  location?: string;
  years_of_experience?: number;
  education_level?: 'high_school' | 'bachelors' | 'masters' | 'phd' | 'other';
  updated_at: string;
}

export interface CompanyProfile {
  id: number;
  user_id: number;
  company_name: string;
  description?: string;
  website?: string;
  location?: string;
}

// Application status history entry
export interface ApplicationStatusHistory {
  id: number;
  application_id: number;
  previous_status: ApplicationStatus | null;
  new_status: ApplicationStatus;
  changed_by: number;
  changed_by_name?: string | null;
  changed_at: string;
  note: string | null;
}

// Application timeline response data
export interface ApplicationTimelineData {
  application_id: number;
  job_id: number;
  job_title: string;
  company_name: string;
  current_status: ApplicationStatus;
  applied_at: string;
  timeline: ApplicationStatusHistory[];
}

// In-app notification interface
export interface InAppNotification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  related_application_id: number | null;
  is_read: number | boolean;
  created_at: string;
}

// Standard API response wrapper
export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
}
