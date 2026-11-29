import { GoogleGenAI, ApiError } from '@google/genai';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ResumeAnalysisResult {
  strengths:   string[];
  weaknesses:  string[];
  suggestions: string[];
  summary:     string;
}

// ---------------------------------------------------------------------------
// Model resolution
// ---------------------------------------------------------------------------

const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || FALLBACK_MODEL;
}

// ---------------------------------------------------------------------------
// Retry configuration
// ---------------------------------------------------------------------------

/** Total number of attempts (1 initial + 2 retries). */
export const RETRY_ATTEMPTS = 3;

/** Delay in milliseconds before each retry (index 0 = before attempt 2, index 1 = before attempt 3). */
export const RETRY_DELAY_MS = [1000, 2000] as const;

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a professional resume analyst for a job portal.
You will receive the text extracted from a candidate's PDF resume.
Your task is to analyse the resume and return a JSON object.

Rules:
- Analyse ONLY the provided resume text. Do not invent skills, experience, education, or qualifications not present in the text.
- Base every observation on specific evidence from the resume.
- Keep suggestions concise and actionable. Avoid generic advice when specific evidence is available.
- Clearly distinguish observations (what you see) from recommendations (what to improve).
- Explain weaknesses clearly and constructively — the candidate should understand exactly what to fix.
- You are NOT responsible for numerical scores. Do not reference or change any score.
- Do not claim to visually inspect PDF formatting — you only have extracted text.
- Respond ONLY with valid JSON matching this exact schema:
{
  "strengths": ["<string>", ...],
  "weaknesses": ["<string>", ...],
  "suggestions": ["<string>", ...],
  "summary": "<one to two paragraph professional summary>"
}
No markdown, no code fences, no extra text.`;

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Makes a single call to the Gemini API.
 * Uses a 25-second timeout and requests application/json output.
 * Does NOT catch errors — lets them propagate to the retry loop.
 */
async function callGeminiOnce(
  ai: GoogleGenAI,
  resumeText: string,
  modelName: string = getGeminiModel(),
): Promise<string | null> {
  const timeoutMs = 25000;

  const generatePromise = ai.models.generateContent({
    model: modelName,
    contents: [
      {
        role: 'user',
        parts: [{ text: SYSTEM_PROMPT + '\n\nPlease analyse the following resume text:\n\n' + resumeText }],
      },
    ],
    config: {
      responseMimeType: 'application/json',
    },
  });

  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Gemini request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([generatePromise, timeoutPromise]);
    return response.text ?? null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Public helpers (exported for testing)
// ---------------------------------------------------------------------------

/**
 * Returns true if the error is transient and the call should be retried.
 *
 * - ApiError with status 429 / 502 / 503 / 504 → transient
 * - ApiError with any other status (400, 401, 403, 404, …) → permanent, do not retry
 * - Non-ApiError errors (network, DNS, timeout) → treat as transient
 */
export function isTransient(err: unknown): boolean {
  if (err instanceof ApiError) {
    return [429, 502, 503, 504].includes(err.status);
  }
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const status = Number((err as { status?: unknown }).status);
    if ([400, 401, 403, 404].includes(status)) {
      return false;
    }
    if ([429, 502, 503, 504].includes(status)) {
      return true;
    }
  }
  if (err instanceof Error) {
    if (/API_KEY_INVALID|PERMISSION_DENIED|NOT_FOUND|unregistered model/i.test(err.message)) {
      return false;
    }
  }
  // Non-ApiError (network, DNS, timeout) — treat as transient
  return true;
}

/**
 * Calls `fn` with linear backoff retry.
 *
 * @param fn       The async operation to attempt. Must throw on failure.
 * @param delaysMs Delays (ms) before each retry attempt. Length = max retries.
 *                 Defaults to RETRY_DELAY_MS (production values).
 *                 Pass [0, 0] in tests for instant execution.
 *
 * Total attempts = delaysMs.length + 1  (= RETRY_ATTEMPTS when using the default).
 *
 * Throws if:
 *   - A non-transient error occurs (no further attempts are made).
 *   - All attempts are exhausted (re-throws the last error).
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  delaysMs: readonly number[] = RETRY_DELAY_MS,
): Promise<T> {
  const totalAttempts = delaysMs.length + 1;

  let lastErr: unknown;

  for (let attempt = 0; attempt < totalAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;

      if (!isTransient(err)) {
        console.error(
          `Gemini resume analysis: permanent error on attempt ${attempt + 1} — not retrying:`,
          err,
        );
        throw err;
      }

      const retriesLeft = totalAttempts - attempt - 1;

      if (retriesLeft > 0) {
        console.warn(
          `Gemini resume analysis: transient error on attempt ${attempt + 1}/${totalAttempts} — ` +
          `retrying in ${delaysMs[attempt]}ms (${retriesLeft} ${retriesLeft === 1 ? 'retry' : 'retries'} left)`,
        );
        await delay(delaysMs[attempt]);
      } else {
        console.error(
          `Gemini resume analysis: transient error on attempt ${attempt + 1}/${totalAttempts} — ` +
          `all attempts exhausted`,
        );
      }
    }
  }

  throw lastErr;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Calls the Google Gemini API to analyse the provided resume text.
 *
 * Retries up to RETRY_ATTEMPTS times total on transient errors (503, 429, 502, 504)
 * with linear backoff (RETRY_DELAY_MS). Permanent errors (400, 401, 403) are not retried.
 * If the configured model encounters 503 or 404, gracefully falls back to FALLBACK_MODEL.
 *
 * Returns a structured ResumeAnalysisResult on success, or null on any
 * failure (missing key, network error, exhausted retries, parse error, validation error).
 * Never throws.
 */
export async function analyzeResume(
  resumeText: string,
): Promise<ResumeAnalysisResult | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not set or empty — skipping Gemini resume analysis');
    return null;
  }

  const primaryModel = getGeminiModel();

  try {
    const ai = new GoogleGenAI({ apiKey });

    let rawText: string | null = null;
    try {
      rawText = await retryWithBackoff(() => callGeminiOnce(ai, resumeText, primaryModel));
    } catch (primaryErr) {
      // If primary model failed across all attempts and it is different from fallback, try fallback model
      if (primaryModel !== FALLBACK_MODEL) {
        console.warn(
          `Primary model "${primaryModel}" failed after retries; trying fallback model "${FALLBACK_MODEL}"...`,
        );
        rawText = await retryWithBackoff(() => callGeminiOnce(ai, resumeText, FALLBACK_MODEL));
      } else {
        throw primaryErr;
      }
    }

    return parseGeminiResumeResponse(rawText);
  } catch (err) {
    console.error('Gemini analyzeResume failed after all attempts:', err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// parseGeminiResumeResponse — exported for unit testing the validation logic
// without making any HTTP calls.
// ---------------------------------------------------------------------------

export function parseGeminiResumeResponse(rawText: string | null): ResumeAnalysisResult | null {
  if (!rawText) {
    console.error('Gemini resume analysis returned an empty response');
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
    console.error('Gemini resume response is not valid JSON');
    return null;
  }

  if (
    !Array.isArray(parsed.strengths) ||
    !Array.isArray(parsed.weaknesses) ||
    !Array.isArray(parsed.suggestions) ||
    typeof parsed.summary !== 'string'
  ) {
    console.error('Gemini resume response failed validation — unexpected shape:', parsed);
    return null;
  }

  return {
    strengths:   parsed.strengths   as string[],
    weaknesses:  parsed.weaknesses  as string[],
    suggestions: parsed.suggestions as string[],
    summary:     parsed.summary,
  };
}
