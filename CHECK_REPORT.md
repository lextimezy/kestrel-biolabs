# 验证记录

这份记录只写**实际执行过**的检查与真实输出。没有跑过的项目不写，跑失败的项目连同修复一起写。

最后一次执行：2026-12-11
执行环境：Windows 11 / Node.js v22.23.4

---

## 1. 一键复现

```bash
npm run verify      # = npm run check && npm test
```

当前结果：**静态检查通过，37 个接口用例全绿。**

---

## 2. 静态检查（`npm run check`）

```
  · JS 语法检查：23 个文件
  · HTML 检查：7 个页面
  · i18n 词条：88 条，中英一致
  · i18n 引用：81 个键全部存在
  · 种子数据：14 产品 / 6 研究方向 / 0 报告

静态检查通过。
```

`scripts/check.mjs` 具体拦截的东西：

| 检查项 | 为什么值得拦 |
|---|---|
| 全部 `.js` / `.mjs` 过 `node --check` | 语法错误在浏览器里只表现为「某区块空白」 |
| HTML 里不允许内联 `<script>` | CSP 是 `script-src 'self'`，内联脚本会被静默拦掉 |
| HTML 引用的本地资源必须真实存在 | 改名或删文件后最容易漏 |
| 每个页面有 title / description / favicon / apple-touch-icon | 上线后才发现缺图标 |
| 前台页有 canonical 与 og:image，admin.html 必须 noindex | `product.html` 的 canonical 是运行时按 `?id=` 生成的，脚本改为校验 `product.js` 里确有这段逻辑 |
| i18n 中英词条一一对应 | 漏一条就是某个按钮在英文环境下显示中文 |
| 代码里 `t('x')` 用到的键必须存在 | 打错一个字母，页面上就是一个空字符串 |
| 种子数据能通过 `normalize()` 且不含占位值 | 上线时带着 `example-lab.com` 是很常见的翻车点 |
| 不允许残留 `data.js` 引用；除访客咨询清单外不许用 localStorage | 防止有人把旧的数据层又接回去 |

---

## 3. 接口测试（`npm test`）

37 个用例，全部通过，耗时约 4.5 秒。测试把 `server/index.js` 当真实进程拉起，随机端口 + 临时数据目录，不 mock。

```
# tests 37
# pass 37
# fail 0
```

覆盖范围：

