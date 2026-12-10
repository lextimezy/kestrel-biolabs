'use strict';

const fs = require('node:fs');
const path = require('node:path');

const config = require('./config');
const { writeAtomic, readJson, HttpError } = require('./util');

const CONTENT_FILE = path.join(config.DATA_DIR, 'content.json');
const SEED_FILE = path.join(__dirname, 'seed.json');
const BACKUP_DIR = path.join(config.DATA_DIR, 'backups');

const CAPS = {
  products: 400,
  reports: 1200,
  faqs: 80,
  reviews: 40,
  categories: 40,
  formats: 20,
  stats: 8,
  storyItems: 12,
};

const LOG_LIMIT = 200;

let cache = null;

/* 运行状态：内容文件损坏并回退到默认内容时置为 degraded，
   由 /api/healthz 对外暴露，避免「站点静默变成演示内容」没人发现。 */
let status = { degraded: false, reason: '', archived: '' };

/* ---------------- 基础校验 ---------------- */

function str(value, max, field) {
  if (value == null) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value !== 'string') throw new HttpError(400, `${field} 必须是字符串`, 'bad_field');
  const s = value.replace(/\u0000/g, '').trim();
  if (s.length > max) throw new HttpError(400, `${field} 超长（上限 ${max} 字符）`, 'bad_field');
  return s;
}

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function bool(value) {
  return value === true || value === '1' || value === 1 || value === 'true';
}

function arr(value, max, field) {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new HttpError(400, `${field} 必须是数组`, 'bad_field');
  if (value.length > max) throw new HttpError(400, `${field} 条目过多（上限 ${max}）`, 'bad_field');
  return value;
}

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

function id(value, fallbackPrefix, field) {
  const s = str(value, 64, field).toLowerCase();
  if (!s) return '';
  if (!ID_RE.test(s)) {
    throw new HttpError(400, `${field} 只能使用小写字母、数字、连字符和下划线，且以字母或数字开头`, 'bad_id');
  }
  return s;
}

