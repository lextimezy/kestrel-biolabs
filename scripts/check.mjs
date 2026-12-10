#!/usr/bin/env node
/**
 * 静态检查：语法、资源引用、i18n 完整性、种子数据合规性。
 * 这些错误在浏览器里往往表现为「某个区块莫名空白」，很难定位，
 * 所以放在构建前用一条命令挡住。
 *
 * 用法：node scripts/check.mjs
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* 校验脚本不应该碰真实数据目录：把 DATA_DIR 指到临时目录，
   否则 require('server/content.js') 会顺手在仓库里建出 data/ 和 secret.key。 */
if (!process.env.DATA_DIR) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-check-'));
  process.env.DATA_DIR = tmp;
  process.on('exit', () => {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (err) { /* ignore */ }
  });
}

const require = createRequire(import.meta.url);

const problems = [];
const notes = [];
const fail = (msg) => problems.push(msg);
const note = (msg) => notes.push(msg);

function read(p) {
  return fs.readFileSync(path.join(ROOT, p), 'utf8');
}

function exists(p) {
  return fs.existsSync(path.join(ROOT, p));
}

function walk(dir, out = []) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return out;
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'data', '.git', 'uploads', 'backups'].includes(entry.name)) continue;
      walk(rel, out);
    } else {
      out.push(rel);
    }
  }
  return out;
}

/* ---------- 1. JS 语法 ---------- */
const jsFiles = [
  ...walk('server'),
  ...walk('assets/js'),
  ...walk('scripts'),
  ...walk('tests'),
].filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));

for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', path.join(ROOT, file)], { stdio: 'pipe' });
  } catch (err) {
    fail(`语法错误 ${file}\n${String(err.stderr || err.message).split('\n').slice(0, 6).join('\n')}`);
  }
}
note(`JS 语法检查：${jsFiles.length} 个文件`);

/* ---------- 2. HTML 结构、资源引用、CSP 约束 ---------- */
const htmlFiles = walk('.').filter((f) => f.endsWith('.html') && !f.includes('/'));
const EXTERNAL = /^(https?:)?\/\/|^mailto:|^tel:|^#|^data:/;

for (const file of htmlFiles) {
  const html = read(file);
  const isAdmin = file === 'admin.html';

  /* 2.1 不允许内联脚本：CSP 是 script-src 'self' */
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .filter((m) => m[1].trim().length > 0);
  if (inline.length) fail(`${file} 含 ${inline.length} 段内联脚本，CSP 会拦截`);

  /* 2.2 本地资源必须真实存在 */
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const url = m[1];
    if (EXTERNAL.test(url) || url.includes('__SITE_ORIGIN__')) continue;
    const clean = url.split(/[?#]/)[0];
    if (!clean) continue;
    const target = clean.startsWith('/') ? clean.slice(1) : path.posix.join(path.posix.dirname(file), clean);
    if (!exists(target)) fail(`${file} 引用了不存在的资源：${url}`);
  }

  /* 2.3 基础 SEO / 图标 */
  if (!/<title>[^<]{8,}<\/title>/.test(html)) fail(`${file} 缺少有效 <title>`);
  if (!/<meta name="description" content="[^"]{20,}"/.test(html)) fail(`${file} 缺少有效的 meta description`);
  if (!html.includes('/favicon.svg')) fail(`${file} 缺少 favicon 引用`);
  if (!html.includes('apple-touch-icon')) fail(`${file} 缺少 apple-touch-icon`);

  if (!isAdmin) {
    /* 产品详情页的 URL 带 ?id=，canonical 由 product.js 在渲染时按真实 id 写入 */
    if (file === 'product.html') {
      if (!read('assets/js/product.js').includes("querySelector('link[rel=\"canonical\"]')")) {
        fail('product.html 没有静态 canonical，product.js 必须负责在运行时写入');
      }
    } else if (!/<link rel="canonical" href="[^"]+"/.test(html)) {
      fail(`${file} 缺少 canonical`);
    }
    if (!/property="og:image" content="[^"]+"/.test(html)) fail(`${file} 缺少 og:image`);
    if (!/name="twitter:card"/.test(html)) fail(`${file} 缺少 twitter:card`);
  } else {
    if (!/name="robots" content="noindex/.test(html)) fail('admin.html 必须 noindex');
    if (/rel="canonical"/.test(html)) fail('admin.html 不应有 canonical');
  }

  /* 2.4 语言声明与页面实际语言一致 */
  const lang = (html.match(/<html lang="([^"]+)"/) || [])[1];
  if (!lang) fail(`${file} 缺少 <html lang>`);
}

note(`HTML 检查：${htmlFiles.length} 个页面`);

/* ---------- 3. i18n 键完整性 ---------- */
const uiSrc = read('assets/js/ui.js');

function langBlock(name) {
  const start = uiSrc.indexOf(`\n    ${name}: {`);
  if (start < 0) return null;
  const bodyStart = uiSrc.indexOf('{', start) + 1;
  let depth = 1;
  let i = bodyStart;
  while (i < uiSrc.length && depth > 0) {
    const ch = uiSrc[i];
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i += 1;
      while (i < uiSrc.length) {
        if (uiSrc[i] === '\\') { i += 2; continue; }
        if (uiSrc[i] === quote) break;
        i += 1;
      }
    } else if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    i += 1;
  }
  return uiSrc.slice(bodyStart, i - 1);
}

const KEY_RE = /(?:^|[\s,])([A-Za-z_][A-Za-z0-9_]*)\s*:\s*'/g;
const keys = {};
for (const name of ['zh', 'en']) {
  const block = langBlock(name);
  if (!block) { fail(`ui.js 中找不到 i18n 语言块：${name}`); continue; }
  const set = new Set();
  for (const m of block.matchAll(KEY_RE)) set.add(m[1]);
  keys[name] = set;
}

