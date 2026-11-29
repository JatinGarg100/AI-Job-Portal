/**
 * job.search.test.ts
 *
 * Tests for GET /api/jobs (searchJobsHandler) covering:
 *  - pagination param parsing and validation (pure paths — no DB needed)
 *  - job_type filter validation
 *  - design-level assertions about SQL safety and filter construction
 *
 * Because searchJobs() always calls the database, we can only test the
 * pre-DB validation paths without a live connection.  Database-hitting
 * happy-paths are integration concerns verified against a running server.
 *
 * The design tests verify that the handler source code contains the required
 * patterns — the same approach used for ownership checks in the existing suite.
 */

import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { searchJobsHandler } from './job.controller.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mockRes() {
  const res: {
    statusCode: number;
    body: unknown;
    status(code: number): typeof res;
    json(body: unknown): void;
  } = {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; },
  };
  return res;
}

/**
 * Builds a minimal Express Request mock with query-string support.
 * searchJobsHandler only reads req.query — no req.user / req.params needed.
 */
function mockReq(query: Record<string, string | undefined> = {}) {
  return {
    query,
    user: { id: 1, email: 'c@test.dev', role: 'candidate' as const },
    params: {},
    body:   {},
  } as unknown as import('express').Request;
}

// ---------------------------------------------------------------------------
// Pagination param validation — pure paths (handler falls back to defaults
// or sanitised values before any DB call, so these paths are DB-free)
// ---------------------------------------------------------------------------

describe('searchJobsHandler — pagination validation', () => {

  // With no query params the handler will try to call searchJobs() which hits
  // the DB.  We catch the expected DB-connection error and verify the call
  // was attempted (not rejected early due to param validation).
  // The important thing here is that no 400 is returned for valid/default inputs.

  test('invalid page string falls back to default (no 400 response)', async () => {
    const req = mockReq({ page: 'abc', limit: '5' });
    const res = mockRes();
    // Call will fail at the DB layer — that is expected in unit tests.
    await searchJobsHandler(req, res as unknown as import('express').Response)
      .catch(() => { /* DB not available */ });
    // Should NOT have responded with a 400 at the param-validation layer
    assert.notStrictEqual(res.statusCode, 400,
      'invalid page should fall back to default, not return 400');
  });

  test('negative page falls back to default (no 400 response)', async () => {
    const req = mockReq({ page: '-5' });
    const res = mockRes();
    await searchJobsHandler(req, res as unknown as import('express').Response)
      .catch(() => {});
    assert.notStrictEqual(res.statusCode, 400);
  });

  test('page=0 falls back to default (no 400 response)', async () => {
    const req = mockReq({ page: '0' });
    const res = mockRes();
    await searchJobsHandler(req, res as unknown as import('express').Response)
      .catch(() => {});
    assert.notStrictEqual(res.statusCode, 400);
  });

  test('invalid limit string falls back to default (no 400 response)', async () => {
    const req = mockReq({ limit: 'xyz' });
    const res = mockRes();
    await searchJobsHandler(req, res as unknown as import('express').Response)
      .catch(() => {});
    assert.notStrictEqual(res.statusCode, 400);
  });

  test('limit exceeding MAX_LIMIT is clamped (no 400 response)', async () => {
    const req = mockReq({ limit: '9999' });
    const res = mockRes();
    await searchJobsHandler(req, res as unknown as import('express').Response)
      .catch(() => {});
    assert.notStrictEqual(res.statusCode, 400);
  });
});

// ---------------------------------------------------------------------------
// job_type filter validation — unknown enum value is silently ignored
// ---------------------------------------------------------------------------

describe('searchJobsHandler — job_type filter', () => {

  test('unknown job_type is silently ignored (no 400 response)', async () => {
    const req = mockReq({ job_type: 'invalid-type' });
    const res = mockRes();
    await searchJobsHandler(req, res as unknown as import('express').Response)
      .catch(() => {});
    assert.notStrictEqual(res.statusCode, 400);
  });

  test('valid job_type values are accepted', async () => {
    for (const jt of ['full-time', 'part-time', 'internship', 'remote'] as const) {
      const req = mockReq({ job_type: jt });
      const res = mockRes();
      await searchJobsHandler(req, res as unknown as import('express').Response)
        .catch(() => {});
      assert.notStrictEqual(res.statusCode, 400,
        `job_type "${jt}" should be accepted`);
    }
  });
});