/* 图片地址白名单：只接受站内路径与 http(s) 绝对地址，从根上消除属性注入 */
function imageUrl(value, field) {
  const s = str(value, 600, field);
  if (!s) return '';
  if (/["'<>`\s]/.test(s)) {
    throw new HttpError(400, `${field} 含非法字符（不允许引号、尖括号或空格）`, 'bad_image');
  }
  if (s.startsWith('/')) {
    if (s.startsWith('//') || s.includes('..')) {
      throw new HttpError(400, `${field} 路径不合法`, 'bad_image');
    }
    if (!/^\/[A-Za-z0-9._\-\/]+$/.test(s)) {
      throw new HttpError(400, `${field} 路径不合法`, 'bad_image');
    }
    return s;
  }
  let url;
  try {
    url = new URL(s);
  } catch (err) {
    throw new HttpError(400, `${field} 必须是 / 开头的站内路径或 http(s) 地址`, 'bad_image');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new HttpError(400, `${field} 仅支持 http/https`, 'bad_image');
  }
  return url.toString();
}

function uniqueIds(list, field) {
  const seen = new Set();
  for (const item of list) {
    if (!item.id) throw new HttpError(400, `${field} 存在缺少标识的条目`, 'bad_id');
    if (seen.has(item.id)) throw new HttpError(400, `${field} 标识重复：${item.id}`, 'duplicate_id');
    seen.add(item.id);
  }
}

/* ---------------- 归一化 ---------------- */

function normalizeSite(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const stats = arr(s.stats, CAPS.stats, 'site.stats').map((item) => {
    const o = item && typeof item === 'object' ? item : {};
    const k = ['products', 'reports', 'formats', 'categories', 'custom'].includes(o.k) ? o.k : 'custom';
    return { k, n: str(o.n, 24, 'site.stats.n'), unit: str(o.unit, 12, 'site.stats.unit'), t: str(o.t, 60, 'site.stats.t') };
  });
  return {
    brandName: str(s.brandName, 40, 'brandName') || 'KESTREL',
    brandSub: str(s.brandSub, 40, 'brandSub'),
    brandMark: (str(s.brandMark, 4, 'brandMark') || 'K').slice(0, 1),
    legalName: str(s.legalName, 160, 'legalName'),
    tagline: str(s.tagline, 200, 'tagline'),
    eyebrow: str(s.eyebrow, 160, 'eyebrow'),
    heroTitle: str(s.heroTitle, 120, 'heroTitle'),
    heroTitleAccent: str(s.heroTitleAccent, 120, 'heroTitleAccent'),
    heroSub: str(s.heroSub, 600, 'heroSub'),
    searchPlaceholder: str(s.searchPlaceholder, 120, 'searchPlaceholder'),
    popularLabel: str(s.popularLabel, 60, 'popularLabel'),
    popularChips: arr(s.popularChips, 12, 'popularChips').map((c) => str(c, 40, 'popularChips')),
    noticeText: str(s.noticeText, 200, 'noticeText'),
    noticeStrong: str(s.noticeStrong, 120, 'noticeStrong'),
    ctaPrimary: str(s.ctaPrimary, 60, 'ctaPrimary'),
    ctaSecondary: str(s.ctaSecondary, 60, 'ctaSecondary'),
    seoTitle: str(s.seoTitle, 160, 'seoTitle'),
    seoDesc: str(s.seoDesc, 320, 'seoDesc'),
    contentNotice: str(s.contentNotice, 300, 'contentNotice'),
    contentNoticeOn: bool(s.contentNoticeOn),
    stats,
  };
}

function normalizeContact(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  return {
    email: str(c.email, 160, 'contact.email'),
    phone: str(c.phone, 60, 'contact.phone'),
    wechat: str(c.wechat, 80, 'contact.wechat'),
    hours: str(c.hours, 120, 'contact.hours'),
    address: str(c.address, 300, 'contact.address'),
    responseNote: str(c.responseNote, 300, 'contact.responseNote'),
  };
}

function normalizeCompany(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  return {
    founded: str(c.founded, 60, 'company.founded'),
    focus: str(c.focus, 300, 'company.focus'),
    testing: str(c.testing, 300, 'company.testing'),
    formats: str(c.formats, 300, 'company.formats'),
    storage: str(c.storage, 400, 'company.storage'),
    support: str(c.support, 300, 'company.support'),
    compliance: str(c.compliance, 600, 'company.compliance'),
    licenseNote: str(c.licenseNote, 600, 'company.licenseNote'),
  };
}

function normalizeStory(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    eyebrow: str(s.eyebrow, 120, 'story.eyebrow'),
    title: str(s.title, 160, 'story.title'),
    accent: str(s.accent, 160, 'story.accent'),
    lead: str(s.lead, 800, 'story.lead'),
    quote: str(s.quote, 600, 'story.quote'),
    quoteBy: str(s.quoteBy, 160, 'story.quoteBy'),
    items: arr(s.items, CAPS.storyItems, 'story.items').map((item) => {
      const o = item && typeof item === 'object' ? item : {};
      return { n: str(o.n, 8, 'story.n'), t: str(o.t, 120, 'story.t'), d: str(o.d, 600, 'story.d') };
    }).filter((o) => o.t),
  };
}

function normalizeCategories(raw) {
  const list = arr(raw, CAPS.categories, 'categories').map((item) => {
    const o = item && typeof item === 'object' ? item : {};
    return { id: id(o.id, 'cat', 'categories.id'), name: str(o.name, 60, 'categories.name'), en: str(o.en, 60, 'categories.en') };
  }).filter((o) => o.id && o.name);
  uniqueIds(list, '研究方向');
  return list;
}

function normalizeFormats(raw) {
  const list = arr(raw, CAPS.formats, 'formats').map((item) => {
    const o = item && typeof item === 'object' ? item : {};
    return {
      id: id(o.id, 'fmt', 'formats.id'),
      name: str(o.name, 60, 'formats.name'),
      en: str(o.en, 60, 'formats.en'),
      note: str(o.note, 200, 'formats.note'),
    };
  }).filter((o) => o.id && o.name);
  uniqueIds(list, '剂型');
  return list;
}

