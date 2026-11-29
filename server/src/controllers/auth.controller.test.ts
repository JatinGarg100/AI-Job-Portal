import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { register, login, googleSignIn } from './auth.controller.js';

function mockRes() {
  const res: {
    statusCode: number;
    body: any;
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

function mockReq(body: Record<string, unknown> = {}) {
  return {
    body,
  } as unknown as import('express').Request;
}

describe('auth.controller — register validation', () => {
  test('returns 400 when email is missing or empty', async () => {
    const res = mockRes();
    await register(mockReq({ email: '', password: 'Password123!', role: 'candidate' }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body?.success, false);
  });

  test('returns 400 when email format is invalid', async () => {
    const res = mockRes();
    await register(mockReq({ email: 'not-an-email', password: 'Password123!', role: 'candidate' }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body?.success, false);
  });

  test('returns 400 when password is too short', async () => {
    const res = mockRes();
    await register(mockReq({ email: 'valid@example.com', password: '123', role: 'candidate' }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body?.success, false);
  });

  test('returns 400 when role is invalid', async () => {
    const res = mockRes();
    await register(mockReq({ email: 'valid@example.com', password: 'Password123!', role: 'admin' }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body?.success, false);
  });
});

describe('auth.controller — login validation', () => {
  test('returns 400 when email is missing', async () => {
    const res = mockRes();
    await login(mockReq({ password: 'secret' }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body?.success, false);
  });

  test('returns 400 when password is missing', async () => {
    const res = mockRes();
    await login(mockReq({ email: 'user@example.com' }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body?.success, false);
  });
});

describe('auth.controller — googleSignIn validation & guards', () => {
  test('returns 400 when idToken is missing or empty', async () => {
    const res = mockRes();
    await googleSignIn(mockReq({}), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body?.success, false);
    assert.match(res.body?.message, /idToken is required/i);
  });

  test('returns 400 when idToken is not a string', async () => {
    const res = mockRes();
    await googleSignIn(mockReq({ idToken: 12345 }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body?.success, false);
  });

  test('returns 500 when GOOGLE_CLIENT_ID is not configured', async () => {
    const prev = process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
    try {
      const res = mockRes();
      await googleSignIn(mockReq({ idToken: 'some-fake-token' }), res);
      assert.equal(res.statusCode, 500);
      assert.equal(res.body?.success, false);
      assert.match(res.body?.message, /not configured/i);
    } finally {
      if (prev !== undefined) {
        process.env.GOOGLE_CLIENT_ID = prev;
      }
    }
  });

  test('returns 401 when token verification fails against Google API', async () => {
    const prev = process.env.GOOGLE_CLIENT_ID;
    process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
    try {
      const res = mockRes();
      await googleSignIn(mockReq({ idToken: 'invalid.jwt.token' }), res);
      assert.equal(res.statusCode, 401);
      assert.equal(res.body?.success, false);
      assert.match(res.body?.message, /verification failed/i);
    } finally {
      if (prev !== undefined) {
        process.env.GOOGLE_CLIENT_ID = prev;
      } else {
        delete process.env.GOOGLE_CLIENT_ID;
      }
    }
  });
});
