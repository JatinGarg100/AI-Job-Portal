/**
 * matching.service.test.ts
 *
 * Unit tests for calculateMatchScore and calculateMissingSkills.
 *
 * Pure-function tests — no database, no HTTP, no mocking required.
 * Run with: tsx --test src/services/matching.service.test.ts
 */

import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  calculateMatchScore,
  calculateMissingSkills,
  type MatchCandidate,
  type MatchJob,
  type MatchSkill,
} from './matching.service.js';

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

/** Builds a MatchSkill from a plain name string. */
function skill(id: number, name: string): MatchSkill {
  return { id, name };
}

const JS   = skill(1, 'javascript');
const TS   = skill(2, 'typescript');
const REACT = skill(3, 'react');
const SQL  = skill(4, 'sql');
const JAVA = skill(5, 'java');

/** A candidate with all optional fields filled in. */
const BASE_CANDIDATE: MatchCandidate = {
  location: 'Bangalore',
  years_of_experience: 3,
  education_level: 'bachelors',
};

/** A job with all optional fields filled in. */
const BASE_JOB: MatchJob = {
  location: 'Bangalore',
  job_type: 'full-time',
  experience_required: 2,
  education_required: 'bachelors',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function totalFromBreakdown(r: ReturnType<typeof calculateMatchScore>): number {
  const { skills, experience, education, location } = r.breakdown;
  return skills + experience + education + location;
}

// ---------------------------------------------------------------------------
// Skills component
// ---------------------------------------------------------------------------

describe('calculateMatchScore — skills component', () => {

  test('all required skills matched → skills = 50', () => {
    const result = calculateMatchScore(
      BASE_CANDIDATE,
      [JS, TS, REACT],
      BASE_JOB,
      [JS, TS, REACT]
    );
    assert.strictEqual(result.breakdown.skills, 50);
  });

  test('no required skills matched → skills = 0', () => {
    const result = calculateMatchScore(
      BASE_CANDIDATE,
      [JS, TS],
      BASE_JOB,
      [SQL, JAVA]
    );
    assert.strictEqual(result.breakdown.skills, 0);
  });

  test('partial match (2 of 4 required skills) → skills = 25', () => {
    const result = calculateMatchScore(
      BASE_CANDIDATE,
      [JS, TS],
      BASE_JOB,
      [JS, TS, SQL, JAVA]
    );
    assert.strictEqual(result.breakdown.skills, 25);
  });

  test('job requires no skills → skills = 50 (full marks)', () => {
    const result = calculateMatchScore(
      BASE_CANDIDATE,
      [],
      BASE_JOB,
      []  // no job skills
    );
    assert.strictEqual(result.breakdown.skills, 50);
  });

  test('skills comparison is case-insensitive', () => {
    const mixedCandidate = [skill(1, 'JavaScript'), skill(2, 'TypeScript')];
    const mixedJob       = [skill(1, 'javascript'), skill(2, 'typescript')];
    const result = calculateMatchScore(BASE_CANDIDATE, mixedCandidate, BASE_JOB, mixedJob);
    assert.strictEqual(result.breakdown.skills, 50);
  });
});

// ---------------------------------------------------------------------------
// Experience component
// ---------------------------------------------------------------------------

describe('calculateMatchScore — experience component', () => {

  test('candidate meets exact requirement → experience = 20', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, years_of_experience: 2 },
      [JS],
      { ...BASE_JOB, experience_required: 2 },
      [JS]
    );
    assert.strictEqual(result.breakdown.experience, 20);
  });

  test('candidate exceeds requirement → experience = 20', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, years_of_experience: 5 },
      [JS],
      { ...BASE_JOB, experience_required: 2 },
      [JS]
    );
    assert.strictEqual(result.breakdown.experience, 20);
  });

  test('candidate is exactly 1 year below requirement → experience = 10', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, years_of_experience: 1 },
      [JS],
      { ...BASE_JOB, experience_required: 2 },
      [JS]
    );
    assert.strictEqual(result.breakdown.experience, 10);
  });

  test('candidate is 2+ years below requirement → experience = 0', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, years_of_experience: 0 },
      [JS],
      { ...BASE_JOB, experience_required: 3 },
      [JS]
    );
    assert.strictEqual(result.breakdown.experience, 0);
  });

  test('candidate years_of_experience is null → experience = 10 (neutral)', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, years_of_experience: null },
      [JS],
      { ...BASE_JOB, experience_required: 3 },
      [JS]
    );
    assert.strictEqual(result.breakdown.experience, 10);
  });

  test('job experience_required is null → experience = 10 (neutral)', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, years_of_experience: 3 },
      [JS],
      { ...BASE_JOB, experience_required: null },
      [JS]
    );
    assert.strictEqual(result.breakdown.experience, 10);
  });
});

