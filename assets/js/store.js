/* ==========================================================================
   Kestrel BioLabs — 数据层（服务端为唯一数据源）
   --------------------------------------------------------------------------
   - 读取：页面加载时从 /api/content（公开）或 /api/admin/content（后台）拉取
   - 写入：本地立即生效（保证界面响应），随后防抖同步到服务端
   - 冲突：服务端用 rev 做乐观锁，冲突时自动重取 rev 并重试一次
   - 失败：不吞错，通过 sync 状态暴露给界面
   ========================================================================== */
(function (global) {
  'use strict';

  var CONTENT_URL = '/api/content';
  var ADMIN_CONTENT_URL = '/api/admin/content';
  var INQUIRY_URL = '/api/inquiries';
  var LOG_LIMIT = 60;
  var SYNC_DELAY = 320;

  var EMPTY = {
    rev: 0,
    site: {
      brandName: 'KESTREL', brandSub: 'BIOLABS', brandMark: 'K', legalName: '', tagline: '',
      eyebrow: '', heroTitle: '', heroTitleAccent: '', heroSub: '', searchPlaceholder: '',
      popularLabel: '', popularChips: [], noticeText: '', noticeStrong: '',
      ctaPrimary: '', ctaSecondary: '', seoTitle: '', seoDesc: '',
      contentNotice: '', contentNoticeOn: false, stats: []
    },
    contact: {}, company: {}, story: { items: [] },
    faqs: [], reviews: [], categories: [], formats: [], products: [], reports: [], log: []
  };

  var state = clone(EMPTY);
  var inquiries = [];
  var rev = 0;
  var csrf = '';
  var authed = false;
  var mode = 'public';
  var booted = false;
  var booting = null;
  var loadError = null;
  var syncState = { pending: false, error: null, savedAt: null, conflicts: 0 };
  var syncTimer = null;
  var inflight = null;
  var syncListeners = [];
  var changeListeners = [];

  /* ---------------- 工具 ---------------- */

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function asArray(v) { return Array.isArray(v) ? v : []; }
  function asString(v) { return v == null ? '' : String(v); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  function ApiError(status, payload) {
    var err = new Error((payload && payload.error) || ('请求失败（' + status + '）'));
    err.status = status;
    err.code = (payload && payload.code) || 'http_' + status;
    err.payload = payload;
    return err;
  }

  function api(method, url, body) {
    var opts = {
      method: method,
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    if (csrf && method !== 'GET' && method !== 'HEAD') {
      opts.headers['X-CSRF-Token'] = csrf;
    }
    return global.fetch(url, opts).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
        if (!res.ok) throw ApiError(res.status, data);
        return data;
      });
    });
  }

  function notifyChange() {
    for (var i = 0; i < changeListeners.length; i++) {
      try { changeListeners[i](state); } catch (e) { /* ignore */ }
    }
  }

  function notifySync() {
    for (var i = 0; i < syncListeners.length; i++) {
      try { syncListeners[i](syncState); } catch (e) { /* ignore */ }
    }
  }

  /* ---------------- 归一化与派生 ---------------- */

  function adopt(payload, adminView) {
    var src = isObj(payload && payload.content) ? payload.content : (payload || {});
    state = {
      rev: 0,
      site: Object.assign({}, EMPTY.site, isObj(src.site) ? src.site : {}),
      contact: Object.assign({}, src.contact || {}),
      company: Object.assign({}, src.company || {}),
      story: Object.assign({ items: [] }, isObj(src.story) ? src.story : {}),
      faqs: asArray(src.faqs),
      reviews: asArray(src.reviews),
      categories: asArray(src.categories),
      formats: asArray(src.formats),
      products: asArray(src.products).map(function (p) {
        return Object.assign({ reportIds: [] }, p, {
          formats: asArray(p.formats),
          specs: asArray(p.specs),
          description: asArray(p.description),
          researchFocus: asArray(p.researchFocus)
        });
      }),
      reports: asArray(src.reports),
      log: asArray(src.log)
    };
    if (!Array.isArray(state.site.stats)) state.site.stats = [];

    /* reportIds 一律由 reports 反推，避免改绑后残留 */
    var byProduct = {};
    state.reports.forEach(function (r) {
      (byProduct[r.productId] = byProduct[r.productId] || []).push(r.id);
    });
    state.products.forEach(function (p) { p.reportIds = byProduct[p.id] || []; });

    rev = payload && typeof payload.rev === 'number' ? payload.rev : 0;
    state.rev = rev;
    if (adminView && Array.isArray(payload.inquiries)) inquiries = payload.inquiries;
    if (payload && payload.updatedAt) syncState.savedAt = payload.updatedAt;
    return state;
  }

  /* ---------------- 启动 ---------------- */

  function bootPublic() {
    return api('GET', CONTENT_URL).then(function (payload) {
      adopt(payload, false);
      loadError = null;
    }).catch(function (err) {
      loadError = err;
      adopt(EMPTY, false);
    }).then(function () {
      booted = true;
      return Store;
    });
  }

  function bootAdmin() {
    return api('GET', '/api/admin/session').then(function (session) {
      authed = Boolean(session && session.authed);
      csrf = (session && session.csrf) || '';
      if (!authed) {
        adopt(EMPTY, false);
        booted = true;
        return Store;
      }
      return api('GET', ADMIN_CONTENT_URL).then(function (payload) {
        adopt(payload, true);
        loadError = null;
        booted = true;
        return Store;
      });
    }).catch(function (err) {
      authed = false;
      loadError = err;
      adopt(EMPTY, false);
      booted = true;
      return Store;
    });
  }

  function ready(callback) {
    if (!booting) {
      booting = mode === 'admin' ? bootAdmin() : bootPublic();
    }
    return booting.then(function (store) {
      if (typeof callback === 'function') {
        try { callback(store); } catch (e) { console.error(e); }
      }
      return store;
    });
  }

  /* ---------------- 同步 ---------------- */

  function scheduleSync() {
    syncState.pending = true;
    syncState.error = null;
    notifySync();
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(function () { flush(); }, SYNC_DELAY);
  }

  function flush(retry) {
    if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
    if (!syncState.pending) return Promise.resolve(true);
    if (inflight) return inflight;

    var payload = { rev: rev, content: state };
    inflight = api('PUT', ADMIN_CONTENT_URL, payload).then(function (res) {
      inflight = null;
      rev = res.rev;
      state.rev = rev;
      syncState.pending = false;
      syncState.error = null;
      syncState.savedAt = res.updatedAt || new Date().toISOString();
      /* 操作记录由服务端生成，这里只把刚写入的那条并进本地列表 */
      if (res.log && res.log.length) {
        state.log = res.log.concat(state.log).slice(0, LOG_LIMIT);
      }
      notifySync();
      return true;
    }).catch(function (err) {
      inflight = null;
      if (err.code === 'rev_conflict' && !retry) {
        /* 服务端 rev 变过（例如期间收到新询盘），取回最新 rev 后重试一次 */
        syncState.conflicts += 1;
        return api('GET', ADMIN_CONTENT_URL).then(function (fresh) {
          rev = fresh.rev;
          state.rev = rev;
          if (Array.isArray(fresh.inquiries)) inquiries = fresh.inquiries;
          return flush(true);
        });
      }
      syncState.pending = false;
      syncState.error = err;
      notifySync();
      return false;
    });
    return inflight;
  }

  /* ---------------- 本地写操作辅助 ---------------- */

  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function commit() {
    state.rev = rev;
    notifyChange();
    scheduleSync();
  }

  /* ---------------- 读取接口 ---------------- */

  var Store = {
    mode: function () { return mode; },
    useAdmin: function () { mode = 'admin'; booting = null; return Store; },
    ready: ready,
    isBooted: function () { return booted; },
    loadError: function () { return loadError; },
    onChange: function (fn) { if (typeof fn === 'function') changeListeners.push(fn); },
    onSync: function (fn) {
      if (typeof fn !== 'function') return;
      syncListeners.push(fn);
      try { fn(syncState); } catch (e) { /* ignore */ }
    },
    syncState: function () { return syncState; },
    flush: function () { return flush(); },
    reload: function () {
      booting = null;
      booted = false;
      return ready();
    },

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
    getRev: function () { return rev; },

    getStats: function () {
      var published = {};
      var publishedCount = 0;
      state.products.forEach(function (p) {
        if (p.status !== 'draft') { published[p.id] = true; publishedCount++; }
      });
      var counts = {
        products: publishedCount,
        reports: state.reports.filter(function (r) {
          return !!published[r.productId] && r.status !== 'pending';
        }).length,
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

    /* ---- 产品 ---- */
    saveProduct: function (product) {
      if (!product.id) product.id = uid('prod');
      var idx = -1;
      for (var i = 0; i < state.products.length; i++) {
        if (state.products[i].id === product.id) { idx = i; break; }
      }
      if (idx === -1) state.products.push(product);
      else state.products[idx] = product;
      commit();
      return product;
    },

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
      commit();
      return copy;
    },

    deleteProduct: function (id) {
      var p = Store.getProduct(id);
      state.products = state.products.filter(function (x) { return x.id !== id; });
      state.reports = state.reports.filter(function (r) { return r.productId !== id; });
      commit();
    },

    bulkUpdateProducts: function (ids, patch) {
      var set = {};
      ids.forEach(function (id) { set[id] = true; });
      var n = 0;
      state.products.forEach(function (p) {
        if (set[p.id]) { n++; Object.keys(patch).forEach(function (k) { p[k] = patch[k]; }); }
      });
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
      commit();
      return n;
    },

    /* ---- 报告 ---- */
    saveReport: function (report, originalId) {
      var orig = asString(originalId).trim();
      var nextId = asString(report.id).trim().toUpperCase() || uid('RPT').toUpperCase();
      var existing = Store.getReport(nextId);
      if (existing && nextId !== orig) {
        return { ok: false, error: '报告编号「' + nextId + '」已被占用，请换一个编号' };
      }
      report.id = nextId;

      if (orig && orig !== nextId) {
        state.reports = state.reports.filter(function (r) { return r.id !== orig; });
      }

      var idx = -1;
      for (var i = 0; i < state.reports.length; i++) {
        if (state.reports[i].id === report.id) { idx = i; break; }
      }
      if (idx === -1) state.reports.unshift(report);
      else state.reports[idx] = report;

      commit();
      return { ok: true, report: report };
    },

    deleteReport: function (id) {
      state.reports = state.reports.filter(function (r) { return r.id !== id; });
      commit();
    },

    bulkDeleteReports: function (ids) {
      var set = {};
      ids.forEach(function (id) { set[id] = true; });
      var before = state.reports.length;
      state.reports = state.reports.filter(function (r) { return !set[r.id]; });
      var n = before - state.reports.length;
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
      commit();
      return cat;
    },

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
      commit();
      return { ok: true };
    },

    /* ---- 站点内容 ---- */
    updateSite: function (patch) {
      Object.keys(patch).forEach(function (k) { state.site[k] = patch[k]; });
      commit();
    },
    updateContact: function (patch) {
      Object.keys(patch).forEach(function (k) { state.contact[k] = patch[k]; });
      commit();
    },
    updateCompany: function (patch) {
      Object.keys(patch).forEach(function (k) { state.company[k] = patch[k]; });
      commit();
    },
    updateStory: function (patch) {
      Object.keys(patch).forEach(function (k) { state.story[k] = patch[k]; });
      commit();
    },
    saveFaqs: function (list) { state.faqs = list; commit(); },
    saveReviews: function (list) { state.reviews = list; commit(); },

    /* ---- 咨询 ---- */
    getInquiries: function () { return inquiries; },

    addInquiry: function (payload) {
      /* 访客端：提交到服务端，成功后把返回记录并入本地 */
      var body = {
        name: payload.name, org: payload.org, email: payload.email, phone: payload.phone,
        topic: payload.topic, message: payload.message, items: payload.items || [],
        hp: payload.hp || '', elapsed: payload.elapsed,
        source: global.location ? global.location.pathname : ''
      };
      return api('POST', INQUIRY_URL, body).then(function (res) {
        return { id: res.id, createdAt: res.createdAt };
      });
    },

    updateInquiry: function (id, patch) {
      return api('PATCH', '/api/admin/inquiries/' + encodeURIComponent(id), patch).then(function (res) {
        for (var i = 0; i < inquiries.length; i++) {
          if (inquiries[i].id === id) {
            inquiries[i] = res.item;
            break;
          }
        }
        notifyChange();
        return res.item;
      });
    },

    deleteInquiry: function (id) {
      return api('DELETE', '/api/admin/inquiries/' + encodeURIComponent(id)).then(function () {
        inquiries = inquiries.filter(function (it) { return it.id !== id; });
        notifyChange();
      });
    },

    bulkDeleteInquiries: function (ids) {
      return api('POST', '/api/admin/inquiries/bulk', { ids: ids, action: 'delete' }).then(function (res) {
        var set = {};
        ids.forEach(function (id) { set[id] = true; });
        inquiries = inquiries.filter(function (it) { return !set[it.id]; });
        notifyChange();
        return res.affected;
      });
    },

    markInquiries: function (ids, status) {
      return api('POST', '/api/admin/inquiries/bulk', { ids: ids, action: status === 'done' ? 'done' : 'new' })
        .then(function (res) {
          var set = {};
          ids.forEach(function (id) { set[id] = true; });
          inquiries.forEach(function (it) { if (set[it.id]) it.status = status; });
          notifyChange();
          return res.affected;
        });
    },

    /* ---- 导入导出 / 备份 ---- */
    exportJSON: function () { return JSON.stringify(state, null, 2); },

    importJSON: function (text) {
      var parsed;
      try {
        parsed = JSON.parse(text);
      } catch (err) {
        return Promise.reject(new Error('不是合法的 JSON 内容'));
      }
      if (!isObj(parsed)) return Promise.reject(new Error('数据格式不正确：顶层必须是对象'));
      if (!Array.isArray(parsed.products)) return Promise.reject(new Error('缺少 products 数组'));
      if (!Array.isArray(parsed.reports)) return Promise.reject(new Error('缺少 reports 数组'));
      if (!isObj(parsed.site)) return Promise.reject(new Error('缺少 site 配置'));

      return api('POST', '/api/admin/import', { content: parsed }).then(function (res) {
        return Store.reload().then(function () { return res; });
      });
    },

    listBackups: function () {
      return api('GET', '/api/admin/backups').then(function (res) { return res.items || []; });
    },

    createBackup: function () {
      return api('POST', '/api/admin/backups', {}).then(function (res) { return res.name; });
    },

    restoreBackup: function (name) {
      return api('POST', '/api/admin/backups/restore', { name: name }).then(function (res) {
        return Store.reload().then(function () { return res; });
      });
    },

    reset: function () {
      return api('POST', '/api/admin/reset', {}).then(function (res) {
        return Store.reload().then(function () { return res; });
      });
    },

    uploadImage: function (dataUrl) {
      return api('POST', '/api/admin/uploads', { dataUrl: dataUrl }).then(function (res) {
        return res.url;
      });
    },

    /* ---- 会话 ---- */
    isAuthed: function () { return authed; },

    session: function () {
      return api('GET', '/api/admin/session').then(function (res) {
        authed = Boolean(res && res.authed);
        csrf = (res && res.csrf) || '';
        return authed;
      }).catch(function () {
        authed = false;
        return false;
      });
    },

    login: function (password) {
      return api('POST', '/api/admin/login', { password: password }).then(function (res) {
        authed = true;
        csrf = res.csrf || '';
        return true;
      }).catch(function (err) {
        authed = false;
        throw err;
      });
    },

    logout: function () {
      return api('POST', '/api/admin/logout', {}).catch(function () { /* 已失效也视为成功 */ })
        .then(function () {
          authed = false;
          csrf = '';
          inquiries = [];
        });
    },

    changePassword: function (current, next) {
      return api('POST', '/api/admin/password', { current: current, next: next });
    }
  };

  /* 离开页面前尽量把未同步的修改送出去 */
  if (global.addEventListener) {
    global.addEventListener('beforeunload', function (e) {
      if (syncState.pending) {
        flush();
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    });
  }

  global.KBStore = Store;
})(window);