if (keys.zh && keys.en) {
  const onlyZh = [...keys.zh].filter((k) => !keys.en.has(k));
  const onlyEn = [...keys.en].filter((k) => !keys.zh.has(k));
  if (onlyZh.length) fail(`i18n 缺英文：${onlyZh.join(', ')}`);
  if (onlyEn.length) fail(`i18n 缺中文：${onlyEn.join(', ')}`);
  note(`i18n 词条：${keys.zh.size} 条，中英一致`);
}

/* 3.2 代码里用到的键必须存在 */
const used = new Set();
for (const file of walk('assets/js')) {
  if (!file.endsWith('.js')) continue;
  const src = read(file);
  for (const m of src.matchAll(/\bt\(\s*'([A-Za-z_][A-Za-z0-9_]*)'\s*\)/g)) used.add(m[1]);
  for (const m of src.matchAll(/UI\.t\(\s*'([A-Za-z_][A-Za-z0-9_]*)'\s*\)/g)) used.add(m[1]);
}
if (keys.zh) {
  const missing = [...used].filter((k) => !keys.zh.has(k));
  if (missing.length) fail(`代码使用了不存在的 i18n 键：${missing.join(', ')}`);
  note(`i18n 引用：${used.size} 个键全部存在`);
}

/* ---------- 4. 种子数据 ---------- */
const seedPath = path.join(ROOT, 'server', 'seed.json');
if (!fs.existsSync(seedPath)) {
  fail('缺少 server/seed.json');
} else {
  const { normalize } = require(path.join(ROOT, 'server', 'content.js'));
  let seed;
  try {
    seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  } catch (err) {
    fail(`server/seed.json 不是合法 JSON：${err.message}`);
  }
  if (seed) {
    let normalized;
    try {
      normalized = normalize(seed);
    } catch (err) {
      fail(`种子数据未通过校验：${err.message}`);
    }
    if (normalized) {
      if (!normalized.products.length) fail('种子数据没有产品');
      if (!normalized.categories.length) fail('种子数据没有研究方向');
      if (!normalized.formats.length) fail('种子数据没有剂型');
      /* 上线前不该预置未经核实的报告与好评 */
      if (normalized.reports.length) fail(`种子数据含 ${normalized.reports.length} 条检测报告，请确认来源真实`);
      if (normalized.reviews.some((r) => !r.verified)) fail('种子数据含未核实的用户反馈');

      /* 只扫字段值，不扫字段名（searchPlaceholder 这类键名本身含 placeholder） */
      const PLACEHOLDER = /example-lab\.com|\(placeholder|placeholder (?:address|laboratory|entity)|localhost/i;
      const hits = [];
      (function scan(node, at) {
        if (typeof node === 'string') {
          if (PLACEHOLDER.test(node)) hits.push(`${at}: ${node.slice(0, 80)}`);
          return;
        }
        if (Array.isArray(node)) { node.forEach((v, i) => scan(v, `${at}[${i}]`)); return; }
        if (node && typeof node === 'object') {
          for (const [k, v] of Object.entries(node)) scan(v, at ? `${at}.${k}` : k);
        }
      })(normalized, '');
      if (hits.length) {
        fail(`种子数据仍含占位内容，上线前必须替换：\n      ${hits.slice(0, 6).join('\n      ')}`);
      }
      note(`种子数据：${normalized.products.length} 产品 / ${normalized.categories.length} 研究方向 / ${normalized.reports.length} 报告`);
    }
  }
}

/* ---------- 5. package.json 脚本目标存在 ---------- */
const pkg = JSON.parse(read('package.json'));
const scriptTargets = [
  'server/index.js',
  'scripts/check.mjs',
  'scripts/make-og.mjs',
  'scripts/og-cover.html',
  'assets/img/og-cover.png',
  'assets/img/apple-touch-icon.png',
  'favicon.svg',
];
for (const target of scriptTargets) {
  if (!exists(target)) fail(`缺少文件：${target}`);
}
if (!pkg.scripts || !pkg.scripts.start) fail('package.json 缺少 start 脚本');
if (pkg.scripts && /tests\/"/.test(pkg.scripts.test || '')) fail('package.json 的 test 脚本写法在 Windows 上不可用');

/* ---------- 6. 遗留物 ---------- */
for (const file of walk('.').filter((f) => f.endsWith('.html') || f.endsWith('.js'))) {
  const src = read(file);
  if (/assets\/js\/data\.js/.test(src)) fail(`${file} 仍引用已删除的 data.js`);
}

/* 站点内容必须存服务端。ui.js 里的 localStorage 只用于访客自己的「咨询清单」，
   那是浏览器本地状态而非业务数据，所以单独放行并校验它只用这一个键。 */
for (const file of walk('assets/js').filter((f) => f.endsWith('.js'))) {
  const src = read(file);
  if (!src.includes('localStorage')) continue;
  if (file === 'assets/js/ui.js') {
    const keys = [...src.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(\s*([A-Za-z_$][\w$]*)/g)]
      .map((m) => m[1]);
    const bad = [...new Set(keys)].filter((k) => k !== 'INQ_KEY');
    if (bad.length) fail(`ui.js 的 localStorage 只应用于咨询清单（INQ_KEY），发现：${bad.join(', ')}`);
    continue;
  }
  fail(`${file} 仍在使用 localStorage，站点数据应走服务端接口`);
}

/* ---------- 输出 ---------- */
for (const n of notes) console.log(`  · ${n}`);

if (problems.length) {
  console.error(`\n静态检查未通过，共 ${problems.length} 项：\n`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}

console.log('\n静态检查通过。');
