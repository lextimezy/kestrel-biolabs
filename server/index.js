'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const config = require('./config');
const routes = require('./routes');
const uploads = require('./uploads');
const auth = require('./auth');
const content = require('./content');
const { mimeFor, sendJson, HttpError } = require('./util');

const ROOT = config.ROOT;

/* 服务端目录与文档一律不可直接访问 */
const DENY_PREFIXES = ['/server', '/data', '/node_modules', '/deploy', '/tests', '/scripts', '/.git', '/.workbuddy', '/.github'];
const DENY_FILES = new Set(['/package.json', '/package-lock.json', '/.gitignore', '/.env', '/README.md', '/CHECK_REPORT.md']);
const ALLOW_EXT = new Set(['.html', '.css', '.js', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.woff2', '.txt', '.xml']);

const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "manifest-src 'self'",
].join('; ');

function securityHeaders(req) {
  const headers = {
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=(), interest-cohort=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
  };
  if (auth.isHttps(req)) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}

function denyPath(pathname) {
  if (DENY_FILES.has(pathname)) return true;
  return DENY_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));
}

function notFound(res) {
  sendJson(res, 404, { error: '页面不存在', code: 'not_found' });
}

function serveFile(req, res, full, cacheControl, transformHtml) {
  let stat;
  try {
    stat = fs.statSync(full);
  } catch (err) {
    notFound(res);
    return;
  }
  if (!stat.isFile()) { notFound(res); return; }

  const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { ETag: etag, 'Cache-Control': cacheControl });
    res.end();
    return;
  }

  const headers = Object.assign({
    'Content-Type': mimeFor(full),
    'Cache-Control': cacheControl,
    ETag: etag,
  }, securityHeaders(req));

  if (req.method === 'HEAD') {
    headers['Content-Length'] = stat.size;
    res.writeHead(200, headers);
    res.end();
    return;
  }

  if (transformHtml && full.endsWith('.html')) {
    let html = fs.readFileSync(full, 'utf8');
    html = transformHtml(html, req);
    const body = Buffer.from(html, 'utf8');
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(body);
    return;
  }

  headers['Content-Length'] = stat.size;
  res.writeHead(200, headers);
  fs.createReadStream(full).pipe(res);
}

function injectOrigin(html, req) {
  const origin = routes.originOf(req);
  let out = html.replace(/__SITE_ORIGIN__/g, origin);
  /* 结构化数据在请求时注入，避免页面里出现内联 <script> */
  let pathname = '/';
  try {
    pathname = new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname;
  } catch (err) {
    pathname = '/';
  }
  const ld = routes.buildJsonLd(req, pathname);
  if (ld) out = out.replace('</head>', `  ${ld}\n</head>`);
  return out;
}

async function handler(req, res) {
  const started = Date.now();
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch (err) {
    sendJson(res, 400, { error: '请求地址不合法', code: 'bad_request' });
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (err) {
    sendJson(res, 400, { error: '请求地址不合法', code: 'bad_request' });
    return;
  }

  try {
    if (await routes.handle(req, res, url)) return;

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: '方法不允许', code: 'method_not_allowed' }, { Allow: 'GET, HEAD' });
      return;
    }

    /* 后台上传的图片 */
    if (pathname.startsWith(uploads.PUBLIC_PREFIX)) {
      const hit = uploads.resolve(pathname.slice(uploads.PUBLIC_PREFIX.length));
      if (!hit) { notFound(res); return; }
      serveFile(req, res, hit.full, 'public, max-age=31536000, immutable');
      return;
    }

    if (denyPath(pathname)) { notFound(res); return; }

    let rel = pathname === '/' ? '/index.html' : pathname;
    rel = rel.replace(/\/{2,}/g, '/');
    if (rel.endsWith('/')) rel += 'index.html';
    if (rel.includes('..')) { notFound(res); return; }

    const ext = path.extname(rel).toLowerCase();
    if (!ALLOW_EXT.has(ext)) { notFound(res); return; }

    const full = path.join(ROOT, rel);
    if (!full.startsWith(ROOT + path.sep)) { notFound(res); return; }

    /* CSS/JS 没有内容哈希，缓存 1 小时会让改动在访客浏览器里「不生效」。
       统一改成每次用 ETag 复验（304 很便宜），图片才做长缓存。 */
    let cache = 'public, max-age=0, must-revalidate';
    if (['.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.woff2'].includes(ext)) {
      cache = 'public, max-age=604800';
    }

    serveFile(req, res, full, cache, ext === '.html' ? injectOrigin : null);
  } catch (err) {
    if (res.headersSent) { try { res.end(); } catch (e) { /* ignore */ } return; }
    if (err instanceof HttpError) {
      const extra = err.currentRev != null ? { currentRev: err.currentRev } : undefined;
      sendJson(res, err.status, Object.assign({ error: err.message, code: err.code }, extra || {}));
      return;
    }
    console.error('[server] 未捕获异常：', err);
    sendJson(res, 500, { error: '服务器内部错误', code: 'internal_error' });
  } finally {
    if (process.env.LOG_REQUESTS === '1') {
      console.log(`${req.method} ${url.pathname} ${res.statusCode} ${Date.now() - started}ms`);
    }
  }
}

function start() {
  /* 启动期的数据问题必须给出人能看懂的错误并明确退出，
     否则 systemd 的 Restart=always 会把它变成一个每 3 秒刷屏的重启循环。 */
  try {
    auth.ensureCredentials();
    content.load();
  } catch (err) {
    console.error('');
    console.error('  ┌─ 启动失败：数据初始化未通过 ─────────────────────────────');
    console.error(`  │ 数据目录：${config.DATA_DIR}`);
    console.error(`  │ 错误信息：${err.message}`);
    if (err.status === 400) {
      console.error('  │ 原因：content.json 的字段类型或取值不合法。');
      console.error('  │ 处理：把它改名备份（如 content.bak.json）后重启，站点会用默认内容启动，');
      console.error('  │       再从 data/backups/ 里挑一份备份还原。');
    }
    if (/seed\.json/.test(err.message)) {
      console.error('  │ 原因：程序自带的默认内容缺失，安装包不完整。');
    }
    console.error('  └──────────────────────────────────────────────────────────');
    console.error('');
    process.exit(1);
  }

  const server = http.createServer((req, res) => {
    handler(req, res).catch((err) => {
      console.error('[server] handler 崩溃：', err);
      try { res.destroy(); } catch (e) { /* ignore */ }
    });
  });

  server.headersTimeout = 20000;
  server.requestTimeout = 30000;
  server.keepAliveTimeout = 5000;

  server.listen(config.PORT, config.HOST, () => {
    console.log(`Kestrel BioLabs 服务已启动：http://${config.HOST}:${config.PORT}`);
    console.log(`  数据目录：${config.DATA_DIR}`);
    console.log(`  公开域名：${config.PUBLIC_ORIGIN || '（未设置，按请求 Host 推断）'}`);
  });

  const shutdown = (signal) => {
    console.log(`\n收到 ${signal}，正在关闭…`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (require.main === module) start();

module.exports = { start, handler, CSP };
