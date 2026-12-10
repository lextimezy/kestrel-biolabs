#!/usr/bin/env node
/**
 * 重新生成社交分享封面（assets/img/og-cover.png）。
 * 设计稿在 scripts/og-cover.html，用本机 Chrome/Edge 无头模式截 1200×630。
 *
 * 用法：npm run og
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT, 'scripts', 'og-cover.html');
const OUT = path.join(ROOT, 'assets', 'img', 'og-cover.png');

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const browser = CANDIDATES.find((p) => {
  try { return fs.statSync(p).isFile(); } catch (err) { return false; }
});

if (!browser) {
  console.error('找不到 Chrome / Edge。设置 CHROME_PATH 环境变量指向浏览器可执行文件后重试。');
  process.exit(1);
}

if (!fs.existsSync(SOURCE)) {
  console.error(`缺少设计稿：${SOURCE}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
if (fs.existsSync(OUT)) fs.rmSync(OUT);

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-og-'));

execFileSync(browser, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  '--window-size=1200,630',
  `--user-data-dir=${profile}`,
  `--screenshot=${OUT}`,
  pathToFileURL(SOURCE).href,
], { stdio: 'inherit' });

fs.rmSync(profile, { recursive: true, force: true });

if (!fs.existsSync(OUT)) {
  console.error('截图未生成，请检查浏览器输出。');
  process.exit(1);
}

const buf = fs.readFileSync(OUT);
const width = buf.readUInt32BE(16);
const height = buf.readUInt32BE(20);
if (width !== 1200 || height !== 630) {
  console.error(`尺寸不对：${width}×${height}，应为 1200×630`);
  process.exit(1);
}

console.log(`已生成 ${path.relative(ROOT, OUT)}（${width}×${height}，${(buf.length / 1024).toFixed(1)} KB）`);