function normalizeProducts(raw, categories, formats) {
  const catIds = new Set(categories.map((c) => c.id));
  const fmtIds = new Set(formats.map((f) => f.id));
  const list = arr(raw, CAPS.products, 'products').map((item) => {
    const p = item && typeof item === 'object' ? item : {};
    const pid = id(p.id, 'prod', 'products.id');
    if (!pid) throw new HttpError(400, '产品缺少标识', 'bad_id');
    const name = str(p.name, 140, 'products.name');
    if (!name) throw new HttpError(400, `产品 ${pid} 缺少名称`, 'bad_field');
    const cat = str(p.category, 64, 'products.category');
    if (cat && !catIds.has(cat)) {
      throw new HttpError(400, `产品「${name}」的研究方向「${cat}」不存在`, 'bad_reference');
    }
    const pf = arr(p.formats, 8, 'products.formats').map((f) => str(f, 64, 'products.formats'))
      .filter((f) => fmtIds.has(f));
    return {
      id: pid,
      name,
      subtitle: str(p.subtitle, 200, 'products.subtitle'),
      category: cat,
      formats: pf,
      specs: arr(p.specs, 12, 'products.specs').map((v) => str(v, 40, 'products.specs')).filter(Boolean),
      purity: str(p.purity, 80, 'products.purity'),
      batch: str(p.batch, 80, 'products.batch'),
      cas: str(p.cas, 80, 'products.cas'),
      mw: str(p.mw, 80, 'products.mw'),
      sequence: str(p.sequence, 600, 'products.sequence'),
      appearance: str(p.appearance, 200, 'products.appearance'),
      addedAt: str(p.addedAt, 20, 'products.addedAt'),
      badge: str(p.badge, 40, 'products.badge'),
      rank: Math.trunc(num(p.rank, 999)),
      status: p.status === 'draft' ? 'draft' : 'published',
      featured: bool(p.featured),
      image: imageUrl(p.image, 'products.image'),
      summary: str(p.summary, 1200, 'products.summary'),
      description: arr(p.description, 12, 'products.description').map((d) => str(d, 3000, 'products.description')).filter(Boolean),
      researchFocus: arr(p.researchFocus, 12, 'products.researchFocus').map((v) => str(v, 80, 'products.researchFocus')).filter(Boolean),
      storage: str(p.storage, 600, 'products.storage'),
    };
  });
  uniqueIds(list, '产品');
  return list;
}

function normalizeReports(raw, products) {
  const prodIds = new Set(products.map((p) => p.id));
  const list = arr(raw, CAPS.reports, 'reports').map((item) => {
    const r = item && typeof item === 'object' ? item : {};
    const rid = str(r.id, 64, 'reports.id').toUpperCase();
    if (!rid) throw new HttpError(400, '报告缺少编号', 'bad_id');
    if (!/^[A-Z0-9][A-Z0-9._-]{0,63}$/.test(rid)) {
      throw new HttpError(400, `报告编号「${rid}」只能用大写字母、数字、点、连字符`, 'bad_id');
    }
    const productId = str(r.productId, 64, 'reports.productId');
    if (!productId || !prodIds.has(productId)) {
      throw new HttpError(400, `报告「${rid}」关联的产品不存在`, 'bad_reference');
    }
    return {
      id: rid,
      productId,
      title: str(r.title, 200, 'reports.title') || '未命名报告',
      type: str(r.type, 60, 'reports.type'),
      batch: str(r.batch, 80, 'reports.batch'),
      lab: str(r.lab, 160, 'reports.lab'),
      date: str(r.date, 20, 'reports.date'),
      result: str(r.result, 200, 'reports.result'),
      image: imageUrl(r.image, 'reports.image'),
      status: r.status === 'pending' ? 'pending' : 'published',
    };
  });
  uniqueIds(list.map((r) => ({ id: r.id })), '检测报告');
  return list;
}

function normalizeFaqs(raw) {
  return arr(raw, CAPS.faqs, 'faqs').map((item) => {
    const o = item && typeof item === 'object' ? item : {};
    return { q: str(o.q, 300, 'faqs.q'), a: str(o.a, 2000, 'faqs.a') };
  }).filter((o) => o.q);
}