| 分组 | 用例 | 关键断言 |
|---|---|---|
| 可用性 | 健康检查 / 公开内容 | `rev ≥ 1`，种子产品存在 |
| 安全头 | CSP 与安全响应头 | `script-src 'self'` 且**不含** `unsafe-inline`；`object-src 'none'`；`nosniff` |
| 目录保护 | 14 条敏感路径探测 | `/server/config.js`、`/data/content.json`、`/package.json`、`/README.md`、`/scripts/*`、`/.git/config`、`/.env`、`/deploy/nginx.conf`、路径穿越，全部 404 |
| 方法限制 | `POST /index.html` | 405 且 `Allow: GET, HEAD` |
| HTML 变换 | 首页 | `__SITE_ORIGIN__` 被替换；JSON-LD 可解析且含 `@graph` |
| SEO 资源 | robots / sitemap | 指向真实域名，sitemap 含产品详情 URL |
| 鉴权 | 未登录 / 错误口令 | 401 `unauthorized` / `bad_credentials`，失败不下发会话 |
| CSRF | 缺头 / 错头 / 跨站 Origin | 403 `csrf_failed` / `bad_origin` |
| 乐观锁 | 过期 rev | 409 `rev_conflict` 且带 `currentRev` |
| 持久化 | 保存后 | rev 递增，`/api/content` 立即反映 |
| 发布状态 | 草稿产品 + 待补录报告 | 均不出现在公开接口；统计数字跟着公开数量走 |
| 图片地址 | 7 组输入 | `x" onerror=…`、`javascript:`、`//evil`、`../`、`data:text/html` 全部 400 `bad_image`；`/ok/path-1.png` 与 `https://cdn…` 通过 |
| 引用完整性 | 未知研究方向 / 未知产品报告 / 非法 id | 400 `bad_reference` / `bad_reference` / `bad_id` |
| 容错 | 未知剂型 / 超长字段 | 未知剂型静默过滤后保存成功；超长字段 400 且 **rev 不变** |
| 询盘 | 正常 / 蜜罐 / 过快 / 邮箱错 / 内容太短 / 称呼太短 | 201 / `spam` / `spam` / `bad_field` / `bad_field` / `bad_field` |
| 询盘管理 | 改状态、加备注、删除 | 全部生效并持久化 |
| 上传 | 伪装 PNG 的 SVG / 真 1×1 PNG / GIF / 3MB | `bad_upload` / 201 且按魔数存为 `.png` 并以 `image/png` + `immutable` 提供 / `bad_upload` / 413 |
| 备份 | 手动备份 → 改坏 → 回滚 | 回滚后产品数量恢复；不存在的文件名与 `../../etc/passwd` 均 404 |
| 口令 | 弱口令 / 太短 / 当前口令错 / 正常改密 | 400 `weak_password` / 400 / 401 / 200，改密后旧口令 401、新口令 200 |
| 会话 | 登出 / 改口令后重放旧 cookie | 均 401；会话绑定世代号，改密与登出会吊销所有已发出的 cookie |
| 限流 | 登录 3 次错后锁定 / 询盘 2 次后限流 | 429 `rate_limited`，锁定后正确口令同样被拒 |
| 数据损坏 | 截断 / 非法 JSON / 空文件 / 顶层数组 / 字段类型错 | 服务仍可用且 `degraded=true`，原文件逐字节另存为 `content.corrupt-*.json`，落 `RECOVERY-NEEDED.txt`，回退内容 14 个产品 rev=1 |
| 降级恢复 | 损坏后保存一次 | `degraded` 转 false，恢复标记文件被删除 |
| 备份校验 | 结构不合法的备份 | 400 `bad_backup`，拒绝执行 |
| CSRF 绑定 | 自造 `kb_csrf` cookie + 同名请求头 | 403 `csrf_failed`（令牌在会话签名里，换 cookie 无效） |
| 操作记录 | 客户端 PUT 伪造 `log` / 提交空 `log` | 伪造条目被丢弃，服务端写入「保存内容」；历史不可被清空 |

---

## 4. 浏览器验证（Chrome headless + CDP）

用 DevTools Protocol 驱动真实 Chrome，逐页检查控制台异常与横向溢出。

### 4.1 页面健康度

7 个页面 × 2 个视口（390×844 移动端模拟 / 1440×900 桌面）：

| 页面 | 移动端溢出 | 桌面溢出 | 控制台异常 |
|---|---|---|---|
| `/` | 0 | 0 | 0 |
| `/products.html` | 0 | 0 | 0 |
| `/product.html?id=bpc-157` | 0 | 0 | 0 |
| `/reports.html` | 0 | 0 | 0 |
| `/about.html` | 0 | 0 | 0 |
| `/contact.html` | 0 | 0 | 0 |
| `/admin.html` | 0 | 0 | 0 |

`documentElement.scrollWidth` 与 `innerWidth` 在两种视口下全部相等，即**没有横向滚动**。被判定「超出视口」的元素只有 `.hero-chips .chip` 与 `.pdp-tab`，两者都在 `overflow-x: auto` 的容器里，属于设计内的横向滑动区。

### 4.2 后台端到端流程

脚本化走一遍真实路径，输出：

```
登录页渲染                                  true
登录后进入后台外壳                          true
后台面板导航项数量                          7
已登录会话                                  true
点击站点内容面板                            true
站点内容面板打开                            true
同步状态条已隐藏                            true
服务端已保存新标题                          true
前台首页出现新标题                          true
首页产品卡数量                              8
首页报告区空状态                            true
内容提示条可见                              true
报告库空状态 CTA                            true
页面异常数量                                0
```

即：在浏览器里登录 → 改站点标题 → 点保存 → 同步条自动消失 → **未登录的访客刷新首页就能看到新标题**。这是这次改造的核心承诺，已实测。

### 4.3 视觉抽查

