'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const config = require('./config');
const { HttpError } = require('./util');

const DIR = path.join(config.DATA_DIR, 'uploads');
const PUBLIC_PREFIX = '/uploads/';

/* 只认这三种格式，靠魔数判断，不信任客户端声明的 MIME */
const SIGNATURES = [
  { ext: 'jpg', mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', mime: 'image/png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { ext: 'webp', mime: 'image/webp', test: (b) => b.slice(0, 4).toString('ascii') === 'RIFF' && b.slice(8, 12).toString('ascii') === 'WEBP' },
];

const DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/;

function detect(buf) {
  for (const sig of SIGNATURES) {
    if (buf.length > 16 && sig.test(buf)) return sig;
  }
  return null;
}

function saveDataUrl(dataUrl) {
  const raw = String(dataUrl || '');
  if (!raw) throw new HttpError(400, '缺少图片数据', 'bad_upload');
  const match = raw.match(DATA_URL_RE);
  if (!match) throw new HttpError(400, '只支持 PNG / JPEG / WebP 的 base64 data URL', 'bad_upload');

  let buf;
  try {
    buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  } catch (err) {
    throw new HttpError(400, '图片数据解码失败', 'bad_upload');
  }
  if (!buf.length) throw new HttpError(400, '图片内容为空', 'bad_upload');
  if (buf.length > config.MAX_UPLOAD) {
    throw new HttpError(413, `图片超过 ${Math.round(config.MAX_UPLOAD / 1024 / 1024)}MB 上限`, 'too_large');
  }

  const sig = detect(buf);
  if (!sig) throw new HttpError(400, '文件内容不是有效的 PNG / JPEG / WebP', 'bad_upload');

  const name = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}.${sig.ext}`;
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, name), buf, { mode: 0o644 });

  return { url: PUBLIC_PREFIX + name, bytes: buf.length, mime: sig.mime };
}

function resolve(name) {
  const safe = String(name || '');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/.test(safe)) return null;
  const full = path.join(DIR, safe);
  if (!full.startsWith(DIR + path.sep)) return null;
  try {
    const stat = fs.statSync(full);
    if (!stat.isFile()) return null;
    return { full, stat };
  } catch (err) {
    return null;
  }
}

module.exports = { saveDataUrl, resolve, DIR, PUBLIC_PREFIX };
