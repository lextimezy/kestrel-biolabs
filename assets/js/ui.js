/* ==========================================================================
   Kestrel BioLabs — 公共 UI：页头/页脚、导航、产品卡片、搜索、咨询清单、提示
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.KBStore;

  /* ---------- 文案：前台英文 / 后台中文，按 <html lang> 选择 ---------- */
  var LANG = (function () {
    var l = (document.documentElement.getAttribute('lang') || '').toLowerCase();
    return l.indexOf('zh') === 0 ? 'zh' : 'en';
  })();

  var STR = {
    zh: {
      skip: '跳到主要内容',
      openMenu: '打开菜单',
      home: '首页',
      products: '产品中心',
      reports: '检测报告',
      about: '关于我们',
      contact: '联系咨询',
      submitEnquiry: '提交咨询',
      openSearch: '打开搜索',
      openInquiryList: '打开咨询清单',
      searchShort: '搜索化合物、批次号…',
      searchLong: '搜索化合物、别名、批次号…',
      byFormat: '按剂型',
      byArea: '按研究方向',
      popular: '常被检索',
      viewAllProducts: '查看全部产品 →',
      itemsUnit: '项',
      trustTraceable: '批次可追溯',
      trustReportsPublic: '报告公开',
      trustColdChain: '冷链可选',
      trustResearchOnly: '仅供研究使用',
      allProducts: '全部产品',
      formatVial: '冻干西林瓶',
      formatPen: '预充式注射笔',
      catSupplies: '实验耗材',
      docsAndCompany: '资料与公司',
      reportLibrary: '检测报告库',
      qualityPrinciples: '质量准则',
      requestDocs: '资料索取',
      adminConsole: '后台控制',
      contactDetails: '联系方式',
      footerDisclaimer: '合规声明：本站展示的全部产品<b>仅供实验室研究使用</b>，不得用于人体或动物疾病的诊断、治疗或预防。本站不提供在线下单、购物车与支付功能，页面内容不构成任何医疗建议。使用者须自行确认所在地区、所属机构的相关规定。',
      footerLegalNote: '页面内容由站点运营方维护，如有疑问可通过联系方式核实。',
      contactNotListed: '联系方式请通过咨询表单获取',
      viewDetailOf: '查看 {name} 详情',
      productImageAlt: '{name} 产品示意图',
      hasPen: '含笔剂型',
      viewData: '查看资料',
      inList: '已在清单',
      addToList: '加入咨询',
      reportCoverAlt: '{title} 报告封面（占位）',
      reportId: '报告编号',
      batchNo: '批次号',
      testingLab: '检测机构',
      testDate: '检测日期',
      result: '结果',
      relatedProduct: '对应产品',
      reportPlaceholderNote: '本页仅展示报告摘要，用于快速核对批次与结果。原始报告文件可应要求提供。',
      viewRelatedProduct: '查看对应产品 →',
      siteSearch: '站内搜索',
      closeSearch: '关闭搜索',
      searchHints: '↑ ↓ 选择 · Enter 打开 · Esc 关闭',
      searchEmpty: '未找到匹配的产品。可尝试搜索化合物通用名或批次号。',
      searchSeeAll: '在产品中心查看全部结果 →',
      inquiryList: '咨询清单',
      close: '关闭',
      drawerNote: '咨询清单仅用于整理您关注的产品，不涉及价格、订单与支付。',
      drawerCta: '带着清单去咨询 →',
      drawerEmpty: '清单为空。可在产品卡片或详情页点击「加入咨询」。',
      removeItem: '移除 {name}',
      clearList: '清空清单',
      mobileMenu: '移动端菜单',
      closeMenu: '关闭菜单',
      navLabel: '导航',
      mainNav: '主导航',
      other: '其他',
      toastAdded: '已加入咨询清单',
      toastAlready: '该产品已在咨询清单中',
      contentNoticeLabel: '内容提示',
      loadErrorTitle: '内容加载失败',
      loadErrorBody: '页面数据暂时无法获取，请检查网络后重试。',
      retry: '重试',
      noReports: '暂无已公开的检测报告。',
      noReportsHint: '报告录入后会自动出现在这里，并可按批次号检索。',
      noReviews: '暂无已核实的用户反馈。',
      noReviewsHint: '我们只展示可核实的反馈，未经验证的评论不会出现在页面上。',
      reportLibraryTitle: '按批次号核对的检测报告',
      askForDocs: '索取资料包',
      testingEyebrow: '第三方检测',
      testingTitle: '检测报告，',
      testingTitleAccent: '按批次公开',
      testingLead: '每份报告都写明样品批次号、检测项目与结果，可以逐条对照产品标签核对。原始报告文件可应要求提供。',
      feedbackEyebrow: '用户反馈',
      feedbackTitle: '研究者怎么评价',
      feedbackLead: '只展示可核实来源的反馈，并标注其身份与所属机构类型。',
      sampleBadge: '示例',
      pendingBadge: '待补录',
      declaredLabel: '供应商声明值'
    },
    en: {
      skip: 'Skip to main content',
      openMenu: 'Open menu',
      home: 'Home',
      products: 'Product centre',
      reports: 'Test reports',
      about: 'About us',
      contact: 'Contact',
      submitEnquiry: 'Submit an enquiry',
      openSearch: 'Open search',
      openInquiryList: 'Open enquiry list',
      searchShort: 'Search compounds, batch no.…',
      searchLong: 'Search compounds, aliases, batch no.…',
      byFormat: 'By format',
      byArea: 'By research area',
      popular: 'Frequently searched',
      viewAllProducts: 'View all products →',
      itemsUnit: 'items',
      trustTraceable: 'Batch-traceable',
      trustReportsPublic: 'Reports published',
      trustColdChain: 'Cold chain available',
      trustResearchOnly: 'Research use only',
      allProducts: 'All products',
      formatVial: 'Lyophilised vials',
      formatPen: 'Pre-filled pens',
      catSupplies: 'Lab supplies',
      docsAndCompany: 'Documentation & company',
      reportLibrary: 'Test report library',
      qualityPrinciples: 'Quality principles',
      requestDocs: 'Request documentation',
      adminConsole: 'Admin console',
      contactDetails: 'Contact details',
      footerDisclaimer: 'Compliance notice: every product shown on this site is <b>for laboratory research use only</b> and must not be used to diagnose, treat or prevent disease in humans or animals. This site offers no online ordering, cart or payment, and nothing here constitutes medical advice. Users are responsible for confirming the rules that apply in their region and institution.',
      footerLegalNote: 'Page content is maintained by the site operator. Contact us if you need anything on this page verified.',
      contactNotListed: 'Get in touch through the enquiry form',
      viewDetailOf: 'View details for {name}',
      productImageAlt: 'Product illustration: {name}',
      hasPen: 'Pen available',
      viewData: 'View data',
      inList: 'In your list',
      addToList: 'Add to enquiry',
      reportCoverAlt: 'Report cover: {title}',
      reportId: 'Report no.',
      batchNo: 'Batch no.',
      testingLab: 'Testing laboratory',
      testDate: 'Test date',
      result: 'Result',
      relatedProduct: 'Related product',
      reportPlaceholderNote: 'This view shows the report summary for a quick batch-and-result check. The original report file is available on request.',
      viewRelatedProduct: 'View the related product →',
      siteSearch: 'Site search',
      closeSearch: 'Close search',
      searchHints: '↑ ↓ to select · Enter to open · Esc to close',
      searchEmpty: 'No matching products. Try a generic compound name or a batch number.',
      searchSeeAll: 'See all results in the product centre →',
      inquiryList: 'Enquiry list',
      close: 'Close',
      drawerNote: 'The enquiry list only collects the products you are interested in. It involves no pricing, orders or payment.',
      drawerCta: 'Send this list as an enquiry →',
      drawerEmpty: 'Your list is empty. Use "Add to enquiry" on a product card or detail page.',
      removeItem: 'Remove {name}',
      clearList: 'Clear list',
      mobileMenu: 'Mobile menu',
      closeMenu: 'Close menu',
      navLabel: 'Navigation',
      mainNav: 'Main navigation',
      other: 'Other',
      toastAdded: 'Added to your enquiry list',
      toastAlready: 'This product is already in your enquiry list',
      contentNoticeLabel: 'Content notice',
      loadErrorTitle: 'Content could not be loaded',
      loadErrorBody: 'The page data is temporarily unavailable. Check your connection and try again.',
      retry: 'Retry',
      noReports: 'No test reports have been published yet.',
      noReportsHint: 'Reports appear here automatically once they are entered, and can be searched by batch number.',
      noReviews: 'No verified feedback has been published yet.',
      noReviewsHint: 'Only feedback we can verify is shown here. Unverified comments are never published.',
      reportLibraryTitle: 'Test reports you can check by batch number',
      askForDocs: 'Request the documentation pack',
      testingEyebrow: 'Third-party testing',
      testingTitle: 'Test reports,',
      testingTitleAccent: 'published per batch',
      testingLead: 'Every report states the sample batch number, the test items and the results, so you can compare it line by line against the product label. Original report files are available on request.',
      feedbackEyebrow: 'Feedback',
      feedbackTitle: 'What researchers say',
      feedbackLead: 'Only feedback with a verifiable source is shown, together with the reviewer’s role and organisation type.',
      sampleBadge: 'Sample',
      pendingBadge: 'Pending',
      declaredLabel: 'Declared by supplier'
    }
  };

  /* 取文案；vars 中的 {key} 占位会被替换 */
  function t(key, vars) {
    var s = STR[LANG] && STR[LANG][key];
    if (s == null) s = STR.en[key];
    if (s == null) s = key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.split('{' + k + '}').join(vars[k]);
      });
    }
    return s;
  }

  /* ---------- 工具 ---------- */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* 富文本白名单：先整体转义，再放行 <b> <em> <br> 三个标签 */
  function safeHtml(str) {
    return esc(str)
      .replace(/&lt;(\/?)(b|em)&gt;/gi, '<$1$2>')
      .replace(/&lt;br\s*\/?&gt;/gi, '<br>');
  }

  /* ---------- 弹层：滚动锁 + 焦点记忆 ---------- */
  var overlayStack = [];

  function lockScroll() {
    if (overlayStack.length) return;
    var sbw = global.innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.setProperty('--sbw', (sbw > 0 ? sbw : 0) + 'px');
    document.body.classList.add('is-locked');
  }

  function unlockScroll() {
    if (overlayStack.length) return;
    document.body.classList.remove('is-locked');
    document.documentElement.style.removeProperty('--sbw');
  }

  /* 打开一个弹层：记录触发元素，锁滚动，聚焦首个可交互元素，并限制 Tab 不逃出弹层 */
  function focusables(el) {
    return $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', el)
      .filter(function (node) { return node.offsetParent !== null || node === document.activeElement; });
  }

  function trapFocus(e) {
    if (e.key !== 'Tab') return;
    var el = e.currentTarget;
    var list = focusables(el);
    if (!list.length) { e.preventDefault(); return; }
    var first = list[0];
    var last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function openOverlay(el, trigger, focusSel) {
    if (!el || !el.hidden) return;
    overlayStack.push({ el: el, trigger: trigger || document.activeElement });
    el.hidden = false;
    if (!el.__kbTrap) {
      el.addEventListener('keydown', trapFocus);
      el.__kbTrap = true;
    }
    lockScroll();
    var target = focusSel ? $(focusSel, el) : null;
    if (!target) target = $('input, button, [href], select, textarea', el);
    if (target) setTimeout(function () { target.focus(); }, 20);
  }

  function closeOverlay(el) {
    if (!el || el.hidden) return;
    el.hidden = true;
    var idx = -1;
    for (var i = 0; i < overlayStack.length; i++) {
      if (overlayStack[i].el === el) { idx = i; break; }
    }
    var entry = idx > -1 ? overlayStack.splice(idx, 1)[0] : null;
    unlockScroll();
    if (entry && entry.trigger && entry.trigger.focus) {
      try { entry.trigger.focus(); } catch (err) { /* ignore */ }
    }
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function debounce(fn, wait) {
    var t = null;
    return function () {
      var args = arguments;
      var self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, wait || 200);
    };
  }

  /* 滚动到指定元素；用户开启「减少动效」时改为即时滚动 */
  function scrollToEl(el, block) {
    if (!el || !el.scrollIntoView) return;
    var calm = false;
    try { calm = global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (err) { /* ignore */ }
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: block || 'start' });
  }

  function formatDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  /* ---------- 占位图片（SVG data URI，可被 product.image 覆盖） ---------- */
  function placeholderImage(opts) {
    opts = opts || {};
    var label = opts.label || 'PRODUCT';
    var sub = opts.sub || '';
    var tone = opts.tone === 'dark' ? 'dark' : 'light';
    var kind = opts.kind || 'vial';
    var w = opts.w || 800;
    var h = opts.h || 600;

    var bg = tone === 'dark' ? '#141210' : '#f6f3ea';
    var fg = tone === 'dark' ? '#e9d48f' : '#141210';
    var accent = '#c7a33a';
    var muted = tone === 'dark' ? '#8f8468' : '#8f8468';

    var art = '';
    if (kind === 'pen') {
      art =
        '<g transform="translate(260,150)">' +
        '<rect x="0" y="90" width="280" height="86" rx="43" fill="' + fg + '" opacity="0.92"/>' +
        '<rect x="0" y="90" width="96" height="86" rx="43" fill="' + accent + '"/>' +
        '<rect x="150" y="112" width="96" height="42" rx="8" fill="#fff" opacity="0.9"/>' +
        '<rect x="280" y="118" width="26" height="30" rx="6" fill="' + muted + '"/>' +
        '<rect x="306" y="128" width="8" height="10" rx="2" fill="' + muted + '"/>' +
        '</g>';
    } else if (kind === 'doc') {
      art =
        '<g transform="translate(255,46) scale(0.95)">' +
        '<rect x="0" y="0" width="300" height="400" rx="10" fill="#fff" stroke="' + accent + '" stroke-width="2"/>' +
        '<rect x="34" y="44" width="180" height="14" rx="4" fill="' + fg + '" opacity="0.85"/>' +
        '<rect x="34" y="74" width="232" height="8" rx="4" fill="' + muted + '" opacity="0.5"/>' +
        '<rect x="34" y="92" width="200" height="8" rx="4" fill="' + muted + '" opacity="0.5"/>' +
        '<polyline points="34,300 90,250 140,280 200,190 266,230" fill="none" stroke="' + accent + '" stroke-width="3"/>' +
        '<rect x="34" y="330" width="120" height="10" rx="4" fill="' + muted + '" opacity="0.6"/>' +
        '<circle cx="236" cy="336" r="24" fill="none" stroke="' + accent + '" stroke-width="3"/>' +
        '</g>';
    } else if (kind === 'lab') {
      art =
        '<g transform="translate(230,140)">' +
        '<rect x="40" y="150" width="260" height="170" rx="14" fill="none" stroke="' + fg + '" stroke-width="4" opacity="0.8"/>' +
        '<rect x="70" y="180" width="200" height="110" rx="8" fill="' + accent + '" opacity="0.25"/>' +
        '<rect x="120" y="60" width="100" height="90" rx="10" fill="none" stroke="' + fg + '" stroke-width="4" opacity="0.8"/>' +
        '<line x1="120" y1="105" x2="220" y2="105" stroke="' + accent + '" stroke-width="3"/>' +
        '</g>';
    } else {
      art =
        '<g transform="translate(310,120)">' +
        '<rect x="52" y="0" width="76" height="44" rx="8" fill="' + accent + '"/>' +
        '<rect x="60" y="44" width="60" height="34" fill="' + fg + '" opacity="0.85"/>' +
        '<rect x="30" y="78" width="120" height="250" rx="18" fill="#fff" stroke="' + fg + '" stroke-width="4" opacity="0.9"/>' +
        '<rect x="30" y="150" width="120" height="120" fill="' + accent + '" opacity="0.22"/>' +
        '<rect x="44" y="176" width="92" height="58" rx="6" fill="#fff" stroke="' + accent + '" stroke-width="2"/>' +
        '</g>';
    }

    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 800 600">' +
      '<rect width="800" height="600" fill="' + bg + '"/>' +
      '<circle cx="400" cy="300" r="230" fill="' + accent + '" opacity="0.06"/>' +
      art +
      '<text x="400" y="' + (h - 96) + '" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="30" font-weight="700" fill="' + fg + '">' + esc(label) + '</text>' +
      '<text x="400" y="' + (h - 58) + '" text-anchor="middle" font-family="monospace" font-size="18" fill="' + muted + '">' + esc(sub) + '</text>' +
      '</svg>';

    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  /* 图片地址消毒：只放行站内路径与 http(s)，其余一律回落到占位图。
     服务端已经做过一次校验，这里是纵深防御——即使数据被绕过写入，也不会撑破属性。 */
  function safeImageUrl(value) {
    var s = String(value == null ? '' : value).trim();
    if (!s) return '';
    if (/["'<>`\s\\]/.test(s)) return '';
    if (s.charAt(0) === '/') {
      if (s.indexOf('//') === 0 || s.indexOf('..') !== -1) return '';
      return /^\/[A-Za-z0-9._\-\/]+$/.test(s) ? s : '';
    }
    if (/^https?:\/\/[^\s"'<>`\\]+$/i.test(s)) return s;
    return '';
  }

  function productImage(product, opts) {
    opts = opts || {};
    var custom = product ? safeImageUrl(product.image) : '';
    if (custom) return custom;
    var isPen = opts.kind === 'pen' || ((product.formats || []).length === 1 && product.formats[0] === 'pen');
    return placeholderImage({
      label: product ? product.name : 'PRODUCT',
      sub: product ? product.batch || '' : '',
      kind: isPen ? 'pen' : 'vial',
      tone: opts.tone || 'light'
    });
  }

  function reportImage(report) {
    var custom = report ? safeImageUrl(report.image) : '';
    if (custom) return custom;
    return placeholderImage({ label: report ? report.type : 'REPORT', sub: report ? report.batch : '', kind: 'doc' });
  }

  /* ---------- 检测报告弹窗（产品详情页与报告库共用） ---------- */
  function mountReportModal() {
    var modal = document.getElementById('reportModal');
    if (!modal) return null;
    if (modal.__kbReportApi) return modal.__kbReportApi;
    var body = $('[data-report-body]', modal);

    function row(k, v) {
      return '<tr><th>' + esc(k) + '</th><td>' + esc(v || '—') + '</td></tr>';
    }

    function open(id, trigger) {
      var r = Store.getReport(id);
      if (!r) return false;
      var p = Store.getProduct(r.productId);
      body.innerHTML =
        '<div class="report-modal-grid">' +
        '<img src="' + reportImage(r) + '" alt="' + t('reportCoverAlt', { title: esc(r.title) }) + '" width="600" height="800">' +
        '<div><p class="eyebrow">' + esc(r.type) + '</p>' +
        '<h2 class="report-modal__t">' + esc(r.title) + '</h2>' +
        '<table class="prose report-modal__table"><tbody>' +
        row(t('reportId'), r.id) + row(t('batchNo'), r.batch) + row(t('testingLab'), r.lab) +
        row(t('testDate'), r.date) + row(t('result'), r.result) +
        (p ? row(t('relatedProduct'), p.name) : '') +
        '</tbody></table>' +
        '<p class="field__hint" style="margin-top:12px">' + t('reportPlaceholderNote') + '</p>' +
        (p ? '<a class="btn btn--ghost btn--sm" style="margin-top:16px" href="product.html?id=' + esc(p.id) + '">' + t('viewRelatedProduct') + '</a>' : '') +
        '</div></div>';
      openOverlay(modal, trigger, '[data-close-report]');
      return true;
    }

    function close() { closeOverlay(modal); }

    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-open-report]');
      if (trigger) { open(trigger.getAttribute('data-open-report'), trigger); return; }
      if (e.target.closest('[data-close-report]')) close();
    });
    global.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) close(); });

    modal.__kbReportApi = { open: open, close: close };
    return modal.__kbReportApi;
  }

  /* 首屏主视觉：透明背景的示意图，避免出现图片底框 */
  function heroArt(kind) {
    var svg;
    if (kind === 'pen') {
      svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 300" width="560" height="300">' +
        '<rect x="40" y="110" width="420" height="90" rx="45" fill="#141210" opacity="0.92"/>' +
        '<rect x="40" y="110" width="130" height="90" rx="45" fill="#c7a33a"/>' +
        '<rect x="220" y="132" width="150" height="46" rx="8" fill="#ffffff" opacity="0.92"/>' +
        '<rect x="460" y="140" width="40" height="30" rx="6" fill="#8f8468"/>' +
        '<rect x="500" y="150" width="14" height="10" rx="2" fill="#8f8468"/>' +
        '</svg>';
    } else {
      svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 560" width="400" height="560">' +
        '<rect x="160" y="20" width="80" height="52" rx="10" fill="#c7a33a"/>' +
        '<rect x="172" y="72" width="56" height="40" fill="#141210" opacity="0.85"/>' +
        '<rect x="120" y="112" width="160" height="380" rx="24" fill="#ffffff" stroke="#141210" stroke-width="5"/>' +
        '<rect x="123" y="270" width="154" height="219" rx="20" fill="#c7a33a" opacity="0.22"/>' +
        '<rect x="140" y="200" width="120" height="92" rx="8" fill="#ffffff" stroke="#c7a33a" stroke-width="3"/>' +
        '<rect x="156" y="224" width="88" height="10" rx="5" fill="#141210" opacity="0.7"/>' +
        '<rect x="156" y="248" width="60" height="8" rx="4" fill="#8f8468" opacity="0.7"/>' +
        '</svg>';
    }
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  /* ---------- 图标 ---------- */
  var ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    chev: '<svg class="nav__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    flask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6L5 19a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-10V3"/><path d="M7.5 15h9"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.6a2 2 0 0 1-.5 2.1L8.1 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.6 2.6.7A2 2 0 0 1 22 16.9z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/></svg>',
    snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M4.9 4.9l14.2 14.2M2 12h20M4.9 19.1L19.1 4.9"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3.3 7.5L12 12l8.7-4.5M12 12v10"/></svg>',
    arrowL: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>',
    arrowR: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>'
  };

  /* ---------- Toast ---------- */
  function toast(msg, type) {
    var host = $('.toast-host');
    if (!host) {
      host = document.createElement('div');
      host.className = 'toast-host';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    var el = document.createElement('div');
    el.className = 'toast ' + (type === 'err' ? 'toast--err' : 'toast--ok');
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  /* ---------- 咨询清单（替代购物车，无交易功能） ---------- */
  var INQ_KEY = 'kestrel_biolabs_inquiry_list';

  var Inquiry = {
    list: function () {
      try {
        var raw = global.localStorage.getItem(INQ_KEY);
        var arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (err) { return []; }
    },
    save: function (arr) {
      try { global.localStorage.setItem(INQ_KEY, JSON.stringify(arr)); } catch (err) { /* ignore */ }
      updateInquiryBadge();
    },
    has: function (productId) {
      return Inquiry.list().some(function (i) { return i.productId === productId; });
    },
    add: function (productId, spec) {
      var p = Store.getProduct(productId);
      if (!p) return false;
      var arr = Inquiry.list();
      var found = false;
      arr.forEach(function (it) {
        if (it.productId === productId) { it.spec = spec || it.spec; found = true; }
      });
      if (!found) {
        arr.push({ productId: productId, name: p.name, batch: p.batch, spec: spec || (p.specs || [])[0] || '' });
      }
      Inquiry.save(arr);
      return !found;
    },
    remove: function (productId) {
      Inquiry.save(Inquiry.list().filter(function (i) { return i.productId !== productId; }));
    },
    clear: function () { Inquiry.save([]); }
  };

  function updateInquiryBadge() {
    var n = Inquiry.list().length;
    $$('[data-inq-count]').forEach(function (el) {
      el.textContent = String(n);
      el.hidden = n === 0;
    });
  }

  /* ---------- 页头 ---------- */
  function renderHeader(active) {
    var site = Store.getSite();
    var cats = Store.getCategories();
    var formats = Store.getFormats();
    var popular = Store.getProducts().slice(0, 6);

    var catRows = cats.map(function (c) {
      var n = Store.getProducts({ category: c.id }).length;
      return '<a class="mega__area" href="products.html?category=' + esc(c.id) + '">' +
        '<span>' + esc(c.name) + '</span><em>' + n + '</em></a>';
    }).join('');

    var fmtRows = formats.map(function (f) {
      var n = Store.getProducts({ format: f.id }).length;
      return '<a class="mega__row" href="products.html?format=' + esc(f.id) + '">' +
        '<span class="mega__ico"><img src="' + placeholderImage({ label: '', sub: '', kind: f.id === 'pen' ? 'pen' : 'vial' }) + '" alt="" width="44" height="44"></span>' +
        '<span>' + esc(f.name) + '<small>' + esc(f.note) + ' · ' + n + ' ' + t('itemsUnit') + '</small></span></a>';
    }).join('');

    var popRows = popular.map(function (p) {
      return '<a class="mega__pop" href="product.html?id=' + esc(p.id) + '">' +
        '<span class="mega__pop-i"><img src="' + productImage(p) + '" alt="" width="32" height="32" loading="lazy"></span>' +
        '<span>' + esc(p.name) + '</span><em>' + esc((p.specs || [])[0] || '') + '</em></a>';
    }).join('');

    var html =
      '<a class="skip-link" href="#main">' + t('skip') + '</a>' +
      '<header class="site-header" id="siteHeader">' +
      '<div class="hdr-bar">' +
      '<button class="burger" type="button" aria-label="' + t('openMenu') + '" aria-expanded="false" data-open-offcanvas>' +
      '<span></span><span></span><span></span></button>' +
      '<a class="brand" href="index.html" aria-label="' + esc(site.brandName + ' ' + site.brandSub) + ' · ' + t('home') + '">' +
      '<span class="brand__mark" aria-hidden="true">' + esc(site.brandMark) + '</span>' +
      '<span class="brand__name">' + esc(site.brandName) + '<small>' + esc(site.brandSub) + '</small></span></a>' +
      '<nav class="nav" aria-label="' + t('mainNav') + '">' +
      '<div class="nav__item"><a class="nav__link" href="index.html"' + (active === 'home' ? ' aria-current="page"' : '') + '>' + t('home') + '</a></div>' +
      '<div class="nav__item" data-dropdown>' +
      '<a class="nav__link" href="products.html"' + (active === 'products' ? ' aria-current="page"' : '') + ' aria-haspopup="true" aria-expanded="false">' + t('products') + ICON.chev + '</a>' +
      '<div class="mega" role="menu">' +
      '<div><p class="mega__label">' + t('byFormat') + '</p>' + fmtRows +
      '<a class="mega__all" href="products.html">' + t('viewAllProducts') + '</a></div>' +
      '<div><p class="mega__label">' + t('byArea') + '</p>' + catRows + '</div>' +
      '<div class="mega__col--pop"><p class="mega__label">' + t('popular') + '</p>' + popRows + '</div>' +
      '</div></div>' +
      '<div class="nav__item"><a class="nav__link" href="reports.html"' + (active === 'reports' ? ' aria-current="page"' : '') + '>' + t('reports') + '</a></div>' +
      '<div class="nav__item"><a class="nav__link" href="about.html"' + (active === 'about' ? ' aria-current="page"' : '') + '>' + t('about') + '</a></div>' +
      '<div class="nav__item"><a class="nav__link" href="contact.html"' + (active === 'contact' ? ' aria-current="page"' : '') + '>' + t('contact') + '</a></div>' +
      '</nav>' +
      '<div class="hdr-tools">' +
      '<button class="search-pill" type="button" data-open-search aria-label="' + t('openSearch') + '">' + ICON.search +
      '<span>' + t('searchShort') + '</span><kbd>⌘K</kbd></button>' +
      '<button class="icon-btn" type="button" data-open-inquiry aria-label="' + t('openInquiryList') + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/></svg>' +
      '<span class="icon-btn__count" data-inq-count hidden>0</span></button>' +
      '<a class="btn btn--dark btn--sm" href="contact.html">' + t('submitEnquiry') + '</a>' +
      '</div></div></header>';

    var mount = $('[data-site-header]');
    if (mount) mount.innerHTML = html;
    updateInquiryBadge();
  }

  /* ---------- 页脚 ---------- */
  function renderFooter() {
    var site = Store.getSite();
    var contact = Store.getContact();
    var cats = Store.getCategories().slice(0, 6);

    var catLinks = cats.map(function (c) {
      return '<li><a href="products.html?category=' + esc(c.id) + '">' + esc(c.name) + '</a></li>';
    }).join('');

    var html =
      '<footer class="site-footer">' +
      '<div class="container">' +
      '<div class="footer-brand">' +
      '<div class="brand" style="justify-content:center"><span class="brand__mark" aria-hidden="true">' + esc(site.brandMark) + '</span>' +
      '<span class="brand__name">' + esc(site.brandName) + '<small>' + esc(site.brandSub) + '</small></span></div>' +
      '<p class="footer-brand__tag">' + esc(site.tagline) + '</p>' +
      '<p class="footer-brand__desc">' + esc(site.heroSub) + '</p>' +
      '<div class="footer-trust">' +
      '<span>' + ICON.shield + t('trustTraceable') + '</span>' +
      '<span>' + ICON.doc + t('trustReportsPublic') + '</span>' +
      '<span>' + ICON.snow + t('trustColdChain') + '</span>' +
      '<span>' + ICON.flask + t('trustResearchOnly') + '</span>' +
      '</div></div>' +
      '<div class="footer-grid">' +
      '<div class="footer-col"><h4>' + t('products') + '</h4><ul>' +
      '<li><a href="products.html">' + t('allProducts') + '</a></li>' +
      '<li><a href="products.html?format=vial">' + t('formatVial') + '</a></li>' +
      '<li><a href="products.html?format=pen">' + t('formatPen') + '</a></li>' +
      '<li><a href="products.html?category=supplies">' + t('catSupplies') + '</a></li>' +
      '</ul></div>' +
      '<div class="footer-col"><h4>' + t('byArea') + '</h4><ul>' + catLinks + '</ul></div>' +
      '<div class="footer-col"><h4>' + t('docsAndCompany') + '</h4><ul>' +
      '<li><a href="reports.html">' + t('reportLibrary') + '</a></li>' +
      '<li><a href="about.html">' + t('about') + '</a></li>' +
      '<li><a href="about.html#story">' + t('qualityPrinciples') + '</a></li>' +
      '<li><a href="contact.html">' + t('requestDocs') + '</a></li>' +
      '<li><a href="admin.html">' + t('adminConsole') + '</a></li>' +
      '</ul></div>' +
      '<div class="footer-col"><h4>' + t('contactDetails') + '</h4>' +
      (contact.address ? '<p>' + esc(contact.address) + '</p>' : '') +
      '<p' + (contact.address ? ' style="margin-top:10px"' : '') + '>' +
      [contact.email, contact.phone, contact.hours].filter(Boolean).map(esc).join('<br>') +
      '</p>' +
      (contact.email || contact.phone || contact.hours || contact.address
        ? ''
        : '<p><a class="link-gold" href="contact.html">' + t('contactNotListed') + ' →</a></p>') +
      '</div></div>' +
      '<p class="footer-disclaimer" style="margin-top:24px">' +
      t('footerDisclaimer') +
      '</p>' +
      '<div class="footer-bottom">' +
      '<span>© ' + new Date().getFullYear() + ' ' + esc(site.legalName) + '</span>' +
      '<span>' + t('footerLegalNote') + '</span>' +
      '</div></div></footer>';

    var mount = $('[data-site-footer]');
    if (mount) mount.innerHTML = html;
  }

  /* ---------- 产品卡片 ---------- */
  function productCard(p, opts) {
    opts = opts || {};
    var cat = Store.getCategory(p.category);
    var specs = (p.specs || []).slice(0, 3).map(function (s) {
      return '<span class="spec-pill">' + esc(s) + '</span>';
    }).join('');
    var fmtNames = (p.formats || []).map(function (f) { return Store.getFormat(f).name; }).join(' / ');

    return (
      '<article class="p-card">' +
      '<a class="p-card__media" href="product.html?id=' + esc(p.id) + '" aria-label="' + t('viewDetailOf', { name: esc(p.name) }) + '">' +
      '<img src="' + productImage(p) + '" alt="' + t('productImageAlt', { name: esc(p.name) }) + '" width="800" height="600" loading="lazy" decoding="async">' +
      (opts.rank ? '<span class="p-card__rank">' + esc(opts.rank) + '</span>' : '') +
      '<span class="p-card__flags">' +
      (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '') +
      ((p.formats || []).indexOf('pen') !== -1 ? '<span class="badge badge--soft">' + t('hasPen') + '</span>' : '') +
      '</span></a>' +
      '<div class="p-card__body">' +
      '<p class="p-card__cat">' + esc(cat.name) + '</p>' +
      '<h3 class="p-card__name"><a href="product.html?id=' + esc(p.id) + '">' + esc(p.name) + '</a></h3>' +
      '<p class="p-card__code">' + esc(p.batch) + ' · ' + esc(fmtNames) + '</p>' +
      '<p class="p-card__desc">' + esc(p.summary) + '</p>' +
      '<div class="p-card__specs">' + specs + '<span class="spec-pill" title="' + esc(t('declaredLabel')) + '">' + esc(p.purity) + '</span></div>' +
      '<div class="p-card__foot">' +
      '<a class="btn btn--ghost btn--sm" href="product.html?id=' + esc(p.id) + '">' + t('viewData') + '</a>' +
      '<button class="btn btn--dark btn--sm" type="button" data-add-inquiry="' + esc(p.id) + '">' +
      (Inquiry.has(p.id) ? t('inList') : t('addToList')) + '</button>' +
      '</div></div></article>'
    );
  }

  /* ---------- 搜索弹窗 ---------- */
  function mountSearch() {
    var el = document.createElement('div');
    el.className = 'modal';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', t('siteSearch'));
    el.innerHTML =
      '<div class="modal__bg" data-close></div>' +
      '<div class="modal__box">' +
      '<div class="modal__head">' + ICON.search +
      '<input class="modal__input" type="search" placeholder="' + t('searchLong') + '" autocomplete="off" aria-label="' + t('openSearch') + '">' +
      '<button class="icon-btn" type="button" data-close aria-label="' + t('closeSearch') + '">' + ICON.close + '</button></div>' +
      '<div class="modal__body" data-results></div>' +
      '<div class="modal__foot"><span>' + t('searchHints') + '</span><span data-count></span></div>' +
      '</div>';
    document.body.appendChild(el);

    var input = $('.modal__input', el);
    var results = $('[data-results]', el);
    var count = $('[data-count]', el);
    var activeIdx = -1;

    function render(q) {
      var list = Store.getProducts({ q: q }).slice(0, 8);
      activeIdx = -1;
      if (!list.length) {
        results.innerHTML = '<p class="s-empty">' + t('searchEmpty') + '</p>';
        count.textContent = '0 ' + t('itemsUnit');
        return;
      }
      results.innerHTML = list.map(function (p) {
        return '<a class="s-result" href="product.html?id=' + esc(p.id) + '">' +
          '<span class="s-result__img"><img src="' + productImage(p) + '" alt="" width="44" height="44"></span>' +
          '<span><span class="s-result__t">' + esc(p.name) + '</span>' +
          '<span class="s-result__s">' + esc(Store.getCategory(p.category).name) + ' · ' + esc((p.specs || []).join(' / ')) + '</span></span>' +
          '<span class="s-result__code">' + esc(p.batch) + '</span></a>';
      }).join('') +
        '<a class="s-all" href="products.html?q=' + encodeURIComponent(q || '') + '">' + t('searchSeeAll') + '</a>';
      count.textContent = list.length + ' ' + t('itemsUnit');
    }

    function open(trigger) {
      render(input.value);
      openOverlay(el, trigger, '.modal__input');
    }
    function close() { closeOverlay(el); }

    input.addEventListener('input', debounce(function () { render(input.value); }, 160));
    input.addEventListener('keydown', function (e) {
      var items = $$('.s-result', results);
      if (e.key === 'Enter' && activeIdx === -1) {
        e.preventDefault();
        global.location.href = 'products.html?q=' + encodeURIComponent(input.value.trim());
        return;
      }
      if (!items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = (activeIdx + 1) % items.length; }
      else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = (activeIdx - 1 + items.length) % items.length; }
      else if (e.key === 'Enter') {
        if (activeIdx > -1) { e.preventDefault(); items[activeIdx].click(); }
        return;
      } else return;
      items.forEach(function (it, i) { it.classList.toggle('is-active', i === activeIdx); });
      if (items[activeIdx]) items[activeIdx].scrollIntoView({ block: 'nearest' });
    });

    el.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-close') || e.target.closest('[data-close]')) close();
    });

    global.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !el.hidden) close();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(document.activeElement); }
    });

    $$('[data-open-search]').forEach(function (b) { b.addEventListener('click', function () { open(b); }); });
    return { open: open, close: close };
  }

  /* ---------- 咨询清单抽屉 ---------- */
  function mountInquiryDrawer() {
    var el = document.createElement('div');
    el.className = 'drawer';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', t('inquiryList'));
    el.innerHTML =
      '<div class="drawer__bg" data-close></div>' +
      '<div class="drawer__panel">' +
      '<div class="drawer__head"><h2>' + t('inquiryList') + '</h2>' +
      '<button class="icon-btn" type="button" data-close aria-label="' + t('close') + '">' + ICON.close + '</button></div>' +
      '<div class="drawer__body" data-list></div>' +
      '<div class="drawer__foot">' +
      '<p class="muted" style="font-size:12.5px;margin-bottom:12px">' + t('drawerNote') + '</p>' +
      '<a class="btn btn--dark btn--block" href="contact.html" data-go>' + t('drawerCta') + '</a>' +
      '</div></div>';
    document.body.appendChild(el);

    var listEl = $('[data-list]', el);

    function render() {
      var arr = Inquiry.list();
      if (!arr.length) {
        listEl.innerHTML = '<p class="s-empty">' + t('drawerEmpty') + '</p>';
        return;
      }
      listEl.innerHTML = arr.map(function (it) {
        var p = Store.getProduct(it.productId);
        var name = p ? p.name : it.name;
        var batch = p ? p.batch : it.batch;
        return '<div class="inq-item">' +
          '<img src="' + productImage(p || { name: it.name, batch: it.batch }) + '" alt="" width="52" height="52">' +
          '<div><p class="inq-item__t">' + esc(name) + '</p>' +
          '<p class="inq-item__s">' + esc(batch || '') + (it.spec ? ' · ' + esc(it.spec) : '') + '</p></div>' +
          '<button class="inq-item__x" type="button" data-remove="' + esc(it.productId) + '" aria-label="' + t('removeItem', { name: esc(name) }) + '">×</button>' +
          '</div>';
      }).join('') +
        '<button class="btn btn--line btn--sm btn--block" type="button" data-clear-inq style="margin-top:14px">' + t('clearList') + '</button>';
    }

    function open(trigger) { render(); openOverlay(el, trigger, '[data-close]'); }
    function close() { closeOverlay(el); }

    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { close(); return; }
      var rm = e.target.closest('[data-remove]');
      if (rm) {
        Inquiry.remove(rm.getAttribute('data-remove'));
        render();
        refreshInquiryButtons();
        return;
      }
      if (e.target.closest('[data-clear-inq]')) {
        Inquiry.clear();
        render();
        refreshInquiryButtons();
      }
    });
    global.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !el.hidden) close(); });

    $$('[data-open-inquiry]').forEach(function (b) { b.addEventListener('click', function () { open(b); }); });
    return { open: open, close: close, render: render };
  }

  /* ---------- 移动端菜单 ---------- */
  function mountOffcanvas() {
    var el = document.createElement('div');
    el.className = 'offcanvas';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', t('mobileMenu'));

    var cats = Store.getCategories().map(function (c) {
      return '<a class="offcanvas__link" href="products.html?category=' + esc(c.id) + '"><span>' + esc(c.name) + '</span><em>' +
        Store.getProducts({ category: c.id }).length + '</em></a>';
    }).join('');

    el.innerHTML =
      '<div class="offcanvas__bg" data-close></div>' +
      '<div class="offcanvas__panel">' +
      '<div class="offcanvas__top">' +
      '<span class="brand__name">' + esc(Store.getSite().brandName) + '</span>' +
      '<button class="icon-btn" type="button" data-close aria-label="' + t('closeMenu') + '">' + ICON.close + '</button></div>' +
      '<button class="search-pill" type="button" data-open-search style="width:100%;display:flex">' + ICON.search + '<span>' + t('searchShort') + '</span></button>' +
      '<p class="offcanvas__label">' + t('navLabel') + '</p>' +
      '<a class="offcanvas__link" href="index.html">' + t('home') + '</a>' +
      '<a class="offcanvas__link" href="products.html">' + t('products') + '</a>' +
      '<a class="offcanvas__link" href="reports.html">' + t('reports') + '</a>' +
      '<a class="offcanvas__link" href="about.html">' + t('about') + '</a>' +
      '<a class="offcanvas__link" href="contact.html">' + t('contact') + '</a>' +
      '<p class="offcanvas__label">' + t('byArea') + '</p>' + cats +
      '<p class="offcanvas__label">' + t('other') + '</p>' +
      '<a class="offcanvas__link" href="admin.html">' + t('adminConsole') + '</a>' +
      '<a class="btn btn--dark btn--block" href="contact.html" style="margin-top:20px">' + t('submitEnquiry') + '</a>' +
      '</div>';
    document.body.appendChild(el);

    function open(trigger) { openOverlay(el, trigger, '[data-close]'); }
    function close() {
      closeOverlay(el);
      $$('[data-open-offcanvas]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    }
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { close(); return; }
      if (e.target.closest('[data-open-search]')) close();
    });
    $$('[data-open-offcanvas]').forEach(function (b) {
      b.addEventListener('click', function () {
        open(b);
        b.setAttribute('aria-expanded', 'true');
      });
    });
    global.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !el.hidden) close(); });
  }

  /* ---------- 导航下拉与滚动态 ---------- */
  function bindHeaderBehaviour() {
    var header = $('#siteHeader');
    if (!header) return;

    var onScroll = function () {
      header.classList.toggle('is-scrolled', global.scrollY > 8);
    };
    global.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    $$('[data-dropdown]').forEach(function (item) {
      var link = $('.nav__link', item);
      var closeTimer = null;

      function open() {
        clearTimeout(closeTimer);
        item.classList.add('is-open');
        if (link) link.setAttribute('aria-expanded', 'true');
      }
      function close() {
        item.classList.remove('is-open');
        if (link) link.setAttribute('aria-expanded', 'false');
      }
      function delayedClose() { closeTimer = setTimeout(close, 140); }

      item.addEventListener('mouseenter', open);
      item.addEventListener('mouseleave', delayedClose);
      item.addEventListener('focusin', open);
      item.addEventListener('focusout', function (e) {
        if (!item.contains(e.relatedTarget)) close();
      });
      if (link) {
        link.addEventListener('click', function (e) {
          if (global.matchMedia('(hover: none)').matches) { e.preventDefault(); item.classList.toggle('is-open'); }
        });
      }
    });

    document.addEventListener('click', function (e) {
      $$('[data-dropdown].is-open').forEach(function (item) {
        if (!item.contains(e.target)) {
          item.classList.remove('is-open');
          var l = $('.nav__link', item);
          if (l) l.setAttribute('aria-expanded', 'false');
        }
      });
    });
  }

  /* ---------- 全局：加入咨询按钮 ---------- */
  function refreshInquiryButtons() {
    $$('[data-add-inquiry]').forEach(function (b) {
      var id = b.getAttribute('data-add-inquiry');
      var has = Inquiry.has(id);
      var off = b.getAttribute('data-label') || t('addToList');
      var on = b.getAttribute('data-label-on') || t('inList');
      b.textContent = has ? on : off;
      b.classList.toggle('is-added', has);
    });
    updateInquiryBadge();
  }

  function bindAddInquiry() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-add-inquiry]');
      if (!btn) return;
      var id = btn.getAttribute('data-add-inquiry');
      var spec = btn.getAttribute('data-spec') || '';
      var added = Inquiry.add(id, spec);
      toast(added ? t('toastAdded') : t('toastAlready'));
      refreshInquiryButtons();
    });
  }

  /* ---------- 初始化 ---------- */
  /* ---------- 内容提示条：运营未替换示例数据时一直显示 ---------- */
  function renderContentNotice() {
    var site = Store.getSite();
    var host = document.querySelector('[data-content-notice]');
    if (!host) return;
    if (!site.contentNoticeOn || !site.contentNotice) {
      host.innerHTML = '';
      host.hidden = true;
      return;
    }
    host.hidden = false;
    host.innerHTML =
      '<div class="content-notice" role="status">' +
      '<span class="content-notice__tag">' + esc(t('contentNoticeLabel')) + '</span>' +
      '<span class="content-notice__text">' + esc(site.contentNotice) + '</span>' +
      '</div>';
  }

  /* ---------- 空状态：集合为空时给出说明与下一步，不留空白 ---------- */
  function emptyNote(title, body, actionHtml) {
    return '<div class="empty-note">' +
      '<p class="empty-note__t">' + esc(title) + '</p>' +
      (body ? '<p class="empty-note__d">' + esc(body) + '</p>' : '') +
      (actionHtml ? '<div class="empty-note__a">' + actionHtml + '</div>' : '') +
      '</div>';
  }

  /* ---------- 内容加载失败：给出可重试的明确状态，而不是空白页 ---------- */
  function renderLoadError() {
    var host = document.querySelector('main#main');
    if (!host) return;
    host.innerHTML =
      '<section class="section"><div class="container">' +
      '<div class="empty-state" style="margin:80px 0">' +
      '<h3>' + esc(t('loadErrorTitle')) + '</h3>' +
      '<p>' + esc(t('loadErrorBody')) + '</p>' +
      '<button class="btn btn--dark" type="button" data-retry-load>' + esc(t('retry')) + '</button>' +
      '</div></div></section>';
    var btn = host.querySelector('[data-retry-load]');
    if (btn) {
      btn.addEventListener('click', function () {
        btn.disabled = true;
        btn.textContent = '…';
        Store.reload().then(function () { global.location.reload(); });
      });
    }
  }

  function init(active) {
    renderHeader(active);
    renderFooter();
    renderContentNotice();
    mountOffcanvas();
    mountSearch();
    mountInquiryDrawer();
    mountReportModal();
    bindHeaderBehaviour();
    bindAddInquiry();
  }

  global.KBUI = {
    esc: esc,
    safeHtml: safeHtml,
    t: t,
    lang: LANG,
    $: $,
    $$: $$,
    debounce: debounce,
    formatDate: formatDate,
    scrollToEl: scrollToEl,
    placeholderImage: placeholderImage,
    productImage: productImage,
    reportImage: reportImage,
    heroArt: heroArt,
    productCard: productCard,
    mountReportModal: mountReportModal,
    openOverlay: openOverlay,
    closeOverlay: closeOverlay,
    toast: toast,
    init: init,
    renderLoadError: renderLoadError,
    renderContentNotice: renderContentNotice,
    emptyNote: emptyNote,
    safeImageUrl: safeImageUrl,
    Inquiry: Inquiry,
    refreshInquiryButtons: refreshInquiryButtons,
    ICON: ICON
  };
})(window);