对首页、产品中心、产品详情、报告库、联系页、后台登录页、移动端首页分别截图人工核对，确认：

- 顶部内容提示条正常显示（金底 + CONTENT NOTICE 标签）
- 首页统计为 `14 / 0 / 2 / 6`，与后台数据一致
- 报告区显示空状态文案 + 「索取资料包」按钮，不是空白也不是假报告
- 产品卡、筛选条、分页、详情页规格表均完整渲染
- 联系页在联系方式为空时显示「暂无公开联系方式，请用本页表单」，页脚对应列显示引导链接，不是空白
- 关于页不再输出一排「—」的空行
- 后台登录页中文正常

---

## 5. 过程中发现并修掉的问题

这一节是这份记录里最有价值的部分——都是实测撞出来的，不是设计阶段想到的。

| 问题 | 现象 | 修复 |
|---|---|---|
| `readBody` 超限时直接 `req.destroy()` | 客户端只看到 `fetch failed`，拿不到 413 的 JSON 错误 | 先读 `Content-Length`，超限立刻回 413 并 `req.resume()` 排空，客户端能读到可读错误 |
| `.sync-bar` 设了 `display: flex` | `hidden` 属性被组件样式盖掉，后台登录页底部一直浮着一个空的黑胶囊 | 补 `.sync-bar[hidden] { display: none }` |
| 首页报告小节标题写死在 HTML 里 | 空态时 `renderReports` 又输出一个标题，出现两个标题 | 标题统一由 `renderReports` 输出，HTML 里删掉静态部分 |
| 报告库空库与筛选无命中用同一段文案 | 一条报告都没有时提示「调整筛选条件」，用户被误导 | 分开判断：空库走 `emptyNote` 引导索取资料，筛选无命中才提示调整条件 |
| 首页 hero 硬编码 `≥99% HPLC reference purity` | 这是凭空捏造的纯度声明 | 换成「Batch traceable to its report」；产品上的纯度统一标注为 **Declared purity（供应商声明值）**，详情页另加一行说明是否有已公开报告覆盖该批次 |
| 种子数据带 `research@example-lab.com`、`(placeholder)` 等 | 上线就是假信息 | 联系方式与法定主体信息清空，前台做空值降级；静态检查会拦住新的占位值 |
| 用户反馈没有核实标记 | 运营随手填的内容会被当成真实评价展示 | 增加 `verified` 字段，公开接口只放行已核实的；后台表单加「已核实来源」勾选框 |
| `package.json` 的 `test` 写成 `node --test tests/` | Windows 上直接报 `Cannot find module` | 改为 `node --test "tests/*.test.js"` |
| `about.js` 的 `row()` 对空值输出 `—` | 未填写的字段在页面上排成一列破折号 | 空值不占一行 |
| 内容文件损坏时静默回退到默认内容 | 截断 / 非法 JSON / 0 字节三种形态都表现为「服务正常启动 + 内容变回种子 + 备份 0 份 + 无任何告警」，运营真实内容不可回溯 | `load()` 区分「文件不存在」与「文件读不出来」：后者先把原文件逐字节另存为 `content.corrupt-<时间戳>.json`，落 `RECOVERY-NEEDED.txt`，打醒目告警，并把状态标记为 `degraded` 由 `/api/healthz` 与后台接口对外暴露 |
| `content.json` 字段类型错误导致启动即崩溃 | `products` 写成字符串时 `normalize` 抛 `HttpError`，`start()` 未捕获，退出码 1；配合 `Restart=always` 会变成每 3 秒一次的重启循环 | `start()` 包 try/catch，输出人能看懂的原因与处理办法后 `exit(1)`；systemd 补 `StartLimitIntervalSec=60` / `StartLimitBurst=5` 熔断 |
| 顶层是数组 `[]` 也能启动成空站 | `typeof [] === 'object'` 成立，所有字段走默认空值，首页变空壳且无告警 | 新增 `isContentShape()` 顶层形态断言，不符合即走上面的损坏分支 |
| 改口令 / 登出后旧 cookie 仍然有效 | 无状态签名无法吊销，改密后旧 cookie 到 8h TTL 都还能进后台 | `auth.json` 增加 `epoch` 世代号并写进签名；改口令与登出各 +1，`unsign` 比对不上直接作废 |
| CSRF 只做 cookie/header 双提交比较 | 任意成对的 `kb_csrf` 值都能通过，防护完全依赖 `SameSite=Strict` | csrf 令牌改为写进会话签名，校验以签名里的值为准；自造 cookie 无效 |
| 操作日志由客户端写入 | PUT 里的 `log` 原样落库，可以伪造，也可以清空，不能当审计凭证 | 服务端在 `persist()` 里自己生成记录（含前后差异摘要）并从上一版继承历史；客户端提交的 `log` 一律丢弃，后台去掉「清空日志」按钮 |
| 健康检查只看进程活着 | 数据目录只读时 `/api/healthz` 仍 200，编排层以为实例健康而保存全失败 | 健康检查增加 `W_OK` 探测与 `degraded` 字段，不可写直接 503 |
| 崩溃或 rename 失败残留 `.tmp` | 强杀 6 次后残留 2–3 个临时文件，长期崩溃循环会堆积 | 启动时清理 10 秒前的 `.content.json.*.tmp` |
| `install.sh` 用 `cp -r` 覆盖不删旧文件 | 删除或改名的前端文件会留在 `/opt` 被静态服务继续提供 | 同步前先 `rm -rf` 代码目录 |
| 没有 `.dockerignore` | 构建上下文把 `data/`（含 `secret.key`、备份）一起传给 daemon | 新增 `.dockerignore` |

