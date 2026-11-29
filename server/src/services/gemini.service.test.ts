import { test, describe, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { ApiError } from '@google/genai';
import { analyzeMatch, parseGeminiResponse } from './gemini.service.js';
import {
  retryWithBackoff,
  RETRY_ATTEMPTS,
  RETRY_DELAY_MS,
} from './gemini-resume.service.js';

// ---------------------------------------------------------------------------
// Tests for parseGeminiResponse (pure — no HTTP, no API key required)
//
// This function contains all the validation logic that sits between the raw
// API response string and the typed MatchAnalysisResult. Testing it directly
// covers every validation branch without needing to mock the Gemini SDK.
// ---------------------------------------------------------------------------

describe('parseGeminiResponse', () => {

  const VALID_JSON = JSON.stringify({
    explanation:          'The candidate has strong TypeScript and React skills that align well with the role.',
    learning_suggestions: ['Learn GraphQL fundamentals', 'Complete a Node.js course'],
  });

  // 1. Returns valid MatchAnalysisResult on well-formed input
  test('returns MatchAnalysisResult on valid JSON input', () => {
    const result = parseGeminiResponse(VALID_JSON);
    assert.ok(result !== null);
    assert.strictEqual(typeof result!.explanation, 'string');
    assert.ok(Array.isArray(result!.learning_suggestions));
    assert.ok(result!.explanation.length > 0);
    assert.strictEqual(result!.learning_suggestions[0], 'Learn GraphQL fundamentals');
  });

  // 2. Returns null for null input
  test('returns null for null input', () => {
    assert.strictEqual(parseGeminiResponse(null), null);
  });

  // 3. Returns null for empty string
  test('returns null for empty string', () => {
    assert.strictEqual(parseGeminiResponse(''), null);
  });

  // 4. Returns null for malformed JSON
  test('returns null for malformed JSON', () => {
    assert.strictEqual(parseGeminiResponse('not valid json {{{'), null);
  });

  // 5. Returns null when explanation field is missing
  test('returns null when explanation field is missing', () => {
    const json = JSON.stringify({ learning_suggestions: ['x'] });
    assert.strictEqual(parseGeminiResponse(json), null);
  });

  // 6. Returns null when learning_suggestions field is missing
  test('returns null when learning_suggestions field is missing', () => {
    const json = JSON.stringify({ explanation: 'Good match.' });
    assert.strictEqual(parseGeminiResponse(json), null);
  });

  // 7. Returns null when explanation is not a string
  test('returns null when explanation is not a string', () => {
    const json = JSON.stringify({
      explanation: 42,
      learning_suggestions: ['x'],
    });
    assert.strictEqual(parseGeminiResponse(json), null);
  });

  // 8. Returns null when learning_suggestions is not an array
  test('returns null when learning_suggestions is not an array', () => {
    const json = JSON.stringify({
      explanation: 'Good match.',
      learning_suggestions: 'Learn something',
    });
    assert.strictEqual(parseGeminiResponse(json), null);
  });

  // 9. Accepts empty learning_suggestions array (no missing skills case)
  test('accepts empty learning_suggestions array', () => {
    const json = JSON.stringify({
      explanation: 'Perfect match.',
      learning_suggestions: [],
    });
    const result = parseGeminiResponse(json);
    assert.ok(result !== null);
    assert.strictEqual(result!.learning_suggestions.length, 0);
  });

  // 10. Strips markdown code fences if model wraps JSON despite instructions
  test('strips markdown code fences before parsing', () => {
    const fenced = '```json\n' + VALID_JSON + '\n```';
    const result = parseGeminiResponse(fenced);
    assert.ok(result !== null);
    assert.strictEqual(typeof result!.explanation, 'string');
  });

  // 11. Arrays with any content pass (schema checks array presence only)
  test('accepts arrays with any content (schema is array presence only)', () => {
    const json = JSON.stringify({
      explanation: 'ok',
      learning_suggestions: [1, 2, 3],
    });
    const result = parseGeminiResponse(json);
    assert.ok(result !== null);
  });
});

// ---------------------------------------------------------------------------
// Tests for analyzeMatch — env key guard (no HTTP calls needed)
//
// These tests only exercise the early-return path that checks GEMINI_API_KEY.
// The HTTP path is not tested here because it requires a live API or a
// module-level mock that cannot use top-level await with tsx/CJS.
// The validation logic is fully covered by parseGeminiResponse tests above.
// ---------------------------------------------------------------------------

describe('analyzeMatch — env key guard', () => {

  const SAMPLE_INPUT = {
    jobTitle:        'Software Engineer',
    jobDescription:  'Build scalable backend services.',
    requiredSkills:  ['typescript', 'node.js'],
    candidateSkills: ['typescript'],
    missingSkills:   ['node.js'],
    matchScore:      65,
  };

  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  // 12. Returns null when GEMINI_API_KEY is not set
  test('returns null when GEMINI_API_KEY is not set', async () => {
    delete process.env.GEMINI_API_KEY;
    const result = await analyzeMatch(SAMPLE_INPUT);
    assert.strictEqual(result, null);
  });

  // 13. Returns null when GEMINI_API_KEY is empty string
  test('returns null when GEMINI_API_KEY is empty string', async () => {
    process.env.GEMINI_API_KEY = '';
    const result = await analyzeMatch(SAMPLE_INPUT);
    assert.strictEqual(result, null);
  });

  // 14. Returns null when GEMINI_API_KEY is whitespace only
  test('returns null when GEMINI_API_KEY is whitespace only', async () => {
    process.env.GEMINI_API_KEY = '   ';
    const result = await analyzeMatch(SAMPLE_INPUT);
    assert.strictEqual(result, null);
  });
});

// ---------------------------------------------------------------------------
// Tests for analyzeMatch retry behaviour — via retryWithBackoff directly
//
// analyzeMatch delegates all retry logic to retryWithBackoff() (imported from
// gemini-resume.service.ts). These tests exercise retryWithBackoff with a fake
// callGeminiOnce that returns valid match-analysis JSON or throws controlled
// errors, proving the full retry contract for the match service.
//
// All tests pass delaysMs: [0, 0] so the loop executes instantly.
//
// This mirrors the approach used in gemini-resume.service.test.ts — testing
// retryWithBackoff directly avoids the need for a module-level SDK mock, which
// cannot use top-level await with tsx/CJS.
// ---------------------------------------------------------------------------

const VALID_MATCH_RESPONSE = JSON.stringify({
  explanation:          'Strong match across all required skills.',
  learning_suggestions: ['Deepen cloud architecture knowledge'],
});

/**
 * Creates a fake async function that drives retryWithBackoff with a controlled
 * sequence of outcomes:
 *   - 'success' → resolves with valid match-analysis JSON
 *   - number    → throws ApiError with that HTTP status
 *   - 'timeout' → throws a plain TypeError (simulates UND_ERR_CONNECT_TIMEOUT)
 */
function makeFakeMatchCall(
  responses: Array<'success' | 'timeout' | number>,
): () => Promise<string | null> {
  let i = 0;
  return async () => {
    const r = responses[i++];
    if (r === 'success') return VALID_MATCH_RESPONSE;
    if (r === 'timeout') throw new TypeError('fetch failed — ConnectTimeoutError: UND_ERR_CONNECT_TIMEOUT');
    throw new ApiError({ message: `Simulated HTTP ${r}`, status: r as number });
  };
}

describe('analyzeMatch — retry behaviour (via retryWithBackoff, zero delay)', () => {

  // 15. First attempt succeeds — no retries needed
  test('first attempt succeeds — returns result without retrying', async () => {
    const fn = makeFakeMatchCall(['success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_MATCH_RESPONSE);
  });

  // 16. 503 on attempt 1, success on attempt 2
  test('transient 503 on attempt 1, success on attempt 2', async () => {
    const fn = makeFakeMatchCall([503, 'success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_MATCH_RESPONSE);
  });

  // 17. 503 on attempts 1 and 2, success on attempt 3
  test('transient 503 on attempts 1 and 2, success on attempt 3', async () => {
    const fn = makeFakeMatchCall([503, 503, 'success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_MATCH_RESPONSE);
  });

  // 18. All 3 attempts fail with 503 → retryWithBackoff throws; analyzeMatch returns null
  test('all 3 transient attempts fail — throws after exhaustion', async () => {
    const fn = makeFakeMatchCall([503, 503, 503]);
    await assert.rejects(
      () => retryWithBackoff(fn, [0, 0]),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.strictEqual((err as ApiError).status, 503);
        return true;
      },
    );
  });

  // 19. 401 Unauthorized → permanent, must not retry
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

  // 20. 400 Bad Request → permanent, must not retry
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

  // 21. Network timeout (TypeError / UND_ERR_CONNECT_TIMEOUT) → transient, retried
  test('network timeout is transient — retries and succeeds', async () => {
    const fn = makeFakeMatchCall(['timeout', 'success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_MATCH_RESPONSE);
  });

  // 22. 429 Too Many Requests → transient, retried
  test('transient 429 on attempt 1, success on attempt 2', async () => {
    const fn = makeFakeMatchCall([429, 'success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_MATCH_RESPONSE);
  });

  // 23. 502 Bad Gateway → transient, retried
  test('transient 502 on attempt 1, success on attempt 2', async () => {
    const fn = makeFakeMatchCall([502, 'success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_MATCH_RESPONSE);
  });

  // 24. 504 Gateway Timeout → transient, retried
  test('transient 504 on attempt 1, success on attempt 2', async () => {
    const fn = makeFakeMatchCall([504, 'success']);
    const result = await retryWithBackoff(fn, [0, 0]);
    assert.strictEqual(result, VALID_MATCH_RESPONSE);
  });
});

// ---------------------------------------------------------------------------
// Design assertions — retry constants (match service reuses resume constants)
// ---------------------------------------------------------------------------

describe('analyzeMatch — retry constants', () => {

  // 25. RETRY_ATTEMPTS is 3
  test('RETRY_ATTEMPTS is 3', () => {
    assert.strictEqual(RETRY_ATTEMPTS, 3);
  });

  // 26. RETRY_DELAY_MS is [1000, 2000] — production delays
  test('RETRY_DELAY_MS is [1000, 2000]', () => {
    assert.deepStrictEqual([...RETRY_DELAY_MS], [1000, 2000]);
  });

  // 27. RETRY_DELAY_MS has exactly RETRY_ATTEMPTS - 1 entries
  test('RETRY_DELAY_MS has exactly RETRY_ATTEMPTS - 1 entries', () => {
    assert.strictEqual(RETRY_DELAY_MS.length, RETRY_ATTEMPTS - 1);
  });
});