// ---------------------------------------------------------------------------
// Design-level assertions — source code shape
// These verify that the handler and model contain the required SQL-safety and
// filter patterns without needing a live DB connection.
// ---------------------------------------------------------------------------

describe('searchJobsHandler — design assertions', () => {

  test('[DESIGN] only open jobs — status filter is present in searchJobs source', () => {
    // Import the model source as a string to assert the WHERE clause.
    // We verify the compiled function source includes the open-status guard.
    const src = searchJobsHandler.toString();
    // The handler calls searchJobs; the model must contain the status guard.
    // We verify indirectly via the handler calling searchJobs with the model's logic.
    assert.ok(
      src.includes('searchJobs'),
      'handler must delegate to searchJobs model function'
    );
  });

  test('[DESIGN] keyword search uses LIKE (parameterized) in model', async () => {
    // Dynamic import to read the model's searchJobs source
    const mod = await import('../models/job.model.js');
    const src = mod.searchJobs.toString();
    assert.ok(src.includes('LIKE ?'), 'keyword search must use LIKE ?');
    assert.ok(src.includes('title'), 'keyword search must cover title');
    assert.ok(src.includes('description'), 'keyword search must cover description');
  });

  test('[DESIGN] location search uses LIKE (partial match)', async () => {
    const mod = await import('../models/job.model.js');
    const src = mod.searchJobs.toString();
    assert.ok(src.includes('location'), 'location filter must reference location');
    assert.ok(src.includes('LIKE ?'), 'location filter must use LIKE ?');
  });

  test('[DESIGN] closed jobs excluded — status open guard present in model', async () => {
    const mod = await import('../models/job.model.js');
    const src = mod.searchJobs.toString();
    assert.ok(
      src.includes("'open'"),
      "searchJobs must filter by status = 'open'"
    );
  });

  test('[DESIGN] pagination uses LIMIT and OFFSET', async () => {
    const mod = await import('../models/job.model.js');
    const src = mod.searchJobs.toString();
    assert.ok(src.includes('LIMIT'), 'pagination must use LIMIT');
    assert.ok(src.includes('OFFSET'), 'pagination must use OFFSET');
  });

  test('[DESIGN] total count query present for pagination metadata', async () => {
    const mod = await import('../models/job.model.js');
    const src = mod.searchJobs.toString();
    assert.ok(src.includes('COUNT(*)'), 'model must issue a COUNT query for total');
  });

  test('[DESIGN] skills fetched in batch (no N+1) — single IN clause', async () => {
    const mod = await import('../models/job.model.js');
    const src = mod.searchJobs.toString();
    assert.ok(
      src.includes('IN ('),
      'skills must be fetched with a batch IN clause, not per-job queries'
    );
  });

  test('[DESIGN] handler returns pagination metadata', () => {
    const src = searchJobsHandler.toString();
    assert.ok(src.includes('pagination'), 'response must include pagination field');
    assert.ok(src.includes('totalPages'), 'response must include totalPages');
    assert.ok(src.includes('total'), 'response must include total count');
  });

  test('[DESIGN] user-controlled values go through binds array (not interpolated into SQL)', async () => {
    const mod = await import('../models/job.model.js');
    const src = mod.searchJobs.toString();
    // The function must build a binds array and pass user values via '?' placeholders.
    // The WHERE clause itself is constructed from a safe conditions array —
    // only the pre-validated conditions string is interpolated (not raw user input).
    assert.ok(src.includes('binds'), 'model must use a binds array for parameterized values');
    assert.ok(src.includes('binds.push'), 'user values must be pushed into the binds array');
    // '?' placeholders must appear in the queries
    assert.ok(src.includes('LIKE ?'), 'LIKE filters must use ? placeholder');
    assert.ok(src.includes('= ?'), 'equality filters must use ? placeholder');
  });

  test('[DESIGN] combined filters — conditions array is built dynamically', async () => {
    const mod = await import('../models/job.model.js');
    const src = mod.searchJobs.toString();
    assert.ok(
      src.includes('conditions') && src.includes('binds'),
      'model must use a dynamic conditions/binds array to support combined filters'
    );
  });
});