// ---------------------------------------------------------------------------
// Education component
// ---------------------------------------------------------------------------

describe('calculateMatchScore — education component', () => {

  test('candidate education meets requirement exactly → education = 15', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, education_level: 'bachelors' },
      [],
      { ...BASE_JOB, education_required: 'bachelors' },
      []
    );
    assert.strictEqual(result.breakdown.education, 15);
  });

  test('candidate education exceeds requirement → education = 15', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, education_level: 'phd' },
      [],
      { ...BASE_JOB, education_required: 'bachelors' },
      []
    );
    assert.strictEqual(result.breakdown.education, 15);
  });

  test('candidate education is one level below → education = 7', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, education_level: 'bachelors' },
      [],
      { ...BASE_JOB, education_required: 'masters' },
      []
    );
    assert.strictEqual(result.breakdown.education, 7);
  });

  test('candidate education is two or more levels below → education = 0', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, education_level: 'high_school' },
      [],
      { ...BASE_JOB, education_required: 'masters' },
      []
    );
    assert.strictEqual(result.breakdown.education, 0);
  });

  test('job education_required is "any" → education = 15', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, education_level: 'high_school' },
      [],
      { ...BASE_JOB, education_required: 'any' },
      []
    );
    assert.strictEqual(result.breakdown.education, 15);
  });

  test('candidate education_level is null → education = 15 (benefit of doubt)', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, education_level: null },
      [],
      { ...BASE_JOB, education_required: 'phd' },
      []
    );
    assert.strictEqual(result.breakdown.education, 15);
  });
});

// ---------------------------------------------------------------------------
// Location component
// ---------------------------------------------------------------------------

describe('calculateMatchScore — location component', () => {

  test('candidate location matches job location → location = 15', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, location: 'Bangalore' },
      [],
      { ...BASE_JOB, location: 'Bangalore', job_type: 'full-time' },
      []
    );
    assert.strictEqual(result.breakdown.location, 15);
  });

  test('location match is case-insensitive → location = 15', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, location: 'bangalore' },
      [],
      { ...BASE_JOB, location: 'BANGALORE', job_type: 'full-time' },
      []
    );
    assert.strictEqual(result.breakdown.location, 15);
  });

  test('job_type is "remote" → location = 15 regardless of candidate location', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, location: 'Mumbai' },
      [],
      { ...BASE_JOB, location: 'Hyderabad', job_type: 'remote' },
      []
    );
    assert.strictEqual(result.breakdown.location, 15);
  });

  test('job location is "remote" (string) → location = 15', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, location: 'Mumbai' },
      [],
      { ...BASE_JOB, location: 'remote', job_type: 'full-time' },
      []
    );
    assert.strictEqual(result.breakdown.location, 15);
  });

  test('location mismatch and not remote → location = 0', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, location: 'Mumbai' },
      [],
      { ...BASE_JOB, location: 'Delhi', job_type: 'full-time' },
      []
    );
    assert.strictEqual(result.breakdown.location, 0);
  });

  test('candidate location is null → location = 0', () => {
    const result = calculateMatchScore(
      { ...BASE_CANDIDATE, location: null },
      [],
      { ...BASE_JOB, location: 'Bangalore', job_type: 'full-time' },
      []
    );
    assert.strictEqual(result.breakdown.location, 0);
  });
});

// ---------------------------------------------------------------------------
// Overall score invariants
// ---------------------------------------------------------------------------

