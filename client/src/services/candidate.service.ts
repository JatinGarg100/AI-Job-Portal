import api from './api.js';
import type { ApiResponse, CandidateProfile } from '../types/index.js';

export async function getProfile(): Promise<ApiResponse<CandidateProfile>> {
  const { data } = await api.get('/candidate/profile');
  return data;
}

export async function updateProfile(
  profileData: Partial<Omit<CandidateProfile, 'id' | 'user_id' | 'updated_at'>>
): Promise<ApiResponse<CandidateProfile>> {
  const { data } = await api.put('/candidate/profile', profileData);
  return data;
}
