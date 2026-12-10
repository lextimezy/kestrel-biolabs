'use strict';

/**
 * 数据可靠性与会话吊销的回归测试。
 *
 * 这些用例对应审计里发现的 P0/P1 问题：
 *   - 内容文件损坏时必须「隔离原文件 + 降级可见」，不能静默变成默认内容还装作没事
 *   - 结构不合法时必须降级启动，不能启动即崩溃（配合 Restart=always 会变成重启循环）
 *   - 改口令 / 登出必须让已发出的 cookie 立刻失效
 *   - 操作记录必须由服务端生成，客户端伪造的内容要被丢弃
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { startServer, makeClient, login, ADMIN_PASSWORD } = require('./helpers');

const SEED = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'server', 'seed.json'), 'utf8'));

/* 把一份指定内容写进临时数据目录，再启动服务 */
function bootWith(writeFile) {
  return startServer({}, (dataDir) => {
    writeFile(dataDir, JSON.stringify(SEED, null, 2));
  });
}

function corruptFiles(dataDir) {
  return fs.readdirSync(dataDir).filter((f) => /^content\.corrupt-.*\.json$/.test(f));
}

async function expectDegraded(t, server, label) {
  const health = await makeClient(server.base).get('/api/healthz');
  assert.equal(health.status, 200, `${label}：服务应当仍可用`);
  assert.equal(health.json.degraded, true, `${label}：健康检查应标记为降级`);
  assert.ok(health.json.reason, `${label}：应给出降级原因`);
  assert.ok(corruptFiles(server.dataDir).length >= 1, `${label}：原文件应被另存`);
  assert.ok(fs.existsSync(path.join(server.dataDir, 'RECOVERY-NEEDED.txt')), `${label}：应留下恢复标记文件`);

  const pub = await makeClient(server.base).get('/api/content');
  assert.equal(pub.status, 200, `${label}：公开接口应可用`);
  assert.ok(pub.json.products.length > 0, `${label}：应回退到默认内容而不是空站`);
  assert.equal(pub.json.rev, 1, `${label}：回退后的 rev 应从 1 开始`);
}

test('内容文件被截断时：隔离原文件、降级可见、回退到默认内容', async (t) => {
  const server = await bootWith((dataDir, full) => {
    fs.writeFileSync(path.join(dataDir, 'content.json'), full.slice(0, Math.floor(full.length * 0.6)));
  });
  t.after(() => server.stop());

  await expectDegraded(t, server, '截断');
  const archived = corruptFiles(server.dataDir)[0];
  const kept = fs.readFileSync(path.join(server.dataDir, archived), 'utf8');
  assert.equal(kept.length, Math.floor(JSON.stringify(SEED, null, 2).length * 0.6), '被隔离的文件应是原始损坏内容，不能被覆盖');
});

test('内容文件是非法 JSON 时同样降级而不是静默重置', async (t) => {
  const server = await bootWith((dataDir) => {
    fs.writeFileSync(path.join(dataDir, 'content.json'), '{{{ not json at all');
  });
  t.after(() => server.stop());
  await expectDegraded(t, server, '非法 JSON');
});

test('内容文件为空时同样降级', async (t) => {
  const server = await bootWith((dataDir) => {
    fs.writeFileSync(path.join(dataDir, 'content.json'), '');
  });
  t.after(() => server.stop());
  await expectDegraded(t, server, '空文件');
});

test('顶层是数组时降级，而不是启动成一个空站', async (t) => {
  const server = await bootWith((dataDir) => {
    fs.writeFileSync(path.join(dataDir, 'content.json'), '[]');
  });
  t.after(() => server.stop());
  await expectDegraded(t, server, '顶层数组');
});

test('字段类型错误时降级启动，而不是启动即崩溃', async (t) => {
  const broken = Object.assign({}, SEED, { products: 'oops' });
  const server = await bootWith((dataDir) => {
    fs.writeFileSync(path.join(dataDir, 'content.json'), JSON.stringify(broken));
  });
  t.after(() => server.stop());
  await expectDegraded(t, server, '字段类型错误');
});

test('降级后保存一次内容，降级标记应清除', async (t) => {
  const server = await bootWith((dataDir) => {
    fs.writeFileSync(path.join(dataDir, 'content.json'), '');
  });
  t.after(() => server.stop());

  const { client } = await login(server.base);
  const headers = { 'x-csrf-token': client.csrf() };
  const admin = await client.get('/api/admin/content', { headers });
  assert.equal(admin.json.status.degraded, true, '后台接口也应能读到降级状态');

  const saved = await client.put('/api/admin/content', {
    rev: admin.json.rev,
    content: admin.json.content,
  }, { headers });
  assert.equal(saved.status, 200);

  const health = await makeClient(server.base).get('/api/healthz');
  assert.equal(health.json.degraded, false, '保存成功后应退出降级状态');
  assert.ok(!fs.existsSync(path.join(server.dataDir, 'RECOVERY-NEEDED.txt')), '恢复标记文件应被清除');
});

