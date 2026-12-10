/* ==========================================================================
   Kestrel BioLabs — 数据层（localStorage 持久化，无后端依赖）
   所有页面与后台共用。数据结构见 data.js。
   ========================================================================== */
(function (global) {
  'use strict';

  var KEY = 'kestrel_biolabs_v1';
  var AUTH_KEY = 'kestrel_biolabs_auth';
  var PASS_KEY = 'kestrel_biolabs_passcode';
  var BACKUP_KEY = 'kestrel_biolabs_backup';
  var LOG_LIMIT = 60;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function readRaw() {
    try {
      var raw = global.localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function writeRaw(data) {
    try {
      global.localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (err) {
      return false;
    }
  }

  function isObj(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function asArray(v) {
    return Array.isArray(v) ? v : [];
  }

  function asString(v) {
    return v == null ? '' : String(v);
  }

  /* ---------- 归一化：修补旧数据、脏数据与派生字段 ---------- */
  function normalize(data) {
    var def = global.KB_DEFAULT_DATA;

    /* 统计项：旧数据缺少 k 字段时按顺序回填 */
    var stats = asArray(data.site.stats);
    if (!stats.length || !stats.some(function (s) { return s && s.k; })) {
      data.site.stats = clone(def.site.stats);
    } else {
      data.site.stats = stats.filter(isObj).map(function (s) {
        return { k: asString(s.k) || 'custom', n: asString(s.n), unit: asString(s.unit), t: asString(s.t) };
      });
    }

    /* 产品字段兜底 */
    data.products = asArray(data.products).filter(isObj).map(function (p, i) {
      return {
        id: asString(p.id) || ('prod-' + i),
        name: asString(p.name) || 'Untitled entry',
        subtitle: asString(p.subtitle),
        category: asString(p.category),
        formats: asArray(p.formats).map(asString),
        specs: asArray(p.specs).map(asString),
        purity: asString(p.purity),
        batch: asString(p.batch),
        cas: asString(p.cas),
        mw: asString(p.mw),
        sequence: asString(p.sequence),
        appearance: asString(p.appearance),
        addedAt: asString(p.addedAt),
        badge: asString(p.badge),
        rank: isFinite(p.rank) ? Number(p.rank) : 999,
        status: p.status === 'draft' ? 'draft' : 'published',
        featured: !!p.featured,
        image: asString(p.image),
        summary: asString(p.summary),
        description: asArray(p.description).map(asString),
        researchFocus: asArray(p.researchFocus).map(asString),
        storage: asString(p.storage),
        reportIds: []
      };
    });

    /* 报告字段兜底 */
    data.reports = asArray(data.reports).filter(isObj).map(function (r, i) {
      return {
        id: asString(r.id) || ('RPT-' + i),
        productId: asString(r.productId),
        title: asString(r.title) || 'Untitled report',
        type: asString(r.type),
        batch: asString(r.batch),
        lab: asString(r.lab),
        date: asString(r.date),
        result: asString(r.result),
        image: asString(r.image)
      };
    });

    /* reportIds 一律由 reports 反推，避免改绑产品后残留 */
    var byProduct = {};
    data.reports.forEach(function (r) {
      (byProduct[r.productId] = byProduct[r.productId] || []).push(r.id);
    });
    data.products.forEach(function (p) {
      p.reportIds = byProduct[p.id] || [];
    });

    data.categories = asArray(data.categories).filter(isObj).map(function (c, i) {
      return { id: asString(c.id) || ('cat-' + i), name: asString(c.name) || 'Untitled area', en: asString(c.en) };
    });
    data.formats = asArray(data.formats).filter(isObj).map(function (f, i) {
      return { id: asString(f.id) || ('fmt-' + i), name: asString(f.name) || 'Untitled format', en: asString(f.en), note: asString(f.note) };
    });

    data.faqs = asArray(data.faqs).filter(isObj).map(function (f) {
      return { q: asString(f.q), a: asString(f.a) };
    }).filter(function (f) { return f.q; });

    data.reviews = asArray(data.reviews).filter(isObj).map(function (r) {
      return { n: asString(r.n), s: asString(r.s), t: asString(r.t) };
    }).filter(function (r) { return r.n; });

    data.inquiries = asArray(data.inquiries).filter(isObj).map(function (it) {
      return {
        id: asString(it.id),
        createdAt: asString(it.createdAt),
        status: it.status === 'done' ? 'done' : 'new',
        name: asString(it.name),
        org: asString(it.org),
        email: asString(it.email),
        phone: asString(it.phone),
        topic: asString(it.topic),
        message: asString(it.message),
        note: asString(it.note),
        items: asArray(it.items).filter(isObj).map(function (x) {
          return { productId: asString(x.productId), name: asString(x.name), batch: asString(x.batch), spec: asString(x.spec) };
        })
      };
    });

    data.log = asArray(data.log).filter(isObj).slice(0, LOG_LIMIT);

    if (!data.story || !Array.isArray(data.story.items)) {
      data.story = clone(def.story);
    } else {
      data.story.items = data.story.items.filter(isObj).map(function (it) {
        return { n: asString(it.n), t: asString(it.t), d: asString(it.d) };
      });
    }

    return data;
  }

  /* 合并默认数据，保证新增字段在旧数据上也能取到 */
  function mergeDefaults(stored) {
    var def = clone(global.KB_DEFAULT_DATA);
    if (!isObj(stored)) return normalize(def);

    var out = def;
    ['site', 'contact', 'company', 'story'].forEach(function (k) {
      if (isObj(stored[k])) {
        Object.keys(stored[k]).forEach(function (f) {
          if (f === 'stats' || f === 'items') return; /* 由 normalize 处理 */
          out[k][f] = stored[k][f];
        });
      }
    });
    if (Array.isArray(stored.site && stored.site.stats)) out.site.stats = clone(stored.site.stats);
    if (Array.isArray(stored.story && stored.story.items)) out.story.items = clone(stored.story.items);

    ['faqs', 'reviews', 'categories', 'formats', 'products', 'reports', 'inquiries', 'log'].forEach(function (k) {
      if (Array.isArray(stored[k])) out[k] = clone(stored[k]);
    });
    out.version = def.version;
    return normalize(out);
  }

  /* 初始加载：若本地数据的语言标记或种子修订号与当前种子不一致，
     内容回到新种子，咨询记录与操作日志保留。 */
  function loadInitial() {
    var def = global.KB_DEFAULT_DATA;
    var stored = readRaw();
    if (!isObj(stored)) return mergeDefaults(stored);

    var sameLocale = asString(stored.locale) === asString(def.locale);
    var sameSeed = asString(stored.seed) === asString(def.seed);
    if (sameLocale && sameSeed) return mergeDefaults(stored);

    var fresh = clone(def);
    if (Array.isArray(stored.inquiries)) fresh.inquiries = clone(stored.inquiries);
    if (Array.isArray(stored.log)) fresh.log = clone(stored.log);
    var migrated = normalize(fresh);
    writeRaw(migrated);
    return migrated;
  }

  var state = loadInitial();

  function persist() {
    return writeRaw(state);
  }

  function emit() {
    try {
      global.dispatchEvent(new CustomEvent('kb:change'));
    } catch (err) { /* ignore */ }
  }

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function log(action, detail) {
    state.log.unshift({
      at: new Date().toISOString(),
      action: asString(action),
      detail: asString(detail)
    });
    if (state.log.length > LOG_LIMIT) state.log.length = LOG_LIMIT;
  }

  function commit() {
    normalize(state);
    persist();
    emit();
  }

  var Store = {
    /* ---- 读取 ---- */
    getState: function () { return state; },
    getSite: function () { return state.site; },
    getContact: function () { return state.contact; },
    getCompany: function () { return state.company; },
    getStory: function () { return state.story; },
    getFaqs: function () { return state.faqs; },
    getReviews: function () { return state.reviews; },
    getCategories: function () { return state.categories; },
    getFormats: function () { return state.formats; },
    getLog: function () { return state.log; },

    /* 统计项：按 k 自动取实际数量，custom 使用手填值。
       products / reports 口径与前台一致——草稿产品及其报告不计入「已公开」。 */
    getStats: function () {
      var published = {};
      var publishedCount = 0;
      state.products.forEach(function (p) {
        if (p.status !== 'draft') { published[p.id] = true; publishedCount++; }
      });
      var counts = {
        products: publishedCount,
        reports: state.reports.filter(function (r) { return !!published[r.productId]; }).length,
        formats: state.formats.length,
        categories: state.categories.length
      };
      return asArray(state.site.stats).map(function (s) {
        var auto = s.k && s.k !== 'custom' && counts[s.k] != null;
        return {
          k: s.k,
          n: auto ? String(counts[s.k]) : asString(s.n),
          unit: asString(s.unit),
          t: asString(s.t),
          auto: !!auto
        };
      });
    },

    getProducts: function (opts) {
      opts = opts || {};
      var list = state.products.slice();
      if (!opts.includeDraft) {
        list = list.filter(function (p) { return p.status !== 'draft'; });
      }
      if (opts.category && opts.category !== 'all') {
        list = list.filter(function (p) { return p.category === opts.category; });
      }
      if (opts.format && opts.format !== 'all') {
        list = list.filter(function (p) { return (p.formats || []).indexOf(opts.format) !== -1; });
      }
      if (opts.featured) {
        list = list.filter(function (p) { return !!p.featured; });
      }
      if (opts.status && opts.status !== 'all') {
        list = list.filter(function (p) { return (p.status === 'draft' ? 'draft' : 'published') === opts.status; });
      }
      if (opts.q) {
        var q = String(opts.q).toLowerCase().trim();
        list = list.filter(function (p) {
          var hay = [p.name, p.subtitle, p.summary, p.batch, p.cas, (p.researchFocus || []).join(' ')].join(' ').toLowerCase();
          return hay.indexOf(q) !== -1;
        });
      }
      list.sort(function (a, b) { return (a.rank || 999) - (b.rank || 999); });
      return list;
    },

    getProduct: function (id) {
      for (var i = 0; i < state.products.length; i++) {
        if (state.products[i].id === id) return state.products[i];
      }
      return null;
    },

    getReports: function (productId) {
      var list = state.reports.slice();
      if (productId) {
        list = list.filter(function (r) { return r.productId === productId; });
      }
      return list;
    },

    getReport: function (id) {
      for (var i = 0; i < state.reports.length; i++) {
        if (state.reports[i].id === id) return state.reports[i];
      }
      return null;
    },

    getCategory: function (id) {
      for (var i = 0; i < state.categories.length; i++) {
        if (state.categories[i].id === id) return state.categories[i];
      }
      return { id: id, name: id || 'Uncategorised', en: '' };
    },

    getFormat: function (id) {
      for (var i = 0; i < state.formats.length; i++) {
        if (state.formats[i].id === id) return state.formats[i];
      }
      return { id: id, name: id || 'Unknown format', en: '', note: '' };
    },

    /* ---- 产品写入 ---- */
    saveProduct: function (product) {
      if (!product.id) product.id = uid('prod');
      var idx = -1;
      for (var i = 0; i < state.products.length; i++) {
        if (state.products[i].id === product.id) { idx = i; break; }
      }
      if (idx === -1) state.products.push(product);
      else state.products[idx] = product;
      log(idx === -1 ? '新增产品' : '更新产品', product.name);
      commit();
      return product;
    },

    /* 复制产品：生成新编号并置为草稿，排在原条目之后 */
    duplicateProduct: function (id) {
      var src = Store.getProduct(id);
      if (!src) return null;
      var copy = clone(src);
      copy.id = uid('prod');
      copy.name = src.name + ' (copy)';
      copy.status = 'draft';
      copy.featured = false;
      copy.batch = '';
      copy.rank = (src.rank || 999) + 1;
      state.products.push(copy);
      log('复制产品', src.name + ' → ' + copy.name);
      commit();
      return copy;
    },

    deleteProduct: function (id) {
      var p = Store.getProduct(id);
      state.products = state.products.filter(function (x) { return x.id !== id; });
      state.reports = state.reports.filter(function (r) { return r.productId !== id; });
      log('删除产品', p ? p.name : id);
      commit();
    },

    bulkUpdateProducts: function (ids, patch) {
      var set = {};
      ids.forEach(function (id) { set[id] = true; });
      var n = 0;
      state.products.forEach(function (p) {
        if (set[p.id]) { n++; Object.keys(patch).forEach(function (k) { p[k] = patch[k]; }); }
      });
      log('批量修改产品', n + ' 条');
      commit();
      return n;
    },

    bulkDeleteProducts: function (ids) {
      var set = {};
      ids.forEach(function (id) { set[id] = true; });
      var before = state.products.length;
      state.products = state.products.filter(function (p) { return !set[p.id]; });
      state.reports = state.reports.filter(function (r) { return !set[r.productId]; });
      var n = before - state.products.length;
      log('批量删除产品', n + ' 条');
      commit();
      return n;
    },

    /* ---- 报告写入 ---- */
    /* originalId 为编辑前的编号；新建或改号时若编号已被占用则拒绝写入 */
    saveReport: function (report, originalId) {
      var orig = asString(originalId).trim();
      var nextId = asString(report.id).trim() || uid('RPT');
      var existing = Store.getReport(nextId);
      if (existing && nextId !== orig) {
        return { ok: false, error: '报告编号「' + nextId + '」已被占用，请换一个编号' };
      }
      report.id = nextId;

      /* 改号：先移除原编号记录，否则旧编号会残留成一条重复报告 */
      if (orig && orig !== nextId) {
        state.reports = state.reports.filter(function (r) { return r.id !== orig; });
      }

      var idx = -1;
      for (var i = 0; i < state.reports.length; i++) {
        if (state.reports[i].id === report.id) { idx = i; break; }
      }
      if (idx === -1) state.reports.unshift(report);
      else state.reports[idx] = report;

      log(idx === -1 ? '新增报告' : (orig && orig !== nextId ? '改报告编号' : '更新报告'), report.id + ' · ' + report.title);
      commit();
      return { ok: true, report: report };
    },

    deleteReport: function (id) {
      state.reports = state.reports.filter(function (r) { return r.id !== id; });
      log('删除报告', id);
      commit();
    },

    bulkDeleteReports: function (ids) {
      var set = {};
      ids.forEach(function (id) { set[id] = true; });
      var before = state.reports.length;
      state.reports = state.reports.filter(function (r) { return !set[r.id]; });
      var n = before - state.reports.length;
      log('批量删除报告', n + ' 份');
      commit();
      return n;
    },

    /* ---- 方向与剂型 ---- */
    saveCategory: function (cat) {
      if (!cat.id) cat.id = uid('cat');
      var idx = -1;
      for (var i = 0; i < state.categories.length; i++) {
        if (state.categories[i].id === cat.id) { idx = i; break; }
      }
      if (idx === -1) state.categories.push(cat);
      else state.categories[idx] = cat;
      log(idx === -1 ? '新增研究方向' : '更新研究方向', cat.name);
      commit();
      return cat;
    },

    /* 删除方向：关联产品改挂到 fallbackId；未指定时拒绝删除 */
    deleteCategory: function (id, fallbackId) {
      var used = state.products.filter(function (p) { return p.category === id; });
      if (used.length && !fallbackId) {
        return { ok: false, error: '仍有 ' + used.length + ' 个产品使用该方向，请先指定替换方向' };
      }
      if (used.length) {
        used.forEach(function (p) { p.category = fallbackId; });
      }
      var c = Store.getCategory(id);
      state.categories = state.categories.filter(function (x) { return x.id !== id; });
      log('删除研究方向', c.name);
      commit();
      return { ok: true };
    },

    saveFormat: function (fmt) {
      if (!fmt.id) fmt.id = uid('fmt');
      var idx = -1;
      for (var i = 0; i < state.formats.length; i++) {
        if (state.formats[i].id === fmt.id) { idx = i; break; }
      }
      if (idx === -1) state.formats.push(fmt);
      else state.formats[idx] = fmt;
      log(idx === -1 ? '新增剂型' : '更新剂型', fmt.name);
      commit();
      return fmt;
    },

    deleteFormat: function (id) {
      var used = state.products.filter(function (p) { return (p.formats || []).indexOf(id) !== -1; });
      if (used.length) {
        return { ok: false, error: '仍有 ' + used.length + ' 个产品使用该剂型，请先在产品中取消勾选' };
      }
      var f = Store.getFormat(id);
      state.formats = state.formats.filter(function (x) { return x.id !== id; });
      log('删除剂型', f.name);
      commit();
      return { ok: true };
    },

    /* ---- 站点配置写入 ---- */
    updateSite: function (patch) {
      Object.keys(patch).forEach(function (k) { state.site[k] = patch[k]; });
      log('更新站点文案', patch.heroTitle ? '首屏' : Object.keys(patch).join('、'));
      commit();
    },
    updateContact: function (patch) {
      Object.keys(patch).forEach(function (k) { state.contact[k] = patch[k]; });
      log('更新联系方式', '');
      commit();
    },
    updateCompany: function (patch) {
      Object.keys(patch).forEach(function (k) { state.company[k] = patch[k]; });
      log('更新公司信息', '');
      commit();
    },
    updateStory: function (patch) {
      Object.keys(patch).forEach(function (k) { state.story[k] = patch[k]; });
      log('更新品牌叙事', '');
      commit();
    },
    saveFaqs: function (list) { state.faqs = list; log('更新常见问题', list.length + ' 条'); commit(); },
    saveReviews: function (list) { state.reviews = list; log('更新使用反馈', list.length + ' 条'); commit(); },

    /* ---- 咨询 ---- */
    getInquiries: function () { return state.inquiries; },
    addInquiry: function (payload) {
      var item = {
        id: uid('INQ'),
        createdAt: new Date().toISOString(),
        status: 'new',
        name: payload.name || '',
        org: payload.org || '',
        email: payload.email || '',
        phone: payload.phone || '',
        topic: payload.topic || '',
        message: payload.message || '',
        note: '',
        items: payload.items || []
      };
      state.inquiries.unshift(item);
      log('收到咨询', item.name + ' · ' + item.topic);
      commit();
      return item;
    },
    updateInquiry: function (id, patch) {
      state.inquiries.forEach(function (it) {
        if (it.id === id) Object.keys(patch).forEach(function (k) { it[k] = patch[k]; });
      });
      log('更新咨询', id);
      commit();
    },
    deleteInquiry: function (id) {
      state.inquiries = state.inquiries.filter(function (it) { return it.id !== id; });
      log('删除咨询', id);
      commit();
    },
    bulkDeleteInquiries: function (ids) {
      var set = {};
      ids.forEach(function (id) { set[id] = true; });
      var before = state.inquiries.length;
      state.inquiries = state.inquiries.filter(function (it) { return !set[it.id]; });
      var n = before - state.inquiries.length;
      log('批量删除咨询', n + ' 条');
      commit();
      return n;
    },
    clearLog: function () { state.log = []; persist(); emit(); },

    /* ---- 导入导出 / 备份 / 重置 ---- */
    exportJSON: function () {
      return JSON.stringify(state, null, 2);
    },

    /* 校验并导入；失败时抛出可读错误 */
    importJSON: function (text) {
      var parsed;
      try {
        parsed = JSON.parse(text);
      } catch (err) {
        throw new Error('不是合法的 JSON 内容');
      }
      if (!isObj(parsed)) throw new Error('数据格式不正确：顶层必须是对象');
      if (!Array.isArray(parsed.products)) throw new Error('缺少 products 数组');
      if (!Array.isArray(parsed.reports)) throw new Error('缺少 reports 数组');
      if (!isObj(parsed.site)) throw new Error('缺少 site 配置');

      Store.snapshot('导入前自动备份');
      state = mergeDefaults(parsed);
      log('导入数据', '产品 ' + state.products.length + ' · 报告 ' + state.reports.length);
      commit();
    },

    /* 写入一份可回滚的快照 */
    snapshot: function (label) {
      try {
        global.localStorage.setItem(BACKUP_KEY, JSON.stringify({
          at: new Date().toISOString(),
          label: label || '手动备份',
          data: state
        }));
        return true;
      } catch (err) {
        return false;
      }
    },

    getSnapshot: function () {
      try {
        var raw = global.localStorage.getItem(BACKUP_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (err) {
        return null;
      }
    },

    restoreSnapshot: function () {
      var snap = Store.getSnapshot();
      if (!snap || !snap.data) return false;
      state = mergeDefaults(snap.data);
      log('回滚到备份', snap.label || '');
      commit();
      return true;
    },

    reset: function () {
      Store.snapshot('恢复默认前自动备份');
      state = clone(global.KB_DEFAULT_DATA);
      normalize(state);
      log('恢复默认数据', '');
      commit();
    },

    /* ---- 后台会话（前端演示级，仅用于避免误操作，不是安全认证） ---- */
    isAuthed: function () {
      try { return global.sessionStorage.getItem(AUTH_KEY) === '1'; } catch (err) { return false; }
    },
    getPasscode: function () {
      try { return global.localStorage.getItem(PASS_KEY) || 'KB-ADMIN'; } catch (err) { return 'KB-ADMIN'; }
    },
    setPasscode: function (code) {
      try {
        if (code) global.localStorage.setItem(PASS_KEY, code);
        else global.localStorage.removeItem(PASS_KEY);
      } catch (err) { /* ignore */ }
    },
    login: function (code) {
      var ok = String(code || '').trim() === Store.getPasscode();
      try {
        if (ok) global.sessionStorage.setItem(AUTH_KEY, '1');
        else global.sessionStorage.removeItem(AUTH_KEY);
      } catch (err) { /* ignore */ }
      return ok;
    },
    logout: function () {
      try { global.sessionStorage.removeItem(AUTH_KEY); } catch (err) { /* ignore */ }
    }
  };

  global.KBStore = Store;
})(window);
