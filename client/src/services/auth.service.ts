import api from './api.js';
import type { User, ApiResponse } from '../types/index.js';

export interface AuthResponseData {
  token: string;
  user: User;
}

/**
 * Discriminated union for the POST /auth/google response.
 *
 * - `needs_role: true`  → brand-new Google identity; no account created yet.
 *                         The caller must ask the user to pick a role, then
 *                         call googleAuth again with that role.
 * - `needs_role` absent → authentication succeeded; token and user are present.
 */
export type GoogleAuthResult =
  | { success: true; needs_role: true; email?: string; name?: string }
  | { success: true; needs_role?: false; token: string; user: User; linked?: boolean; isNewUser?: boolean }
  | { success: false; message: string };

export async function registerUser(
  email: string,
  password: string,
  role: 'candidate' | 'recruiter'
): Promise<ApiResponse<AuthResponseData>> {
  const { data } = await api.post<ApiResponse<AuthResponseData> & AuthResponseData>(
    '/auth/register',
    { email, password, role }
  );
  // Server returns { success, token, user } — normalise to ApiResponse shape
  return { success: data.success, message: data.message, data: { token: data.token, user: data.user } };
}

export async function loginUser(
  email: string,
  password: string
): Promise<ApiResponse<AuthResponseData>> {
  const { data } = await api.post<ApiResponse<AuthResponseData> & AuthResponseData>(
    '/auth/login',
    { email, password }
  );
  return { success: data.success, message: data.message, data: { token: data.token, user: data.user } };
}

export async function getMe(): Promise<ApiResponse<{ user: User }>> {
  // Server returns { success, user } — user is top-level, not nested under data
  const { data } = await api.get<{ success: boolean; user: User }>('/auth/me');
  return { success: data.success, data: { user: data.user } };
}

/**
 * Exchange a Google ID token for a portal JWT.
 *
 * `role` must be omitted on the first call for a brand-new identity so that
 * the backend can return `needs_role: true` without inserting a row.
 * Pass the user-chosen role on the follow-up call to complete registration.
 * For returning Google users `role` is ignored by the backend entirely.
 */
export async function googleAuth(
  idToken: string,
  role?: 'candidate' | 'recruiter'
): Promise<GoogleAuthResult> {
  // Only include `role` in the body when it is explicitly provided.
  const body: Record<string, string> = { idToken };
  if (role !== undefined) body.role = role;

  const { data } = await api.post<
    {
      success: boolean;
      needs_role?: boolean;
      token?: string;
      user?: User;
      message?: string;
      email?: string;
      name?: string;
      linked?: boolean;
      isNewUser?: boolean;
    }
  >('/auth/google', body);

  if (!data.success) {
    return { success: false, message: data.message ?? 'Google Sign-In failed' };
  }
  if (data.needs_role) {
    return { success: true, needs_role: true, email: data.email, name: data.name };
  }
  // Authenticated successfully — token and user are always present here
  return {
    success: true,
    token: data.token!,
    user: data.user!,
    linked: data.linked,
    isNewUser: data.isNewUser,
  };
}
