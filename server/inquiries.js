'use strict';

const path = require('node:path');
const crypto = require('node:crypto');

const config = require('./config');
const { writeAtomic, readJson, createLimiter, HttpError } = require('./util');

const FILE = path.join(config.DATA_DIR, 'inquiries.json');
const MAX_ITEMS = 5000;

const submitLimiter = createLimiter({ windowMs: config.INQUIRY_WINDOW_MS, max: config.INQUIRY_MAX });

let cache = null;

function load() {
  if (cache) return cache;
  const raw = readJson(FILE, null);
  cache = {
    items: Array.isArray(raw && raw.items) ? raw.items : [],
  };
  return cache;
}

function persist() {
  writeAtomic(FILE, JSON.stringify(cache, null, 2));
}

function text(value, max, field, required) {
  const s = value == null ? '' : String(value).replace(/\u0000/g, '').trim();
  if (required && !s) throw new HttpError(400, `${field}不能为空`, 'bad_field');
  if (s.length > max) throw new HttpError(400, `${field}超长（上限 ${max} 字符）`, 'bad_field');
  return s;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

function validateSubmission(payload) {
  /* 反自动化：隐藏字段必须为空 + 表单填写耗时下限 */
  if (payload.hp) throw new HttpError(400, '提交被拒绝', 'spam');
  const elapsed = Number(payload.elapsed);
  if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 1200) {
    throw new HttpError(400, '提交过快，请稍后重试', 'spam');
  }

  const name = text(payload.name, 80, '称呼', true);
  if (name.length < 2) throw new HttpError(400, '称呼至少 2 个字符', 'bad_field');

  const email = text(payload.email, 160, '邮箱', true);
  if (!EMAIL_RE.test(email)) throw new HttpError(400, '邮箱格式不正确', 'bad_field');

  const message = text(payload.message, 4000, '需求说明', true);
  if (message.length < 10) throw new HttpError(400, '需求说明至少 10 个字符', 'bad_field');

  const items = Array.isArray(payload.items) ? payload.items.slice(0, 20).map((it) => {
    const o = it && typeof it === 'object' ? it : {};
    return {
      productId: text(o.productId, 64, '产品标识', false),
      name: text(o.name, 140, '产品名', false),
      batch: text(o.batch, 80, '批次号', false),
      spec: text(o.spec, 40, '规格', false),
    };
  }) : [];

  return {
    id: 'INQ-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
    createdAt: new Date().toISOString(),
    status: 'new',
    name,
    org: text(payload.org, 160, '机构', false),
    email,
    phone: text(payload.phone, 60, '电话', false),
    topic: text(payload.topic, 80, '类型', false),
    message,
    note: '',
    items,
    source: text(payload.source, 200, '来源页', false),
  };
}

function append(payload, ip) {
  const gate = submitLimiter.check(ip || 'unknown');
  if (!gate.ok) {
    throw new HttpError(429, '提交过于频繁，请稍后再试', 'rate_limited');
  }
  const item = validateSubmission(payload);
  const state = load();
  state.items.unshift(item);
  if (state.items.length > MAX_ITEMS) state.items.length = MAX_ITEMS;
  persist();
  return item;
}

function list() {
  return load().items.slice();
}

function patch(itemId, changes) {
  const state = load();
  const target = state.items.find((it) => it.id === itemId);
  if (!target) throw new HttpError(404, '咨询记录不存在', 'not_found');
  if (changes && typeof changes === 'object') {
    if ('status' in changes) target.status = changes.status === 'done' ? 'done' : 'new';
    if ('note' in changes) target.note = text(changes.note, 2000, '备注', false);
  }
  persist();
  return target;
}

function remove(ids) {
  const set = new Set((Array.isArray(ids) ? ids : [ids]).map(String));
  const state = load();
  const before = state.items.length;
  state.items = state.items.filter((it) => !set.has(it.id));
  persist();
  return before - state.items.length;
}

function markMany(ids, status) {
  const set = new Set((Array.isArray(ids) ? ids : [ids]).map(String));
  const state = load();
  let n = 0;
  for (const it of state.items) {
    if (set.has(it.id)) {
      it.status = status === 'done' ? 'done' : 'new';
      n += 1;
    }
  }
  persist();
  return n;
}

module.exports = { append, list, patch, remove, markMany, FILE };
