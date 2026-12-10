/* ==========================================================================
   Home page rendering
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.KBStore;
  var UI = global.KBUI;
  var esc = UI.esc;

  function renderHero() {
    var site = Store.getSite();
    var el = $('[data-hero]');
    if (!el) return;

    var chips = (site.popularChips || []).map(function (c) {
      return '<a class="chip" href="products.html?q=' + encodeURIComponent(c) + '">' + esc(c) + '</a>';
    }).join('');

    var reportCount = Store.getReports().length;
    var proofReports = reportCount
      ? '<span class="proof__item"><b>' + reportCount + '</b> report' + (reportCount > 1 ? 's' : '') + ' open to check</span>'
      : '<span class="proof__item"><b>Reports</b> available on request</span>';

    el.innerHTML =
      '<div class="container hero__inner">' +
      '<div class="hero__copy">' +
      '<span class="notice-pill"><i class="live-dot" aria-hidden="true"></i>' + esc(site.noticeText) + '<b>' + esc(site.noticeStrong) + '</b></span>' +
      '<p class="eyebrow">' + esc(site.eyebrow) + '</p>' +
      '<h1 class="hero__title">' + esc(site.heroTitle) + '<em>' + esc(site.heroTitleAccent) + '</em></h1>' +
      '<p class="hero__sub">' + esc(site.heroSub) + '</p>' +
      '<form class="hero-search" data-hero-search role="search">' +
      UI.ICON.search +
      '<input type="search" name="q" placeholder="' + esc(site.searchPlaceholder) + '" aria-label="Search products">' +
      '<button type="submit">Search</button></form>' +
      '<div class="hero-chips"><span>' + esc(site.popularLabel) + '</span>' + chips + '</div>' +
      '<div class="tiles">' +
      '<a class="tile" href="products.html?format=vial"><span class="tile__t">Lyophilised vial<small>Reconstitute in-house · concentration under your control</small></span><span class="tile__arrow" aria-hidden="true">→</span></a>' +
      '<a class="tile tile--dark" href="products.html?format=pen"><span class="tile__t">Pre-filled pen<small>Sealed multi-dose · cold-chain shipping</small></span><span class="tile__arrow" aria-hidden="true">→</span></a>' +
      '</div>' +
      '<div class="proof">' +
      '<span class="proof__item"><b>Batches</b> traceable</span><span class="proof__dot" aria-hidden="true"></span>' +
      proofReports + '<span class="proof__dot" aria-hidden="true"></span>' +
      '<span class="proof__item"><a class="link-gold" href="reports.html">' + esc(reportCount ? 'Browse the report library' : 'See how reports are published') + ' <span class="arrow">→</span></a></span>' +
      '</div></div>' +
      '<div class="hero__art" aria-hidden="true">' +
      '<div class="hero__shot">' +
      '<img class="shot-a" src="' + UI.heroArt('vial') + '" alt="" width="400" height="560">' +
      '<img class="shot-b" src="' + UI.heroArt('pen') + '" alt="" width="560" height="300">' +
      '</div>' +
      '<div class="hero__floor"></div>' +
      '<span class="hero__tag hero__tag--a"><i></i><b>Same batch</b> two formats</span>' +
      '<span class="hero__tag hero__tag--b"><b>Batch</b> traceable to its report</span>' +
      '</div></div>';

    var form = $('[data-hero-search]', el);
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = form.querySelector('input').value.trim();
        global.location.href = 'products.html' + (q ? '?q=' + encodeURIComponent(q) : '');
      });
    }
  }

  function renderStats() {
    var el = $('[data-stats]');
    if (!el) return;
    el.innerHTML = Store.getStats().map(function (s) {
      return '<div class="stat"><p class="stat__n">' + esc(s.n) + '<small>' + esc(s.unit || '') + '</small></p>' +
        '<p class="stat__t">' + esc(s.t) + '</p></div>';
    }).join('');
  }

  function renderReports() {
    var el = $('[data-reports]');
    if (!el) return;
    var reports = Store.getReports();

    /* 小节标题由本函数统一输出，index.html 里不再写死，避免空态时出现两个标题 */
    var head =
      '<div class="section-head"><p class="eyebrow">' + esc(UI.t('testingEyebrow')) + '</p>' +
      '<h2 class="h-display">' + esc(UI.t('testingTitle')) + ' <em>' + esc(UI.t('testingTitleAccent')) + '</em>.</h2>' +
      '<p class="section-lead">' + esc(UI.t('testingLead')) + '</p></div>';

    if (!reports.length) {
      el.innerHTML = head +
        UI.emptyNote(UI.t('noReports'), UI.t('noReportsHint'),
          '<a class="btn btn--line" href="contact.html">' + esc(UI.t('askForDocs')) + ' <span class="arrow">→</span></a>');
      return;
    }

    el.innerHTML = head +
      '<div class="carousel__head">' +
      '<p class="carousel__meta"><b>' + reports.length + '</b> published reports · each verifiable by batch number</p>' +
      '<div class="carousel__nav">' +
      '<span class="carousel__count" data-carousel-count aria-live="polite"></span>' +
      '<button class="carousel__btn" type="button" data-carousel-prev aria-label="Previous report">' + UI.ICON.arrowL + '</button>' +
      '<button class="carousel__btn" type="button" data-carousel-next aria-label="Next report">' + UI.ICON.arrowR + '</button>' +
      '</div></div>' +
      '<div class="carousel__track" data-track tabindex="0" aria-label="Test report list">' +
      reports.map(function (r) {
        var p = Store.getProduct(r.productId);
        return '<article class="report-card">' +
          '<a class="report-card__img" href="reports.html#' + esc(r.id) + '">' +
          '<img src="' + UI.reportImage(r) + '" alt="Report cover: ' + esc(r.title) + '" width="600" height="800" loading="lazy"></a>' +
          '<div class="report-card__body">' +
          '<h3 class="report-card__t"><a href="reports.html#' + esc(r.id) + '">' + esc(r.title) + '</a></h3>' +
          '<p class="report-card__m"><span>' + esc(r.batch) + '</span><span>' + esc(r.date) + '</span></p>' +
          (p ? '<p style="margin-top:8px"><a class="link-gold" href="product.html?id=' + esc(p.id) + '">View the related product <span class="arrow">→</span></a></p>' : '') +
          '</div></article>';
      }).join('') +
      '</div>';

    var track = $('[data-track]', el);
    var count = $('[data-carousel-count]', el);
    var prev = $('[data-carousel-prev]', el);
    var next = $('[data-carousel-next]', el);

    var GAP = 16;
    var total = reports.length;
    var cols = 0;
    var stepPx = 0;

    /* 按容器宽度选列数。优先选能整除总数的列数，这样每一页都是满的；
       除不尽时退回基准列数，用不可见的占位卡补齐末页，
       保证任何宽度下右边缘都不会切出半张卡片。 */
    function pickColumns(width) {
      var base = width >= 1120 ? 4 : width >= 840 ? 3 : width >= 560 ? 2 : 1;
      /* 报告数量比列数还少时按数量收窄，否则一张卡只占四分之一宽 */
      if (total < base) base = total;
      if (base < 2) return 1;

      /* 优先用能整除总数的列数（6 份走 3 列 = 两页刚好满）；
         没有整除档就沿用基准列数，末页用不可见占位补齐。
         不去为了少一个空格而减列数——那样卡片会被拉得过宽。 */
      for (var c = base; c >= 2; c -= 1) {
        if (total % c === 0) return c;
      }
      return base;
    }

    function fillGhosts(n) {
      UI.$$('.report-card--ghost', track).forEach(function (g) { g.parentNode.removeChild(g); });
      for (var i = 0; i < n; i += 1) {
        var g = document.createElement('div');
        g.className = 'report-card report-card--ghost';
        g.setAttribute('aria-hidden', 'true');
        track.appendChild(g);
      }
    }

    function pageCount() {
      return Math.max(1, Math.ceil(total / cols));
    }

    function update() {
      var step = stepPx || 1;
      var page = Math.min(pageCount(), Math.round(track.scrollLeft / step) + 1);
      count.textContent = page + ' / ' + pageCount();
      prev.disabled = track.scrollLeft <= 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    }

    function layout() {
      var width = track.clientWidth;
      if (!width) return;

      var nextCols = pickColumns(width);
      var changed = nextCols !== cols;
      cols = nextCols;

      /* 卡片宽度精确均分，除不尽时向下取整，宁可右侧留一点空隙也不溢出 */
      var cardW = (width - GAP * (cols - 1)) / cols;
      track.style.setProperty('--card-w', cardW.toFixed(3) + 'px');
      stepPx = cols * (cardW + GAP);

      if (changed) fillGhosts((cols - (total % cols)) % cols);

      var max = Math.max(0, track.scrollWidth - track.clientWidth);
      if (track.scrollLeft > max) track.scrollLeft = max;

      update();
    }

    prev.addEventListener('click', function () { track.scrollBy({ left: -stepPx, behavior: 'smooth' }); });
    next.addEventListener('click', function () { track.scrollBy({ left: stepPx, behavior: 'smooth' }); });
    track.addEventListener('scroll', UI.debounce(update, 80), { passive: true });
    global.addEventListener('resize', UI.debounce(layout, 150));

    layout();
  }

  function renderProducts() {
    var el = $('[data-products]');
    if (!el) return;

    var tabs = [
      { id: 'all', name: 'All', n: Store.getProducts().length },
      { id: 'vial', name: 'Lyophilised vial', n: Store.getProducts({ format: 'vial' }).length },
      { id: 'pen', name: 'Pre-filled pen', n: Store.getProducts({ format: 'pen' }).length }
    ];

    el.innerHTML =
      '<div class="section-head section-head--split">' +
      '<div><p class="eyebrow">Product centre</p>' +
      '<h2 class="h-display">Compounds in stock, <em>organised by research area</em>.</h2>' +
      '<p class="section-lead">Every entry carries a batch number, specifications, a supplier-declared purity value and storage conditions, plus an index of any test reports published for that batch. No prices are shown and there is no online checkout.</p></div>' +
      '<div class="tabs" role="tablist" aria-label="Filter by format">' +
      tabs.map(function (t, i) {
        return '<button class="tab" type="button" role="tab" data-tab="' + t.id + '" aria-selected="' + (i === 0 ? 'true' : 'false') + '">' +
          esc(t.name) + '<em>' + t.n + '</em></button>';
      }).join('') +
      '</div></div>' +
      '<div class="grid-products" data-grid></div>' +
      '<div style="text-align:center;margin-top:36px"><a class="btn btn--dark btn--lg" href="products.html">Open the product centre <span class="arrow">→</span></a></div>';

    var grid = $('[data-grid]', el);
    function paint(tabId) {
      var list = Store.getProducts({ format: tabId }).slice(0, 8);
      if (!list.length) {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><h3>No entries for this format</h3><p>Tick the matching format on a product in the admin console.</p></div>';
        return;
      }
      grid.innerHTML = list.map(function (p, i) {
        return UI.productCard(p, { rank: String(i + 1).padStart(2, '0') });
      }).join('');
    }
    paint('all');

    UI.$$('[data-tab]', el).forEach(function (btn) {
      btn.addEventListener('click', function () {
        UI.$$('[data-tab]', el).forEach(function (b) { b.setAttribute('aria-selected', 'false'); });
        btn.setAttribute('aria-selected', 'true');
        paint(btn.getAttribute('data-tab'));
      });
    });
  }

  function renderStory() {
    var s = Store.getStory();
    var el = $('[data-story]');
    if (!el) return;
    el.innerHTML =
      '<div class="section-head"><p class="eyebrow">' + esc(s.eyebrow) + '</p>' +
      '<h2 class="h-display">' + esc(s.title) + '<em>' + esc(s.accent) + '</em></h2>' +
      '<p class="section-lead">' + esc(s.lead) + '</p></div>' +
      '<div class="story-grid">' +
      (s.items || []).map(function (it) {
        return '<article class="story-item"><p class="story-item__n">' + esc(it.n) + '</p>' +
          '<h3 class="story-item__t">' + esc(it.t) + '</h3>' +
          '<p class="story-item__d">' + UI.safeHtml(it.d) + '</p></article>';
      }).join('') +
      '</div>' +
      '<blockquote class="quote"><p class="quote__mark" aria-hidden="true">“</p>' +
      '<p class="quote__t">' + esc(s.quote) + '</p>' +
      '<p class="quote__c">' + esc(s.quoteBy) + '</p></blockquote>';
  }

  function renderReviews() {
    var el = $('[data-reviews]');
    if (!el) return;
    var list = Store.getReviews();
    var head =
      '<div class="section-head section-head--center"><p class="eyebrow">' + esc(UI.t('feedbackEyebrow')) + '</p>' +
      '<h2 class="h-display">' + esc(UI.t('feedbackTitle')) + '</h2>' +
      '<p class="section-lead">' + esc(UI.t('feedbackLead')) + '</p></div>';

    if (!list.length) {
      el.innerHTML = head + UI.emptyNote(UI.t('noReviews'), UI.t('noReviewsHint'));
      return;
    }

    el.innerHTML = head +
      '<div class="reviews">' +
      list.map(function (r) {
        var stars = Math.max(1, Math.min(5, parseInt(r.stars, 10) || 5));
        return '<article class="review">' +
          '<p class="review__stars" aria-label="' + stars + ' / 5"><span aria-hidden="true">' +
          new Array(stars + 1).join('★') + '</span></p>' +
          '<p class="review__t">' + esc(r.t) + '</p>' +
          '<div class="review__m"><span class="review__av" aria-hidden="true">' + esc((r.n || '?').charAt(0)) + '</span>' +
          '<span><span class="review__n">' + esc(r.n) + '</span><br><span class="review__s">' + esc(r.s) + '</span></span></div></article>';
      }).join('') +
      '</div>';
  }

  function renderFaq() {
    var el = $('[data-faq]');
    if (!el) return;
    var list = Store.getFaqs();
    el.innerHTML =
      '<div class="section-head section-head--center"><p class="eyebrow">FAQ</p>' +
      '<h2 class="h-display">Get the answers before you commit</h2>' +
      '<p class="section-lead">The questions we are asked most about storage, shipping, batch verification and documentation.</p></div>' +
      '<div class="faq">' +
      list.map(function (f, i) {
        var id = 'faq-a-' + i;
        return '<div class="faq__item">' +
          '<button class="faq__q" type="button" aria-expanded="' + (i === 0 ? 'true' : 'false') + '" aria-controls="' + id + '">' +
          '<span class="faq__n">' + String(i + 1).padStart(2, '0') + '</span><span class="faq__t">' + esc(f.q) + '</span>' +
          '<span class="faq__ico" aria-hidden="true">' + UI.ICON.plus + '</span></button>' +
          '<div class="faq__a" id="' + id + '"' + (i === 0 ? '' : ' hidden') + '>' + UI.safeHtml(f.a) + '</div></div>';
      }).join('') +
      '</div>' +
      '<p style="text-align:center;margin-top:32px"><a class="btn btn--line" href="contact.html">Still have questions? Talk to the team →</a></p>';

    UI.$$('.faq__q', el).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') === 'true';
        var panel = document.getElementById(btn.getAttribute('aria-controls'));
        btn.setAttribute('aria-expanded', String(!open));
        if (panel) panel.hidden = open;
      });
    });
  }

  function renderFeatured() {
    var el = $('[data-featured]');
    if (!el) return;
    var p = Store.getProducts({ featured: true })[0] || Store.getProducts()[0];
    if (!p) return;
    var reports = Store.getReports(p.id);

    el.innerHTML =
      '<div class="band">' +
      '<div>' +
      '<p class="eyebrow">Featured entry</p>' +
      '<h2 class="h-display">' + esc(p.name) + '</h2>' +
      '<p class="section-lead">' + esc(p.summary) + '</p>' +
      '<div class="band__facts">' +
      '<div class="fact"><p class="fact__k">Specifications</p><p class="fact__v">' + esc((p.specs || []).join(' / ')) + '</p></div>' +
      '<div class="fact"><p class="fact__k">Declared purity</p><p class="fact__v">' + esc(p.purity || '—') + '</p></div>' +
      '<div class="fact"><p class="fact__k">Reports</p><p class="fact__v">' + reports.length + '</p></div>' +
      '</div>' +
      '<div class="tag-list" style="margin-bottom:24px">' +
      (p.researchFocus || []).map(function (f) { return '<span class="chip">' + esc(f) + '</span>'; }).join('') +
      '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<a class="btn btn--dark" href="product.html?id=' + esc(p.id) + '">View the full data sheet <span class="arrow">→</span></a>' +
      '<button class="btn btn--ghost" type="button" data-add-inquiry="' + esc(p.id) + '">Add to enquiry</button>' +
      '</div></div>' +
      '<div class="band__media"><img src="' + UI.productImage(p) + '" alt="Product illustration: ' + esc(p.name) + '" width="800" height="600" loading="lazy"></div>' +
      '</div>';
  }

  function renderCta() {
    var el = $('[data-cta]');
    if (!el) return;
    el.innerHTML =
      '<div class="cta-band">' +
      '<div><h2>Need the full documentation pack or a batch check?</h2>' +
      '<p>Send an enquiry to get product data, original test reports and storage guidance. No registration, no ordering and no payment.</p></div>' +
      '<div class="cta-band__actions">' +
      '<a class="btn btn--on-dark btn--lg" href="contact.html">Submit an enquiry <span class="arrow">→</span></a>' +
      '<a class="btn btn--line btn--lg" style="color:#e9d48f;border-color:rgba(199,163,58,.5)" href="reports.html">Browse test reports</a>' +
      '</div></div>';
  }

  function $(sel) { return document.querySelector(sel); }

  document.addEventListener('DOMContentLoaded', function () {
    Store.ready(function () {
      UI.init('home');
      if (Store.loadError()) { UI.renderLoadError(); return; }
      renderHero();
      renderStats();
      renderReports();
      renderProducts();
      renderFeatured();
      renderStory();
      renderReviews();
      renderFaq();
      renderCta();
    });
  });
})(window);
