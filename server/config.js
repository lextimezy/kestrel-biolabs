'use strict';

const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');

/* 极简 .env 加载：只在项目根目录找 .env，且**已存在的环境变量优先**。
   这样 systemd 的 EnvironmentFile、docker 的 env_file、命令行 export 都能覆盖它，
   `cp .env.example .env` 在本地也就真的能生效了。 */
function loadDotEnv() {
  let text;
  try {
    text = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
  } catch (err) {
    return;
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    if (process.env[key] !== undefined) continue;
    let value = line.slice(eq + 1).trim();
    const quoted = value.length >= 2
      && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")));
    if (quoted) value = value.slice(1, -1);
    process.env[key] = value;
  }
}

loadDotEnv();

/* 相对路径按项目根目录解析，而不是按启动时的工作目录 */
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(ROOT, process.env.DATA_DIR)
  : path.join(ROOT, 'data');

for (const dir of [DATA_DIR, path.join(DATA_DIR, 'uploads'), path.join(DATA_DIR, 'backups')]) {
  fs.mkdirSync(dir, { recursive: true });
}

function loadSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const file = path.join(DATA_DIR, 'secret.key');
  try {
    const existing = fs.readFileSync(file, 'utf8').trim();
    if (existing.length >= 32) return existing;
  } catch (err) { /* first boot */ }
  const secret = crypto.randomBytes(48).toString('base64url');
  fs.writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}

const PUBLIC_ORIGIN = (process.env.PUBLIC_ORIGIN || '').replace(/\/+$/, '');

module.exports = {
  ROOT,
  DATA_DIR,
  PORT: Number(process.env.PORT || 8080),
  HOST: process.env.HOST || '127.0.0.1',
  PUBLIC_ORIGIN,
  SECURE_COOKIE: process.env.SECURE_COOKIE || 'auto',
  SESSION_SECRET: loadSecret(),
  SESSION_TTL_MS: Number(process.env.SESSION_TTL_MS || 1000 * 60 * 60 * 8),
  MAX_BODY: 128 * 1024,
  MAX_UPLOAD: Number(process.env.MAX_UPLOAD || 2 * 1024 * 1024),
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || '',
  BACKUP_KEEP: Number(process.env.BACKUP_KEEP || 30),
  TRUST_PROXY: process.env.TRUST_PROXY === '1',
  /* 频率限制：留出环境变量口子，便于压测与自动化测试调整 */
  LOGIN_MAX: Number(process.env.LOGIN_MAX || 6),
  LOGIN_WINDOW_MS: Number(process.env.LOGIN_WINDOW_MS || 15 * 60 * 1000),
  INQUIRY_MAX: Number(process.env.INQUIRY_MAX || 5),
  INQUIRY_WINDOW_MS: Number(process.env.INQUIRY_WINDOW_MS || 60 * 60 * 1000),
};
