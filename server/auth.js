'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const config = require('./config');
const {
  writeAtomic, readJson, parseCookies, randomToken, constantTimeEqual, createLimiter, HttpError,
} = require('./util');

const AUTH_FILE = path.join(config.DATA_DIR, 'auth.json');
const SESSION_COOKIE = 'kb_session';
const CSRF_COOKIE = 'kb_csrf';
const CSRF_HEADER = 'x-csrf-token';

const loginLimiter = createLimiter({ windowMs: config.LOGIN_WINDOW_MS, max: config.LOGIN_MAX });

/* 会话世代号：改口令 / 登出时 +1，之前签发的所有会话立刻失效。
   无状态签名本身没法吊销，靠这个计数器补上「改完口令旧 cookie 还能用」的缺口。 */
let epochCache = null;

function currentEpoch() {
  if (epochCache == null) {
    const record = readJson(AUTH_FILE, null);
    const n = record && Number(record.epoch);
    epochCache = Number.isFinite(n) && n >= 0 ? Math.trunc(n) : 0;
  }
  return epochCache;
}

function writeEpoch(next) {
  const record = readJson(AUTH_FILE, null) || {};
  record.epoch = next;
  writeAtomic(AUTH_FILE, JSON.stringify(record, null, 2));
  epochCache = next;
  return next;
}

function bumpEpoch() {
  return writeEpoch(currentEpoch() + 1);
}

function scrypt(password, salt) {
  return crypto.scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 });
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { algo: 'scrypt', salt, hash: scrypt(password, salt).toString('hex'), updatedAt: new Date().toISOString() };
}