function normalizeReviews(raw) {
  return arr(raw, CAPS.reviews, 'reviews').map((item) => {
    const o = item && typeof item === 'object' ? item : {};
    return {
      n: str(o.n, 80, 'reviews.n'),
      s: str(o.s, 120, 'reviews.s'),
      t: str(o.t, 1000, 'reviews.t'),
      verified: bool(o.verified),
    };
  }).filter((o) => o.n && o.t);
}

function normalize(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const categories = normalizeCategories(src.categories);
  const formats = normalizeFormats(src.formats);
  const products = normalizeProducts(src.products, categories, formats);
  return {
    version: 2,
    site: normalizeSite(src.site),
    contact: normalizeContact(src.contact),
    company: normalizeCompany(src.company),
    story: normalizeStory(src.story),
    faqs: normalizeFaqs(src.faqs),
    reviews: normalizeReviews(src.reviews),
    categories,
    formats,
    products,
    reports: normalizeReports(src.reports, products),
    log: arr(src.log, 200, 'log').map((item) => {
      const o = item && typeof item === 'object' ? item : {};
      return { at: str(o.at, 40, 'log.at'), action: str(o.action, 40, 'log.action'), detail: str(o.detail, 200, 'log.detail') };
    }).filter((o) => o.action),
  };
}

/* ---------------- 读写 ---------------- */

function backup(reason) {
  try {
    if (!fs.existsSync(CONTENT_FILE)) return null;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const name = `${stamp}.json`;
    fs.copyFileSync(CONTENT_FILE, path.join(BACKUP_DIR, name));
    const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json')).sort();
    while (files.length > config.BACKUP_KEEP) {
      const old = files.shift();
      try { fs.unlinkSync(path.join(BACKUP_DIR, old)); } catch (err) { /* ignore */ }
    }
    fs.writeFileSync(path.join(BACKUP_DIR, `${name}.reason`), String(reason || ''), 'utf8');
    return name;
  } catch (err) {
    console.error('[content] 备份失败：', err.message);
    return null;
  }
}

/* 内容文档的顶层形态：必须是普通对象，数组字段是数组、对象字段是对象。
   比逐字段 normalize 更早失败，避免「[] 也能启动成空站」这类静默降级。 */
const ARRAY_FIELDS = ['products', 'reports', 'categories', 'formats', 'faqs', 'reviews', 'log'];
const OBJECT_FIELDS = ['site', 'contact', 'company', 'story'];

function isContentShape(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  for (const k of ARRAY_FIELDS) if (value[k] != null && !Array.isArray(value[k])) return false;
  for (const k of OBJECT_FIELDS) {
    if (value[k] != null && (typeof value[k] !== 'object' || Array.isArray(value[k]))) return false;
  }
  return true;
}

/* 损坏文件不删除、不覆盖，另存一份再回退；同时落一个显眼的标记文件与告警。 */
function quarantine(reason) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const name = `content.corrupt-${stamp}.json`;
  let archived = '';
  try {
    fs.copyFileSync(CONTENT_FILE, path.join(config.DATA_DIR, name));
    archived = name;
  } catch (err) {
    console.error('[content] 损坏文件另存失败：', err.message);
  }
  status = { degraded: true, reason, archived };
  try {
    fs.writeFileSync(path.join(config.DATA_DIR, 'RECOVERY-NEEDED.txt'), [
      '内容文件损坏，服务已回退到默认内容。',
      `时间：${new Date().toISOString()}`,
      `原因：${reason}`,
      `原文件：${archived || '（另存失败，已被默认内容覆盖）'}`,
      '',
      '处理方式：登录后台 → 备份与恢复，挑一份最近的备份还原；',
      '或把本目录下 content.corrupt-*.json 修好后改名回 content.json 再重启。',
      '处理完成后删除本文件。',
      '',
    ].join('\n'), 'utf8');
  } catch (err) { /* 标记文件写不出来也不影响启动 */ }

  console.error([
    '',
    '  ── content.json 损坏，已隔离原文件并回退到默认内容 ──────────────',
    `     原因：${reason}`,
    `     原文件另存为：${archived || '（另存失败）'}`,
    '     站点当前显示的是默认内容，请尽快从备份恢复。',
    `     标记文件：${path.join(config.DATA_DIR, 'RECOVERY-NEEDED.txt')}`,
    '  ────────────────────────────────────────────────────────────────',
    '',
  ].join('\n'));
}

