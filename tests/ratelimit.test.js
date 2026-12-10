'use strict';

/**
 * 限流单独成一个文件：它会故意把阈值调低，把本机 IP 打到锁定，
 * 和主流程测试共用一个服务实例会互相干扰。
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { startServer, makeClient } = require('./helpers');

let server;

test.before(async () => {
  server = await startServer({ LOGIN_MAX: '3', INQUIRY_MAX: '2', LOGIN_WINDOW_MS: '60000', INQUIRY_WINDOW_MS: '60000' });
});

test.after(async () => {
  if (server) await server.stop();
});

test('后台口令连续错误会触发限流，锁定后正确口令也拒绝', async () => {
  const client = makeClient(server.base);

  for (let i = 0; i < 3; i += 1) {
    const res = await client.post('/api/admin/login', { password: `wrong-${i}` });
    assert.equal(res.status, 401, `第 ${i + 1} 次错误口令应返回 401`);
  }

  const locked = await client.post('/api/admin/login', { password: server.password });
  assert.equal(locked.status, 429, '超过阈值后应返回 429');
  assert.equal(locked.json.code, 'rate_limited');
  assert.match(locked.json.error, /分钟/);
});

test('询盘提交按 IP 限流', async () => {
  const client = makeClient(server.base);
  const payload = {
    name: 'Wang Fang',
    email: 'wf@example.org',
    message: 'Please confirm the storage conditions for this batch.',
    elapsed: 4000,
  };

  const first = await client.post('/api/inquiries', payload);
  assert.equal(first.status, 201, JSON.stringify(first.json));
  const second = await client.post('/api/inquiries', payload);
  assert.equal(second.status, 201);

  const third = await client.post('/api/inquiries', payload);
  assert.equal(third.status, 429);
  assert.equal(third.json.code, 'rate_limited');
});
