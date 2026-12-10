'use strict';

/**
 * 接口级回归测试。
 * 覆盖：鉴权与 CSRF、乐观锁、内容校验（含图片地址注入）、询盘反自动化、
 * 上传魔数校验、备份回滚、静态资源与安全响应头。
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { startServer, makeClient, login, ADMIN_PASSWORD } = require('./helpers');

/* 1×1 透明 PNG，用于验证「真图能过、假图不能过」 */
const PNG_1PX =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

let server;
let admin;      // 已登录客户端
let publicApi;  // 未登录客户端

test.before(async () => {
  server = await startServer();
  publicApi = makeClient(server.base);
  const res = await login(server.base);
  assert.equal(res.res.status, 200, '测试前置：管理员应能登录');
  admin = res.client;
});

test.after(async () => {
  if (server) await server.stop();
});

/* ---------------- 基础可用性 ---------------- */

test('健康检查与公开内容接口可用', async () => {
  const health = await publicApi.get('/api/healthz');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);
  assert.ok(health.json.rev >= 1);

  const content = await publicApi.get('/api/content');
  assert.equal(content.status, 200);
  assert.ok(Array.isArray(content.json.products));
  assert.ok(content.json.products.length > 0, '种子数据应带产品');
  assert.ok(Array.isArray(content.json.reports));
  assert.ok(Array.isArray(content.json.reviews));
  assert.ok(content.json.site && content.json.site.brandName);
});

test('安全响应头齐全，CSP 不放宽脚本来源', async () => {
  const res = await publicApi.get('/');
  assert.equal(res.status, 200);
  const csp = res.headers.get('content-security-policy');
  assert.ok(csp, '缺少 CSP');
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'/);
  assert.ok(!/script-src[^;]*unsafe-inline/.test(csp), 'CSP 不应允许内联脚本');
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'self'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.ok(res.headers.get('referrer-policy'));
});

test('服务端文件、数据与文档一律不可直接访问', async () => {
  const probes = [
    '/server/config.js', '/server/seed.json', '/data/content.json', '/data/auth.json',
    '/package.json', '/README.md', '/CHECK_REPORT.md', '/scripts/og-cover.html',
    '/tests/helpers.js', '/.git/config', '/.env', '/deploy/nginx.conf',
    '/server/../server/config.js', '/assets/../package.json',
  ];
  for (const p of probes) {
    const res = await publicApi.get(p);
    assert.equal(res.status, 404, `${p} 应返回 404，实际 ${res.status}`);
  }
});

test('静态资源只允许白名单后缀，非 GET 一律 405', async () => {
  const bad = await publicApi.get('/server/index.js.bak');
  assert.equal(bad.status, 404);

  const post = await publicApi.post('/index.html', { a: 1 });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
});

test('HTML 在请求时注入站点域名与结构化数据', async () => {
  const res = await publicApi.get('/');
  assert.ok(!res.text.includes('__SITE_ORIGIN__'), '占位域名应被替换');
  assert.ok(res.text.includes(server.base), '应注入真实 origin');
  assert.match(res.text, /application\/ld\+json/);
  const m = res.text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, '缺少 JSON-LD');
  const ld = JSON.parse(m[1]);
  assert.equal(ld['@context'], 'https://schema.org');
  assert.ok(Array.isArray(ld['@graph']));
});

