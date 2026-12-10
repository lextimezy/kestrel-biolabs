# Kestrel BioLabs

[![verify](https://github.com/lextimezy/kestrel-biolabs/actions/workflows/verify.yml/badge.svg)](https://github.com/lextimezy/kestrel-biolabs/actions/workflows/verify.yml)

研究级多肽的数据展示站：产品中心、批次检测报告、关于与联系页，配一套**服务端驱动**的后台管理台。

> **合规前提**：站内所有产品仅供实验室研究使用。全站没有价格、没有购物车、没有线上下单与支付。
> 检测报告只展示真实文件，代码里不预置任何一条报告或评价。

---

## 目录

- [1. 这个项目是什么](#1-这个项目是什么)
- [2. 三条设计原则](#2-三条设计原则)
- [3. 快速开始](#3-快速开始)
- [4. 常用命令](#4-常用命令)
- [5. 目录结构](#5-目录结构)
- [6. 页面与路由](#6-页面与路由)
- [7. 内容模型](#7-内容模型)
- [8. 接口](#8-接口)
- [9. 安全设计](#9-安全设计)
- [10. 部署](#10-部署)
- [11. 运维要点](#11-运维要点)
- [12. 质量保证](#12-质量保证)
- [13. 已知边界](#13-已知边界)
- [14. 排障速查](#14-排障速查)

---

## 1. 这个项目是什么

一个「内容可运营」的静态站：页面是纯静态 HTML/CSS/JS，但内容不写死在代码里，而是存在服务端的一份 JSON 中，由后台管理台修改，保存后所有访客刷新即可看到。

适合的场景：

- 产品目录几十到几百条、需要标注批次号与检测报告的展示型站点；
- 只有一两个人偶尔改内容，不需要多人协同编辑的 CMS；
- 希望部署简单——一台小机器、一个 Node 进程、一个 Nginx 就够，不用数据库、不用容器编排。

**语言策略**：前台页面是**英文**（`<html lang="en">`），后台管理台是**中文**（`<html lang="zh-CN">`）。共享组件的文案按 `<html lang>` 自动选择，所以改前台文案去 `assets/js/ui.js` 的 `STR.en`，改后台去 `STR.zh`。

---

## 2. 三条设计原则

这三条决定了后面所有的技术取舍，改动项目时请先确认没有违背它们。

### 2.1 零运行时依赖

只用 Node 内置的 `node:http`，**没有 `npm install`，没有 `node_modules`，没有构建步骤**。

代价是自己写了路由、静态文件服务、Cookie 解析、请求体读取、限流器。收益是部署时只要拷源码 + 一个 Node 就能跑，十年后也不会因为依赖树腐烂而跑不起来。

因此：

- 不要引入 Express / Fastify 之类的框架；
- 不要引入打包器（页面用的是普通 `<script>`，不是 ES Module 打包产物）；
- 数据落 JSON 文件，**刻意不用 SQLite**（`node:sqlite` 长期标记为实验特性）。

### 2.2 内容即数据，不是代码

产品、报告、文案、常见问题、联系方式全部存在 `DATA_DIR/content.json` 里。页面在浏览器里拉 `/api/content` 再渲染，HTML 里只保留骨架和 SEO 兜底。

因此：

- 改内容不需要发版，也不该改 HTML；
- 前台任何「写死的业务文案」都是 bug；
- 图片走 `DATA_DIR/uploads/` 或外部图床地址。

### 2.3 不编造数据

种子数据（`server/seed.json`）里有 14 个产品、6 个研究方向，但**检测报告 0 条、用户评价 0 条**。

- 空集合渲染的是解释性空态，不是占位假数据；
- 报告状态为 `pending`（待补录）时前台不展示；
- 用户评价必须勾选「已核实来源」才会出现在前台；
- 产品纯度统一标注为 **Declared purity（供应商声明值）**，详情页另有一行说明该批次是否有已公开报告覆盖。

静态检查（`npm run check`）会拦住新写进去的 `example.com`、`(placeholder)` 之类占位值。

---

## 3. 快速开始

### 3.1 环境要求

| 项目 | 要求 |
|---|---|
| Node.js | **≥ 20.11**（用到 `fetch`、`AbortSignal.timeout`、`node --test` 的 glob 形式） |
| 依赖 | 无 |
| 操作系统 | Linux / macOS / Windows 均可；生产建议 Linux |

### 3.2 本地跑起来

```bash
git clone <repo> && cd kestrel-biolabs

cp .env.example .env        # 至少填 PUBLIC_ORIGIN 和 ADMIN_PASSWORD
node server/index.js        # 打开 http://127.0.0.1:8080
```

服务端启动时会自动读取项目根目录的 `.env`（零依赖的极简解析，不引入 dotenv）。优先级是：

```
命令行 export / systemd EnvironmentFile / docker env_file  >  .env  >  代码内默认值
```

所以生产环境用 systemd 或容器注入变量时，`.env` 不会覆盖它们。`DATA_DIR` 写相对路径时按**项目根目录**解析，与启动时的工作目录无关。

不想配 `.env` 也能直接跑：不设 `ADMIN_PASSWORD` 时，首次启动会**随机生成一个后台口令**，在控制台打印一次，同时写入 `DATA_DIR/initial-password.txt`（权限 600）。登录后请立刻在「数据管理 → 修改口令」改掉，并删除该文件。

### 3.3 想先看看效果？

内置了一个演示数据脚本，往 `DATA_DIR/content.json` 写入 14 个产品、7 份报告、3 条反馈（**不会**改动 `server/seed.json`，写入前会先备份现有内容）：

```bash
npm run demo         # 只写数据
npm run demo:serve   # 写数据并直接启动服务
```

---

## 4. 常用命令

| 命令 | 作用 |
|---|---|
| `npm start` | 启动服务（`node server/index.js`） |
| `npm run dev` | 带 `--watch` 的开发模式，改服务端代码自动重启 |
| `npm run check` | 静态检查：JS 语法、内联脚本、资源存在性、SEO 标签、i18n 词条、种子数据洁净度 |
| `npm test` | 37 个接口用例（真实拉起 `server/index.js` 进程，不 mock） |
| `npm run verify` | `check` + `test`，**提交前跑这个** |
| `npm run demo` | 灌演示数据 |
| `npm run og` | 重新生成 `assets/img/og-cover.png`（1200×630，需要本机有 Chrome/Edge） |

---

## 5. 目录结构

```
kestrel-biolabs/
├── server/                 服务端（零依赖）
│   ├── index.js            HTTP 服务、静态文件、安全响应头、HTML 注入
│   ├── routes.js           API 路由、sitemap、robots、JSON-LD
│   ├── content.js          内容校验、归一化、乐观锁、备份、损坏隔离
│   ├── inquiries.js        询盘存储 + 反自动化 + 限流
│   ├── uploads.js          图片上传，按文件头魔数校验
│   ├── auth.js             口令哈希、会话（世代号可吊销）、CSRF、登录限流
│   ├── config.js           环境变量集中解析
│   └── seed.json           默认内容（0 报告 / 0 评价）
├── assets/
│   ├── css/style.css       全站样式（含响应式与后台样式）
│   ├── img/                og 封面、apple-touch-icon
│   └── js/
│       ├── store.js        API 客户端 + 状态缓存（取代旧的 localStorage 层）
│       ├── ui.js           共享渲染、i18n、弹层、焦点陷阱
│       ├── home.js products.js product.js reports.js about.js contact.js
│       ├── icons.js        SVG 图标注入（CSP 不允许内联脚本，所以抽成文件）
│       └── admin.js        后台管理台
├── *.html                  7 个页面（前台 6 + 后台 1）
├── scripts/                check / demo / make-og 三个运维脚本
├── tests/                  api / ratelimit / recovery + helpers
├── deploy/                 Dockerfile、compose、nginx、systemd、安装脚本、两份文档
├── data/                   运行时数据（**不要提交**，已在 .gitignore）
└── CHECK_REPORT.md         真实验证记录：跑了什么、结果如何、修了什么
```

---

## 6. 页面与路由

| 页面 | 文件 | 说明 |
|---|---|---|
| 首页 | `index.html` | 首屏、精选产品、研究方向、报告轮播、常见问题 |
| 产品中心 | `products.html` | 浏览器端筛选：`?category=` / `?format=` / `?q=` / `?sort=name\|new` / `?view=grid\|list`，状态会同步回地址栏 |
| 产品详情 | `product.html?id=<id>` | 规格表、批次信息、该批次关联的报告索引 |
| 检测报告 | `reports.html` | 报告库，可按标题 / 批次号搜索，按检测类型与产品筛选 |
| 关于 | `about.html` | 品牌叙事、公司信息、合规说明 |
| 联系 | `contact.html` | 询盘表单 + 联系方式 |
| 后台 | `admin.html` | `noindex`，需登录；概览 / 产品 / 报告 / 站点内容 / 方向与剂型 / 咨询记录 / 数据管理 |

服务端还会动态生成：

| 路径 | 内容 |
|---|---|
| `/robots.txt` | 允许抓取，屏蔽 `/api/` 与 `/admin.html`，带 Sitemap 地址 |
| `/sitemap.xml` | 静态页 + 每个已发布产品的详情页 |
| `/uploads/*` | 后台传入的图片，长缓存（`immutable`） |

> SEO 相关：canonical、`og:url`、sitemap 都基于 `PUBLIC_ORIGIN`；页面里的 `__SITE_ORIGIN__` 占位符与 JSON-LD 结构化数据由服务端在响应时注入，所以 HTML 里**看不到内联 `<script>`**——这是 CSP `script-src 'self'` 的硬约束。

---

## 7. 内容模型

### 7.1 数据落在哪

全部在 `DATA_DIR`（默认 `./data`）下：

| 文件 | 内容 |
|---|---|
| `content.json` | 站点全部内容，带 `rev` 版本号 |
| `inquiries.json` | 访客询盘 |
| `auth.json` | 后台口令的 scrypt 哈希 + 会话世代号 |
| `secret.key` | 会话签名密钥（首次启动生成，权限 600） |
| `initial-password.txt` | 首次随机口令，改密后自动删除 |
| `uploads/` | 后台上传的图片 |
| `backups/` | 每次保存前自动快照，保留最近 30 份 |

### 7.2 产品字段

| 字段 | 说明 |
|---|---|
| `id` | 小写字母/数字/连字符，作为详情页 URL 参数 |
| `name` `subtitle` | 名称与副标题 |
| `category` | 研究方向 id，必须存在于 `categories` |
| `formats` | 剂型 id 数组，不存在的会被静默过滤 |
| `specs` | 规格数组（如 `5mg`、`10mg`） |
| `purity` | **供应商声明纯度**，前台标注为 Declared purity |
| `batch` `cas` `mw` `sequence` `appearance` | 批次与技术信息 |
| `status` | `published` / `draft`；`draft` 不出现在公开接口 |
| `featured` | 是否进首页精选 |
| `image` | 站内 `/uploads/...` 或 http(s) 绝对地址，其余一律拒绝 |
| `summary` `description[]` `researchFocus[]` `storage` | 描述类字段 |

### 7.3 报告字段

`id`（大写编号，如 `CJC-1295-2401`）、`productId`（必须指向存在的产品）、`title`、`type`、`batch`、`lab`、`date`、`result`、`image`、`status`。

`status = pending` 表示「待补录原件」，前台不展示，后台健康检查会持续提醒。

### 7.4 并发控制

内容带一个单调递增的 `rev`。保存时必须带上你读取时的那一版：

- 一致 → 保存成功，`rev + 1`；
- 不一致（别的标签页先存了）→ `409 rev_conflict`，响应体带 `currentRev`，前端自动重取后重试一次。

所有写入都是**原子写**：临时文件 → `fsync` → `rename`，进程被 `kill -9` 也不会留下半个 JSON。

### 7.5 操作记录

`content.json` 里的 `log` 字段**由服务端生成**（保存时写入一条，含前后差异摘要），并从上一版继承历史。

- 客户端提交的 `log` 一律丢弃，伪造无效；
- 客户端也无法清空历史（后台已移除「清空日志」按钮）。

---

## 8. 接口

### 8.1 公开接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/healthz` | 健康检查，见 [11.3](#113-健康检查语义) |
| GET | `/api/content` | 前台内容（已过滤草稿产品、待补录报告、未核实评价） |
| POST | `/api/inquiries` | 提交询盘；蜜罐 + 最短填写时长 + 5 次/小时/IP |

### 8.2 后台接口

| 方法 | 路径 | 鉴权 |
|---|---|---|
| POST | `/api/admin/login` / `/logout` | 公开（登录失败 6 次/15 分钟/IP 即锁定） |
| GET | `/api/admin/session` | 会话 |
| GET / PUT | `/api/admin/content` | 会话 / 会话 + CSRF |
| POST | `/api/admin/uploads` | 会话 + CSRF |
| GET / PATCH / DELETE | `/api/admin/inquiries`、`/inquiries/:id`、`/inquiries/bulk` | 会话 / 会话 + CSRF |
| GET / POST | `/api/admin/backups`、`/backups/restore` | 会话 / 会话 + CSRF |
| GET / POST | `/api/admin/export`、`/import`、`/reset`、`/password` | 会话 / 会话 + CSRF |

### 8.3 错误约定

所有错误都是 JSON，`{ error, code }`，`code` 供前端分支判断：

| 状态码 | 典型 `code` | 含义 |
|---|---|---|
| 400 | `bad_field` `bad_id` `bad_reference` `bad_image` `bad_json` `bad_backup` `weak_password` | 请求内容不合法 |
| 401 | `unauthorized` `bad_credentials` | 未登录 / 口令错 |
| 403 | `csrf_failed` `bad_origin` | CSRF 或来源校验失败 |
| 404 | `not_found` | 路径不存在（敏感路径同样返回 404，不暴露存在性） |
| 405 | `method_not_allowed` | 静态资源只接受 GET/HEAD |
| 409 | `rev_conflict` | 内容已在别处修改，响应带 `currentRev` |
| 413 | `payload_too_large` | 请求体超限 |
| 429 | `rate_limited` | 触发限流 |
| 500 | `internal_error` | 服务端异常（详细堆栈只进日志） |

---

## 9. 安全设计

按层次列一遍，改动时不要无意中拆掉其中任何一层：

**传输与页面**

- 安全响应头：CSP、`X-Content-Type-Options: nosniff`、`X-Frame-Options: SAMEORIGIN`、`Referrer-Policy`、`Permissions-Policy`、`Cross-Origin-Opener-Policy`；
- 走 HTTPS 时自动加 HSTS；
- CSP 是 `script-src 'self'`，**禁止一切内联脚本**——图标与 JSON-LD 都因此被抽成独立文件或由服务端注入。

**鉴权**

- 口令用 `scrypt`（N=16384, r=8, p=1）加每用户盐，比对用 `crypto.timingSafeEqual`；
- 会话是 HMAC-SHA256 签名的无状态 Cookie（`kb_session`，HttpOnly + SameSite=Strict，默认 8 小时）；
- 签名里带**世代号 `epoch`**：改口令或登出会让世代号 +1，之前发出的所有 Cookie 立刻失效（这是无状态签名唯一的吊销手段）。

**写入校验（三重）**

1. 会话有效；
2. CSRF 双提交：`X-CSRF-Token` 必须等于**签名里**的令牌（不是等于 Cookie，所以自造一对 Cookie 无效）；
3. `Origin` 与 `Host` 同源（感知 `X-Forwarded-*`）。

**输入校验**

- 图片地址白名单：只接受 `/` 开头的站内路径与 http(s) 绝对地址，拒绝引号、尖括号、`..`、`//`、`data:`；
- 上传按**文件头魔数**判断（JPEG `FF D8 FF` / PNG `89 50 4E 47` / WebP `RIFF....WEBP`），改后缀没用；
- 所有字符串字段有长度上限，数组有条目数上限；
- 客户端渲染统一走 `esc()` 转义。

**访问控制**

- `/server`、`/data`、`/deploy`、`/tests`、`/scripts`、`/.git` 等前缀一律 404；
- `package.json`、`.env`、`README.md` 等文件不可直读；
- 静态资源只放行白名单后缀。

**限流**

- 登录 6 次/15 分钟/IP，询盘 5 次/小时/IP（均可用环境变量调整）；
- 计数在进程内存里——**多实例部署时请改在 Nginx 用 `limit_req`**。

---

## 10. 部署

三种方式，详细步骤见 [`deploy/部署说明.md`](deploy/部署说明.md)：

| 方式 | 适用 | 入口 |
|---|---|---|
| systemd + Nginx | 单机生产，推荐 | `sudo bash deploy/install.sh your-domain.com` |
| Docker Compose | 已有容器环境 | `deploy/docker-compose.yml` |
| 裸机直跑 | 内网 / 临时演示 | `node server/index.js` |

`install.sh` 会建系统用户、同步代码到 `/opt`、生成带随机口令的 `/etc/kestrel-biolabs.env`、装好 systemd 服务（含 `ProtectSystem=strict` 等加固与重启熔断）。

**上线前必须逐项过一遍 [`deploy/上线清单.md`](deploy/上线清单.md)**，最短版本：

1. 后台填真实联系方式与公司信息（种子数据里是空的，前台会自动降级隐藏）；
2. 录入真实检测报告原件，**不要编造**；
3. 确认内容后关闭「内容提示」横幅；
4. 改掉初始后台口令；
5. 把 `/api/healthz` 的 `degraded` 字段接进告警。

---

## 11. 运维要点

### 11.1 备份

- **自动**：每次保存前快照到 `DATA_DIR/backups/`，保留最近 30 份（`BACKUP_KEEP`）；
- **手动**：后台「数据管理 → 立即备份」，或 `tar czf` 整个 `DATA_DIR`；
- **异地**：备份默认在同一块盘上，**异地副本需要你自己做**（建议每天一次同步到对象存储或另一台机器）。

恢复：后台「备份与恢复」挑一份回滚（回滚前也会先备份当前状态）。命令行等价操作是覆盖 `content.json` 后重启。

### 11.2 内容文件损坏怎么办

服务不会因为内容文件坏掉而停摆，但**它会带着默认内容继续跑**，所以必须有人处理。信号是 `/api/healthz` 返回 `degraded: true`，同时 `DATA_DIR` 下会出现：

- `content.corrupt-<时间戳>.json` —— 损坏前的原始文件，逐字节保留，没被覆盖；
- `RECOVERY-NEEDED.txt` —— 给运维看的说明。

处理：从备份回滚，或修好 `content.corrupt-*.json` 后改名回 `content.json` 再重启。保存一次内容会自动清掉标记。

### 11.3 健康检查语义

```
GET /api/healthz
{ "ok": true, "rev": 12, "uptime": 3600, "writable": true, "degraded": false }
```

| 字段 | 含义 |
|---|---|
| `ok` | 进程可服务；数据目录不可写时为 `false`，HTTP 状态变 **503** |
| `writable` | 数据目录当前可写（磁盘满 / 权限错 / 挂载丢失会变 false） |
| `degraded` | **true 表示内容文件损坏已回退到默认内容**——站点在跑，但展示的是错的，必须告警 |
| `reason` / `archived` | 降级原因与被隔离的文件名 |

### 11.4 其它

- 数据目录增长主要来自 `uploads/`，图片多起来注意磁盘；
- `LOG_REQUESTS=1` 可开逐条请求日志，排查完记得关；
- 忘记口令：停服务 → 删 `DATA_DIR/auth.json` → 设好 `ADMIN_PASSWORD` → 重启。**内容与询盘不受影响。**

---

## 12. 质量保证

```bash
npm run verify
```

包含两部分：

**静态检查（`npm run check`）**——服务端与前端全部 JS 文件的语法、7 个页面的资源存在性与 SEO 标签、i18n 中英词条一致性与引用完整性、种子数据洁净度、禁止回退到旧的 `data.js` 数据层、`localStorage` 只允许出现在访客询价清单。

**接口测试（`npm test`）**——37 个用例，把 `server/index.js` 当**真实子进程**拉起（随机端口 + 临时数据目录），不 mock。覆盖：安全响应头、14 条敏感路径探测、CSRF 与跨站来源、乐观锁冲突、草稿与待补录内容的隐藏、图片地址注入、上传魔数校验、备份恢复、口令与会话吊销、限流、内容损坏降级等。

另外还有一组对抗性探针（32 项）做过：写入中途 `kill -9` ×6、20 并发读改写、50 并发询盘、路径穿越 12 例、损坏文件 5 种形态、`SIGTERM` 时在途写请求。

`CHECK_REPORT.md` 记录了**实际跑了什么、结果如何、以及因此改了什么**——包括过程中撞出来的问题，不只是「全部通过」四个字。

### 12.1 持续集成

`.github/workflows/verify.yml` 在每次推送 `main` 和每个 PR 上自动跑：Node 20 / 22 / 24 三个版本 × （零依赖守卫 → 静态检查 → 接口测试 → `bash -n` 部署脚本语法）。

没有 `npm ci` 也没有缓存步骤——零依赖项目不需要，整轮十几秒。零依赖守卫会拦下任何往 `package.json` 里加依赖的提交。

---

## 13. 已知边界

诚实列出来，避免被误当成能力：

- **单实例**。限流计数与内容缓存都在进程内存里，多副本会各自持有不同的 `rev` 与限流阈值。需要水平扩展得先改这两处。
- **单写入者模型**。内容是一个 JSON 文件 + `rev` 乐观锁，适合「少数人偶尔改」，不是高频并发编辑器。
- **无全文检索**。前台搜索是浏览器端过滤，产品上千条后需要另做索引。
- **无邮件通知**。询盘只落库，后台轮询查看；接邮件要另加 SMTP 或第三方服务。
- **备份不异地**。见 [11.1](#111-备份)。
- **图片默认是 SVG 占位图**。需要运营在后台逐个上传真实素材。
- **字体走 Google Fonts CDN**。境内网络会降级到系统字体，未做本地托管。
- **前台英文、后台中文是硬编码的**。没有语言切换器；要做多语言得给页面加 `lang` 分支。

---

## 14. 排障速查

| 现象 | 先看这里 |
|---|---|
| 页面空白，控制台报 CSP 拦截 | 有人加了内联 `<script>`。脚本必须放 `assets/js/` |
| 后台提示「内容已在别处被修改」 | 乐观锁生效，另一个标签页先存了。刷新后重编 |
| 后台一直「保存失败」 | `/api/admin/session` 是否还 `authed: true`；会话 8 小时过期，重新登录 |
| 站点内容突然变成默认内容 | `content.json` 损坏已回退，看 [11.2](#112-内容文件损坏怎么办) |
| `/api/healthz` 返回 503 | 数据目录不可写（磁盘满 / 权限错 / 挂载丢失） |
| 服务反复重启后停住 | systemd 已配 60 秒 5 次的熔断。`journalctl -u kestrel-biolabs -n 80` 看最后一次失败原因 |
| 服务起不来，报「缺少 server/seed.json」 | 部署时漏拷 `server/` 目录 |
| 询盘提交成功但后台看不到 | 确认 `DATA_DIR` 没被部署脚本清掉；看 `journalctl` |
| 所有访客被算成同一个 IP | `TRUST_PROXY` 没开，或 Nginx 没传 `X-Forwarded-For` |
| 图片上传返回 `bad_upload` | 只接受 PNG / JPEG / WebP，且按文件头判断，改后缀无效 |

---

## 许可

`UNLICENSED`（私有项目）。站内所有产品信息与检测报告的真实性由运营方负责，代码不对内容合规性作任何担保。
