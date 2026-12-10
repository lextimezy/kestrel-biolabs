'use strict';

/**
 * 测试入口：显式收集 tests/*.test.js 再交给 `node --test`。
 *
 * 为什么不直接在 package.json 里写 `node --test "tests/*.test.js"`：
 *   - glob 支持是 Node 21 才加进 --test 的，本项目最低支持 20.11；
 *   - 不写引号交给 shell 展开，Windows 的 cmd 不会展开 glob；
 *   - `node --test tests` 这种目录形式在 Windows 上会报 Cannot find module。
 * 三者都踩过，所以用一个 20 行脚本把平台与版本差异吃掉。
 */

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const dir = __dirname;
const files = fs.readdirSync(dir)
  .filter((name) => name.endsWith('.test.js'))
  .sort()
  .map((name) => path.join(dir, name));

if (!files.length) {
  console.error('tests/ 下没有找到 *.test.js');
  process.exit(1);
}

const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
process.exit(result.status == null ? 1 : result.status);
