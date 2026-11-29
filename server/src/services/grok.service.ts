import OpenAI from 'openai';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ResumeAnalysisResult {
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  summary: string;
}

// ---------------------------------------------------------------------------
// Model resolution
// ---------------------------------------------------------------------------

const FALLBACK_MODEL = 'grok-4';

const model = process.env.XAI_MODEL?.trim() || FALLBACK_MODEL;
if (!process.env.XAI_MODEL?.trim()) {
  console.warn('XAI_MODEL not set or empty; using fallback:', FALLBACK_MODEL);
}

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
// Public API
// ---------------------------------------------------------------------------

/**
 * Calls the xAI Grok API to analyse the provided resume text.
 * Returns a structured ResumeAnalysisResult on success, or null on any
 * failure (missing key, network error, rate limit, parse error, validation error).
 * Never throws.
 */
export async function analyzeResume(
  resumeText: string,
): Promise<ResumeAnalysisResult | null> {
  if (!process.env.XAI_API_KEY?.trim()) {
    console.warn('XAI_API_KEY is not set or empty — skipping Grok analysis');
    return null;
  }

  try {
    const client = new OpenAI({
      baseURL: 'https://api.x.ai/v1',
      apiKey: process.env.XAI_API_KEY,
    });

    const response = await client.chat.completions.create({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Please analyse the following resume text:\n\n${resumeText}`,
        },
      ],
    });

    const rawText = response.choices[0]?.message?.content;
    return parseGrokResponse(rawText ?? null);
  } catch (err) {
    console.error('Grok analyzeResume error:', err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// parseGrokResponse — exported for unit testing the validation logic
// without making any HTTP calls.
// ---------------------------------------------------------------------------

export function parseGrokResponse(rawText: string | null): ResumeAnalysisResult | null {
  if (!rawText) {
    console.error('Grok returned an empty response');
    return null;
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    console.error('Grok response is not valid JSON');
    return null;
  }

  if (
    !Array.isArray(parsed.strengths) ||
    !Array.isArray(parsed.weaknesses) ||
    !Array.isArray(parsed.suggestions) ||
    typeof parsed.summary !== 'string'
  ) {
    console.error('Grok response failed validation — unexpected shape:', parsed);
    return null;
  }

  return {
    strengths:   parsed.strengths   as string[],
    weaknesses:  parsed.weaknesses  as string[],
    suggestions: parsed.suggestions as string[],
    summary:     parsed.summary,
  };
}