test('robots 与 sitemap 指向正确域名', async () => {
  const robots = await publicApi.get('/robots.txt');
  assert.equal(robots.status, 200);
  assert.match(robots.text, /Disallow: \/api\//);
  assert.match(robots.text, /Disallow: \/admin\.html/);
  assert.match(robots.text, new RegExp(`Sitemap: ${server.base}/sitemap.xml`));

  const sitemap = await publicApi.get('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.text, /<urlset/);
  assert.match(sitemap.text, /product\.html\?id=/);
});

/* ---------------- 鉴权 ---------------- */

test('未登录不能读后台内容，口令错误返回 401', async () => {
  const unauth = await publicApi.get('/api/admin/content');
  assert.equal(unauth.status, 401);
  assert.equal(unauth.json.code, 'unauthorized');

  const wrong = await makeClient(server.base).post('/api/admin/login', { password: 'wrong-password' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.json.code, 'bad_credentials');
  assert.ok(!wrong.headers.getSetCookie().some((c) => c.startsWith('kb_session=') && !c.startsWith('kb_session=;')),
    '登录失败不应下发会话');
});

test('登录后写操作仍必须带 CSRF 头', async () => {
  const noCsrf = await admin.put('/api/admin/content', { rev: 1, content: {} });
  assert.equal(noCsrf.status, 403);
  assert.equal(noCsrf.json.code, 'csrf_failed');

  const wrongCsrf = await admin.put('/api/admin/content', { rev: 1, content: {} }, { headers: { 'x-csrf-token': 'nope' } });
  assert.equal(wrongCsrf.status, 403);
});

test('跨站 Origin 的写请求被拒绝', async () => {
  const res = await admin.put('/api/admin/content', { rev: 1, content: {} }, {
    headers: { 'x-csrf-token': admin.csrf(), origin: 'https://evil.example' },
  });
  assert.equal(res.status, 403);
  assert.equal(res.json.code, 'bad_origin');
});

/* ---------------- 乐观锁与内容校验 ---------------- */

function writeHeaders(client) {
  return { 'x-csrf-token': client.csrf(), origin: server.base };
}

async function readAdmin() {
  const res = await admin.get('/api/admin/content');
  assert.equal(res.status, 200);
  return res.json;
}

test('乐观锁：rev 过期返回 409 并带当前 rev', async () => {
  const state = await readAdmin();
  const res = await admin.put('/api/admin/content', { rev: state.rev - 1, content: state.content }, { headers: writeHeaders(admin) });
  assert.equal(res.status, 409);
  assert.equal(res.json.code, 'rev_conflict');
  assert.equal(res.json.currentRev, state.rev);
});

test('保存成功后 rev 递增，公开接口立即反映改动', async () => {
  const state = await readAdmin();
  const content = JSON.parse(JSON.stringify(state.content));
  content.site.heroTitle = 'Regression test title';

  const res = await admin.put('/api/admin/content', { rev: state.rev, content }, { headers: writeHeaders(admin) });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.ok(res.json.rev > state.rev);

  const pub = await publicApi.get('/api/content');
  assert.equal(pub.json.site.heroTitle, 'Regression test title');
  assert.equal(pub.json.rev, res.json.rev);
});

test('草稿产品与待补录报告不出现在公开接口', async () => {
  const state = await readAdmin();
  const content = JSON.parse(JSON.stringify(state.content));

  const first = content.products[0];
  first.status = 'draft';
  content.reports = [{
    id: 'RPT-DRAFT-1',
    productId: first.id,
    title: '未完成报告',
    type: 'HPLC',
    batch: first.batch,
    lab: '',
    date: '',
    result: '',
    status: 'pending',
  }];

  const saved = await admin.put('/api/admin/content', { rev: state.rev, content }, { headers: writeHeaders(admin) });
  assert.equal(saved.status, 200, JSON.stringify(saved.json));

  const pub = await publicApi.get('/api/content');
  assert.ok(!pub.json.products.some((p) => p.id === first.id), '草稿产品不应公开');
  assert.equal(pub.json.reports.length, 0, '待补录报告不应公开');
  assert.equal(pub.json.counts.products, pub.json.products.length);

  /* 统计里的自动项必须跟着公开数量走，不能停留在后台总数 */
  const auto = (pub.json.stats || []).find((s) => s.k === 'products');
  if (auto) assert.equal(auto.n, String(pub.json.products.length));

  /* 还原 */
  const restore = await readAdmin();
  const back = JSON.parse(JSON.stringify(restore.content));
  back.products[0].status = 'published';
  back.reports = [];
  await admin.put('/api/admin/content', { rev: restore.rev, content: back }, { headers: writeHeaders(admin) });
});

test('图片地址白名单拦住属性注入与危险协议', async () => {
  const state = await readAdmin();
  const base = JSON.parse(JSON.stringify(state.content));

  const cases = [
    { image: 'x" onerror="alert(1)', code: 'bad_image' },
    { image: 'javascript:alert(1)', code: 'bad_image' },
    { image: '//evil.example/a.png', code: 'bad_image' },
    { image: '/uploads/../secret.png', code: 'bad_image' },
    { image: 'data:text/html;base64,PHN2Zz4=', code: 'bad_image' },
    { image: '/ok/path-1.png', code: null },
    { image: 'https://cdn.example.com/a.png', code: null },
  ];

  for (const item of cases) {
    const content = JSON.parse(JSON.stringify(base));
    content.products[0].image = item.image;
    const res = await admin.put('/api/admin/content', { rev: state.rev, content }, { headers: writeHeaders(admin) });
    if (item.code) {
      assert.equal(res.status, 400, `${item.image} 应被拒绝`);
      assert.equal(res.json.code, item.code, `${item.image} 错误码应为 ${item.code}`);
    } else {
      assert.equal(res.status, 200, `${item.image} 应被接受，实际 ${JSON.stringify(res.json)}`);
      /* 接受后 rev 已变，后续用例必须用新的 rev */
      const fresh = await readAdmin();
      state.rev = fresh.rev;
      Object.assign(base, JSON.parse(JSON.stringify(fresh.content)));
    }
  }

  /* 清理测试图片地址 */
  const fresh = await readAdmin();
  const clean = JSON.parse(JSON.stringify(fresh.content));
  clean.products[0].image = '';
  await admin.put('/api/admin/content', { rev: fresh.rev, content: clean }, { headers: writeHeaders(admin) });
});

test('引用完整性：未知研究方向、未知产品报告都被拒绝', async () => {
  const state = await readAdmin();

  const badCat = JSON.parse(JSON.stringify(state.content));
  badCat.products[0].category = 'does-not-exist';
  const r1 = await admin.put('/api/admin/content', { rev: state.rev, content: badCat }, { headers: writeHeaders(admin) });
  assert.equal(r1.status, 400);
  assert.equal(r1.json.code, 'bad_reference');

  const badReport = JSON.parse(JSON.stringify(state.content));
  badReport.reports = [{ id: 'RPT-X1', productId: 'no-such-product', title: 't' }];
  const r2 = await admin.put('/api/admin/content', { rev: state.rev, content: badReport }, { headers: writeHeaders(admin) });
  assert.equal(r2.status, 400);
  assert.equal(r2.json.code, 'bad_reference');

  const badId = JSON.parse(JSON.stringify(state.content));
  badId.products[0].id = 'UPPER CASE ID';
  const r3 = await admin.put('/api/admin/content', { rev: state.rev, content: badId }, { headers: writeHeaders(admin) });
  assert.equal(r3.status, 400);
  assert.equal(r3.json.code, 'bad_id');
});

test('未知剂型被静默过滤，不阻断保存', async () => {
  const state = await readAdmin();
  const content = JSON.parse(JSON.stringify(state.content));
  content.products[0].formats = ['__nope__'];

  const res = await admin.put('/api/admin/content', { rev: state.rev, content }, { headers: writeHeaders(admin) });
  assert.equal(res.status, 200, JSON.stringify(res.json));

  const fresh = await readAdmin();
  const saved = fresh.content.products.find((p) => p.id === content.products[0].id);
  assert.deepEqual(saved.formats, [], '未知剂型应被过滤掉');
});

test('超长字段返回 400 而不是写坏数据', async () => {
  const state = await readAdmin();
  const content = JSON.parse(JSON.stringify(state.content));
  content.site.heroTitle = 'x'.repeat(400);

  const res = await admin.put('/api/admin/content', { rev: state.rev, content }, { headers: writeHeaders(admin) });
  assert.equal(res.status, 400);
  assert.equal(res.json.code, 'bad_field');

  const after = await readAdmin();
  assert.equal(after.rev, state.rev, '校验失败不应改变 rev');
});

/* ---------------- 询盘 ---------------- */

function validInquiry(overrides) {
  return Object.assign({
    name: 'Li Ming',
    email: 'li.ming@example.org',
    org: 'Example Institute',
    message: 'Please send the documentation pack for batch KB-2401.',
    elapsed: 5000,
  }, overrides || {});
}

test('询盘：正常提交成功，蜜罐与过快提交被拒', async () => {
  const ok = await publicApi.post('/api/inquiries', validInquiry());
  assert.equal(ok.status, 201, JSON.stringify(ok.json));
  assert.match(ok.json.id, /^INQ-/);

  const honeypot = await publicApi.post('/api/inquiries', validInquiry({ hp: 'bot-filled-this' }));
  assert.equal(honeypot.status, 400);
  assert.equal(honeypot.json.code, 'spam');

  const tooFast = await publicApi.post('/api/inquiries', validInquiry({ elapsed: 200 }));
  assert.equal(tooFast.status, 400);
  assert.equal(tooFast.json.code, 'spam');

  const badEmail = await publicApi.post('/api/inquiries', validInquiry({ email: 'not-an-email' }));
  assert.equal(badEmail.status, 400);
  assert.equal(badEmail.json.code, 'bad_field');

  const shortMsg = await publicApi.post('/api/inquiries', validInquiry({ message: 'hi' }));
  assert.equal(shortMsg.status, 400);

  const shortName = await publicApi.post('/api/inquiries', validInquiry({ name: 'L' }));
  assert.equal(shortName.status, 400);
});

test('询盘：后台可读、可改状态、可加备注、可删除', async () => {
  const list = await admin.get('/api/admin/inquiries');
  assert.equal(list.status, 200);
  assert.ok(list.json.items.length >= 1);
  const item = list.json.items[0];

  const patched = await admin.patch(`/api/admin/inquiries/${item.id}`, { status: 'done', note: '已回复' }, { headers: writeHeaders(admin) });
  assert.equal(patched.status, 200, JSON.stringify(patched.json));
  assert.equal(patched.json.item.status, 'done');
  assert.equal(patched.json.item.note, '已回复');

  const removed = await admin.del(`/api/admin/inquiries/${item.id}`, { headers: writeHeaders(admin) });
  assert.equal(removed.status, 200);

  const after = await admin.get('/api/admin/inquiries');
  assert.ok(!after.json.items.some((it) => it.id === item.id));
});

/* ---------------- 上传 ---------------- */

test('上传：真图通过并按魔数定后缀，伪装成 PNG 的 SVG 被拒', async () => {
  const fake = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64');
  const bad = await admin.post('/api/admin/uploads', { dataUrl: `data:image/png;base64,${fake}` }, { headers: writeHeaders(admin) });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.code, 'bad_upload');

  const good = await admin.post('/api/admin/uploads', { dataUrl: `data:image/png;base64,${PNG_1PX}` }, { headers: writeHeaders(admin) });
  assert.equal(good.status, 201, JSON.stringify(good.json));
  assert.match(good.json.url, /^\/uploads\/[A-Za-z0-9._-]+\.png$/);

  const served = await publicApi.get(good.json.url);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.match(served.headers.get('cache-control') || '', /immutable/);
});

test('上传：非图片 MIME 与超大文件被拒', async () => {
  const gif = await admin.post('/api/admin/uploads', { dataUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }, { headers: writeHeaders(admin) });
  assert.equal(gif.status, 400);
  assert.equal(gif.json.code, 'bad_upload');

  const big = Buffer.alloc(3 * 1024 * 1024, 0).toString('base64');
  const res = await admin.post('/api/admin/uploads', { dataUrl: `data:image/png;base64,${big}` }, { headers: writeHeaders(admin) });
  assert.ok([400, 413].includes(res.status), `超大文件应被拒，实际 ${res.status}`);
});

/* ---------------- 备份与回滚 ---------------- */

test('备份：手动备份后可列出并回滚', async () => {
  const before = await readAdmin();
  const productCount = before.content.products.length;

  const created = await admin.post('/api/admin/backups', {}, { headers: writeHeaders(admin) });
  assert.equal(created.status, 201);
  assert.ok(created.json.name && created.json.name.endsWith('.json'));

  const listed = await admin.get('/api/admin/backups');
  assert.equal(listed.status, 200);
  assert.ok(listed.json.items.some((it) => it.name === created.json.name));

  /* 先改坏再回滚 */
  const state = await readAdmin();
  const content = JSON.parse(JSON.stringify(state.content));
  content.products = content.products.slice(1);
  const saved = await admin.put('/api/admin/content', { rev: state.rev, content }, { headers: writeHeaders(admin) });
  assert.equal(saved.status, 200);

  const restored = await admin.post('/api/admin/backups/restore', { name: created.json.name }, { headers: writeHeaders(admin) });
  assert.equal(restored.status, 200, JSON.stringify(restored.json));

  const after = await readAdmin();
  assert.equal(after.content.products.length, productCount, '回滚后产品数量应恢复');
});

test('备份：不存在的文件名返回 404，路径穿越无效', async () => {
  const missing = await admin.post('/api/admin/backups/restore', { name: 'nope.json' }, { headers: writeHeaders(admin) });
  assert.equal(missing.status, 404);

  const traversal = await admin.post('/api/admin/backups/restore', { name: '../../etc/passwd' }, { headers: writeHeaders(admin) });
  assert.equal(traversal.status, 404);
});

/* ---------------- 口令 ---------------- */

test('口令：弱口令被拒，改密后旧口令失效', async () => {
  const weak = await admin.post('/api/admin/password', { current: ADMIN_PASSWORD, next: 'aaaaaaaaaaaa' }, { headers: writeHeaders(admin) });
  assert.equal(weak.status, 400);
  assert.equal(weak.json.code, 'weak_password');

  const tooShort = await admin.post('/api/admin/password', { current: ADMIN_PASSWORD, next: 'short' }, { headers: writeHeaders(admin) });
  assert.equal(tooShort.status, 400);

  const wrongCurrent = await admin.post('/api/admin/password', { current: 'not-the-password', next: 'BrandNewPassw0rd!' }, { headers: writeHeaders(admin) });
  assert.equal(wrongCurrent.status, 401);

  const changed = await admin.post('/api/admin/password', { current: ADMIN_PASSWORD, next: 'BrandNewPassw0rd!' }, { headers: writeHeaders(admin) });
  assert.equal(changed.status, 200, JSON.stringify(changed.json));

  const oldLogin = await makeClient(server.base).post('/api/admin/login', { password: ADMIN_PASSWORD });
  assert.equal(oldLogin.status, 401);

  const newLogin = await makeClient(server.base).post('/api/admin/login', { password: 'BrandNewPassw0rd!' });
  assert.equal(newLogin.status, 200);
});

test('登出后会话立即失效', async () => {
  const { client } = await login(server.base, 'BrandNewPassw0rd!');
  const before = await client.get('/api/admin/content');
  assert.equal(before.status, 200);

  await client.post('/api/admin/logout', {}, { headers: writeHeaders(client) });
  const after = await client.get('/api/admin/content');
  assert.equal(after.status, 401);
});