test('结构不合法的备份文件不能用于恢复', async (t) => {
  const server = await startServer({}, (dataDir) => {
    fs.writeFileSync(path.join(dataDir, 'content.json'), JSON.stringify(SEED));
    fs.mkdirSync(path.join(dataDir, 'backups'), { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'backups', '2026-01-01T00-00-00-000Z.json'), '[]');
  });
  t.after(() => server.stop());

  const { client } = await login(server.base);
  const res = await client.post('/api/admin/backups/restore', { name: '2026-01-01T00-00-00-000Z.json' }, { headers: { 'x-csrf-token': client.csrf() } });
  assert.equal(res.status, 400);
  assert.equal(res.json.code, 'bad_backup');
});

test('改口令后旧会话立刻失效', async (t) => {
  const server = await startServer({});
  t.after(() => server.stop());

  const { client } = await login(server.base);
  const oldCookie = [...client.jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  const headers = { 'x-csrf-token': client.csrf() };

  assert.equal((await client.get('/api/admin/content', { headers })).status, 200);

  const changed = await client.post('/api/admin/password', {
    current: ADMIN_PASSWORD,
    next: 'AnotherPassw0rd!',
  }, { headers });
  assert.equal(changed.status, 200);

  /* 用改密前抓下来的 cookie 重放 */
  const replay = await makeClient(server.base).get('/api/admin/content', { headers: { cookie: oldCookie } });
  assert.equal(replay.status, 401, '改口令后旧 cookie 必须失效');
});

test('登出后旧 cookie 重放也失效', async (t) => {
  const server = await startServer({});
  t.after(() => server.stop());

  const { client } = await login(server.base);
  const oldCookie = [...client.jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  const headers = { 'x-csrf-token': client.csrf() };

  const out = await client.post('/api/admin/logout', {}, { headers });
  assert.equal(out.status, 200);

  const replay = await makeClient(server.base).get('/api/admin/content', { headers: { cookie: oldCookie } });
  assert.equal(replay.status, 401, '登出后旧 cookie 必须失效，而不只是浏览器丢掉它');
});

test('CSRF 令牌绑定在会话签名里，换一对自造 cookie 不能通过', async (t) => {
  const server = await startServer({});
  t.after(() => server.stop());

  const { client } = await login(server.base);
  const session = client.jar.get('kb_session');
  const forged = `kb_session=${session}; kb_csrf=attacker-token`;

  const res = await makeClient(server.base).put('/api/admin/content', { rev: 1, content: {} }, {
    headers: { cookie: forged, 'x-csrf-token': 'attacker-token' },
  });
  assert.equal(res.status, 403, '自造 csrf 对不应通过');
  assert.equal(res.json.code, 'csrf_failed');
});

test('操作记录由服务端生成，客户端伪造的内容被丢弃且历史不可清空', async (t) => {
  const server = await startServer({});
  t.after(() => server.stop());

  const { client } = await login(server.base);
  const headers = { 'x-csrf-token': client.csrf() };
  const admin = await client.get('/api/admin/content', { headers });

  const forged = Object.assign({}, admin.json.content, {
    log: [{ at: new Date().toISOString(), action: '伪造记录', detail: '客户端写入' }],
  });
  const first = await client.put('/api/admin/content', { rev: admin.json.rev, content: forged }, { headers });
  assert.equal(first.status, 200);
  assert.equal(first.json.log.length, 1, '保存响应应带回服务端刚写的那条记录');
  assert.equal(first.json.log[0].action, '保存内容');

  const after = await client.get('/api/admin/content', { headers });
  assert.equal(after.json.content.log.length, 1);
  assert.equal(after.json.content.log[0].action, '保存内容', '客户端伪造的记录不应落库');
  assert.ok(!after.json.content.log.some((l) => l.action === '伪造记录'));

  /* 再提交一次，试图把历史清空 */
  const wiped = Object.assign({}, after.json.content, { log: [] });
  const second = await client.put('/api/admin/content', { rev: after.json.rev, content: wiped }, { headers });
  assert.equal(second.status, 200);

  const final = await client.get('/api/admin/content', { headers });
  assert.equal(final.json.content.log.length, 2, '历史记录不能被客户端清空');
});
