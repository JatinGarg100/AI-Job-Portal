import api from './api.js';
import type { ApiResponse, CompanyProfile } from '../types/index.js';

export interface CompanyProfileUpdateData {
  company_name: string;
  description?: string | null;
  website?: string | null;
  location?: string | null;
}

export async function getCompanyProfile(): Promise<ApiResponse<CompanyProfile | null>> {
  const { data } = await api.get('/recruiter/company');
  return data;
}

export async function updateCompanyProfile(
  profileData: CompanyProfileUpdateData
): Promise<ApiResponse<CompanyProfile>> {
  const { data } = await api.put('/recruiter/company', profileData);
  return data;
}
