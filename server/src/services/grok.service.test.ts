import { test, describe, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { analyzeResume, parseGrokResponse } from './grok.service.js';

// ---------------------------------------------------------------------------
// Tests for parseGrokResponse (pure — no HTTP, no API key required)
//
// This function contains all the validation logic that sits between the raw
// API response string and the typed ResumeAnalysisResult. Testing it directly
// covers every validation branch without needing to mock the OpenAI SDK.
// ---------------------------------------------------------------------------

describe('parseGrokResponse', () => {

  const VALID_JSON = JSON.stringify({
    strengths:   ['Strong technical skills', 'Clear project descriptions'],
    weaknesses:  ['No quantified achievements'],
    suggestions: ['Add metrics to bullet points'],
    summary:     'Experienced software engineer.',
  });

  // 1. Returns valid ResumeAnalysisResult on well-formed input
  test('returns ResumeAnalysisResult on valid JSON input', () => {
    const result = parseGrokResponse(VALID_JSON);
    assert.ok(result !== null);
    assert.ok(Array.isArray(result!.strengths));
    assert.ok(Array.isArray(result!.weaknesses));
    assert.ok(Array.isArray(result!.suggestions));
    assert.strictEqual(typeof result!.summary, 'string');
    assert.strictEqual(result!.strengths[0], 'Strong technical skills');
    assert.strictEqual(result!.summary, 'Experienced software engineer.');
  });

  // 2. Returns null for null input
  test('returns null for null input', () => {
    assert.strictEqual(parseGrokResponse(null), null);
  });

  // 3. Returns null for empty string
  test('returns null for empty string', () => {
    assert.strictEqual(parseGrokResponse(''), null);
  });

  // 4. Returns null for malformed JSON
  test('returns null for malformed JSON', () => {
    assert.strictEqual(parseGrokResponse('not valid json {{{'), null);
  });

  // 5. Returns null when strengths is missing
  test('returns null when strengths field is missing', () => {
    const json = JSON.stringify({
      weaknesses: ['x'],
      suggestions: ['y'],
      summary: 'z',
    });
    assert.strictEqual(parseGrokResponse(json), null);
  });

  // 6. Returns null when weaknesses is missing
  test('returns null when weaknesses field is missing', () => {
    const json = JSON.stringify({
      strengths: ['x'],
      suggestions: ['y'],
      summary: 'z',
    });
    assert.strictEqual(parseGrokResponse(json), null);
  });

  // 7. Returns null when suggestions is missing
  test('returns null when suggestions field is missing', () => {
    const json = JSON.stringify({
      strengths: ['x'],
      weaknesses: ['y'],
      summary: 'z',
    });
    assert.strictEqual(parseGrokResponse(json), null);
  });

  // 8. Returns null when summary is not a string
  test('returns null when summary is not a string', () => {
    const json = JSON.stringify({
      strengths: ['x'],
      weaknesses: ['y'],
      suggestions: ['z'],
      summary: 42,
    });
    assert.strictEqual(parseGrokResponse(json), null);
  });

  // 9. Returns null when arrays contain non-string (still passes schema — arrays exist)
  // Valid: schema only checks Array.isArray, not element types
  test('accepts arrays with any content (schema is array presence only)', () => {
    const json = JSON.stringify({
      strengths: [1, 2],
      weaknesses: [],
      suggestions: [],
      summary: 'ok',
    });
    const result = parseGrokResponse(json);
    assert.ok(result !== null);
  });
});

// ---------------------------------------------------------------------------
// Tests for analyzeResume — env key guard (no HTTP calls needed)
//
// These tests only exercise the early-return path that checks XAI_API_KEY.
// The HTTP path is not tested here because it requires a live API or a
// module-level mock that cannot use top-level await with tsx/CJS.
// The validation logic is fully covered by parseGrokResponse tests above.
// ---------------------------------------------------------------------------

describe('analyzeResume — env key guard', () => {

  afterEach(() => {
    delete process.env.XAI_API_KEY;
  });

  // 10. Returns null when XAI_API_KEY is not set
  test('returns null when XAI_API_KEY is not set', async () => {
    delete process.env.XAI_API_KEY;
    const result = await analyzeResume('some resume text');
    assert.strictEqual(result, null);
  });

  // 11. Returns null when XAI_API_KEY is empty string
  test('returns null when XAI_API_KEY is empty string', async () => {
    process.env.XAI_API_KEY = '';
    const result = await analyzeResume('some resume text');
    assert.strictEqual(result, null);
  });

  // 12. Returns null when XAI_API_KEY is whitespace only
  test('returns null when XAI_API_KEY is whitespace only', async () => {
    process.env.XAI_API_KEY = '   ';
    const result = await analyzeResume('some resume text');
    assert.strictEqual(result, null);
  });
});
