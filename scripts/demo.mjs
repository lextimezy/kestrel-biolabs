#!/usr/bin/env node
/**
 * 写入一套「演示数据」用于本地预览效果。
 *
 * 为什么不直接改 server/seed.json：
 *   seed.json 是生产初始数据，里面刻意没有检测报告与用户反馈
 *   （scripts/check.mjs 会拦住）。演示数据走单独一份 overlay，
 *   写进 DATA_DIR/content.json，两者互不影响。
 *
 * 所有演示内容都带 DEMO / Sample 标记，前台顶部的内容提示条也保持开启，
 * 避免被误当成真实检测结果。
 *
 * 用法：
 *   node scripts/demo.mjs            # 写入默认 DATA_DIR（./data）
 *   node scripts/demo.mjs --print    # 只打印将要写入的内容摘要
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* 校验要复用服务端的 normalize()，它一被 require 就会建数据目录，
   所以先把它指到临时目录，避免在仓库里留下 data/ 与 secret.key。 */
if (!process.env.DATA_DIR) {
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-demo-check-'));
}

const require = createRequire(import.meta.url);
const { normalize } = require(path.join(ROOT, 'server', 'content.js'));

const REAL_DATA_DIR = process.env.DEMO_DATA_DIR
  ? path.resolve(process.env.DEMO_DATA_DIR)
  : path.join(ROOT, 'data');

const seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'server', 'seed.json'), 'utf8'));

/* ---------------- 演示覆盖层 ---------------- */

const DEMO = {
  site: {
    legalName: 'Kestrel BioLabs (sample entity)',
    contentNotice:
      'Preview build: product figures, test reports and contact details on this site are sample data for layout review only. They are not real test results and must be replaced before launch.',
    contentNoticeOn: true,
  },
  contact: {
    email: 'research@example.com',
    phone: '+86 000 0000 0000',
    wechat: 'kestrel-demo',
    hours: 'Mon–Fri 09:00–18:00 (CST)',
    address: 'Sample Building, 1 Demo Road, Sample District',
    responseNote:
      'We normally reply to documentation requests and batch verification enquiries within one business day. (Sample wording.)',
  },
  company: {
    founded: '2026 (sample)',
    licenseNote:
      'Sample data — the business licence number and the name of the testing laboratory go here. Replace before launch.',
  },
};

/* 6 份演示报告：编号、检测机构、结果都明确标注 DEMO / SAMPLE */
const REPORTS = [
  {
    id: 'DEMO-HPLC-001', productId: 'bpc-157', type: 'HPLC purity',
    title: 'Sample report — HPLC purity & identity',
    batch: 'KB-BC10-0126', lab: 'Demo Testing Laboratory (sample data)',
    date: '2026-01-08', result: 'Purity 99.2% — SAMPLE DATA', status: 'published',
  },
  {
    id: 'DEMO-MS-002', productId: 'bpc-157', type: 'Mass spec',
    title: 'Sample report — LC-MS molecular weight',
    batch: 'KB-BC10-0126', lab: 'Demo Testing Laboratory (sample data)',
    date: '2026-01-08', result: 'Mass confirmed 1419.5 Da — SAMPLE DATA', status: 'published',
  },
  {
    id: 'DEMO-HPLC-003', productId: 'tb-500', type: 'HPLC purity',
    title: 'Sample report — HPLC purity & identity',
    batch: 'KB-TB10-0126', lab: 'Demo Testing Laboratory (sample data)',
    date: '2026-01-09', result: 'Purity 98.8% — SAMPLE DATA', status: 'published',
  },
  {
    id: 'DEMO-ENDO-004', productId: 'ghk-cu', type: 'Endotoxin',
    title: 'Sample report — bacterial endotoxin (LAL)',
    batch: 'KB-CU50-0126', lab: 'Demo Testing Laboratory (sample data)',
    date: '2026-01-10', result: '< 5 EU/mg — SAMPLE DATA', status: 'published',
  },
  {
    id: 'DEMO-STER-005', productId: 'nad-plus', type: 'Sterility',
    title: 'Sample report — sterility screen',
    batch: 'KB-NAD500-0126', lab: 'Demo Testing Laboratory (sample data)',
    date: '2026-01-11', result: 'No growth observed — SAMPLE DATA', status: 'published',
  },
  {
    id: 'DEMO-HPLC-006', productId: 'semax', type: 'HPLC purity',
    title: 'Sample report — HPLC purity & identity',
    batch: 'KB-XA10-0126', lab: 'Demo Testing Laboratory (sample data)',
    date: '2026-01-12', result: 'Purity 99.0% — SAMPLE DATA', status: 'published',
  },
  {
    id: 'DEMO-WATER-007', productId: 'bac-water', type: 'Water content',
    title: 'Sample report — Karl Fischer water content',
    batch: 'KB-BW10-0126', lab: 'Demo Testing Laboratory (sample data)',
    date: '2026-01-13', result: 'Water content 0.2% — SAMPLE DATA', status: 'published',
  },
  /* 一条待补录，用来看后台的「待补录」状态与前台的过滤效果 */
  {
    id: 'DEMO-PENDING-008', productId: 'mots-c', type: 'HPLC purity',
    title: 'Sample report — awaiting original file',
    batch: 'KB-MC10-0126', lab: '', date: '', result: '', status: 'pending',
  },
];