/* 服务端自己写操作记录：客户端 PUT 上来的 log 一律丢弃，
   历史从上一版内容里继承，所以既不能伪造也不能被清空。 */
function summarize(prev, next) {
  if (!prev) return '初始化内容';
  const parts = [];
  const delta = (key, label) => {
    const a = Array.isArray(prev[key]) ? prev[key].length : 0;
    const b = Array.isArray(next[key]) ? next[key].length : 0;
    if (a !== b) parts.push(`${label} ${a} → ${b}`);
  };
  delta('products', '产品');
  delta('reports', '报告');
  delta('categories', '研究方向');
  delta('formats', '剂型');
  delta('faqs', '常见问题');
  delta('reviews', '使用反馈');
  for (const [key, label] of [['site', '站点文案'], ['contact', '联系方式'], ['company', '公司信息'], ['story', '品牌叙事']]) {
    if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) parts.push(label);
  }
  return parts.length ? parts.join('、') : '内容已保存';
}

function persist(next, action, detail) {
  const prev = cache;
  next.rev = (prev ? prev.rev : 0) + 1;
  next.updatedAt = new Date().toISOString();
  const entry = { at: next.updatedAt, action: action || '保存内容', detail: detail != null ? detail : summarize(prev, next) };
  next.log = [entry].concat(prev && Array.isArray(prev.log) ? prev.log : []).slice(0, LOG_LIMIT);
  writeAtomic(CONTENT_FILE, JSON.stringify(next, null, 2));
  cache = next;
  /* 写入成功说明数据目录可写、内容已恢复正常，清掉降级标记 */
  if (status.degraded) {
    status = { degraded: false, reason: '', archived: '' };
    try { fs.unlinkSync(path.join(config.DATA_DIR, 'RECOVERY-NEEDED.txt')); } catch (err) { /* ignore */ }
  }
  return next;
}

/* 崩溃或 rename 失败会留下 .content.json.<pid>.<ts>.tmp。
   单实例部署下启动时清理一次即可，避免长期崩溃循环把目录堆满。 */
function cleanStaleTmp() {
  try {
    const cutoff = Date.now() - 10000;
    for (const name of fs.readdirSync(config.DATA_DIR)) {
      if (!/^\.content\.json\..*\.tmp$/.test(name)) continue;
      const full = path.join(config.DATA_DIR, name);
      try {
        if (fs.statSync(full).mtimeMs < cutoff) fs.unlinkSync(full);
      } catch (err) { /* 正被别的进程写就跳过 */ }
    }
  } catch (err) { /* 目录读不到也不影响启动 */ }
}

function load() {
  if (cache) return cache;

  cleanStaleTmp();

  let raw = null;
  let problem = '';

  if (fs.existsSync(CONTENT_FILE)) {
    try {
      raw = JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8'));
      if (!isContentShape(raw)) {
        problem = '顶层结构不是内容文档（应为对象，且数组/对象字段类型正确）';
        raw = null;
      }
    } catch (err) {
      problem = `JSON 解析失败：${err.message}`;
      raw = null;
    }
  }

  if (raw) {
    try {
      const normalized = normalize(raw);
      normalized.rev = Math.max(1, Math.trunc(num(raw.rev, 1)));
      normalized.updatedAt = raw.updatedAt || new Date().toISOString();
      cache = normalized;
      return cache;
    } catch (err) {
      problem = `内容字段校验失败：${err.message}`;
    }
  }

  /* 只有「文件存在但读不出来」才算损坏；文件不存在是正常的首次启动 */
  if (problem) quarantine(problem);

  const seed = readJson(SEED_FILE, null);
  if (!seed) throw new Error('缺少 server/seed.json，无法初始化内容');
  const initial = normalize(seed);
  initial.rev = 1;
  initial.updatedAt = new Date().toISOString();
  writeAtomic(CONTENT_FILE, JSON.stringify(initial, null, 2));
  cache = initial;
  return cache;
}

