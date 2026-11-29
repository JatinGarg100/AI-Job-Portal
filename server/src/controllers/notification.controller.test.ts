import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  getNotificationsHandler,
  getUnreadCountHandler,
  markReadHandler,
  markAllReadHandler,
  deleteNotificationHandler,
} from './notification.controller.js';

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

function mockReq(opts: {
  userId?: number;
  params?: Record<string, string>;
  body?: Record<string, unknown>;
  query?: Record<string, string>;
} = {}) {
  return {
    user: { id: opts.userId ?? 1, email: 'user@test.dev', role: 'candidate' },
    params: opts.params ?? {},
    body: opts.body ?? {},
    query: opts.query ?? {},
  } as unknown as import('express').Request;
}

describe('notification.controller — validation checks', () => {
  test('markReadHandler returns 400 for invalid notification ID', async () => {
    const req = mockReq({ params: { id: 'invalid-id' } });
    const res = mockRes();
    await markReadHandler(req, res as unknown as import('express').Response);
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { success: false, message: 'Invalid notification ID.' });
  });

  test('deleteNotificationHandler returns 400 for invalid notification ID', async () => {
    const req = mockReq({ params: { id: 'abc' } });
    const res = mockRes();
    await deleteNotificationHandler(req, res as unknown as import('express').Response);
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { success: false, message: 'Invalid notification ID.' });
  });
});