/* 3 条演示反馈，文案本身说明是样例 */
const REVIEWS = [
  {
    n: 'Sample reviewer A',
    s: 'University laboratory · sample entry',
    t: 'This is sample feedback used to preview the layout. Replace it with a real, verifiable comment before going live.',
    verified: true,
  },
  {
    n: 'Sample reviewer B',
    s: 'Contract research organisation · sample entry',
    t: 'Second sample entry so the three-column layout can be checked at different text lengths.',
    verified: true,
  },
  {
    n: 'Sample reviewer C',
    s: 'Independent research group · sample entry',
    t: 'Third sample entry. Feedback without a verified source is never shown on the public site.',
    verified: true,
  },
];

/* ---------------- 组装并校验 ---------------- */

const content = JSON.parse(JSON.stringify(seed));
content.site = Object.assign(content.site, DEMO.site);
content.contact = Object.assign(content.contact, DEMO.contact);
content.company = Object.assign(content.company, DEMO.company);
content.reports = REPORTS;
content.reviews = REVIEWS;

let normalized;
try {
  normalized = normalize(content);
} catch (err) {
  console.error(`演示数据未通过服务端校验：${err.message}`);
  process.exit(1);
}

const publicReports = normalized.reports.filter((r) => r.status === 'published');

console.log('演示数据摘要');
console.log(`  产品        ${normalized.products.length}`);
console.log(`  研究方向    ${normalized.categories.length}`);
console.log(`  剂型        ${normalized.formats.length}`);
console.log(`  检测报告    ${normalized.reports.length}（其中公开 ${publicReports.length}，待补录 ${normalized.reports.length - publicReports.length}）`);
console.log(`  用户反馈    ${normalized.reviews.length}（均已标记为已核实）`);
console.log(`  联系方式    ${normalized.contact.email} / ${normalized.contact.phone}`);

if (process.argv.includes('--print')) {
  console.log('\n（--print 模式，未写入任何文件）');
  process.exit(0);
}

/* ---------------- 落盘 ---------------- */

const target = path.join(REAL_DATA_DIR, 'content.json');
const backupDir = path.join(REAL_DATA_DIR, 'backups');
fs.mkdirSync(backupDir, { recursive: true });

if (fs.existsSync(target)) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const keep = path.join(backupDir, `before-demo-${stamp}.json`);
  fs.copyFileSync(target, keep);
  console.log(`\n已备份原有内容 → ${path.relative(ROOT, keep)}`);
}

const payload = Object.assign({}, normalized, {
  rev: 1,
  updatedAt: new Date().toISOString(),
});
fs.writeFileSync(target, JSON.stringify(payload, null, 2), 'utf8');

console.log(`已写入 ${path.relative(ROOT, target)}`);
console.log('\n接下来：node server/index.js  然后打开 http://127.0.0.1:8080');
