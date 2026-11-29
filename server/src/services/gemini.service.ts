import { GoogleGenAI } from '@google/genai';
import { retryWithBackoff, RETRY_DELAY_MS } from './gemini-resume.service.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MatchAnalysisInput {
  jobTitle: string;
  jobDescription: string | null;
  requiredSkills: string[];
  candidateSkills: string[];
  missingSkills: string[];
  matchScore: number;
}

export interface MatchAnalysisResult {
  explanation: string;
  learning_suggestions: string[];
}

// ---------------------------------------------------------------------------
// Model resolution
// ---------------------------------------------------------------------------

const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || FALLBACK_MODEL;
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a career advisor for a job portal.
You will receive structured information about a job and a candidate's profile.
A numerical match score has already been calculated by a separate deterministic algorithm.

Your task is to return a JSON object with exactly two fields:

1. "explanation" — a concise, 2–3 sentence qualitative explanation of why the candidate
   is or is not a strong match for this role. Base your explanation on the skills,
   experience, and any missing skills provided. Do NOT reference or recalculate the
   numerical score.

2. "learning_suggestions" — an array of 2–4 short, actionable suggestions for skills or
   resources the candidate could pursue to close the gap for this role. If there are no
   missing skills, return an empty array.

Rules:
- You are NOT responsible for the numerical match score. Do not change or mention it.
- Base every observation only on the information provided. Do not invent qualifications.
- Keep explanations concise and constructive.
- Respond ONLY with valid JSON matching this exact schema:
{
  "explanation": "<string>",
  "learning_suggestions": ["<string>", ...]
}
No markdown, no code fences, no extra text.`;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Makes a single call to the Gemini API for match analysis.
 * Uses a 25-second timeout and requests application/json output.
 * Does NOT catch errors — lets them propagate to the retry loop.
 */
async function callGeminiOnce(
  ai: GoogleGenAI,
  params: MatchAnalysisInput,
  modelName: string = getGeminiModel(),
): Promise<string | null> {
  const timeoutMs = 25000;

  const generatePromise = ai.models.generateContent({
    model: modelName,
    contents: [
      { role: 'user', parts: [{ text: SYSTEM_PROMPT + '\n\n' + buildUserMessage(params) }] },
    ],
    config: {
      responseMimeType: 'application/json',
    },
  });

  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Gemini match request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([generatePromise, timeoutPromise]);
    return response.text ?? null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Calls the Google Gemini API to generate a qualitative match explanation and
 * learning suggestions for a candidate–job pair.
 *
 * Retries up to 3 total attempts on transient errors (429, 502, 503, 504) and
 * network/timeout errors with linear backoff (1 s, 2 s). Permanent errors
 * (400, 401, 403) are not retried.
 * If the configured model encounters 503 or 404, gracefully falls back to FALLBACK_MODEL.
 *
 * Returns a structured MatchAnalysisResult on success, or null on any failure
 * (missing key, network error, exhausted retries, parse error, validation error).
 * Never throws.
 *
 * @param delaysMs  Delay schedule injected for testing (default: [1000, 2000]).
 */
export async function analyzeMatch(
  params: MatchAnalysisInput,
  delaysMs: readonly number[] = RETRY_DELAY_MS,
): Promise<MatchAnalysisResult | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not set or empty — skipping Gemini analysis');
    return null;
  }

  const primaryModel = getGeminiModel();

  try {
    const ai = new GoogleGenAI({ apiKey });

    let rawText: string | null = null;
    try {
      rawText = await retryWithBackoff(() => callGeminiOnce(ai, params, primaryModel), delaysMs);
    } catch (primaryErr) {
      if (primaryModel !== FALLBACK_MODEL) {
        console.warn(
          `Primary model "${primaryModel}" failed in analyzeMatch; trying fallback model "${FALLBACK_MODEL}"...`,
        );
        rawText = await retryWithBackoff(() => callGeminiOnce(ai, params, FALLBACK_MODEL), delaysMs);
      } else {
        throw primaryErr;
      }
    }

    return parseGeminiResponse(rawText);
  } catch (err) {
    console.error('Gemini analyzeMatch failed after all attempts:', err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// parseGeminiResponse — exported for unit testing the validation logic
// without making any HTTP calls.
// ---------------------------------------------------------------------------

export function parseGeminiResponse(rawText: string | null): MatchAnalysisResult | null {
  if (!rawText) {
    console.error('Gemini returned an empty response');
    return null;
  }

  // Strip markdown code fences if the model wraps the JSON despite instructions
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    console.error('Gemini response is not valid JSON');
    return null;
  }

  if (typeof parsed.explanation !== 'string') {
    console.error('Gemini response failed validation — explanation is not a string:', parsed);
    return null;
  }

  if (!Array.isArray(parsed.learning_suggestions)) {
    console.error('Gemini response failed validation — learning_suggestions is not an array:', parsed);
    return null;
  }

  return {
    explanation:          parsed.explanation,
    learning_suggestions: parsed.learning_suggestions as string[],
  };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function buildUserMessage(params: MatchAnalysisInput): string {
  const lines: string[] = [
    `Job Title: ${params.jobTitle}`,
    `Job Description: ${params.jobDescription ?? 'Not provided'}`,
    `Required Skills: ${params.requiredSkills.length > 0 ? params.requiredSkills.join(', ') : 'None listed'}`,
    `Candidate Skills: ${params.candidateSkills.length > 0 ? params.candidateSkills.join(', ') : 'None listed'}`,
    `Missing Skills: ${params.missingSkills.length > 0 ? params.missingSkills.join(', ') : 'None'}`,
    `Pre-calculated Match Score: ${params.matchScore}/100 (do not recalculate this)`,
  ];
  return lines.join('\n');
}
