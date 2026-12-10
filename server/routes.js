'use strict';

const fs = require('node:fs');

const config = require('./config');
const content = require('./content');
const inquiries = require('./inquiries');
const uploads = require('./uploads');
const auth = require('./auth');
const { sendJson, readJsonBody, HttpError } = require('./util');

function originOf(req) {
  if (config.PUBLIC_ORIGIN) return config.PUBLIC_ORIGIN;
  const proto = String(req.headers['x-forwarded-proto'] || (req.socket && req.socket.encrypted ? 'https' : 'http'))
    .split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
  return `${proto}://${host}`;
}

function buildSitemap(req) {
  const base = originOf(req);
  const pub = content.getPublic();
  const urls = [
    { loc: `${base}/`, pri: '1.0' },
    { loc: `${base}/products.html`, pri: '0.9' },
    { loc: `${base}/reports.html`, pri: '0.8' },
    { loc: `${base}/about.html`, pri: '0.6' },
    { loc: `${base}/contact.html`, pri: '0.6' },
  ];
  for (const p of pub.products) {
    urls.push({ loc: `${base}/product.html?id=${encodeURIComponent(p.id)}`, pri: '0.7', mod: p.addedAt });
  }
  const body = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    .concat(urls.map((u) => [
      '  <url>',
      `    <loc>${u.loc.replace(/&/g, '&amp;')}</loc>`,
      u.mod ? `    <lastmod>${u.mod}</lastmod>` : '',
      `    <priority>${u.pri}</priority>`,
      '  </url>',
    ].filter(Boolean).join('\n')))
    .concat(['</urlset>'])
    .join('\n');
  return body;
}

