/* ==========================================================================
   后台控制模块（数据经服务端接口持久化）
   面板：概览 / 产品管理 / 检测报告 / 站点内容 / 方向与剂型 / 咨询记录 / 数据管理
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.KBStore;
  var UI = global.KBUI;
  var esc = UI.esc;
  var scrollToEl = UI.scrollToEl;

  var current = 'overview';
  var dirty = false;

  var filters = {
    products: { q: '', status: 'all', category: 'all' },
    reports: { q: '', product: 'all', type: 'all' },
    inquiries: { q: '', status: 'all' }
  };
  var selection = { products: {}, reports: {}, inquiries: {} };

  /* ======================================================================
     通用工具
     ====================================================================== */
  function field(name, label, type, value, required, opts) {
    opts = opts || {};
    var id = 'e-' + name;
    var cls = 'field' + (opts.full ? ' field--full' : '');
    var input;
    if (type === 'textarea') {
      input = '<textarea id="' + id + '" name="' + name + '"' +
        (opts.rows ? ' style="min-height:' + opts.rows + 'px"' : '') +
        (required ? ' required' : '') + '>' + esc(value) + '</textarea>';
    } else {
      input = '<input id="' + id + '" name="' + name + '" type="' + type + '" value="' + esc(value == null ? '' : value) + '"' +
        (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') +
        (required ? ' required' : '') + '>';
    }
    return '<div class="' + cls + '"><label for="' + id + '">' + esc(label) + '</label>' + input +
      (opts.hint ? '<span class="field__hint">' + opts.hint + '</span>' : '') +
      '<span class="field__err" role="alert"></span></div>';
  }

  function splitList(str) {
    return String(str || '').split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /* 规格列表：让「10mg / 20mg」整体不换行，避免斜杠落在行尾 */
  function specsText(specs) {
    var list = (specs || []).filter(Boolean);
    if (!list.length) return '—';
    return esc(list.join(' / ')).replace(/ \/ /g, '&nbsp;/&nbsp;');
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function toCSV(rows) {
    return '\ufeff' + rows.map(function (r) {
      return r.map(function (cell) {
        var s = String(cell == null ? '' : cell).replace(/"/g, '""');
        return /[",\r\n]/.test(s) ? '"' + s + '"' : s;
      }).join(',');
    }).join('\r\n');
  }

  /* 读取本地图片：缩放到最长边 1200px 并转 JPEG，再上传到服务端换取 URL */
  function readImageFile(file, cb) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { UI.toast('请选择图片文件', 'err'); return; }
    if (file.size > 8 * 1024 * 1024) { UI.toast('图片超过 8MB，请先压缩后再上传', 'err'); return; }
    var reader = new FileReader();
    reader.onerror = function () { UI.toast('图片读取失败', 'err'); };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () { UI.toast('图片解析失败', 'err'); };
      img.onload = function () {
        var max = 1200;
        var w = img.width;
        var h = img.height;
        if (w > max || h > max) {
          var r = Math.min(max / w, max / h);
          w = Math.round(w * r);
          h = Math.round(h * r);
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        cb(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function imageFieldHtml(name, label, value) {
    return '<div class="field field--full"><label for="e-' + name + '">' + esc(label) + '</label>' +
      '<div class="img-field">' +
      '<div class="img-field__preview" data-img-preview="' + name + '"></div>' +
      '<div>' +
      '<input id="e-' + name + '" name="' + name + '" type="text" value="' + esc(value) + '" placeholder="https://… 或相对路径；留空使用内置占位图">' +
      '<div class="img-field__actions">' +
      '<label class="mini-btn" style="display:inline-flex;align-items:center;cursor:pointer">上传本地图片' +
      '<input type="file" accept="image/*" hidden data-img-upload="' + name + '"></label>' +
      '<button class="mini-btn" type="button" data-img-clear="' + name + '">清除</button>' +
      '</div>' +
      '<span class="field__hint">图片会先缩放到最长边 1200px 再上传到服务端，存放于 <code class="mono">/uploads/</code>。建议直接填入图床地址以减轻服务器磁盘压力。</span>' +
      '</div></div></div>';
  }

  function bindImageField(root, name) {
    var input = root.querySelector('#e-' + name);
    var preview = root.querySelector('[data-img-preview="' + name + '"]');
    var upload = root.querySelector('[data-img-upload="' + name + '"]');
    var clear = root.querySelector('[data-img-clear="' + name + '"]');
    if (!input || !preview) return;

    function paint() {
      var v = input.value.trim();
      if (v) {
        preview.style.backgroundImage = 'url(' + JSON.stringify(v) + ')';
        preview.textContent = '';
      } else {
        preview.style.backgroundImage = '';
        preview.textContent = '占位图';
      }
    }
    input.addEventListener('input', function () { paint(); markDirty(); });
    if (upload) {
      upload.addEventListener('change', function () {
        var file = upload.files && upload.files[0];
        if (!file) return;
        readImageFile(file, function (dataUrl) {
          UI.toast('图片上传中…');
          Store.uploadImage(dataUrl).then(function (url) {
            input.value = url;
            paint();
            markDirty();
            UI.toast('图片已上传');
          }).catch(function (err) {
            UI.toast('上传失败：' + ((err && err.message) || '未知错误'), 'err');
          });
        });
        upload.value = '';
      });
    }
    if (clear) {
      clear.addEventListener('click', function () { input.value = ''; paint(); markDirty(); });
    }
    paint();
  }

  /* ---------- 未保存修改 ---------- */
  function markDirty() {
    dirty = true;
    var el = document.querySelector('[data-save-state]');
    if (el) {
      el.textContent = '有未保存的修改';
      el.classList.add('is-dirty');
    }
  }

  function clearDirty() {
    dirty = false;
    var el = document.querySelector('[data-save-state]');
    if (el) {
      el.textContent = '所有修改已保存';
      el.classList.remove('is-dirty');
    }
  }

  function guardDirty() {
    if (!dirty) return true;
    if (!global.confirm('当前面板有未保存的修改，确定放弃这些修改吗？')) return false;
    clearDirty();
    return true;
  }

  /* ---------- 结构化行编辑器（FAQ / 评价 / 统计项） ---------- */
  function bindRowEditor(container, addBtn, factory) {
    function renumber() {
      UI.$$('[data-row]', container).forEach(function (row, i) {
        var n = row.querySelector('[data-row-n]');
        if (n) n.textContent = String(i + 1);
      });
    }
    container.addEventListener('click', function (e) {
      var row = e.target.closest('[data-row]');
      if (!row) return;
      if (e.target.closest('[data-row-del]')) {
        row.remove();
        renumber();
        markDirty();
        return;
      }
      if (e.target.closest('[data-row-up]')) {
        var prev = row.previousElementSibling;
        if (prev) { container.insertBefore(row, prev); renumber(); markDirty(); }
        return;
      }
      if (e.target.closest('[data-row-down]')) {
        var next = row.nextElementSibling;
        if (next) { container.insertBefore(next, row); renumber(); markDirty(); }
      }
    });
    container.addEventListener('input', function () { markDirty(); });
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        var tmp = document.createElement('div');
        tmp.innerHTML = factory(UI.$$('[data-row]', container).length);
        var row = tmp.firstElementChild;
        container.appendChild(row);
        renumber();
        markDirty();
        var first = row.querySelector('input, textarea, select');
        if (first) first.focus();
      });
    }
    renumber();
  }

  function collectRows(container, fields) {
    return UI.$$('[data-row]', container).map(function (row) {
      var out = {};
      fields.forEach(function (f) {
        var el = row.querySelector('[data-f="' + f + '"]');
        if (!el) { out[f] = ''; return; }
        out[f] = el.type === 'checkbox' ? el.checked : el.value.trim();
      });
      return out;
    });
  }

  /* ---------- 选择与批量操作 ---------- */
  function pruneSelection(kind, validIds) {
    var set = {};
    validIds.forEach(function (id) { set[id] = true; });
    Object.keys(selection[kind]).forEach(function (id) {
      if (!set[id]) delete selection[kind][id];
    });
  }

  function selectedIds(kind) {
    return Object.keys(selection[kind]).filter(function (id) { return selection[kind][id]; });
  }

  function bindSelection(kind, host, validIds) {
    var boxes = UI.$$('[data-check="' + kind + '"]', host);
    var all = host.querySelector('[data-check-all="' + kind + '"]');
    var bar = host.querySelector('[data-bulk="' + kind + '"]');
    var countEl = host.querySelector('[data-bulk-count="' + kind + '"]');

    function sync() {
      var ids = selectedIds(kind);
      boxes.forEach(function (b) { b.checked = !!selection[kind][b.getAttribute('data-id')]; });
      if (all) {
        all.checked = boxes.length > 0 && ids.length === boxes.length;
        all.indeterminate = ids.length > 0 && ids.length < boxes.length;
      }
      if (bar) bar.hidden = ids.length === 0;
      if (countEl) countEl.textContent = String(ids.length);
    }

    boxes.forEach(function (b) {
      b.addEventListener('change', function () {
        var id = b.getAttribute('data-id');
        if (b.checked) selection[kind][id] = true;
        else delete selection[kind][id];
        sync();
      });
    });

    if (all) {
      all.addEventListener('change', function () {
        boxes.forEach(function (b) {
          var id = b.getAttribute('data-id');
          if (all.checked) selection[kind][id] = true;
          else delete selection[kind][id];
        });
        sync();
      });
    }

    pruneSelection(kind, validIds);
    sync();
    return sync;
  }

  /* ======================================================================
     登录门禁（服务端校验，会话 8 小时）
     ====================================================================== */
  function renderLogin(notice) {
    var host = document.querySelector('[data-admin-root]');
    host.innerHTML =
      '<div class="container"><div class="login-card">' +
      '<h1>后台控制</h1>' +
      '<p>请输入管理员口令。会话在 8 小时后自动失效；连续输错会触发限流保护。</p>' +
      (notice ? '<div class="callout" style="margin-bottom:18px"><div>' + esc(notice) + '</div></div>' : '') +
      '<form data-login-form novalidate>' +
      '<div class="field"><label for="adm-code">访问口令</label>' +
      '<input id="adm-code" type="password" placeholder="请输入管理员口令" autocomplete="current-password" required>' +
      '<span class="field__err" role="alert"></span></div>' +
      '<button class="btn btn--dark btn--block btn--lg" type="submit" style="margin-top:16px">进入后台</button>' +
      '</form>' +
      '<p class="form-note">首次部署的口令由服务端生成：见服务器启动日志，或 <code class="mono">data/initial-password.txt</code>。登录后请在「数据管理 → 访问口令」中修改。</p>' +
      '</div></div>';

    var form = host.querySelector('[data-login-form]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = host.querySelector('#adm-code');
      var field = input.closest('.field');
      var err = field.querySelector('.field__err');
      var btn = form.querySelector('button[type="submit"]');
      var value = input.value;
      if (!value) {
        err.textContent = '请输入口令';
        input.focus();
        return;
      }
      btn.disabled = true;
      btn.textContent = '验证中…';
      err.textContent = '';
      Store.login(value).then(function () {
        UI.toast('已进入后台');
        return Store.reload();
      }).then(function () {
        renderApp();
      }).catch(function (error) {
        err.textContent = (error && error.message) || '登录失败';
        input.setAttribute('aria-invalid', 'true');
        input.value = '';
        input.focus();
      }).then(function () {
        btn.disabled = false;
        btn.textContent = '进入后台';
      });
    });
  }

  /* ======================================================================
     同步状态条：保存失败必须让人看见，不能静默
     ====================================================================== */
  function mountSyncBanner() {
    var bar = document.createElement('div');
    bar.className = 'sync-bar';
    bar.setAttribute('role', 'status');
    bar.setAttribute('aria-live', 'polite');
    bar.hidden = true;
    document.body.appendChild(bar);

    Store.onSync(function (state) {
      if (state.error) {
        bar.hidden = false;
        bar.classList.add('is-error');
        bar.innerHTML =
          '<b>保存失败</b><span>' + esc(state.error.message || '网络异常') + '</span>' +
          '<button class="mini-btn" type="button" data-sync-retry>重试</button>';
        var retry = bar.querySelector('[data-sync-retry]');
        if (retry) {
          retry.addEventListener('click', function () {
            bar.hidden = true;
            Store.flush();
          });
        }
        return;
      }
      bar.classList.remove('is-error');
      if (state.pending) {
        bar.hidden = false;
        bar.innerHTML = '<b>保存中…</b><span>正在同步到服务端</span>';
      } else {
        bar.hidden = true;
        bar.innerHTML = '';
      }
    });
  }

  /* ======================================================================
     主框架
     ====================================================================== */
  function navItems() {
    var inq = Store.getInquiries();
    return [
      { id: 'overview', t: '概览' },
      { id: 'products', t: '产品管理', count: Store.getState().products.length },
      { id: 'reports', t: '检测报告', count: Store.getState().reports.length },
      { id: 'site', t: '站点内容' },
      { id: 'taxonomy', t: '方向与剂型' },
      { id: 'inquiries', t: '咨询记录', count: inq.filter(function (i) { return i.status !== 'done'; }).length },
      { sep: true },
      { id: 'data', t: '数据管理' }
    ];
  }

  function renderApp() {
    var host = document.querySelector('[data-admin-root]');
    var nav = navItems();

    host.innerHTML =
      '<div class="container">' +
      '<div class="admin">' +
      '<nav class="admin__nav" aria-label="后台导航">' +
      '<h2>后台控制</h2>' +
      nav.map(function (n) {
        if (n.sep) return '<div class="sep"></div>';
        return '<button type="button" data-panel-btn="' + n.id + '"' + (n.id === current ? ' aria-current="true"' : '') + '>' +
          esc(n.t) + (n.count ? '<span class="nav-count">' + n.count + '</span>' : '') + '</button>';
      }).join('') +
      '<div class="sep"></div>' +
      '<button type="button" data-logout>退出后台</button>' +
      '</nav>' +
      '<div data-panel-host></div>' +
      '</div></div>';

    UI.$$('[data-panel-btn]', host).forEach(function (b) {
      b.addEventListener('click', function () { go(b.getAttribute('data-panel-btn')); });
    });

    host.querySelector('[data-logout]').addEventListener('click', function () {
      if (!guardDirty()) return;
      Store.flush().then(function () { return Store.logout(); }).then(function () {
        renderLogin('已退出登录。');
      });
    });

    renderPanel();
  }

  function go(id) {
    if (id === current) return;
    if (!guardDirty()) return;
    current = id;
    UI.$$('[data-panel-btn]').forEach(function (x) {
      if (x.getAttribute('data-panel-btn') === current) x.setAttribute('aria-current', 'true');
      else x.removeAttribute('aria-current');
    });
    renderPanel();
  }

  function renderPanel() {
    var host = document.querySelector('[data-panel-host]');
    if (!host) return;
    var map = {
      overview: renderOverview,
      products: renderProducts,
      reports: renderReports,
      site: renderSite,
      taxonomy: renderTaxonomy,
      inquiries: renderInquiries,
      data: renderData
    };
    clearDirty();
    host.innerHTML = '';
    (map[current] || renderOverview)(host);
    global.scrollTo({ top: 0, behavior: 'auto' });
  }

  function panelHead(title, desc, actionsHtml) {
    return '<div class="panel-head"><div><h1>' + esc(title) + '</h1><p>' + esc(desc) + '</p></div>' +
      '<div class="panel-actions">' + (actionsHtml || '') + '</div></div>';
  }

  /* ======================================================================
     概览
     ====================================================================== */
  function renderOverview(host) {
    var all = Store.getState().products;
    var published = all.filter(function (p) { return p.status !== 'draft'; }).length;
    var reports = Store.getReports();
    var inq = Store.getInquiries();
    var newInq = inq.filter(function (i) { return i.status !== 'done'; }).length;

    host.innerHTML =
      panelHead('概览', '站点内容与数据的整体状态。所有修改保存到服务端，前台刷新即可看到。') +
      '<div class="kpi-grid">' +
      kpi('产品条目', all.length, '含草稿 ' + (all.length - published) + ' 条') +
      kpi('已发布', published, '前台可见') +
      kpi('检测报告', reports.length, '按批次关联产品') +
      kpi('咨询记录', inq.length, '未处理 ' + newInq + ' 条') +
      '</div>' +
      '<div class="card" style="margin-bottom:20px">' +
      '<h3>数据体检</h3>' +
      '<div class="health-list">' + healthItems().join('') + '</div>' +
      '</div>' +
      '<div class="card" style="margin-bottom:20px">' +
      '<h3>常用操作</h3>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">' +
      '<button class="btn btn--dark" type="button" data-go="products">管理产品</button>' +
      '<button class="btn btn--ghost" type="button" data-go="reports">管理检测报告</button>' +
      '<button class="btn btn--ghost" type="button" data-go="site">编辑站点文案</button>' +
      '<button class="btn btn--ghost" type="button" data-go="inquiries">查看咨询记录</button>' +
      '<a class="btn btn--line" href="index.html" target="_blank" rel="noopener">打开前台首页 ↗</a>' +
      '</div>' +
      '<p class="form-note">提示：产品与报告的「图片」字段可直接上传本地图片，也可填入图片地址；留空则使用内置 SVG 占位图。</p>' +
      '</div>' +
      '<div class="card">' +
      '<div class="editor-head"><h3>最近操作</h3>' +
      '<button class="mini-btn" type="button" data-go="data">查看全部</button></div>' +
      logHtml(8) +
      '</div>';

    UI.$$('[data-go]', host).forEach(function (b) {
      b.addEventListener('click', function () { go(b.getAttribute('data-go')); });
    });
  }

  function kpi(k, v, s) {
    return '<div class="kpi"><p class="kpi__k">' + esc(k) + '</p><p class="kpi__v">' + esc(v) + '</p><p class="kpi__s">' + esc(s) + '</p></div>';
  }

  function healthItems() {
    var st = Store.getState();
    var catIds = {};
    st.categories.forEach(function (c) { catIds[c.id] = true; });
    var prodIds = {};
    st.products.forEach(function (p) { prodIds[p.id] = true; });

    var noCategory = st.products.filter(function (p) { return !catIds[p.category]; });
    var noFormat = st.products.filter(function (p) { return !(p.formats || []).length; });
    var noReport = st.products.filter(function (p) { return !Store.getReports(p.id).length; });
    var orphanReports = st.reports.filter(function (r) { return !prodIds[r.productId]; });

    var seen = {};
    var dupReports = [];
    st.reports.forEach(function (r) {
      if (seen[r.id]) dupReports.push(r.id);
      seen[r.id] = true;
    });

    var items = [];
    function add(level, text) {
      items.push('<div class="health-item' + (level ? ' is-' + level : '') + '"><span class="health-item__dot"></span><span>' + text + '</span></div>');
    }

    if (noCategory.length) add('err', '<b>' + noCategory.length + '</b> 个产品的研究方向已不存在：' + esc(noCategory.map(function (p) { return p.name; }).join('、')) + '。请在「方向与剂型」中补回或重新指定。');
    if (noFormat.length) add('warn', '<b>' + noFormat.length + '</b> 个产品未勾选任何剂型：' + esc(noFormat.map(function (p) { return p.name; }).join('、')) + '。前台筛选时这些条目不会出现在任何剂型下。');
    if (noReport.length) add('warn', '<b>' + noReport.length + '</b> 个产品没有已公开的检测报告：' + esc(noReport.slice(0, 6).map(function (p) { return p.name; }).join('、')) + (noReport.length > 6 ? ' 等' : '') + '。报告是本站的核心承诺，上线前应尽量补齐。');
    if (orphanReports.length) add('err', '<b>' + orphanReports.length + '</b> 份报告关联的产品已不存在：' + esc(orphanReports.map(function (r) { return r.id; }).join('、')) + '。');
    if (dupReports.length) add('err', '存在重复的报告编号：' + esc(dupReports.join('、')) + '。');

    var pendingReports = st.reports.filter(function (r) { return r.status === 'pending'; });
    if (pendingReports.length) add('warn', '有 <b>' + pendingReports.length + '</b> 份报告处于「待补录」状态，前台不显示。');

    var thinReports = st.reports.filter(function (r) { return r.status !== 'pending' && (!r.result || !r.lab); });
    if (thinReports.length) add('warn', '<b>' + thinReports.length + '</b> 份报告缺少「结果」或「检测机构」，对外公示时信息不完整。');

    var site = Store.getSite();
    var contact = Store.getContact();
    if (site.contentNoticeOn) {
      add('warn', '站点顶部仍显示「内容提示」横幅（可在「站点内容 → 品牌与首屏」关闭）。确认内容已全部替换为真实信息后再关闭。');
    }
    var placeholderFields = [];
    if (!contact.email || /example/i.test(contact.email)) placeholderFields.push('邮箱');
    if (!contact.phone || /0{3}/.test(contact.phone)) placeholderFields.push('电话');
    if (!contact.address || /placeholder|example/i.test(contact.address)) placeholderFields.push('地址');
    if (!site.legalName || /placeholder/i.test(site.legalName)) placeholderFields.push('主体名称');
    if (!Store.getCompany().licenseNote) placeholderFields.push('资质说明');
    if (placeholderFields.length) {
      add('err', '以下对外信息仍是占位内容：<b>' + esc(placeholderFields.join('、')) + '</b>。上线前必须替换为真实信息。');
    }

    var drafts = st.products.filter(function (p) { return p.status === 'draft'; }).length;
    if (drafts) add('', '有 <b>' + drafts + '</b> 条草稿未发布，前台不会显示。');
    if (!items.length) add('', '未发现数据问题。');
    return items;
  }

  function logHtml(limit) {
    var list = Store.getLog();
    if (!list.length) return '<p class="form-note" style="margin-top:12px">暂无操作记录。</p>';
    if (limit) list = list.slice(0, limit);
    return '<div class="log-list">' + list.map(function (l) {
      return '<div class="log-item">' +
        '<span class="log-item__t">' + esc(UI.formatDate(l.at)) + ' ' + esc(String(l.at).slice(11, 16)) + '</span>' +
        '<span class="log-item__a">' + esc(l.action) + '</span>' +
        '<span class="log-item__d">' + esc(l.detail) + '</span></div>';
    }).join('') + '</div>';
  }

  /* ======================================================================
     产品管理
     ====================================================================== */
  function renderProducts(host) {
    var f = filters.products;
    var cats = Store.getCategories();

    host.innerHTML =
      panelHead('产品管理', '新增、编辑、上下架、复制与排序。删除产品会同时移除其关联报告。',
        '<button class="btn btn--dark" type="button" data-new-product>新增产品</button>') +
      '<div data-editor></div>' +
      '<div class="admin-toolbar">' +
      '<label class="toolbar__search">' + UI.ICON.search +
      '<input type="search" data-f-q placeholder="搜索名称、批次号、CAS…" value="' + esc(f.q) + '" aria-label="搜索产品"></label>' +
      '<select class="select" data-f-status aria-label="状态筛选">' +
      '<option value="all">全部状态</option><option value="published">已发布</option><option value="draft">草稿</option></select>' +
      '<select class="select" data-f-cat aria-label="方向筛选"><option value="all">全部方向</option>' +
      cats.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join('') +
      '</select>' +
      '<span class="admin-toolbar__count" data-count></span>' +
      '</div>' +
      '<div data-bulk-host></div>' +
      '<div data-results></div>';

    host.querySelector('[data-f-status]').value = f.status;
    host.querySelector('[data-f-cat]').value = f.category;

    host.querySelector('[data-f-q]').addEventListener('input', UI.debounce(function (e) {
      f.q = e.target.value.trim();
      paintProducts(host);
    }, 220));
    host.querySelector('[data-f-status]').addEventListener('change', function (e) { f.status = e.target.value; paintProducts(host); });
    host.querySelector('[data-f-cat]').addEventListener('change', function (e) { f.category = e.target.value; paintProducts(host); });

    var slot = host.querySelector('[data-editor]');
    host.querySelector('[data-new-product]').addEventListener('click', function () { openProductEditor(slot, null); });

    paintProducts(host);
  }

  function paintProducts(host) {
    var f = filters.products;
    var list = Store.getProducts({ includeDraft: true, q: f.q, status: f.status, category: f.category });
    var results = host.querySelector('[data-results]');
    var bulkHost = host.querySelector('[data-bulk-host]');
    var count = host.querySelector('[data-count]');
    if (count) count.textContent = list.length + ' 项';

    bulkHost.innerHTML =
      '<div class="bulk-bar" data-bulk="products" hidden>' +
      '已选 <b data-bulk-count="products">0</b> 项' +
      '<div class="bulk-actions">' +
      '<button class="mini-btn" type="button" data-bulk-do="publish">发布</button>' +
      '<button class="mini-btn" type="button" data-bulk-do="draft">下架</button>' +
      '<button class="mini-btn mini-btn--danger" type="button" data-bulk-do="delete">删除</button>' +
      '</div></div>';

    results.innerHTML = list.length
      ? '<div class="table-wrap"><table class="table">' +
        '<thead><tr><th class="col-check"><input type="checkbox" data-check-all="products" aria-label="全选"></th>' +
        '<th>排序</th><th>产品</th><th class="col-nowrap">方向</th><th>规格</th><th class="col-nowrap">状态</th><th class="col-actions">操作</th></tr></thead><tbody>' +
        list.map(function (p) {
          var pub = p.status !== 'draft';
          return '<tr>' +
            '<td class="col-check"><input type="checkbox" data-check="products" data-id="' + esc(p.id) + '" aria-label="选择 ' + esc(p.name) + '"></td>' +
            '<td class="num">' + esc(p.rank || '—') + '</td>' +
            '<td><a class="cell-name link-gold" href="product.html?id=' + esc(p.id) + '" target="_blank" rel="noopener">' + esc(p.name) + '</a>' +
            '<span class="cell-sub">' + esc(p.batch || '无批次号') + (p.subtitle ? ' · ' + esc(p.subtitle) : '') + '</span></td>' +
            '<td class="col-nowrap">' + esc(Store.getCategory(p.category).name) + '</td>' +
            '<td style="max-width:190px">' + specsText(p.specs) + '</td>' +
            '<td class="col-nowrap"><span class="status-dot ' + (pub ? 'is-on' : '') + '">' + (pub ? '已发布' : '草稿') + '</span></td>' +
            '<td class="col-actions"><div class="row-actions">' +
            '<button class="mini-btn" type="button" data-edit-product="' + esc(p.id) + '">编辑</button>' +
            '<button class="mini-btn" type="button" data-toggle-product="' + esc(p.id) + '">' + (pub ? '下架' : '发布') + '</button>' +
            '<button class="mini-btn mini-btn--danger" type="button" data-del-product="' + esc(p.id) + '">删除</button>' +
            '</div></td></tr>';
        }).join('') +
        '</tbody></table></div>'
      : '<div class="empty-state"><h3>没有匹配的产品</h3><p>请调整筛选条件，或点击右上角新增产品。</p></div>';

    var slot = host.querySelector('[data-editor]');

    UI.$$('[data-edit-product]', results).forEach(function (b) {
      b.addEventListener('click', function () { openProductEditor(slot, Store.getProduct(b.getAttribute('data-edit-product'))); });
    });

    UI.$$('[data-toggle-product]', results).forEach(function (b) {
      b.addEventListener('click', function () {
        var p = Store.getProduct(b.getAttribute('data-toggle-product'));
        if (!p) return;
        p.status = p.status === 'draft' ? 'published' : 'draft';
        Store.saveProduct(p);
        UI.toast(p.status === 'draft' ? '已下架为草稿' : '已发布');
        renderPanel();
      });
    });

    UI.$$('[data-del-product]', results).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del-product');
        var p = Store.getProduct(id);
        if (!p) return;
        var n = Store.getReports(id).length;
        if (!global.confirm('确认删除「' + p.name + '」？' + (n ? '其关联的 ' + n + ' 份检测报告也会一并移除。' : ''))) return;
        Store.deleteProduct(id);
        UI.toast('已删除');
        renderPanel();
      });
    });

    bindSelection('products', host, list.map(function (p) { return p.id; }));

    UI.$$('[data-bulk-do]', bulkHost).forEach(function (b) {
      b.addEventListener('click', function () {
        var ids = selectedIds('products');
        if (!ids.length) return;
        var act = b.getAttribute('data-bulk-do');
        if (act === 'delete') {
          if (!global.confirm('确认删除选中的 ' + ids.length + ' 个产品？关联的检测报告也会一并移除。')) return;
          Store.bulkDeleteProducts(ids);
          UI.toast('已删除 ' + ids.length + ' 项');
        } else {
          Store.bulkUpdateProducts(ids, { status: act === 'publish' ? 'published' : 'draft' });
          UI.toast(act === 'publish' ? '已发布 ' + ids.length + ' 项' : '已下架 ' + ids.length + ' 项');
        }
        selection.products = {};
        renderPanel();
      });
    });
  }

  function openProductEditor(slot, product) {
    var isNew = !product;
    var p = product || {
      id: '', name: '', subtitle: '', category: Store.getCategories()[0] ? Store.getCategories()[0].id : '',
      formats: [], specs: [], purity: '≥98%（HPLC）', batch: '', cas: '', mw: '', sequence: '',
      appearance: '', badge: '', featured: false, rank: Store.getState().products.length + 1,
      addedAt: new Date().toISOString().slice(0, 7), status: 'published',
      summary: '', description: [], researchFocus: [], storage: '', image: ''
    };

    var cats = Store.getCategories().map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === p.category ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('');

    var fmtChecks = Store.getFormats().map(function (f) {
      var checked = (p.formats || []).indexOf(f.id) !== -1 ? ' checked' : '';
      return '<label class="check-item"><input type="checkbox" name="formats" value="' + esc(f.id) + '"' + checked + '>' + esc(f.name) + '</label>';
    }).join('');

    slot.innerHTML =
      '<form class="editor-card" data-product-form novalidate>' +
      '<div class="card" style="margin-bottom:16px">' +
      '<div class="editor-head"><h3>' + (isNew ? '新增产品' : '编辑产品：' + esc(p.name)) + '</h3>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      (isNew ? '' : '<button class="mini-btn" type="button" data-dup>复制为新条目</button>') +
      '<button class="mini-btn" type="button" data-cancel>取消</button></div></div>' +
      '<div class="admin-form">' +
      field('name', '产品名称 *', 'text', p.name, true) +
      field('subtitle', '副标题', 'text', p.subtitle) +
      '<div class="field"><label for="e-category">研究方向</label><select id="e-category" name="category">' + cats + '</select></div>' +
      '<div class="field"><label for="e-status">状态</label><select id="e-status" name="status">' +
      '<option value="published"' + (p.status !== 'draft' ? ' selected' : '') + '>已发布</option>' +
      '<option value="draft"' + (p.status === 'draft' ? ' selected' : '') + '>草稿</option></select></div>' +
      field('badge', '角标文字', 'text', p.badge, false, { placeholder: '如：常被检索' }) +
      field('rank', '排序（数字越小越靠前）', 'number', p.rank) +
      '<div class="field"><label for="e-featured">首页重点条目</label><select id="e-featured" name="featured">' +
      '<option value="0"' + (!p.featured ? ' selected' : '') + '>否</option>' +
      '<option value="1"' + (p.featured ? ' selected' : '') + '>是</option></select></div>' +
      field('addedAt', '收录时间（YYYY-MM）', 'text', p.addedAt, false, { placeholder: '2026-12' }) +
      '</div></div>' +

      '<div class="card" style="margin-bottom:16px"><h3 style="margin-bottom:16px">规格与参数</h3><div class="admin-form">' +
      field('specs', '规格（逗号分隔）', 'text', (p.specs || []).join(', '), false, { placeholder: '10mg, 20mg' }) +
      field('purity', '纯度参考', 'text', p.purity) +
      '<div class="field field--full"><label>剂型（至少勾选一项）</label><div class="check-row">' + fmtChecks + '</div>' +
      '<span class="field__err" role="alert" data-fmt-err></span></div>' +
      field('batch', '批次号', 'text', p.batch) +
      field('cas', 'CAS', 'text', p.cas) +
      field('mw', '分子量', 'text', p.mw) +
      field('sequence', '序列 / 组成', 'text', p.sequence) +
      field('appearance', '外观', 'text', p.appearance) +
      field('storage', '储存条件', 'text', p.storage) +
      '</div></div>' +

      '<div class="card" style="margin-bottom:16px"><h3 style="margin-bottom:16px">文案</h3><div class="admin-form">' +
      field('summary', '摘要 *', 'textarea', p.summary, true, { full: true, rows: 90 }) +
      field('description', '详细描述（每行一段）', 'textarea', (p.description || []).join('\n'), false, { full: true, rows: 140 }) +
      field('researchFocus', '研究方向标签（逗号分隔）', 'text', (p.researchFocus || []).join(', '), false, { full: true }) +
      '</div></div>' +

      '<div class="card"><h3 style="margin-bottom:16px">图片</h3><div class="admin-form">' +
      imageFieldHtml('image', '产品主图', p.image) +
      '</div></div>' +

      '<div class="sticky-save">' +
      '<span class="sticky-save__state" data-save-state>所有修改已保存</span>' +
      '<button class="btn btn--ghost" type="button" data-cancel>取消</button>' +
      '<button class="btn btn--dark" type="submit">保存产品</button>' +
      '</div></form>';

    clearDirty();
    scrollToEl(slot, 'start');
    bindImageField(slot, 'image');

    UI.$$('[data-cancel]', slot).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!guardDirty()) return;
        slot.innerHTML = '';
      });
    });

    var dupBtn = slot.querySelector('[data-dup]');
    if (dupBtn) {
      dupBtn.addEventListener('click', function () {
        if (!guardDirty()) return;
        var copy = Store.duplicateProduct(p.id);
        if (!copy) return;
        UI.toast('已复制为草稿：' + copy.name);
        renderPanel();
      });
    }

    slot.addEventListener('input', markDirty);
    slot.addEventListener('change', markDirty);

    slot.querySelector('[data-product-form]').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (!f.elements.name.value.trim() || !f.elements.summary.value.trim()) {
        UI.toast('产品名称与摘要为必填项', 'err');
        return;
      }
      var formats = Array.prototype.slice.call(f.querySelectorAll('input[name="formats"]:checked')).map(function (c) { return c.value; });
      var fmtErr = f.querySelector('[data-fmt-err]');
      if (!formats.length) {
        if (fmtErr) fmtErr.textContent = '请至少勾选一种剂型';
        UI.toast('请至少勾选一种剂型', 'err');
        return;
      }
      if (fmtErr) fmtErr.textContent = '';

      Store.saveProduct({
        id: p.id,
        name: f.elements.name.value.trim(),
        subtitle: f.elements.subtitle.value.trim(),
        category: f.elements.category.value,
        formats: formats,
        specs: splitList(f.elements.specs.value),
        purity: f.elements.purity.value.trim(),
        batch: f.elements.batch.value.trim(),
        cas: f.elements.cas.value.trim(),
        mw: f.elements.mw.value.trim(),
        sequence: f.elements.sequence.value.trim(),
        appearance: f.elements.appearance.value.trim(),
        addedAt: f.elements.addedAt.value.trim(),
        badge: f.elements.badge.value.trim(),
        rank: parseInt(f.elements.rank.value, 10) || 999,
        status: f.elements.status.value,
        featured: f.elements.featured.value === '1',
        image: f.elements.image.value.trim(),
        summary: f.elements.summary.value.trim(),
        description: f.elements.description.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
        researchFocus: splitList(f.elements.researchFocus.value),
        storage: f.elements.storage.value.trim()
      });
      UI.toast(isNew ? '产品已新增' : '产品已更新');
      renderPanel();
    });
  }

  /* ======================================================================
     检测报告
     ====================================================================== */
  function renderReports(host) {
    var f = filters.reports;
    var all = Store.getReports();
    var products = Store.getState().products;
    var typeSet = {};
    all.forEach(function (r) { if (r.type) typeSet[r.type] = true; });
    var types = Object.keys(typeSet);

    host.innerHTML =
      panelHead('检测报告', '报告按批次关联产品，新增后会自动写入对应产品的报告索引。',
        '<button class="btn btn--dark" type="button" data-new-report>新增报告</button>') +
      '<div data-editor></div>' +
      '<div class="admin-toolbar">' +
      '<label class="toolbar__search">' + UI.ICON.search +
      '<input type="search" data-f-q placeholder="搜索编号、标题、批次号…" value="' + esc(f.q) + '" aria-label="搜索报告"></label>' +
      '<select class="select" data-f-product aria-label="按产品筛选"><option value="all">全部产品</option>' +
      products.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('') +
      '</select>' +
      '<select class="select" data-f-type aria-label="按类型筛选"><option value="all">全部类型</option>' +
      types.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join('') +
      '</select>' +
      '<span class="admin-toolbar__count" data-count></span>' +
      '</div>' +
      '<div data-bulk-host></div>' +
      '<div data-results></div>';

    host.querySelector('[data-f-product]').value = f.product;
    host.querySelector('[data-f-type]').value = f.type;

    host.querySelector('[data-f-q]').addEventListener('input', UI.debounce(function (e) {
      f.q = e.target.value.trim();
      paintReports(host);
    }, 220));
    host.querySelector('[data-f-product]').addEventListener('change', function (e) { f.product = e.target.value; paintReports(host); });
    host.querySelector('[data-f-type]').addEventListener('change', function (e) { f.type = e.target.value; paintReports(host); });

    var slot = host.querySelector('[data-editor]');
    host.querySelector('[data-new-report]').addEventListener('click', function () { openReportEditor(slot, null); });

    paintReports(host);
  }

  function paintReports(host) {
    var f = filters.reports;
    var all = Store.getReports();
    var list = all.slice();
    if (f.product !== 'all') list = list.filter(function (r) { return r.productId === f.product; });
    if (f.type !== 'all') list = list.filter(function (r) { return r.type === f.type; });
    if (f.q) {
      var q = f.q.toLowerCase();
      list = list.filter(function (r) {
        return [r.id, r.title, r.batch, r.type, r.lab, r.result].join(' ').toLowerCase().indexOf(q) !== -1;
      });
    }

    var results = host.querySelector('[data-results]');
    var bulkHost = host.querySelector('[data-bulk-host]');
    var count = host.querySelector('[data-count]');
    if (count) count.textContent = list.length + ' 份';

    bulkHost.innerHTML =
      '<div class="bulk-bar" data-bulk="reports" hidden>' +
      '已选 <b data-bulk-count="reports">0</b> 份' +
      '<div class="bulk-actions"><button class="mini-btn mini-btn--danger" type="button" data-bulk-del>删除</button></div></div>';

    results.innerHTML = list.length
      ? '<div class="table-wrap"><table class="table">' +
        '<thead><tr><th class="col-check"><input type="checkbox" data-check-all="reports" aria-label="全选"></th>' +
        '<th>编号</th><th>标题</th><th class="col-nowrap">类型</th><th>结果</th><th class="col-actions">操作</th></tr></thead><tbody>' +
        list.map(function (r) {
          return '<tr><td class="col-check"><input type="checkbox" data-check="reports" data-id="' + esc(r.id) + '" aria-label="选择 ' + esc(r.id) + '"></td>' +
            '<td class="num">' + esc(r.id) + '</td>' +
            '<td><span class="cell-name">' + esc(r.title) + '</span>' +
            '<span class="cell-sub">' + esc(r.batch || '无批次号') + ' · ' + esc(r.lab) + '</span></td>' +
            '<td class="col-nowrap">' + esc(r.type) + '</td>' +
            '<td>' + esc(r.result) + '<span class="cell-sub">' + esc(r.date) + '</span></td>' +
            '<td class="col-actions"><div class="row-actions">' +
            '<button class="mini-btn" type="button" data-edit-report="' + esc(r.id) + '">编辑</button>' +
            '<button class="mini-btn mini-btn--danger" type="button" data-del-report="' + esc(r.id) + '">删除</button>' +
            '</div></td></tr>';
        }).join('') +
        '</tbody></table></div>'
      : '<div class="empty-state"><h3>没有匹配的报告</h3><p>请调整筛选条件，或点击右上角新增报告。</p></div>';

    var slot = host.querySelector('[data-editor]');

    UI.$$('[data-edit-report]', results).forEach(function (b) {
      b.addEventListener('click', function () { openReportEditor(slot, Store.getReport(b.getAttribute('data-edit-report'))); });
    });

    UI.$$('[data-del-report]', results).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del-report');
        if (!global.confirm('确认删除报告 ' + id + '？')) return;
        Store.deleteReport(id);
        UI.toast('已删除');
        renderPanel();
      });
    });

    bindSelection('reports', host, list.map(function (r) { return r.id; }));

    var bulkDel = bulkHost.querySelector('[data-bulk-del]');
    if (bulkDel) {
      bulkDel.addEventListener('click', function () {
        var ids = selectedIds('reports');
        if (!ids.length) return;
        if (!global.confirm('确认删除选中的 ' + ids.length + ' 份报告？')) return;
        Store.bulkDeleteReports(ids);
        selection.reports = {};
        UI.toast('已删除 ' + ids.length + ' 份');
        renderPanel();
      });
    }
  }

  function openReportEditor(slot, report) {
    var isNew = !report;
    var firstProduct = Store.getState().products[0];
    var r = report || {
      id: '', productId: firstProduct ? firstProduct.id : '', title: '', type: 'HPLC / MS',
      batch: '', lab: '', date: new Date().toISOString().slice(0, 7),
      result: '', image: '', status: 'published'
    };

    var opts = Store.getState().products.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (p.id === r.productId ? ' selected' : '') + '>' + esc(p.name) + '</option>';
    }).join('');

    slot.innerHTML =
      '<form class="editor-card" data-report-form novalidate>' +
      '<div class="card" style="margin-bottom:16px">' +
      '<div class="editor-head"><h3>' + (isNew ? '新增报告' : '编辑报告：' + esc(r.id)) + '</h3>' +
      '<button class="mini-btn" type="button" data-cancel>取消</button></div>' +
      '<div class="admin-form">' +
      field('rid', '报告编号（留空自动生成）', 'text', r.id, false, { placeholder: '如 RPT-BC10-0126' }) +
      '<div class="field"><label for="e-productId">关联产品</label><select id="e-productId" name="productId">' + opts + '</select></div>' +
      '<div class="field"><label for="e-rstatus">发布状态</label><select id="e-rstatus" name="rstatus">' +
      '<option value="published"' + (r.status !== 'pending' ? ' selected' : '') + '>已公开（前台可见）</option>' +
      '<option value="pending"' + (r.status === 'pending' ? ' selected' : '') + '>待补录（前台不显示）</option></select></div>' +
      field('title', '标题 *', 'text', r.title, true, { full: true }) +
      field('type', '检测类型', 'text', r.type, false, { placeholder: 'HPLC / MS' }) +
      field('batch', '批次号', 'text', r.batch) +
      field('lab', '检测机构（请填写真实机构名称）', 'text', r.lab, false, { full: true }) +
      field('date', '检测日期', 'text', r.date, false, { placeholder: '2026-12' }) +
      field('result', '结果（按报告原文填写，勿估填）', 'text', r.result) +
      imageFieldHtml('image', '报告图片', r.image) +
      '</div></div>' +
      '<div class="sticky-save">' +
      '<span class="sticky-save__state" data-save-state>所有修改已保存</span>' +
      '<button class="btn btn--ghost" type="button" data-cancel>取消</button>' +
      '<button class="btn btn--dark" type="submit">保存报告</button>' +
      '</div></form>';

    clearDirty();
    scrollToEl(slot, 'start');
    bindImageField(slot, 'image');

    UI.$$('[data-cancel]', slot).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!guardDirty()) return;
        slot.innerHTML = '';
      });
    });
    slot.addEventListener('input', markDirty);
    slot.addEventListener('change', markDirty);

    slot.querySelector('[data-report-form]').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      if (!f.elements.title.value.trim()) { UI.toast('报告标题为必填项', 'err'); return; }
      var res = Store.saveReport({
        id: f.elements.rid.value.trim(),
        productId: f.elements.productId.value,
        title: f.elements.title.value.trim(),
        type: f.elements.type.value.trim(),
        batch: f.elements.batch.value.trim(),
        lab: f.elements.lab.value.trim(),
        date: f.elements.date.value.trim(),
        result: f.elements.result.value.trim(),
        image: f.elements.image.value.trim(),
        status: f.elements.rstatus.value === 'pending' ? 'pending' : 'published'
      }, isNew ? '' : r.id);

      if (!res.ok) { UI.toast(res.error, 'err'); return; }
      UI.toast(isNew ? '报告已新增' : '报告已更新');
      renderPanel();
    });
  }

  /* ======================================================================
     站点内容
     ====================================================================== */
  var SITE_SECTIONS = [
    { id: 'sec-brand', t: '品牌与首屏' },
    { id: 'sec-stats', t: '首页统计' },
    { id: 'sec-contact', t: '联系方式' },
    { id: 'sec-company', t: '公司信息' },
    { id: 'sec-story', t: '品牌叙事' },
    { id: 'sec-faq', t: '常见问题' },
    { id: 'sec-reviews', t: '使用反馈' },
    { id: 'sec-seo', t: 'SEO' }
  ];

  function faqRowHtml(i, f) {
    return '<div class="row-item" data-row>' +
      '<div class="row-item__fields">' +
      '<div class="field"><label>问题</label><input type="text" data-f="q" value="' + esc(f.q) + '"></div>' +
      '<div class="field"><label>答案</label><textarea data-f="a">' + esc(f.a) + '</textarea></div>' +
      '</div>' +
      '<div class="row-item__side"><span class="row-item__n" data-row-n>' + (i + 1) + '</span>' +
      '<button class="mini-btn" type="button" data-row-up aria-label="上移">↑</button>' +
      '<button class="mini-btn" type="button" data-row-down aria-label="下移">↓</button>' +
      '<button class="mini-btn mini-btn--danger" type="button" data-row-del aria-label="删除">删除</button>' +
      '</div></div>';
  }

  function reviewRowHtml(i, r) {
    return '<div class="row-item" data-row>' +
      '<div class="row-item__fields">' +
      '<div class="field"><label>名称</label><input type="text" data-f="n" value="' + esc(r.n) + '"></div>' +
      '<div class="field"><label>身份 / 机构</label><input type="text" data-f="s" value="' + esc(r.s) + '"></div>' +
      '<div class="field"><label>内容</label><textarea data-f="t">' + esc(r.t) + '</textarea></div>' +
      '<div class="field"><label style="display:flex;align-items:center;gap:8px;font-weight:400">' +
      '<input type="checkbox" data-f="verified"' + (r.verified ? ' checked' : '') + '>已核实来源（未勾选的反馈不会出现在前台）</label></div>' +
      '</div>' +
      '<div class="row-item__side"><span class="row-item__n" data-row-n>' + (i + 1) + '</span>' +
      '<button class="mini-btn" type="button" data-row-up aria-label="上移">↑</button>' +
      '<button class="mini-btn" type="button" data-row-down aria-label="下移">↓</button>' +
      '<button class="mini-btn mini-btn--danger" type="button" data-row-del aria-label="删除">删除</button>' +
      '</div></div>';
  }

  function statRowHtml(i, s) {
    var sources = [
      { k: 'products', t: '产品数量（自动）' },
      { k: 'reports', t: '报告数量（自动）' },
      { k: 'formats', t: '剂型数量（自动）' },
      { k: 'categories', t: '方向数量（自动）' },
      { k: 'custom', t: '手填数值' }
    ];
    return '<div class="stat-row" data-row>' +
      '<div class="field"><label>数字来源</label><select data-f="k">' +
      sources.map(function (o) {
        return '<option value="' + o.k + '"' + (o.k === s.k ? ' selected' : '') + '>' + o.t + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>手填数值</label><input type="text" data-f="n" value="' + esc(s.n) + '"' + (s.k !== 'custom' ? ' disabled' : '') + '></div>' +
      '<div class="field"><label>单位</label><input type="text" data-f="unit" value="' + esc(s.unit) + '"></div>' +
      '<div class="field"><label>说明文字</label><input type="text" data-f="t" value="' + esc(s.t) + '"></div>' +
      '<div class="row-item__side"><span class="row-item__n" data-row-n>' + (i + 1) + '</span>' +
      '<button class="mini-btn" type="button" data-row-up aria-label="上移">↑</button>' +
      '<button class="mini-btn" type="button" data-row-down aria-label="下移">↓</button>' +
      '<button class="mini-btn mini-btn--danger" type="button" data-row-del aria-label="删除">删除</button>' +
      '</div></div>';
  }

  function renderSite(host) {
    var site = Store.getSite();
    var contact = Store.getContact();
    var company = Store.getCompany();
    var story = Store.getStory();
    var stats = Store.getStats();

    host.innerHTML =
      panelHead('站点内容', '品牌、首屏文案、统计数字、联系方式、公司信息、品牌叙事、常见问题与使用反馈。保存后前台页面即时更新。') +
      '<div class="admin-subnav" role="navigation" aria-label="分区导航">' +
      SITE_SECTIONS.map(function (s, i) {
        return '<button type="button" data-subnav="' + s.id + '"' + (i === 0 ? ' aria-current="true"' : '') + '>' + esc(s.t) + '</button>';
      }).join('') +
      '</div>' +
      '<form data-site-form novalidate>' +

      '<div class="card editor-card" id="sec-brand"><h3 style="margin-bottom:16px">品牌与首屏</h3><div class="admin-form">' +
      field('brandName', '品牌名', 'text', site.brandName) +
      field('brandSub', '品牌副名', 'text', site.brandSub) +
      field('brandMark', '品牌字母标', 'text', site.brandMark, false, { placeholder: '单字符，显示在圆形标内' }) +
      field('legalName', '主体名称', 'text', site.legalName) +
      field('tagline', '页脚标语', 'text', site.tagline, false, { full: true }) +
      field('eyebrow', '首屏眉标', 'text', site.eyebrow) +
      field('searchPlaceholder', '搜索框占位文字', 'text', site.searchPlaceholder) +
      field('heroTitle', '首屏标题', 'text', site.heroTitle) +
      field('heroTitleAccent', '首屏标题强调部分', 'text', site.heroTitleAccent) +
      field('heroSub', '首屏说明', 'textarea', site.heroSub, false, { full: true, rows: 90 }) +
      field('popularLabel', '热门标签前缀', 'text', site.popularLabel) +
      field('popularChips', '热门标签（逗号分隔）', 'text', (site.popularChips || []).join(', ')) +
      field('noticeText', '首屏提示文案', 'text', site.noticeText) +
      field('noticeStrong', '首屏提示强调', 'text', site.noticeStrong) +
      '<div class="field field--full"><label for="e-contentNoticeOn">顶部内容提示横幅</label><select id="e-contentNoticeOn" name="contentNoticeOn">' +
      '<option value="0"' + (!site.contentNoticeOn ? ' selected' : '') + '>关闭</option>' +
      '<option value="1"' + (site.contentNoticeOn ? ' selected' : '') + '>显示</option></select>' +
      '<span class="field__hint">内容全部替换为真实信息后再关闭，避免对外展示示例数据。</span></div>' +
      field('contentNotice', '横幅文案', 'textarea', site.contentNotice, false, { full: true, rows: 70 }) +
      '</div></div>' +

      '<div class="card editor-card" id="sec-stats"><h3 style="margin-bottom:8px">首页统计</h3>' +
      '<p class="form-note" style="margin:0 0 16px">数字来源选「自动」时会按实际数据实时计算，无需手动维护；选「手填数值」则使用填写的值。</p>' +
      '<div class="row-editor" data-stat-rows>' + stats.map(statRowHtml).join('') + '</div>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-add-stat style="margin-top:12px">新增统计项</button>' +
      '</div>' +

      '<div class="card editor-card" id="sec-contact"><h3 style="margin-bottom:16px">联系方式</h3><div class="admin-form">' +
      field('c_email', '邮箱', 'text', contact.email) +
      field('c_phone', '电话', 'text', contact.phone) +
      field('c_wechat', '即时通讯', 'text', contact.wechat) +
      field('c_hours', '服务时间', 'text', contact.hours) +
      field('c_address', '地址', 'text', contact.address, false, { full: true }) +
      field('c_responseNote', '回复说明', 'text', contact.responseNote, false, { full: true }) +
      '</div></div>' +

      '<div class="card editor-card" id="sec-company"><h3 style="margin-bottom:16px">公司信息</h3><div class="admin-form">' +
      field('co_founded', '成立时间', 'text', company.founded) +
      field('co_focus', '业务范围', 'text', company.focus) +
      field('co_testing', '检测方式', 'text', company.testing, false, { full: true }) +
      field('co_formats', '剂型', 'text', company.formats) +
      field('co_storage', '储存建议', 'text', company.storage, false, { full: true }) +
      field('co_support', '支持内容', 'text', company.support) +
      field('co_compliance', '合规边界', 'text', company.compliance) +
      field('co_licenseNote', '资质与许可说明', 'textarea', company.licenseNote, false, { full: true, rows: 80 }) +
      '</div></div>' +

      '<div class="card editor-card" id="sec-story"><h3 style="margin-bottom:16px">品牌叙事</h3><div class="admin-form">' +
      field('st_eyebrow', '眉标', 'text', story.eyebrow) +
      field('st_quoteBy', '引言署名', 'text', story.quoteBy) +
      field('st_title', '标题', 'text', story.title) +
      field('st_accent', '标题强调部分', 'text', story.accent) +
      field('st_lead', '导语', 'textarea', story.lead, false, { full: true, rows: 80 }) +
      field('st_quote', '引言正文', 'textarea', story.quote, false, { full: true, rows: 100 }) +
      '</div>' +
      '<p class="form-note" style="margin:16px 0 10px">叙事条目（每段：序号 / 标题 / 说明，说明支持 &lt;b&gt; 加粗）</p>' +
      '<div class="row-editor" data-story-rows>' +
      (story.items || []).map(function (it, i) {
        return '<div class="row-item" data-row>' +
          '<div class="row-item__fields">' +
          '<div class="field"><label>序号</label><input type="text" data-f="n" value="' + esc(it.n) + '"></div>' +
          '<div class="field"><label>标题</label><input type="text" data-f="t" value="' + esc(it.t) + '"></div>' +
          '<div class="field"><label>说明</label><textarea data-f="d">' + esc(it.d) + '</textarea></div>' +
          '</div>' +
          '<div class="row-item__side"><span class="row-item__n" data-row-n>' + (i + 1) + '</span>' +
          '<button class="mini-btn" type="button" data-row-up aria-label="上移">↑</button>' +
          '<button class="mini-btn" type="button" data-row-down aria-label="下移">↓</button>' +
          '<button class="mini-btn mini-btn--danger" type="button" data-row-del aria-label="删除">删除</button>' +
          '</div></div>';
      }).join('') +
      '</div>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-add-story style="margin-top:12px">新增叙事条目</button>' +
      '</div>' +

      '<div class="card editor-card" id="sec-faq"><h3 style="margin-bottom:8px">常见问题</h3>' +
      '<p class="form-note" style="margin:0 0 16px">答案支持使用 &lt;b&gt; 标签加粗、&lt;br&gt; 换行；其余 HTML 会被转义。</p>' +
      '<div class="row-editor" data-faq-rows>' + Store.getFaqs().map(faqRowHtml).join('') + '</div>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-add-faq style="margin-top:12px">新增问题</button>' +
      '</div>' +

      '<div class="card editor-card" id="sec-reviews"><h3 style="margin-bottom:8px">使用反馈</h3>' +
      '<p class="form-note" style="margin:0 0 16px">首页「研究者怎么说」区块的条目，名称首字会作为头像字母。</p>' +
      '<div class="row-editor" data-review-rows>' + Store.getReviews().map(reviewRowHtml).join('') + '</div>' +
      '<button class="btn btn--ghost btn--sm" type="button" data-add-review style="margin-top:12px">新增反馈</button>' +
      '</div>' +

      '<div class="card editor-card" id="sec-seo"><h3 style="margin-bottom:16px">SEO</h3><div class="admin-form">' +
      field('seoTitle', '页面标题', 'text', site.seoTitle, false, { full: true }) +
      field('seoDesc', '页面描述', 'textarea', site.seoDesc, false, { full: true, rows: 80 }) +
      '</div></div>' +

      '<div class="sticky-save">' +
      '<span class="sticky-save__state" data-save-state>所有修改已保存</span>' +
      '<button class="btn btn--dark btn--lg" type="submit">保存站点内容</button>' +
      '</div>' +
      '</form>';

    /* 分区导航 */
    var subnav = host.querySelector('.admin-subnav');
    UI.$$('[data-subnav]', subnav).forEach(function (b) {
      b.addEventListener('click', function () {
        var target = document.getElementById(b.getAttribute('data-subnav'));
        if (!target) return;
        UI.$$('[data-subnav]', subnav).forEach(function (x) { x.setAttribute('aria-current', String(x === b)); });
        scrollToEl(target, 'start');
      });
    });

    /* 行编辑器 */
    bindRowEditor(host.querySelector('[data-stat-rows]'), host.querySelector('[data-add-stat]'), statRowHtml);
    bindRowEditor(host.querySelector('[data-faq-rows]'), host.querySelector('[data-add-faq]'), function (i) { return faqRowHtml(i, { q: '', a: '' }); });
    bindRowEditor(host.querySelector('[data-review-rows]'), host.querySelector('[data-add-review]'), function (i) { return reviewRowHtml(i, { n: '', s: '', t: '' }); });
    bindRowEditor(host.querySelector('[data-story-rows]'), host.querySelector('[data-add-story]'), function (i) {
      return '<div class="row-item" data-row>' +
        '<div class="row-item__fields">' +
        '<div class="field"><label>序号</label><input type="text" data-f="n" value=""></div>' +
        '<div class="field"><label>标题</label><input type="text" data-f="t" value=""></div>' +
        '<div class="field"><label>说明</label><textarea data-f="d"></textarea></div>' +
        '</div>' +
        '<div class="row-item__side"><span class="row-item__n" data-row-n>' + (i + 1) + '</span>' +
        '<button class="mini-btn" type="button" data-row-up aria-label="上移">↑</button>' +
        '<button class="mini-btn" type="button" data-row-down aria-label="下移">↓</button>' +
        '<button class="mini-btn mini-btn--danger" type="button" data-row-del aria-label="删除">删除</button>' +
        '</div></div>';
    });

    /* 统计项：切换来源时启用手填框 */
    host.querySelector('[data-stat-rows]').addEventListener('change', function (e) {
      if (e.target.getAttribute('data-f') !== 'k') return;
      var row = e.target.closest('[data-row]');
      var nInput = row.querySelector('[data-f="n"]');
      if (nInput) nInput.disabled = e.target.value !== 'custom';
    });

    var form = host.querySelector('[data-site-form]');
    form.addEventListener('input', markDirty);
    form.addEventListener('change', markDirty);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;

      Store.updateSite({
        brandName: f.elements.brandName.value.trim(),
        brandSub: f.elements.brandSub.value.trim(),
        brandMark: (f.elements.brandMark.value.trim() || 'K').charAt(0),
        legalName: f.elements.legalName.value.trim(),
        tagline: f.elements.tagline.value.trim(),
        eyebrow: f.elements.eyebrow.value.trim(),
        heroTitle: f.elements.heroTitle.value.trim(),
        heroTitleAccent: f.elements.heroTitleAccent.value.trim(),
        heroSub: f.elements.heroSub.value.trim(),
        searchPlaceholder: f.elements.searchPlaceholder.value.trim(),
        popularLabel: f.elements.popularLabel.value.trim(),
        popularChips: splitList(f.elements.popularChips.value),
        noticeText: f.elements.noticeText.value.trim(),
        noticeStrong: f.elements.noticeStrong.value.trim(),
        contentNoticeOn: f.elements.contentNoticeOn.value === '1',
        contentNotice: f.elements.contentNotice.value.trim(),
        seoTitle: f.elements.seoTitle.value.trim(),
        seoDesc: f.elements.seoDesc.value.trim(),
        stats: collectRows(host.querySelector('[data-stat-rows]'), ['k', 'n', 'unit', 't'])
          .filter(function (s) { return s.t; })
          .map(function (s) { return { k: s.k || 'custom', n: s.n, unit: s.unit, t: s.t }; })
      });

      Store.updateContact({
        email: f.elements.c_email.value.trim(),
        phone: f.elements.c_phone.value.trim(),
        wechat: f.elements.c_wechat.value.trim(),
        hours: f.elements.c_hours.value.trim(),
        address: f.elements.c_address.value.trim(),
        responseNote: f.elements.c_responseNote.value.trim()
      });

      Store.updateCompany({
        founded: f.elements.co_founded.value.trim(),
        focus: f.elements.co_focus.value.trim(),
        testing: f.elements.co_testing.value.trim(),
        formats: f.elements.co_formats.value.trim(),
        storage: f.elements.co_storage.value.trim(),
        support: f.elements.co_support.value.trim(),
        compliance: f.elements.co_compliance.value.trim(),
        licenseNote: f.elements.co_licenseNote.value.trim()
      });

      Store.updateStory({
        eyebrow: f.elements.st_eyebrow.value.trim(),
        title: f.elements.st_title.value.trim(),
        accent: f.elements.st_accent.value.trim(),
        lead: f.elements.st_lead.value.trim(),
        quote: f.elements.st_quote.value.trim(),
        quoteBy: f.elements.st_quoteBy.value.trim(),
        items: collectRows(host.querySelector('[data-story-rows]'), ['n', 't', 'd'])
          .filter(function (it) { return it.t; })
      });

      Store.saveFaqs(collectRows(host.querySelector('[data-faq-rows]'), ['q', 'a'])
        .filter(function (x) { return x.q; }));
      Store.saveReviews(collectRows(host.querySelector('[data-review-rows]'), ['n', 's', 't', 'verified'])
        .filter(function (x) { return x.n; }));

      UI.toast('站点内容已保存');
      renderPanel();
    });
  }

  /* ======================================================================
     方向与剂型
     ====================================================================== */
  function renderTaxonomy(host) {
    var cats = Store.getCategories();
    var fmts = Store.getFormats();

    host.innerHTML =
      panelHead('方向与剂型', '研究方向与剂型会出现在导航、产品筛选与产品编辑表单中。删除前需先处理关联的产品。') +
      '<div data-editor></div>' +
      '<div class="card" style="margin-bottom:20px">' +
      '<div class="editor-head"><h3>研究方向</h3><button class="btn btn--dark btn--sm" type="button" data-new-cat>新增方向</button></div>' +
      '<div class="table-wrap"><table class="table" style="min-width:0">' +
      '<thead><tr><th>标识</th><th>名称</th><th>英文</th><th class="col-nowrap">产品数</th><th class="col-actions">操作</th></tr></thead><tbody>' +
      cats.map(function (c) {
        return '<tr><td class="num">' + esc(c.id) + '</td>' +
          '<td class="cell-name">' + esc(c.name) + '</td>' +
          '<td>' + esc(c.en) + '</td>' +
          '<td class="num">' + Store.getProducts({ includeDraft: true, category: c.id }).length + '</td>' +
          '<td class="col-actions"><div class="row-actions">' +
          '<button class="mini-btn" type="button" data-edit-cat="' + esc(c.id) + '">编辑</button>' +
          '<button class="mini-btn mini-btn--danger" type="button" data-del-cat="' + esc(c.id) + '">删除</button>' +
          '</div></td></tr>';
      }).join('') +
      '</tbody></table></div></div>' +

      '<div class="card">' +
      '<div class="editor-head"><h3>剂型</h3><button class="btn btn--dark btn--sm" type="button" data-new-fmt>新增剂型</button></div>' +
      '<div class="table-wrap"><table class="table" style="min-width:0">' +
      '<thead><tr><th>标识</th><th>名称</th><th>英文</th><th>说明</th><th class="col-nowrap">产品数</th><th class="col-actions">操作</th></tr></thead><tbody>' +
      fmts.map(function (f) {
        return '<tr><td class="num">' + esc(f.id) + '</td>' +
          '<td class="cell-name">' + esc(f.name) + '</td>' +
          '<td>' + esc(f.en) + '</td>' +
          '<td>' + esc(f.note) + '</td>' +
          '<td class="num">' + Store.getProducts({ includeDraft: true, format: f.id }).length + '</td>' +
          '<td class="col-actions"><div class="row-actions">' +
          '<button class="mini-btn" type="button" data-edit-fmt="' + esc(f.id) + '">编辑</button>' +
          '<button class="mini-btn mini-btn--danger" type="button" data-del-fmt="' + esc(f.id) + '">删除</button>' +
          '</div></td></tr>';
      }).join('') +
      '</tbody></table></div></div>';

    var slot = host.querySelector('[data-editor]');

    host.querySelector('[data-new-cat]').addEventListener('click', function () { openTaxEditor(slot, 'cat', null); });
    host.querySelector('[data-new-fmt]').addEventListener('click', function () { openTaxEditor(slot, 'fmt', null); });

    UI.$$('[data-edit-cat]', host).forEach(function (b) {
      b.addEventListener('click', function () { openTaxEditor(slot, 'cat', Store.getCategory(b.getAttribute('data-edit-cat'))); });
    });
    UI.$$('[data-edit-fmt]', host).forEach(function (b) {
      b.addEventListener('click', function () { openTaxEditor(slot, 'fmt', Store.getFormat(b.getAttribute('data-edit-fmt'))); });
    });

    UI.$$('[data-del-cat]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del-cat');
        var used = Store.getProducts({ includeDraft: true, category: id }).length;
        var fallback = '';
        if (used) {
          var others = cats.filter(function (c) { return c.id !== id; });
          if (!others.length) { UI.toast('至少需要保留一个研究方向', 'err'); return; }
          var names = others.map(function (c, i) { return (i + 1) + '. ' + c.name; }).join('\n');
          var pick = global.prompt('仍有 ' + used + ' 个产品使用该方向。\n请输入要改挂到的方向序号：\n' + names, '1');
          if (pick == null) return;
          var idx = parseInt(pick, 10) - 1;
          if (isNaN(idx) || !others[idx]) { UI.toast('序号无效', 'err'); return; }
          fallback = others[idx].id;
        }
        if (!global.confirm('确认删除该研究方向？')) return;
        var res = Store.deleteCategory(id, fallback);
        if (!res.ok) { UI.toast(res.error, 'err'); return; }
        UI.toast('已删除');
        renderPanel();
      });
    });

    UI.$$('[data-del-fmt]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del-fmt');
        var used = Store.getProducts({ includeDraft: true, format: id }).length;
        if (used) {
          UI.toast('仍有 ' + used + ' 个产品使用该剂型，请先在产品中取消勾选', 'err');
          return;
        }
        if (!global.confirm('确认删除该剂型？')) return;
        var res = Store.deleteFormat(id);
        if (!res.ok) { UI.toast(res.error, 'err'); return; }
        UI.toast('已删除');
        renderPanel();
      });
    });
  }

  function openTaxEditor(slot, kind, item) {
    var isNew = !item;
    var isCat = kind === 'cat';
    var base = item || { id: '', name: '', en: '', note: '' };

    slot.innerHTML =
      '<form class="card editor-card" data-tax-form novalidate>' +
      '<div class="editor-head"><h3>' + (isNew ? '新增' : '编辑') + (isCat ? '研究方向' : '剂型') + (isNew ? '' : '：' + esc(base.name)) + '</h3>' +
      '<button class="mini-btn" type="button" data-cancel>取消</button></div>' +
      '<div class="admin-form">' +
      field('tid', '标识（英文小写，用于链接与筛选）', 'text', base.id, false, { placeholder: isCat ? 'recovery' : 'vial' }) +
      field('tname', '名称 *', 'text', base.name, true) +
      field('ten', '英文名', 'text', base.en) +
      (isCat ? '' : field('tnote', '说明', 'text', base.note)) +
      '</div>' +
      '<div class="form-foot">' +
      '<button class="btn btn--ghost" type="button" data-cancel>取消</button>' +
      '<button class="btn btn--dark" type="submit">保存</button>' +
      '</div></form>';

    scrollToEl(slot, 'start');

    UI.$$('[data-cancel]', slot).forEach(function (b) {
      b.addEventListener('click', function () { slot.innerHTML = ''; });
    });

    slot.querySelector('[data-tax-form]').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var name = f.elements.tname.value.trim();
      if (!name) { UI.toast('名称为必填项', 'err'); return; }
      var id = f.elements.tid.value.trim();
      if (isNew && !id) { UI.toast('请填写标识', 'err'); return; }
      if (isNew) {
        var exists = isCat
          ? Store.getCategories().some(function (c) { return c.id === id; })
          : Store.getFormats().some(function (x) { return x.id === id; });
        if (exists) { UI.toast('标识「' + id + '」已存在', 'err'); return; }
      }

      var payload = {
        id: isNew ? id : base.id,
        name: name,
        en: f.elements.ten.value.trim()
      };
      if (!isCat) payload.note = f.elements.tnote.value.trim();

      if (isCat) Store.saveCategory(payload);
      else Store.saveFormat(payload);
      UI.toast(isNew ? '已新增' : '已更新');
      renderPanel();
    });
  }

  /* ======================================================================
     咨询记录
     ====================================================================== */
  function renderInquiries(host) {
    var f = filters.inquiries;

    host.innerHTML =
      panelHead('咨询记录', '来自「联系咨询」表单的提交记录。可查看详情、标记处理状态、添加备注或导出。',
        '<button class="btn btn--ghost" type="button" data-export-csv>导出 CSV</button>') +
      '<div class="admin-toolbar">' +
      '<label class="toolbar__search">' + UI.ICON.search +
      '<input type="search" data-f-q placeholder="搜索姓名、邮箱、机构、留言…" value="' + esc(f.q) + '" aria-label="搜索咨询"></label>' +
      '<select class="select" data-f-status aria-label="状态筛选">' +
      '<option value="all">全部状态</option><option value="new">未处理</option><option value="done">已处理</option></select>' +
      '<span class="admin-toolbar__count" data-count></span>' +
      '</div>' +
      '<div data-bulk-host></div>' +
      '<div data-results></div>' +
      '<div data-detail style="margin-top:24px"></div>';

    host.querySelector('[data-f-status]').value = f.status;

    host.querySelector('[data-f-q]').addEventListener('input', UI.debounce(function (e) {
      f.q = e.target.value.trim();
      paintInquiries(host);
    }, 220));
    host.querySelector('[data-f-status]').addEventListener('change', function (e) { f.status = e.target.value; paintInquiries(host); });

    host.querySelector('[data-export-csv]').addEventListener('click', function () {
      var list = filteredInquiries();
      if (!list.length) { UI.toast('没有可导出的记录', 'err'); return; }
      var rows = [['编号', '提交时间', '状态', '姓名', '机构', '邮箱', '电话', '类型', '产品', '需求说明', '处理备注']];
      list.forEach(function (it) {
        rows.push([
          it.id, it.createdAt, it.status === 'done' ? '已处理' : '未处理',
          it.name, it.org, it.email, it.phone, it.topic,
          (it.items || []).map(function (x) { return x.name + (x.spec ? '（' + x.spec + '）' : ''); }).join('、'),
          it.message, it.note || ''
        ]);
      });
      download('kestrel-inquiries-' + new Date().toISOString().slice(0, 10) + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
      UI.toast('已导出 ' + list.length + ' 条');
    });

    paintInquiries(host);
  }

  function filteredInquiries() {
    var f = filters.inquiries;
    var list = Store.getInquiries().slice();
    if (f.status !== 'all') list = list.filter(function (it) { return (it.status === 'done' ? 'done' : 'new') === f.status; });
    if (f.q) {
      var q = f.q.toLowerCase();
      list = list.filter(function (it) {
        return [it.name, it.org, it.email, it.phone, it.topic, it.message, it.note].join(' ').toLowerCase().indexOf(q) !== -1;
      });
    }
    return list;
  }

  function paintInquiries(host) {
    var list = filteredInquiries();
    var results = host.querySelector('[data-results]');
    var bulkHost = host.querySelector('[data-bulk-host]');
    var detail = host.querySelector('[data-detail]');
    var count = host.querySelector('[data-count]');
    if (count) count.textContent = list.length + ' 条';
    if (detail) detail.innerHTML = '';

    bulkHost.innerHTML =
      '<div class="bulk-bar" data-bulk="inquiries" hidden>' +
      '已选 <b data-bulk-count="inquiries">0</b> 条' +
      '<div class="bulk-actions">' +
      '<button class="mini-btn" type="button" data-bulk-do="done">标为已处理</button>' +
      '<button class="mini-btn" type="button" data-bulk-do="new">标为未处理</button>' +
      '<button class="mini-btn mini-btn--danger" type="button" data-bulk-do="delete">删除</button>' +
      '</div></div>';

    results.innerHTML = list.length
      ? '<div class="table-wrap"><table class="table">' +
        '<thead><tr><th class="col-check"><input type="checkbox" data-check-all="inquiries" aria-label="全选"></th>' +
        '<th class="col-nowrap">时间</th><th>联系人</th><th class="col-nowrap">类型</th><th>产品</th><th class="col-nowrap">状态</th><th class="col-actions">操作</th></tr></thead><tbody>' +
        list.map(function (it) {
          var done = it.status === 'done';
          return '<tr><td class="col-check"><input type="checkbox" data-check="inquiries" data-id="' + esc(it.id) + '" aria-label="选择 ' + esc(it.name) + '"></td>' +
            '<td class="num">' + esc(UI.formatDate(it.createdAt)) + '</td>' +
            '<td><span class="cell-name">' + esc(it.name) + '</span>' +
            '<span class="cell-sub">' + esc(it.email) + (it.org ? ' · ' + esc(it.org) : '') + '</span></td>' +
            '<td class="col-nowrap">' + esc(it.topic) + '</td>' +
            '<td style="max-width:220px">' + esc((it.items || []).map(function (x) { return x.name; }).join('、') || '—') + '</td>' +
            '<td class="col-nowrap"><span class="status-dot ' + (done ? 'is-on' : '') + '">' + (done ? '已处理' : '未处理') + '</span></td>' +
            '<td class="col-actions"><div class="row-actions">' +
            '<button class="mini-btn" type="button" data-view-inq="' + esc(it.id) + '">详情</button>' +
            '<button class="mini-btn" type="button" data-toggle-inq="' + esc(it.id) + '">' + (done ? '标为未处理' : '标为已处理') + '</button>' +
            '<button class="mini-btn mini-btn--danger" type="button" data-del-inq="' + esc(it.id) + '">删除</button>' +
            '</div></td></tr>';
        }).join('') +
        '</tbody></table></div>'
      : '<div class="empty-state"><h3>暂无咨询记录</h3><p>在前台「联系咨询」页面提交表单后，记录会出现在这里。</p>' +
        '<a class="btn btn--ghost" href="contact.html" target="_blank" rel="noopener">打开联系咨询页 ↗</a></div>';

    UI.$$('[data-view-inq]', results).forEach(function (b) {
      b.addEventListener('click', function () {
        var it = Store.getInquiries().filter(function (x) { return x.id === b.getAttribute('data-view-inq'); })[0];
        if (!it || !detail) return;
        detail.innerHTML =
          '<div class="card"><div class="editor-head"><h3>咨询详情 · ' + esc(it.id) + '</h3>' +
          '<button class="mini-btn" type="button" data-close-detail>收起</button></div>' +
          '<table class="detail-table"><tbody>' +
          '<tr><th>提交时间</th><td>' + esc(UI.formatDate(it.createdAt)) + ' ' + esc(String(it.createdAt).slice(11, 16)) + '</td></tr>' +
          '<tr><th>姓名</th><td>' + esc(it.name) + '</td></tr>' +
          '<tr><th>机构</th><td>' + esc(it.org || '—') + '</td></tr>' +
          '<tr><th>邮箱</th><td><a class="link-gold" href="mailto:' + esc(it.email) + '">' + esc(it.email) + '</a></td></tr>' +
          '<tr><th>电话</th><td>' + esc(it.phone || '—') + '</td></tr>' +
          '<tr><th>类型</th><td>' + esc(it.topic) + '</td></tr>' +
          '<tr><th>产品</th><td>' + esc((it.items || []).map(function (x) { return x.name + (x.spec ? '（' + x.spec + '）' : ''); }).join('、') || '—') + '</td></tr>' +
          '<tr><th>需求说明</th><td style="white-space:pre-wrap">' + esc(it.message) + '</td></tr>' +
          '<tr><th>处理备注</th><td><textarea data-note rows="3" style="width:100%" placeholder="记录跟进情况，仅保存在本地">' + esc(it.note || '') + '</textarea>' +
          '<button class="mini-btn" type="button" data-save-note style="margin-top:8px">保存备注</button></td></tr>' +
          '</tbody></table></div>';
        scrollToEl(detail, 'nearest');

        detail.querySelector('[data-close-detail]').addEventListener('click', function () { detail.innerHTML = ''; });
        detail.querySelector('[data-save-note]').addEventListener('click', function () {
          var btn = detail.querySelector('[data-save-note]');
          btn.disabled = true;
          Store.updateInquiry(it.id, { note: detail.querySelector('[data-note]').value.trim() })
            .then(function () { UI.toast('备注已保存'); })
            .catch(function (err) { UI.toast('保存失败：' + ((err && err.message) || ''), 'err'); })
            .then(function () { btn.disabled = false; });
        });
      });
    });

    UI.$$('[data-toggle-inq]', results).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-toggle-inq');
        var it = Store.getInquiries().filter(function (x) { return x.id === id; })[0];
        if (!it) return;
        var next = it.status === 'done' ? 'new' : 'done';
        Store.updateInquiry(id, { status: next })
          .then(function () {
            UI.toast(next === 'done' ? '已标为已处理' : '已标为未处理');
            renderPanel();
          })
          .catch(function (err) { UI.toast('更新失败：' + ((err && err.message) || ''), 'err'); });
      });
    });

    UI.$$('[data-del-inq]', results).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del-inq');
        if (!global.confirm('确认删除该咨询记录？')) return;
        Store.deleteInquiry(id)
          .then(function () {
            UI.toast('已删除');
            renderPanel();
          })
          .catch(function (err) { UI.toast('删除失败：' + ((err && err.message) || ''), 'err'); });
      });
    });

    bindSelection('inquiries', host, list.map(function (it) { return it.id; }));

    UI.$$('[data-bulk-do]', bulkHost).forEach(function (b) {
      b.addEventListener('click', function () {
        var ids = selectedIds('inquiries');
        if (!ids.length) return;
        var act = b.getAttribute('data-bulk-do');
        var task;
        if (act === 'delete') {
          if (!global.confirm('确认删除选中的 ' + ids.length + ' 条咨询记录？')) return;
          task = Store.bulkDeleteInquiries(ids);
        } else {
          task = Store.markInquiries(ids, act);
        }
        task.then(function (affected) {
          UI.toast('已处理 ' + (affected == null ? ids.length : affected) + ' 条');
          selection.inquiries = {};
          renderPanel();
        }).catch(function (err) {
          UI.toast('操作失败：' + ((err && err.message) || ''), 'err');
        });
      });
    });
  }

  /* ======================================================================
     数据管理
     ====================================================================== */
  function renderData(host) {
    var st = Store.getState();
    var inq = Store.getInquiries();
    var sync = Store.syncState();
    var rev = Store.getRev();

    host.innerHTML =
      panelHead('数据管理', '内容存储在服务端，每次保存自动生成可回滚的备份；询盘单独存储。') +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3>当前数据</h3>' +
      '<p class="form-note" style="margin-top:8px">产品 <b>' + st.products.length + '</b> 条 · 报告 <b>' + st.reports.length +
      '</b> 份 · 方向 <b>' + st.categories.length + '</b> 个 · 剂型 <b>' + st.formats.length +
      '</b> 种 · 咨询 <b>' + inq.length + '</b> 条。</p>' +
      '<p class="form-note">内容版本号 <code class="mono">rev ' + rev + '</code> · 最近保存 ' +
      esc(sync.savedAt ? UI.formatDate(sync.savedAt) + ' ' + String(sync.savedAt).slice(11, 16) : '—') +
      (sync.error ? ' · <b style="color:var(--warn)">存在未同步的修改</b>' : '') + '</p>' +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3>导出</h3>' +
      '<p class="form-note" style="margin-top:8px">导出包含全部内容（含草稿与待补录报告）的 JSON，可用于迁移或离线留档。</p>' +
      '<div style="margin-top:16px"><button class="btn btn--dark" type="button" data-export>导出 JSON</button></div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3>导入</h3>' +
      '<p class="form-note" style="margin-top:8px">选择此前导出的 JSON 文件，或直接粘贴内容。导入前会自动生成备份，服务端会逐字段校验结构与引用关系。</p>' +
      '<div class="field" style="margin-top:16px"><label for="imp-file">选择文件</label><input id="imp-file" type="file" accept="application/json,.json"></div>' +
      '<div class="field" style="margin-top:12px"><label for="imp-text">或粘贴 JSON</label><textarea id="imp-text" placeholder=\'{"site": {...}, "products": [...], "reports": [...]}\'></textarea></div>' +
      '<div style="margin-top:16px"><button class="btn btn--ghost" type="button" data-import>导入并覆盖</button></div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<div class="editor-head"><h3>备份与回滚</h3>' +
      '<button class="mini-btn" type="button" data-snapshot>立即备份</button></div>' +
      '<p class="form-note" style="margin-top:8px">每次保存、导入、回滚前都会自动备份，服务端保留最近 30 份。</p>' +
      '<div data-backups style="margin-top:14px"><p class="form-note">正在读取备份列表…</p></div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3>恢复默认内容</h3>' +
      '<p class="form-note" style="margin-top:8px">把内容恢复为出厂种子（示例产品、无报告、无评价）。会先自动备份，可随时回滚。</p>' +
      '<div style="margin-top:16px"><button class="btn btn--line" type="button" data-reset style="color:var(--warn);border-color:rgba(179,38,30,.4)">恢复默认内容</button></div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:20px">' +
      '<h3>访问口令</h3>' +
      '<p class="form-note" style="margin-top:8px">口令以 scrypt 哈希保存在服务端，仅支持在此修改；至少 10 位。</p>' +
      '<div class="admin-form" style="margin-top:16px">' +
      field('pass-cur', '当前口令', 'password', '') +
      field('pass-new', '新口令（至少 10 位）', 'password', '') +
      field('pass-confirm', '再次输入新口令', 'password', '') +
      '</div>' +
      '<div style="margin-top:16px"><button class="btn btn--ghost" type="button" data-save-pass>修改口令</button></div>' +
      '</div>' +

      '<div class="card">' +
      '<div class="editor-head"><h3>操作记录</h3>' +
      '<span class="form-note" style="margin:0">由服务端在保存时记录，不可编辑</span></div>' +
      logHtml(0) +
      '</div>';

    host.querySelector('[data-export]').addEventListener('click', function () {
      global.location.href = '/api/admin/export';
    });

    var fileInput = host.querySelector('#imp-file');
    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { host.querySelector('#imp-text').value = String(reader.result || ''); };
      reader.onerror = function () { UI.toast('文件读取失败', 'err'); };
      reader.readAsText(file);
    });

    host.querySelector('[data-import]').addEventListener('click', function () {
      var text = host.querySelector('#imp-text').value.trim();
      if (!text) { UI.toast('请先选择文件或粘贴 JSON 内容', 'err'); return; }
      if (!global.confirm('导入会覆盖当前全部内容（已自动备份，可回滚），确认继续？')) return;
      var btn = host.querySelector('[data-import]');
      btn.disabled = true;
      Store.importJSON(text).then(function () {
        UI.toast('导入成功');
        renderPanel();
      }).catch(function (err) {
        UI.toast('导入失败：' + ((err && err.message) || ''), 'err');
      }).then(function () { btn.disabled = false; });
    });

    host.querySelector('[data-snapshot]').addEventListener('click', function () {
      var btn = host.querySelector('[data-snapshot]');
      btn.disabled = true;
      Store.createBackup().then(function (name) {
        UI.toast(name ? '已生成备份' : '备份失败');
        renderPanel();
      }).catch(function (err) {
        UI.toast('备份失败：' + ((err && err.message) || ''), 'err');
        btn.disabled = false;
      });
    });

    host.querySelector('[data-reset]').addEventListener('click', function () {
      if (!global.confirm('确认恢复默认内容？当前全部修改将被替换（已自动备份，可回滚）。')) return;
      Store.reset().then(function () {
        UI.toast('已恢复默认内容');
        renderPanel();
      }).catch(function (err) {
        UI.toast('恢复失败：' + ((err && err.message) || ''), 'err');
      });
    });

    host.querySelector('[data-save-pass]').addEventListener('click', function () {
      var cur = host.querySelector('#e-pass-cur').value;
      var a = host.querySelector('#e-pass-new').value;
      var b = host.querySelector('#e-pass-confirm').value;
      if (!cur) { UI.toast('请输入当前口令', 'err'); return; }
      if (a.length < 10) { UI.toast('新口令至少 10 位', 'err'); return; }
      if (a !== b) { UI.toast('两次输入不一致', 'err'); return; }
      var btn = host.querySelector('[data-save-pass]');
      btn.disabled = true;
      Store.changePassword(cur, a).then(function () {
        UI.toast('口令已修改');
        host.querySelector('#e-pass-cur').value = '';
        host.querySelector('#e-pass-new').value = '';
        host.querySelector('#e-pass-confirm').value = '';
      }).catch(function (err) {
        UI.toast((err && err.message) || '修改失败', 'err');
      }).then(function () { btn.disabled = false; });
    });

    paintBackups(host.querySelector('[data-backups]'));
  }

  function paintBackups(slot) {
    if (!slot) return;
    Store.listBackups().then(function (items) {
      if (!items.length) {
        slot.innerHTML = '<p class="form-note">暂无备份。</p>';
        return;
      }
      slot.innerHTML =
        '<div class="table-wrap"><table class="table" style="min-width:0">' +
        '<thead><tr><th class="col-nowrap">时间</th><th>说明</th><th class="col-nowrap">大小</th><th class="col-actions">操作</th></tr></thead><tbody>' +
        items.slice(0, 10).map(function (b) {
          return '<tr>' +
            '<td class="num">' + esc(UI.formatDate(b.at)) + ' ' + esc(String(b.at).slice(11, 16)) + '</td>' +
            '<td>' + esc(b.reason || '自动备份') + '</td>' +
            '<td class="num">' + Math.max(1, Math.round(b.size / 1024)) + ' KB</td>' +
            '<td class="col-actions"><button class="mini-btn" type="button" data-restore-backup="' + esc(b.name) + '">回滚到此版本</button></td>' +
            '</tr>';
        }).join('') +
        '</tbody></table></div>';

      UI.$$('[data-restore-backup]', slot).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var name = btn.getAttribute('data-restore-backup');
          if (!global.confirm('回滚会覆盖当前内容（回滚前会自动再备份一次），确认继续？')) return;
          btn.disabled = true;
          Store.restoreBackup(name).then(function () {
            UI.toast('已回滚到该备份');
            renderPanel();
          }).catch(function (err) {
            UI.toast('回滚失败：' + ((err && err.message) || ''), 'err');
            btn.disabled = false;
          });
        });
      });
    }).catch(function (err) {
      slot.innerHTML = '<p class="form-note">备份列表读取失败：' + esc((err && err.message) || '') + '</p>';
    });
  }

  /* ======================================================================
     启动
     ====================================================================== */
  document.addEventListener('DOMContentLoaded', function () {
    Store.useAdmin();
    Store.ready(function () {
      UI.init('');
      mountSyncBanner();
      if (Store.loadError() && !Store.isAuthed()) {
        renderLogin('无法连接服务端，请确认服务已启动后刷新页面。');
        return;
      }
      if (Store.isAuthed()) renderApp();
      else renderLogin();
    });
  });
})(window);