function verifyAgainst(password, record) {
  if (!record || !record.salt || !record.hash) return false;
  const candidate = scrypt(password, record.salt);
  const expected = Buffer.from(record.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

/* 首次启动：优先用环境变量，否则生成随机口令并打印一次（同时落盘到 600 权限文件） */
function ensureCredentials() {
  const existing = readJson(AUTH_FILE, null);
  if (existing && existing.hash) return { created: false };

  const password = config.ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');
  writeAtomic(AUTH_FILE, JSON.stringify(hashPassword(password), null, 2));
  if (!config.ADMIN_PASSWORD) {
    const hintFile = path.join(config.DATA_DIR, 'initial-password.txt');
    fs.writeFileSync(hintFile, `${password}\n`, { mode: 0o600 });
    console.log('');
    console.log('  ┌──────────────────────────────────────────────────────────┐');
    console.log('  │ 首次启动，已生成后台口令（仅本次显示，请立即登录后修改） │');
    console.log(`  │ 口令：${password.padEnd(50)}│`);
    console.log('  │ 也已写入 data/initial-password.txt（权限 600）            │');
    console.log('  └──────────────────────────────────────────────────────────┘');
    console.log('');
  }
  return { created: true };
}

function verifyPassword(password) {
  return verifyAgainst(password, readJson(AUTH_FILE, null));
}

function setPassword(password) {
  if (typeof password !== 'string' || password.length < 10) {
    throw new HttpError(400, '口令至少 10 位', 'weak_password');
  }
  if (/^(.)\1+$/.test(password) || /^(password|12345678|kb-admin)/i.test(password)) {
    throw new HttpError(400, '口令过于简单，请更换', 'weak_password');
  }
  const record = Object.assign(hashPassword(password), { epoch: currentEpoch() + 1 });
  writeAtomic(AUTH_FILE, JSON.stringify(record, null, 2));
  epochCache = record.epoch;
  try { fs.unlinkSync(path.join(config.DATA_DIR, 'initial-password.txt')); } catch (err) { /* ignore */ }
}

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const mac = crypto.createHmac('sha256', config.SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function unsign(token) {
  if (typeof token !== 'string' || token.indexOf('.') < 0) return null;
  const idx = token.lastIndexOf('.');
  const body = token.slice(0, idx);
  const mac = token.slice(idx + 1);
  const expected = crypto.createHmac('sha256', config.SESSION_SECRET).update(body).digest('base64url');
  if (!constantTimeEqual(mac, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    /* 世代号对不上说明这枚 cookie 签发于改口令/登出之前，直接作废 */
    if ((Math.trunc(Number(payload.ep) || 0)) !== currentEpoch()) return null;
    return payload;
  } catch (err) {
    return null;
  }
}

function isHttps(req) {
  if (config.SECURE_COOKIE === 'true') return true;
  if (config.SECURE_COOKIE === 'false') return false;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return proto === 'https' || Boolean(req.socket && req.socket.encrypted);
}

function cookie(name, value, opts) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${opts.path || '/'}`];
  if (opts.maxAge != null) parts.push(`Max-Age=${Math.floor(opts.maxAge / 1000)}`);
  if (opts.httpOnly) parts.push('HttpOnly');
  parts.push(`SameSite=${opts.sameSite || 'Strict'}`);
  if (opts.secure) parts.push('Secure');
  return parts.join('; ');
}

function startSession(req, res) {
  const now = Date.now();
  const csrf = randomToken(18);
  /* csrf 与世代号都写进签名里：前者让「随便设一对 cookie 就能过校验」失效，
     后者让改口令 / 登出能真正吊销已经发出去的 cookie。 */
  const payload = { sub: 'admin', iat: now, exp: now + config.SESSION_TTL_MS, ep: currentEpoch(), csrf, jti: randomToken(9) };
  const token = sign(payload);
  const secure = isHttps(req);
  const headers = [
    cookie(SESSION_COOKIE, token, { httpOnly: true, secure, sameSite: 'Strict', maxAge: config.SESSION_TTL_MS }),
    cookie(CSRF_COOKIE, csrf, { httpOnly: false, secure, sameSite: 'Strict', maxAge: config.SESSION_TTL_MS }),
  ];
  return { headers, csrf, exp: payload.exp };
}

function endSession(req, res) {
  const secure = isHttps(req);
  /* 登出不只是让浏览器丢 cookie：把世代号 +1，旧 cookie 即使被复制走也立刻失效 */
  bumpEpoch();
  return [
    cookie(SESSION_COOKIE, '', { httpOnly: true, secure, maxAge: 0 }),
    cookie(CSRF_COOKIE, '', { httpOnly: false, secure, maxAge: 0 }),
  ];
}

function getSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const payload = unsign(cookies[SESSION_COOKIE]);
  if (!payload) return null;
  /* csrf 以签名里的为准；可读 cookie 只是给前端回填请求头用的 */
  return { exp: payload.exp, csrf: payload.csrf || cookies[CSRF_COOKIE] || '' };
}

function requireSession(req) {
  const session = getSession(req);
  if (!session) throw new HttpError(401, '未登录或会话已过期', 'unauthorized');
  return session;
}

/* 写操作三重校验：会话 + CSRF 双提交 + Origin 同源 */
function requireWriteAccess(req) {
  const session = requireSession(req);
  const header = req.headers[CSRF_HEADER];
  if (!header || !session.csrf || !constantTimeEqual(header, session.csrf)) {
    throw new HttpError(403, 'CSRF 校验失败，请刷新页面后重试', 'csrf_failed');
  }
  const origin = req.headers.origin;
  if (origin) {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    let expected = null;
    try { expected = new URL(origin).host; } catch (err) { expected = null; }
    if (expected && host && expected !== String(host).split(',')[0].trim()) {
      throw new HttpError(403, '请求来源不合法', 'bad_origin');
    }
  }
  return session;
}

function clientIp(req) {
  if (config.TRUST_PROXY) {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (fwd) return fwd;
  }
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function attemptLogin(req, password) {
  const ip = clientIp(req);
  const gate = loginLimiter.check(ip);
  if (!gate.ok) {
    throw new HttpError(429, `尝试过于频繁，请 ${Math.ceil(gate.retryAfterMs / 60000)} 分钟后再试`, 'rate_limited');
  }
  if (!verifyPassword(password)) {
    throw new HttpError(401, '口令不正确', 'bad_credentials');
  }
  loginLimiter.reset(ip);
  return true;
}

module.exports = {
  SESSION_COOKIE, CSRF_COOKIE, CSRF_HEADER,
  ensureCredentials, verifyPassword, setPassword,
  startSession, endSession, getSession, requireSession, requireWriteAccess,
  clientIp, attemptLogin, isHttps,
};