---

## 6. 明确没做 / 没验的部分

诚实列出来，避免被误当成已验证：

- **没有做真机测试**。移动端只在 Chrome 里用 390×844 的设备模拟验证过，没有 iOS Safari / Android 实机走查。
- **没有做无障碍审计工具扫描**。焦点陷阱、`aria-*`、对比度是手工实现与肉眼核对，没有跑 axe / Lighthouse。
- **没有做长稳压测**。并发与吞吐做过短时探针（见第 7 节），但没有连续跑几小时看内存与文件句柄趋势。
- **没有做多实例验证**。会话与限流都是单进程语义，多实例部署需要在 Nginx 层补限流。
- **没有邮件通知**。询盘只落库到 `inquiries.json`，后台轮询查看；接邮件需要另加 SMTP 或第三方服务。
- **字体依赖 Google Fonts CDN**。境内网络下会降级到系统字体，未做本地托管。
- **图片仍是生成的 SVG 占位图**。需要运营在后台逐个上传真实素材。

---

## 7. 对抗性验证（真实进程探针）

除单元/接口测试外，另用一组独立探针脚本在真实子进程上做破坏性验证（脚本在交付目录外，不随项目发布）：独立 `DATA_DIR`、独立端口、真实 `node server/index.js`。

| 分组 | 探针 | 结果 |
|---|---|---|
| 数据损坏 | 截断 / 非法 JSON / 空文件 / 顶层数组 / 字段类型错 / 正常文件不误判 | 6 项通过 |
| 崩溃恢复 | 写入中途 `SIGKILL` ×6、启动清理残留 `.tmp`、强杀后可读回 | 3 项通过 |
| 并发 | 同 rev 双写、20 并发读改写、50 并发询价、读写交错 | 4 项通过：冲突恰好 1 个、`rev` 精确等于「初始+成功数」、50 条全落库且 id 唯一、0 次半截 JSON |
| 会话 | 篡改签名 / 改 payload / 过期 / 改密后重放 / CSRF 绑定 / 登出后重放 | 8 项通过 |
| 审计 | 客户端伪造 `log`、提交空 `log` 清历史 | 2 项通过 |
| 容量与性能 | 400 产品（647 KB）可存、保存 18ms、读取 2ms、静态 647 req/s | 4 项通过 |
| 运维 | 健康检查、端口占用报错、`SIGTERM` 时在途写请求 | 3 项通过：在途 PUT 返回 200 并落盘 |
| 已知限制 | 水平扩展 | 单实例语义（进程内限流与缓存），不做多副本 |

合计 32 项，31 项通过，1 项为已记录的设计约束。