function buildRobots(req) {
  const base = originOf(req);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /admin.html',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

/* ---------- 结构化数据 ----------
   由服务端注入，而不是在 HTML 里写 <script type="application/ld+json">，
   这样 CSP 的 script-src 'self' 不必放宽，页面本身也不带内联脚本。 */
function ldScript(obj) {
  const json = JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  return `<script type="application/ld+json">${json}</script>`;
}

function buildJsonLd(req, pathname) {
  if (pathname === '/admin.html') return '';
  const base = originOf(req);
  let pub;
  try {
    pub = content.getPublic();
  } catch (err) {
    return '';
  }
  const site = pub.site || {};
  const company = pub.company || {};
  const name = site.legalName || 'Kestrel BioLabs';
  const org = {
    '@type': 'Organization',
    '@id': `${base}/#organization`,
    name,
    url: `${base}/`,
    description: site.heroSub || undefined,
    email: company.email || undefined,
    telephone: company.phone || undefined,
    address: company.address ? { '@type': 'PostalAddress', streetAddress: company.address } : undefined,
  };

  const graph = [
    org,
    {
      '@type': 'WebSite',
      '@id': `${base}/#website`,
      url: `${base}/`,
      name,
      publisher: { '@id': `${base}/#organization` },
      inLanguage: 'en',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${base}/products.html?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];

  /* 产品详情页：补一条 Product，数据全部来自后台内容，不虚构评分或价格 */
  if (pathname === '/product.html') {
    let id = '';
    try {
      id = new URL(req.url, `http://${req.headers.host || 'localhost'}`).searchParams.get('id') || '';
    } catch (err) {
      id = '';
    }
    const product = id ? pub.products.find((p) => p.id === id) : null;
    if (product) {
      const props = [];
      if (product.purity) props.push({ '@type': 'PropertyValue', name: 'Declared purity', value: product.purity });
      if (product.cas) props.push({ '@type': 'PropertyValue', name: 'CAS', value: product.cas });
      if (product.mw) props.push({ '@type': 'PropertyValue', name: 'Molecular weight', value: product.mw });
      if (product.storage) props.push({ '@type': 'PropertyValue', name: 'Storage', value: product.storage });
      graph.push({
        '@type': 'Product',
        '@id': `${base}/product.html?id=${encodeURIComponent(product.id)}#product`,
        name: product.name,
        sku: product.batch || undefined,
        description: product.summary || undefined,
        category: (pub.categories.find((c) => c.id === product.category) || {}).name || undefined,
        additionalProperty: props.length ? props : undefined,
        url: `${base}/product.html?id=${encodeURIComponent(product.id)}`,
        brand: { '@id': `${base}/#organization` },
      });
    }
  }

  return ldScript({ '@context': 'https://schema.org', '@graph': graph });
}

async function handle(req, res, url) {
  const pathname = url.pathname;
  if (!pathname.startsWith('/api/') && pathname !== '/robots.txt' && pathname !== '/sitemap.xml') {
    return false;
  }

  const method = req.method.toUpperCase();

  if (pathname === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=600' });
    res.end(buildRobots(req));
    return true;
  }

  if (pathname === '/sitemap.xml') {
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' });
    res.end(buildSitemap(req));
    return true;
  }

  /* ---------- 公开接口 ---------- */

  if (pathname === '/api/healthz') {
    /* 健康检查要能反映「能不能干活」，不能只看进程活着：
       数据目录只读时保存必然失败，得让编排层和监控看到 503。 */
    let writable = true;
    try {
      fs.accessSync(config.DATA_DIR, fs.constants.W_OK);
    } catch (err) {
      writable = false;
    }
    const state = content.getStatus();
    sendJson(res, writable ? 200 : 503, {
      ok: writable,
      rev: content.load().rev,
      uptime: Math.round(process.uptime()),
      writable,
      degraded: state.degraded,
      reason: state.degraded ? state.reason : undefined,
      archived: state.degraded ? state.archived : undefined,
    });
    return true;
  }

  if (pathname === '/api/content' && method === 'GET') {
    sendJson(res, 200, content.getPublic(), { 'Cache-Control': 'no-cache' });
    return true;
  }

  if (pathname === '/api/inquiries' && method === 'POST') {
    const body = await readJsonBody(req, config.MAX_BODY);
    const item = inquiries.append(body, auth.clientIp(req));
    sendJson(res, 201, { ok: true, id: item.id, createdAt: item.createdAt });
    return true;
  }

  /* ---------- 后台接口 ---------- */

  if (pathname === '/api/admin/login' && method === 'POST') {
    const body = await readJsonBody(req, 4096);
    auth.attemptLogin(req, body.password);
    const session = auth.startSession(req, res);
    sendJson(res, 200, { ok: true, exp: session.exp, csrf: session.csrf }, { 'Set-Cookie': session.headers });
    return true;
  }

  if (pathname === '/api/admin/logout' && method === 'POST') {
    const cookies = auth.endSession(req, res);
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': cookies });
    return true;
  }

  if (pathname === '/api/admin/session' && method === 'GET') {
    const session = auth.getSession(req);
    if (!session) { sendJson(res, 200, { authed: false }); return true; }
    sendJson(res, 200, { authed: true, exp: session.exp, csrf: session.csrf });
    return true;
  }

  if (!pathname.startsWith('/api/admin/')) {
    throw new HttpError(404, '接口不存在', 'not_found');
  }

  if (pathname === '/api/admin/content' && method === 'GET') {
    auth.requireSession(req);
    const admin = content.getAdmin();
    sendJson(res, 200, {
      rev: admin.rev, updatedAt: admin.updatedAt, content: admin.content,
      inquiries: inquiries.list(), status: content.getStatus(),
    });
    return true;
  }

  if (pathname === '/api/admin/content' && method === 'PUT') {
    auth.requireWriteAccess(req);
    const body = await readJsonBody(req, 4 * 1024 * 1024);
    const saved = content.save(body.content, body.rev);
    /* 只回传服务端刚写的那条记录，前端并进列表即可，无需整份内容回读 */
    sendJson(res, 200, { ok: true, rev: saved.rev, updatedAt: saved.updatedAt, log: saved.log.slice(0, 1) });
    return true;
  }

  if (pathname === '/api/admin/uploads' && method === 'POST') {
    auth.requireWriteAccess(req);
    const body = await readJsonBody(req, config.MAX_UPLOAD * 2);
    const result = uploads.saveDataUrl(body.dataUrl);
    sendJson(res, 201, { ok: true, url: result.url, bytes: result.bytes });
    return true;
  }

  if (pathname === '/api/admin/inquiries' && method === 'GET') {
    auth.requireSession(req);
    sendJson(res, 200, { items: inquiries.list() });
    return true;
  }

  if (pathname === '/api/admin/inquiries/bulk' && method === 'POST') {
    auth.requireWriteAccess(req);
    const body = await readJsonBody(req, 64 * 1024);
    const ids = Array.isArray(body.ids) ? body.ids.slice(0, 500) : [];
    if (!ids.length) throw new HttpError(400, '未选择记录', 'bad_field');
    let affected = 0;
    if (body.action === 'delete') affected = inquiries.remove(ids);
    else affected = inquiries.markMany(ids, body.action === 'done' ? 'done' : 'new');
    sendJson(res, 200, { ok: true, affected });
    return true;
  }

  const inqMatch = pathname.match(/^\/api\/admin\/inquiries\/([A-Za-z0-9._-]{1,80})$/);
  if (inqMatch) {
    if (method === 'PATCH') {
      auth.requireWriteAccess(req);
      const body = await readJsonBody(req, 32 * 1024);
      sendJson(res, 200, { ok: true, item: inquiries.patch(inqMatch[1], body) });
      return true;
    }
    if (method === 'DELETE') {
      auth.requireWriteAccess(req);
      inquiries.remove([inqMatch[1]]);
      sendJson(res, 200, { ok: true });
      return true;
    }
  }

  if (pathname === '/api/admin/backups' && method === 'GET') {
    auth.requireSession(req);
    sendJson(res, 200, { items: content.listBackups() });
    return true;
  }

  if (pathname === '/api/admin/backups' && method === 'POST') {
    auth.requireWriteAccess(req);
    const name = content.backup('手动备份');
    sendJson(res, 201, { ok: Boolean(name), name });
    return true;
  }

  if (pathname === '/api/admin/backups/restore' && method === 'POST') {
    auth.requireWriteAccess(req);
    const body = await readJsonBody(req, 4096);
    const restored = content.restore(body.name);
    sendJson(res, 200, { ok: true, rev: restored.rev });
    return true;
  }

  if (pathname === '/api/admin/export' && method === 'GET') {
    auth.requireSession(req);
    const admin = content.getAdmin();
    const body = Buffer.from(JSON.stringify(admin.content, null, 2), 'utf8');
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': body.length,
      'Content-Disposition': `attachment; filename="kestrel-content-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    });
    res.end(body);
    return true;
  }

  if (pathname === '/api/admin/import' && method === 'POST') {
    auth.requireWriteAccess(req);
    const body = await readJsonBody(req, 4 * 1024 * 1024);
    const restored = content.replaceAll(body.content, '导入前自动备份');
    sendJson(res, 200, { ok: true, rev: restored.rev });
    return true;
  }

  if (pathname === '/api/admin/reset' && method === 'POST') {
    auth.requireWriteAccess(req);
    const restored = content.resetToSeed();
    sendJson(res, 200, { ok: true, rev: restored.rev });
    return true;
  }

  if (pathname === '/api/admin/password' && method === 'POST') {
    auth.requireWriteAccess(req);
    const body = await readJsonBody(req, 4096);
    if (!auth.verifyPassword(String(body.current || ''))) {
      throw new HttpError(401, '当前口令不正确', 'bad_credentials');
    }
    auth.setPassword(String(body.next || ''));
    sendJson(res, 200, { ok: true });
    return true;
  }

  throw new HttpError(404, '接口不存在', 'not_found');
}

module.exports = { handle, originOf, buildSitemap, buildRobots, buildJsonLd };
