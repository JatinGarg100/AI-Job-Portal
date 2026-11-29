import api from './api.js';
import type { ApiResponse } from '../types/index.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MatchResult {
  match_score: number;
  missing_skills: Array<{ id: number; name: string }>;
  /** null when Gemini is unavailable */
  explanation: string | null;
  /** null when Gemini is unavailable */
  learning_suggestions: string[] | null;
}

// ---------------------------------------------------------------------------
// API functions
// ---------------------------------------------------------------------------

/**
 * Request a deterministic match score for the authenticated candidate against
 * a specific job.  Optionally enriched with a Gemini explanation.
 *
 * POST /api/ai/match/:jobId
 *
 * This must only be called on explicit user action — never automatically
 * on page load.
 */
export async function getMatchScore(
  jobId: number
): Promise<ApiResponse<MatchResult>> {
  const { data } = await api.post(`/ai/match/${jobId}`);
  return data;
}