function getStatus() {
  load();
  return Object.assign({}, status);
}

/* 乐观锁：客户端必须带上读取时的 rev，冲突返回 409 由前端重取 */
function save(rawContent, expectedRev) {
  const current = load();
  const rev = Math.trunc(num(expectedRev, -1));
  if (rev !== current.rev) {
    const err = new HttpError(409, '内容已在别处被修改，请刷新后重试', 'rev_conflict');
    err.currentRev = current.rev;
    throw err;
  }
  backup('保存前自动备份');
  const next = normalize(rawContent);
  return persist(next);
}

function replaceAll(rawContent, reason) {
  backup(reason || '导入前自动备份');
  return persist(normalize(rawContent), '导入内容', reason || '');
}

function restore(name) {
  const safe = String(name || '').replace(/[^A-Za-z0-9._-]/g, '');
  const file = path.join(BACKUP_DIR, safe);
  if (!safe.endsWith('.json') || !fs.existsSync(file)) {
    throw new HttpError(404, '备份不存在', 'not_found');
  }
  const snapshot = readJson(file, null);
  if (!snapshot) throw new HttpError(400, '备份文件已损坏', 'bad_backup');
  if (!isContentShape(snapshot)) throw new HttpError(400, '备份文件结构不合法', 'bad_backup');
  backup('回滚前自动备份');
  return persist(normalize(snapshot), '回滚到备份', safe);
}

/* 恢复出厂种子：会先自动备份 */
function resetToSeed() {
  const seed = readJson(SEED_FILE, null);
  if (!seed) throw new HttpError(500, '缺少种子数据，无法恢复', 'no_seed');
  backup('恢复默认前自动备份');
  return persist(normalize(seed), '恢复默认内容', '');
}

function listBackups() {
  try {
    return fs.readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .reverse()
      .slice(0, 40)
      .map((name) => {
        const full = path.join(BACKUP_DIR, name);
        const stat = fs.statSync(full);
        let reason = '';
        try { reason = fs.readFileSync(`${full}.reason`, 'utf8'); } catch (err) { /* ignore */ }
        return { name, size: stat.size, at: stat.mtime.toISOString(), reason };
      });
  } catch (err) {
    return [];
  }
}

/* 对外只暴露已发布内容 */
function getPublic() {
  const state = load();
  const products = state.products.filter((p) => p.status !== 'draft');
  const publishedIds = new Set(products.map((p) => p.id));
  const reports = state.reports
    .filter((r) => r.status !== 'pending' && publishedIds.has(r.productId));

  const reportIdsByProduct = new Map();
  for (const r of reports) {
    if (!reportIdsByProduct.has(r.productId)) reportIdsByProduct.set(r.productId, []);
    reportIdsByProduct.get(r.productId).push(r.id);
  }

  const publicProducts = products.map((p) => Object.assign({}, p, {
    reportIds: reportIdsByProduct.get(p.id) || [],
  }));

  const counts = {
    products: publicProducts.length,
    reports: reports.length,
    formats: state.formats.length,
    categories: state.categories.length,
  };

  /* 未核实来源的反馈一律不上前台，避免把运营随手填的内容当成真实评价 */
  const reviews = state.reviews.filter((r) => r.verified === true);

  const stats = state.site.stats.map((s) => {
    const auto = s.k && s.k !== 'custom' && counts[s.k] != null;
    return { k: s.k, n: auto ? String(counts[s.k]) : s.n, unit: s.unit, t: s.t, auto: Boolean(auto) };
  });

  return {
    rev: state.rev,
    updatedAt: state.updatedAt,
    site: Object.assign({}, state.site, { stats }),
    contact: state.contact,
    company: state.company,
    story: state.story,
    faqs: state.faqs,
    reviews,
    categories: state.categories,
    formats: state.formats,
    products: publicProducts,
    reports,
    stats,
    counts,
  };
}

function getAdmin() {
  const state = load();
  return { rev: state.rev, updatedAt: state.updatedAt, content: state };
}

module.exports = {
  CONTENT_FILE, load, save, replaceAll, restore, resetToSeed, listBackups,
  getPublic, getAdmin, getStatus, normalize, backup,
};
