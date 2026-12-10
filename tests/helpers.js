'use strict';

/**
 * 测试用脚手架：把服务端当成真实进程启动，用随机端口 + 临时数据目录，
 * 这样测的是 `node server/index.js` 这条真实入口，而不是被改写的模块实例。
 */

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');

const ROOT = path.join(__dirname, '..');
const ADMIN_PASSWORD = 'TestPassw0rd!';

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(base, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/api/healthz`);
      if (res.ok) return await res.json();
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`服务未在 ${timeoutMs}ms 内就绪：${lastErr && lastErr.message}`);
}

async function startServer(extraEnv, prepare) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-test-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;

  /* 需要在进程启动前摆好数据文件（例如造一个损坏的 content.json）时用这个钩子 */
  if (typeof prepare === 'function') prepare(dataDir);

  const child = spawn(process.execPath, [path.join(ROOT, 'server', 'index.js')], {
    cwd: ROOT,
    env: Object.assign({}, process.env, {
      DATA_DIR: dataDir,
      PORT: String(port),
      HOST: '127.0.0.1',
      ADMIN_PASSWORD,
      NODE_ENV: 'test',
      SESSION_SECRET: 'test-secret-'.padEnd(48, 'x'),
      /* 常规测试把限流放到很宽，专门测限流的用例再自行收紧 */
      LOGIN_MAX: '500',
      INQUIRY_MAX: '500',
    }, extraEnv || {}),
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const logs = [];
  child.stdout.on('data', (d) => logs.push(String(d)));
  child.stderr.on('data', (d) => logs.push(String(d)));

  const stop = () =>
    new Promise((resolve) => {
      if (child.exitCode !== null) {
        resolve();
        return;
      }
      child.once('exit', () => resolve());
      child.kill('SIGTERM');
      setTimeout(() => {
        if (child.exitCode === null) child.kill('SIGKILL');
      }, 4000).unref();
    });

  try {
    await waitForHealth(base);
  } catch (err) {
    await stop();
    throw new Error(`${err.message}\n--- 服务端输出 ---\n${logs.join('')}`);
  }

  return { base, port, dataDir, stop, logs, password: ADMIN_PASSWORD };
}

/* 极简 cookie jar：服务端已对值做 URL 编码，原样回传即可 */
function makeClient(base) {
  const jar = new Map();

  async function request(method, pathname, options = {}) {
    const headers = Object.assign({}, options.headers);
    if (jar.size) {
      headers.cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    let body = options.body;
    if (body !== undefined && !options.raw) {
      headers['content-type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const res = await fetch(base + pathname, { method, headers, body, redirect: 'manual' });

    const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const line of setCookies) {
      const pair = line.split(';')[0];
      const eq = pair.indexOf('=');
      if (eq < 0) continue;
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      if (!value) jar.delete(name);
      else jar.set(name, value);
    }

    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (err) { json = null; }
    return { status: res.status, headers: res.headers, text, json };
  }

  return {
    jar,
    get: (p, o) => request('GET', p, o),
    post: (p, b, o) => request('POST', p, Object.assign({ body: b }, o)),
    put: (p, b, o) => request('PUT', p, Object.assign({ body: b }, o)),
    patch: (p, b, o) => request('PATCH', p, Object.assign({ body: b }, o)),
    del: (p, o) => request('DELETE', p, o),
    csrf: () => jar.get('kb_csrf') || '',
    clear: () => jar.clear(),
  };
}

/** 登录并返回带会话的客户端；csr 供写请求使用 */
async function login(base, password = ADMIN_PASSWORD) {
  const client = makeClient(base);
  const res = await client.post('/api/admin/login', { password });
  return { client, res };
}

module.exports = { ROOT, ADMIN_PASSWORD, startServer, makeClient, login, freePort };
