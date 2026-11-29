import { test, describe, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { ApiError } from '@google/genai';
import {
  analyzeResume,
  parseGeminiResumeResponse,
  isTransient,
  retryWithBackoff,
  RETRY_ATTEMPTS,
  RETRY_DELAY_MS,
} from './gemini-resume.service.js';

// ---------------------------------------------------------------------------
// Tests for parseGeminiResumeResponse (pure — no HTTP, no API key required)
// ---------------------------------------------------------------------------

describe('parseGeminiResumeResponse', () => {

  const VALID_JSON = JSON.stringify({
    strengths:   ['Strong technical skills', 'Clear project descriptions'],
    weaknesses:  ['No quantified achievements'],
    suggestions: ['Add metrics to bullet points'],
    summary:     'Experienced software engineer with a solid background in TypeScript.',
  });

  // 1. Returns valid ResumeAnalysisResult on well-formed input
  test('returns ResumeAnalysisResult on valid JSON input', () => {
    const result = parseGeminiResumeResponse(VALID_JSON);
    assert.ok(result !== null);
    assert.ok(Array.isArray(result!.strengths));
    assert.ok(Array.isArray(result!.weaknesses));
    assert.ok(Array.isArray(result!.suggestions));
    assert.strictEqual(typeof result!.summary, 'string');
    assert.strictEqual(result!.strengths[0], 'Strong technical skills');
    assert.strictEqual(result!.summary, 'Experienced software engineer with a solid background in TypeScript.');
  });

  // 2. Returns null for null input
  test('returns null for null input', () => {
    assert.strictEqual(parseGeminiResumeResponse(null), null);
  });

  // 3. Returns null for empty string
  test('returns null for empty string', () => {
    assert.strictEqual(parseGeminiResumeResponse(''), null);
  });

  // 4. Returns null for malformed JSON
  test('returns null for malformed JSON', () => {
    assert.strictEqual(parseGeminiResumeResponse('not valid json {{{'), null);
  });

  // 5. Returns null when strengths is missing
  test('returns null when strengths field is missing', () => {
    const json = JSON.stringify({ weaknesses: ['x'], suggestions: ['y'], summary: 'z' });
    assert.strictEqual(parseGeminiResumeResponse(json), null);
  });

  // 6. Returns null when weaknesses is missing
  test('returns null when weaknesses field is missing', () => {
    const json = JSON.stringify({ strengths: ['x'], suggestions: ['y'], summary: 'z' });
    assert.strictEqual(parseGeminiResumeResponse(json), null);
  });

  // 7. Returns null when suggestions is missing
  test('returns null when suggestions field is missing', () => {
    const json = JSON.stringify({ strengths: ['x'], weaknesses: ['y'], summary: 'z' });
    assert.strictEqual(parseGeminiResumeResponse(json), null);
  });

  // 8. Returns null when summary is missing
  test('returns null when summary field is missing', () => {
    const json = JSON.stringify({ strengths: ['x'], weaknesses: ['y'], suggestions: ['z'] });
    assert.strictEqual(parseGeminiResumeResponse(json), null);
  });

  // 9. Returns null when summary is not a string
  test('returns null when summary is not a string', () => {
    const json = JSON.stringify({ strengths: ['x'], weaknesses: ['y'], suggestions: ['z'], summary: 42 });
    assert.strictEqual(parseGeminiResumeResponse(json), null);
  });

  // 10. Returns null when strengths is not an array
  test('returns null when strengths is not an array', () => {
    const json = JSON.stringify({ strengths: 'not an array', weaknesses: ['y'], suggestions: ['z'], summary: 'ok' });
    assert.strictEqual(parseGeminiResumeResponse(json), null);
  });

  // 11. Strips markdown code fences before parsing
  test('strips markdown code fences before parsing', () => {
    const fenced = '```json\n' + VALID_JSON + '\n```';
    const result = parseGeminiResumeResponse(fenced);
    assert.ok(result !== null);
    assert.ok(Array.isArray(result!.strengths));
    assert.strictEqual(typeof result!.summary, 'string');
  });

  // 12. Arrays with any content pass (schema checks array presence only)
  test('accepts arrays with any content (schema is array presence only)', () => {
    const json = JSON.stringify({ strengths: [1, 2], weaknesses: [], suggestions: [], summary: 'ok' });
    const result = parseGeminiResumeResponse(json);
    assert.ok(result !== null);
  });
});

// ---------------------------------------------------------------------------
// Tests for analyzeResume — env key guard (no HTTP calls needed)
// ---------------------------------------------------------------------------

describe('analyzeResume — env key guard', () => {

  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  // 13. Returns null when GEMINI_API_KEY is not set
  test('returns null when GEMINI_API_KEY is not set', async () => {
    delete process.env.GEMINI_API_KEY;
    const result = await analyzeResume('some resume text');
    assert.strictEqual(result, null);
  });

  // 14. Returns null when GEMINI_API_KEY is empty string
  test('returns null when GEMINI_API_KEY is empty string', async () => {
    process.env.GEMINI_API_KEY = '';
    const result = await analyzeResume('some resume text');
    assert.strictEqual(result, null);
  });

  // 15. Returns null when GEMINI_API_KEY is whitespace only
  test('returns null when GEMINI_API_KEY is whitespace only', async () => {
    process.env.GEMINI_API_KEY = '   ';
    const result = await analyzeResume('some resume text');
    assert.strictEqual(result, null);
  });
});

// ---------------------------------------------------------------------------
// Tests for isTransient — error classification (pure, no I/O)
// ---------------------------------------------------------------------------

describe('isTransient — error classification', () => {

  // 16. 503 Service Unavailable → transient
  test('ApiError 503 is transient', () => {
    assert.strictEqual(isTransient(new ApiError({ message: 'Service Unavailable', status: 503 })), true);
  });

  // 17. 429 Too Many Requests → transient
  test('ApiError 429 is transient', () => {
    assert.strictEqual(isTransient(new ApiError({ message: 'Too Many Requests', status: 429 })), true);
  });

  // 18. 502 Bad Gateway → transient
  test('ApiError 502 is transient', () => {
    assert.strictEqual(isTransient(new ApiError({ message: 'Bad Gateway', status: 502 })), true);
  });

  // 19. 504 Gateway Timeout → transient
  test('ApiError 504 is transient', () => {
    assert.strictEqual(isTransient(new ApiError({ message: 'Gateway Timeout', status: 504 })), true);
  });

  // 20. 401 Unauthorized → permanent
  test('ApiError 401 is not transient', () => {
    assert.strictEqual(isTransient(new ApiError({ message: 'Unauthorized', status: 401 })), false);
  });

  // 21. 400 Bad Request → permanent
  test('ApiError 400 is not transient', () => {
    assert.strictEqual(isTransient(new ApiError({ message: 'Bad Request', status: 400 })), false);
  });

  // 22. 403 Forbidden → permanent
  test('ApiError 403 is not transient', () => {
    assert.strictEqual(isTransient(new ApiError({ message: 'Forbidden', status: 403 })), false);
  });

  // 23. Plain Error (network failure) → transient
  test('plain Error is transient (treated as network error)', () => {
    assert.strictEqual(isTransient(new Error('network failure')), true);
  });

  // 24. null → transient (unknown error)
  test('null is transient (unknown error, retry conservatively)', () => {
    assert.strictEqual(isTransient(null), true);
  });
});

// ---------------------------------------------------------------------------
// Tests for retryWithBackoff — retry loop behaviour (no I/O, zero delay)
//
// makeFakeCall creates a simulated async function that:
//   - throws ApiError(status) for numeric entries in the responses array
//   - returns valid JSON for 'success' entries
//
// Tests pass delaysMs: [0, 0] so the loop executes instantly.
// ---------------------------------------------------------------------------

const VALID_RESPONSE = JSON.stringify({
  strengths: ['x'], weaknesses: [], suggestions: [], summary: 'ok',
});

function makeFakeCall(
  responses: Array<'success' | number>,
): () => Promise<string | null> {
  let i = 0;
  return async () => {
    const r = responses[i++];
    if (r === 'success') return VALID_RESPONSE;
    throw new ApiError({ message: `Simulated HTTP ${r}`, status: r as number });
  };
}

describe('retryWithBackoff — retry loop', () => {

  // 25. First attempt succeeds — no retries needed
  test('first attempt succeeds — returns result without retrying', async () => {
    const fn = makeFakeCall(['success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_RESPONSE);
  });

  // 26. 503 on attempt 1, success on attempt 2
  test('transient 503 on attempt 1, success on attempt 2', async () => {
    const fn = makeFakeCall([503, 'success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_RESPONSE);
  });

  // 27. 503 on attempts 1 and 2, success on attempt 3
  test('transient 503 on attempts 1 and 2, success on attempt 3', async () => {
    const fn = makeFakeCall([503, 503, 'success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_RESPONSE);
  });

  // 28. All 3 attempts fail with 503 → throws after exhaustion
  test('all 3 transient attempts fail — throws after exhaustion', async () => {
    const fn = makeFakeCall([503, 503, 503]);
    await assert.rejects(
      () => retryWithBackoff(fn, [0, 0]),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.strictEqual((err as ApiError).status, 503);
        return true;
      },
    );
  });

  // 29. Non-transient 401 on attempt 1 → throws immediately, no retry
  test('non-transient 401 — throws immediately without retrying', async () => {
    let callCount = 0;
    const fn = async () => {
      callCount++;
      throw new ApiError({ message: 'Unauthorized', status: 401 });
    };
    await assert.rejects(
      () => retryWithBackoff(fn, [0, 0]),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.strictEqual((err as ApiError).status, 401);
        return true;
      },
    );
    assert.strictEqual(callCount, 1, 'must not retry a non-transient error');
  });

  // 30. Non-transient 400 on attempt 1 → throws immediately, no retry
  test('non-transient 400 — throws immediately without retrying', async () => {
    let callCount = 0;
    const fn = async () => {
      callCount++;
      throw new ApiError({ message: 'Bad Request', status: 400 });
    };
    await assert.rejects(
      () => retryWithBackoff(fn, [0, 0]),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.strictEqual((err as ApiError).status, 400);
        return true;
      },
    );
    assert.strictEqual(callCount, 1, 'must not retry a non-transient error');
  });
});

// ---------------------------------------------------------------------------
// Design assertions — retry constants
// ---------------------------------------------------------------------------

describe('analyzeResume — retry constants', () => {

  // 31. RETRY_ATTEMPTS is 3
  test('RETRY_ATTEMPTS is 3', () => {
    assert.strictEqual(RETRY_ATTEMPTS, 3);
  });

  // 32. RETRY_DELAY_MS has exactly RETRY_ATTEMPTS - 1 entries
  test('RETRY_DELAY_MS has exactly RETRY_ATTEMPTS - 1 entries', () => {
    assert.strictEqual(RETRY_DELAY_MS.length, RETRY_ATTEMPTS - 1);
  });
});