describe('calculateMatchScore — overall score invariants', () => {

  test('perfect candidate → score = 100', () => {
    const result = calculateMatchScore(
      { location: 'Bangalore', years_of_experience: 5, education_level: 'masters' },
      [JS, TS, REACT],
      { location: 'Bangalore', job_type: 'full-time', experience_required: 3, education_required: 'bachelors' },
      [JS, TS, REACT]
    );
    assert.strictEqual(result.score, 100);
  });

  test('score is always the sum of breakdown components', () => {
    const result = calculateMatchScore(
      { location: 'Pune', years_of_experience: 1, education_level: 'high_school' },
      [JS],
      { location: 'Mumbai', job_type: 'full-time', experience_required: 3, education_required: 'masters' },
      [JS, TS, REACT, SQL]
    );
    assert.strictEqual(result.score, totalFromBreakdown(result));
  });

  test('score is never negative', () => {
    const result = calculateMatchScore(
      { location: null, years_of_experience: 0, education_level: 'high_school' },
      [],
      { location: 'Tokyo', job_type: 'full-time', experience_required: 10, education_required: 'phd' },
      [JS, TS, REACT, SQL, JAVA]
    );
    assert.ok(result.score >= 0, `score was ${result.score}`);
  });

  test('score is never above 100', () => {
    const result = calculateMatchScore(
      { location: 'remote', years_of_experience: 99, education_level: 'phd' },
      [JS, TS, REACT, SQL, JAVA],
      { location: 'remote', job_type: 'remote', experience_required: 0, education_required: 'any' },
      [JS, TS, REACT, SQL, JAVA]
    );
    assert.ok(result.score <= 100, `score was ${result.score}`);
  });

  test('score is deterministic — same inputs always produce the same result', () => {
    const candidate: MatchCandidate = { location: 'Hyderabad', years_of_experience: 2, education_level: 'bachelors' };
    const cSkills: MatchSkill[]     = [JS, TS];
    const job: MatchJob             = { location: 'Hyderabad', job_type: 'full-time', experience_required: 2, education_required: 'bachelors' };
    const jSkills: MatchSkill[]     = [JS, TS, REACT];
    const r1 = calculateMatchScore(candidate, cSkills, job, jSkills);
    const r2 = calculateMatchScore(candidate, cSkills, job, jSkills);
    assert.strictEqual(r1.score, r2.score);
    assert.deepStrictEqual(r1.breakdown, r2.breakdown);
  });
});

// ---------------------------------------------------------------------------
// calculateMissingSkills
// ---------------------------------------------------------------------------

describe('calculateMissingSkills', () => {

  test('candidate has all required skills → empty array', () => {
    const missing = calculateMissingSkills([JS, TS, REACT], [JS, TS]);
    assert.strictEqual(missing.length, 0);
  });

  test('candidate has no required skills → all job skills missing', () => {
    const missing = calculateMissingSkills([JS], [TS, REACT, SQL]);
    assert.deepStrictEqual(
      missing.map((s) => s.name).sort(),
      ['react', 'sql', 'typescript']
    );
  });

  test('partial overlap → only unmatched job skills returned', () => {
    const missing = calculateMissingSkills([JS, TS], [JS, TS, REACT, SQL]);
    assert.deepStrictEqual(
      missing.map((s) => s.name).sort(),
      ['react', 'sql']
    );
  });

  test('comparison is case-insensitive', () => {
    const candidateUpper = [skill(1, 'JavaScript'), skill(2, 'TypeScript')];
    const jobLower       = [skill(1, 'javascript'), skill(2, 'typescript'), skill(3, 'react')];
    const missing = calculateMissingSkills(candidateUpper, jobLower);
    assert.strictEqual(missing.length, 1);
    assert.strictEqual(missing[0].name, 'react');
  });

  test('no job skills → empty array', () => {
    const missing = calculateMissingSkills([JS, TS], []);
    assert.strictEqual(missing.length, 0);
  });

  test('no candidate skills → all job skills are missing', () => {
    const missing = calculateMissingSkills([], [JS, TS, REACT]);
    assert.strictEqual(missing.length, 3);
  });
});
