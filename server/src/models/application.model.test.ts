/**
 * application.model.test.ts
 *
 * Tests for server/src/models/application.model.ts.
 *
 * ARCHITECTURE NOTE:
 * The model functions (applyToJob, getApplicationsByCandidate, etc.) call the
 * mysql2 connection pool at runtime.  No live database is available in the unit
 * test environment, so database-calling happy-paths cannot be executed here.
 *
 * This suite tests:
 *   1. The pre-DB validation path in updateApplicationStatus — the only function
 *      that throws *before* reaching the pool when given an invalid status.
 *   2. Design-level assertions on the exported interfaces and constants using
 *      source code inspection — the same pattern used in the existing controller
 *      test files.
 *
 * Integration tests (insert, select, join correctness) require a running MySQL
 * instance and are validated manually against the seed database.
 */

import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  updateApplicationStatus,
  VALID_APPLICATION_STATUSES,
} from '../models/application.model.js';

// ---------------------------------------------------------------------------
// updateApplicationStatus — validation guard (pure path, no DB needed)
// The function throws before issuing any SQL when given an invalid status.
// ---------------------------------------------------------------------------

describe('updateApplicationStatus — status validation', () => {

  test('throws for an unknown status string', async () => {
    await assert.rejects(
      () => updateApplicationStatus(1, 'hired'),
      (err: Error) => {
        assert.ok(err instanceof Error);
        assert.ok(
          err.message.includes('Invalid application status'),
          `expected error message about invalid status, got: "${err.message}"`
        );
        return true;
      }
    );
  });

  test('throws for an empty string status', async () => {
    await assert.rejects(
      () => updateApplicationStatus(1, ''),
      (err: Error) => {
        assert.ok(err instanceof Error);
        return true;
      }
    );
  });

  test('throws for a SQL-injection-like status string', async () => {
    await assert.rejects(
      () => updateApplicationStatus(1, "'; DROP TABLE applications; --"),
      (err: Error) => {
        assert.ok(err instanceof Error);
        return true;
      }
    );
  });

  // For valid statuses the function proceeds past validation and calls the DB.
  // Without a live DB it will throw a connection error — but the important
  // observation is that it does NOT throw our validation Error.
  for (const status of VALID_APPLICATION_STATUSES) {
    test(`accepts valid status "${status}" (proceeds to DB layer)`, async () => {
      let thrownError: Error | null = null;
      try {
        await updateApplicationStatus(1, status);
      } catch (err) {
        thrownError = err as Error;
      }
      // If it throws, it must NOT be our validation error
      if (thrownError) {
        assert.ok(
          !thrownError.message.includes('Invalid application status'),
          `"${status}" should be accepted by validation, but got: ${thrownError.message}`
        );
      }
      // (no assertion needed when it succeeds — that means DB accepted it too)
    });
  }
});

// ---------------------------------------------------------------------------
// VALID_APPLICATION_STATUSES — completeness check
// ---------------------------------------------------------------------------

describe('VALID_APPLICATION_STATUSES — constant completeness', () => {

  test('contains all seven DB enum values', () => {
    const expected = [
      'applied',
      'under_review',
      'shortlisted',
      'interview',
      'selected',
      'rejected',
      'withdrawn',
    ];
    for (const s of expected) {
      assert.ok(
        VALID_APPLICATION_STATUSES.has(s as never),
        `VALID_APPLICATION_STATUSES should contain "${s}"`
      );
    }
    assert.strictEqual(
      VALID_APPLICATION_STATUSES.size,
      expected.length,
      'VALID_APPLICATION_STATUSES should have exactly 7 members'
    );
  });
});

// ---------------------------------------------------------------------------
// Design assertions — SQL safety and FK correctness
// ---------------------------------------------------------------------------

describe('application.model — design assertions', () => {

  test('[DESIGN] applyToJob uses parameterized placeholders', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.applyToJob.toString();
    // Must not string-interpolate user values into SQL
    assert.ok(src.includes('?'), 'applyToJob must use ? placeholders');
    assert.ok(
      src.includes('candidate_id') && src.includes('job_id'),
      'applyToJob SQL must reference candidate_id and job_id columns'
    );
  });

  test('[DESIGN] applyToJob inserts candidateProfileId as candidate_id (not users.id)', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.applyToJob.toString();
    // The function signature uses candidateProfileId as the first argument;
    // the INSERT must bind it to candidate_id.
    assert.ok(
      src.includes('candidateProfileId'),
      'applyToJob must accept candidateProfileId parameter'
    );
    assert.ok(
      src.includes('candidate_id'),
      'applyToJob must write to candidate_id column'
    );
  });

  test('[DESIGN] applyToJob does NOT calculate match_score', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.applyToJob.toString();
    assert.ok(
      !src.includes('calculateMatchScore') && !src.includes('matchScore ='),
      'applyToJob must not calculate match_score — it receives the pre-computed value'
    );
  });

  test('[DESIGN] getApplicationsByCandidate filters by candidate_id', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.getApplicationsByCandidate.toString();
    assert.ok(src.includes('candidate_id'), 'must filter by candidate_id');
    assert.ok(src.includes('?'), 'must use parameterized placeholder');
    assert.ok(src.includes('applied_at'), 'must include applied_at for sorting');
  });

  test('[DESIGN] getApplicationsByJob sorts by match_score DESC', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.getApplicationsByJob.toString();
    assert.ok(
      src.includes('match_score') && src.toUpperCase().includes('ORDER BY'),
      'getApplicationsByJob must ORDER BY match_score'
    );
    assert.ok(
      src.toUpperCase().includes('DESC'),
      'getApplicationsByJob must sort DESC'
    );
  });

  test('[DESIGN] updateApplicationStatus uses parameterized SQL', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.updateApplicationStatus.toString();
    assert.ok(src.includes('?'), 'must use ? placeholders');
    assert.ok(src.includes('VALID_APPLICATION_STATUSES'), 'must check against the valid set');
  });

  test('[DESIGN] saveJob uses INSERT IGNORE (duplicate save is a no-op)', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.saveJob.toString();
    assert.ok(
      src.toUpperCase().includes('INSERT IGNORE'),
      'saveJob must use INSERT IGNORE to handle duplicate saves gracefully'
    );
    assert.ok(src.includes('?'), 'must use ? placeholders');
  });

  test('[DESIGN] unsaveJob scopes DELETE to both candidate_id AND job_id', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.unsaveJob.toString();
    assert.ok(
      src.includes('candidate_id') && src.includes('job_id'),
      'unsaveJob DELETE must include both candidate_id and job_id in WHERE clause'
    );
    assert.ok(src.includes('?'), 'must use ? placeholders');
  });

  test('[DESIGN] getSavedJobs fetches skills in batch (no N+1)', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.getSavedJobs.toString();
    assert.ok(
      src.includes('IN ('),
      'getSavedJobs must use a batch IN clause for skills — not per-job queries'
    );
  });

  test('[DESIGN] getSavedJobs filters by candidate_id (not user_id)', async () => {
    const mod = await import('../models/application.model.js');
    const src = mod.getSavedJobs.toString();
    assert.ok(
      src.includes('candidate_id'),
      'getSavedJobs must filter saved_jobs by candidate_id'
    );
    assert.ok(
      !src.includes('user_id'),
      'getSavedJobs must not use user_id — it operates on candidate_profiles.id'
    );
  });
});
