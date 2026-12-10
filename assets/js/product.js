/* ==========================================================================
   Product detail page
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.KBStore;
  var UI = global.KBUI;
  var esc = UI.esc;

  var selected = { spec: '', format: '' };

  function getId() {
    return new URLSearchParams(global.location.search).get('id') || '';
  }

  function renderNotFound() {
    var main = document.querySelector('[data-pdp]');
    if (!main) return;
    main.innerHTML =
      '<div class="empty-state"><h3>Product not found</h3>' +
      '<p>This entry may have been removed, or the code in the link is wrong.</p>' +
      '<a class="btn btn--dark" href="products.html">Back to the product centre</a></div>';
  }

  /* 详情页的 canonical / og:url 需要带上真实 id，静态文件里只能写占位 */
  function setHeadMeta(p) {
    var origin = global.location.origin + global.location.pathname;
    var url = origin + '?id=' + encodeURIComponent(p.id);

    var link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', url);

    [['meta[property="og:url"]', 'content'], ['meta[property="og:title"]', 'content'],
     ['meta[name="twitter:title"]', 'content']].forEach(function (pair) {
      var node = document.querySelector(pair[0]);
      if (!node) return;
      node.setAttribute(pair[1], pair[0].indexOf('title') !== -1 ? p.name + ' — Kestrel BioLabs' : url);
    });
  }

  function buildGallery(p) {
    var shots = [];
    if (p.image) shots.push({ src: p.image, alt: 'Product image for ' + p.name, format: '' });
    (p.formats || []).forEach(function (f) {
      shots.push({
        src: UI.productImage(p, { kind: f === 'pen' ? 'pen' : 'vial' }),
        alt: p.name + ' · ' + Store.getFormat(f).name,
        format: f
      });
    });
    Store.getReports(p.id).slice(0, 2).forEach(function (r) {
      shots.push({ src: UI.reportImage(r), alt: 'Report cover: ' + r.title, format: '' });
    });
    if (!shots.length) shots.push({ src: UI.productImage(p), alt: 'Product illustration: ' + p.name, format: '' });
    return shots;
  }

  function render(p) {
    var cat = Store.getCategory(p.category);
    var reports = Store.getReports(p.id);
    var shots = buildGallery(p);

    selected.spec = (p.specs || [])[0] || '';
    selected.format = (p.formats || [])[0] || '';

    document.title = p.name + ' — Product data — Kestrel BioLabs';
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', p.summary);

    /* 详情页 URL 带 ?id=，静态 HTML 里不能写死 canonical，只能在渲染后按真实 id 生成 */
    setHeadMeta(p);

    var head = document.querySelector('[data-page-head]');
    if (head) {
      head.innerHTML =
        '<nav class="crumbs" aria-label="Breadcrumb">' +
        '<a href="index.html">Home</a><span aria-hidden="true">/</span>' +
        '<a href="products.html">Product centre</a><span aria-hidden="true">/</span>' +
        '<a href="products.html?category=' + esc(cat.id) + '">' + esc(cat.name) + '</a><span aria-hidden="true">/</span>' +
        '<span aria-current="page">' + esc(p.name) + '</span></nav>';
    }

    var specOpts = (p.specs || []).map(function (s) {
      return '<button class="opt" type="button" data-spec="' + esc(s) + '" aria-pressed="' + (s === selected.spec) + '">' + esc(s) + '</button>';
    }).join('');

    var fmtOpts = (p.formats || []).map(function (f) {
      var fo = Store.getFormat(f);
      return '<button class="opt" type="button" data-format="' + esc(f) + '" aria-pressed="' + (f === selected.format) + '">' + esc(fo.name) + '</button>';
    }).join('');

    var main = document.querySelector('[data-pdp]');
    main.innerHTML =
      '<div class="pdp">' +
      /* gallery */
      '<div class="pdp__gallery">' +
      '<div class="pdp__main"><img data-main-img src="' + shots[0].src + '" alt="' + esc(shots[0].alt) + '" width="800" height="600"></div>' +
      '<div class="pdp__thumbs" role="group" aria-label="Image switcher">' +
      shots.map(function (s, i) {
        return '<button class="pdp__thumb" type="button" data-shot="' + i + '" aria-pressed="' + (i === 0) + '" aria-label="Show image ' + (i + 1) + '">' +
          '<img src="' + s.src + '" alt="" width="84" height="64" loading="lazy"></button>';
      }).join('') +
      '</div>' +
      '<p class="field__hint" style="margin-top:10px">These are replaceable placeholder images. You can set a real image URL for this product in the admin console.</p>' +
      '</div>' +

      /* info */
      '<div>' +
      '<p class="eyebrow">' + esc(cat.name) + ' · ' + esc(cat.en) + '</p>' +
      '<h1 class="pdp__title">' + esc(p.name) + '</h1>' +
      '<div class="pdp__meta">' +
      '<span class="badge badge--soft mono">' + esc(p.batch) + '</span>' +
      (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '') +
      '<span class="badge badge--ok">Research use only</span>' +
      '</div>' +
      '<p class="pdp__summary">' + esc(p.summary) + '</p>' +

      (specOpts ? '<div class="pdp__block"><h3>Specification</h3><div class="opt-row" role="group" aria-label="Choose a specification">' + specOpts + '</div></div>' : '') +
      (fmtOpts ? '<div class="pdp__block"><h3>Format</h3><div class="opt-row" role="group" aria-label="Choose a format">' + fmtOpts + '</div>' +
        '<p class="field__hint" style="margin-top:8px" data-format-note></p></div>' : '') +

      (reports.length
        ? '<button class="coa-btn" type="button" data-open-report="' + esc(reports[0].id) + '">' +
          '<span class="coa-btn__ico" aria-hidden="true">' + UI.ICON.doc + '</span>' +
          '<span class="coa-btn__text"><span class="coa-btn__t">View the test report</span>' +
          '<span class="coa-btn__s">' + esc(reports[0].result) + ' · ' + esc(reports[0].batch) + '</span></span>' +
          '<span class="coa-btn__arrow" aria-hidden="true">→</span></button>'
        : '<p class="field__hint" style="margin-top:24px">No test report is linked to this entry yet.</p>') +

      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">' +
      '<button class="btn btn--dark btn--lg" type="button" data-add-inquiry="' + esc(p.id) + '" data-label="Add to enquiry list" data-label-on="In your enquiry list">Add to enquiry list</button>' +
      '<a class="btn btn--ghost btn--lg" href="contact.html?product=' + encodeURIComponent(p.id) + '">Request the documentation pack</a>' +
      '</div>' +
      '<p class="field__hint" style="margin-top:12px">There is no online ordering or payment on this site. Add items to your enquiry list, then submit them all at once from the Contact page.</p>' +

      '<div class="trust-grid">' +
      '<div class="trust-item">' + UI.ICON.shield + '<div><b>Batch-traceable</b><span>Each batch has its own code, and the report can be compared line by line against the label.</span></div></div>' +
      '<div class="trust-item">' + UI.ICON.flask + '<div><b>Research use only</b><span>Not for diagnosis, treatment or prevention of disease in humans or animals.</span></div></div>' +
      '<div class="trust-item">' + UI.ICON.snow + '<div><b>Clear storage conditions</b><span>' + esc(p.storage) + '</span></div></div>' +
      '<div class="trust-item">' + UI.ICON.box + '<div><b>Two formats, one batch</b><span>Vials and pens are filled from the same batch of material.</span></div></div>' +
      '</div>' +
      '</div></div>' +

      /* tabs */
      '<div style="margin-top:64px">' +
      '<div class="pdp-tabs" role="tablist" aria-label="Product data">' +
      '<button class="pdp-tab" type="button" role="tab" data-panel="overview" aria-selected="true">Overview</button>' +
      '<button class="pdp-tab" type="button" role="tab" data-panel="specs" aria-selected="false">Specifications</button>' +
      '<button class="pdp-tab" type="button" role="tab" data-panel="storage" aria-selected="false">Storage & handling</button>' +
      '<button class="pdp-tab" type="button" role="tab" data-panel="reports" aria-selected="false">Test reports (' + reports.length + ')</button>' +
      '</div>' +

      '<div class="pdp-panel prose" data-panel="overview">' +
      (p.description || []).map(function (d) { return '<p>' + esc(d) + '</p>'; }).join('') +
      '<h3>Research focus</h3><ul>' +
      (p.researchFocus || []).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') +
      '</ul>' +
      '<h3>Compliance note</h3>' +
      '<p>This entry is for laboratory research use only and must not be used to diagnose, treat or prevent disease in humans or animals. Nothing on this page constitutes medical advice. Users are responsible for confirming the rules that apply in their region and institution.</p>' +
      '</div>' +

      '<div class="pdp-panel prose" data-panel="specs" hidden>' +
      '<table><tbody>' +
      row('Name', p.name) +
      row('Batch no.', p.batch) +
      row('Specifications', (p.specs || []).join(' / ')) +
      row('Formats', (p.formats || []).map(function (f) { return Store.getFormat(f).name; }).join(' / ')) +
      row('Declared purity', p.purity) +
      row('Purity verification', reports.length
        ? 'Covered by ' + reports.length + ' published report' + (reports.length > 1 ? 's' : '')
        : 'No report published yet') +
      row('CAS', p.cas) +
      row('Molecular weight', p.mw) +
      row('Sequence / composition', p.sequence) +
      row('Appearance', p.appearance) +
      row('Research focus', (p.researchFocus || []).join(', ')) +
      row('Date added', p.addedAt) +
      '</tbody></table>' +
      '<p class="field__hint">“Declared purity” is the value supplied by the manufacturer and is not an in-house measurement. Where a report has been published for the batch it is listed under Test reports; request the original document through the Contact page if you need to verify it yourself.</p>' +
      '</div>' +

      '<div class="pdp-panel prose" data-panel="storage" hidden>' +
      '<h3>Storage conditions</h3><p>' + esc(p.storage) + '</p>' +
      '<h3>Handling guidance</h3>' +
      '<ul>' +
      '<li>Let the vial come back to room temperature before reconstitution so condensation does not enter it.</li>' +
      '<li>Use a solvent compatible with your experimental system; if your assay is sensitive to the bacteriostatic agent, switch to a preservative-free solvent.</li>' +
      '<li>After reconstitution, record the time, the solvent and the concentration in your lab notebook.</li>' +
      '<li>Avoid repeated freeze-thaw cycles; if you need to aliquot, do it aseptically.</li>' +
      '<li>Ship and store pre-filled pens under cold-chain conditions, and check device integrity before use.</li>' +
      '</ul>' +
      '<h3>Records and verification</h3>' +
      '<p>We recommend recording both the <b>batch number</b> and the <b>report number</b> in your lab notebook so results can be reproduced and traced.</p>' +
      '</div>' +

      '<div class="pdp-panel" data-panel="reports" hidden>' +
      (reports.length
        ? '<div class="doc-list">' + reports.map(function (r) {
            return '<div class="doc-item">' +
              '<span class="doc-item__ico" aria-hidden="true">' + UI.ICON.doc + '</span>' +
              '<span><span class="doc-item__t">' + esc(r.title) + '</span><br>' +
              '<span class="doc-item__s">' + esc(r.type) + ' · ' + esc(r.batch) + ' · ' + esc(r.date) + ' · ' + esc(r.result) + '</span></span>' +
              '<span class="doc-item__r"><button class="mini-btn" type="button" data-open-report="' + esc(r.id) + '">View</button></span></div>';
          }).join('') + '</div>'
        : '<p class="muted">No test report is linked to this entry yet.</p>') +
      '</div></div>';

    bindGallery(shots);
    bindOptions(p, shots);
    bindTabs();
    UI.refreshInquiryButtons();
    renderRelated(p);
  }

  function row(k, v) {
    return '<tr><th>' + esc(k) + '</th><td>' + esc(v || '—') + '</td></tr>';
  }

  function bindGallery(shots) {
    var mainImg = document.querySelector('[data-main-img]');
    UI.$$('[data-shot]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = parseInt(b.getAttribute('data-shot'), 10);
        var s = shots[i];
        if (!s || !mainImg) return;
        mainImg.src = s.src;
        mainImg.alt = s.alt;
        UI.$$('[data-shot]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      });
    });
  }

  /* Switch to the thumbnail at the given index (format switching drives the main image) */
  function activateShot(shots, index) {
    if (index < 0) return;
    var btn = document.querySelector('[data-shot="' + index + '"]');
    if (btn) btn.click();
  }

  function bindOptions(p, shots) {
    var note = document.querySelector('[data-format-note]');
    function updateNote() {
      if (!note) return;
      var f = Store.getFormat(selected.format);
      note.textContent = f.name + ': ' + f.note;
    }
    updateNote();

    UI.$$('[data-spec]').forEach(function (b) {
      b.addEventListener('click', function () {
        selected.spec = b.getAttribute('data-spec');
        UI.$$('[data-spec]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        var addBtn = document.querySelector('[data-add-inquiry]');
        if (addBtn) addBtn.setAttribute('data-spec', selected.spec);
      });
    });

    UI.$$('[data-format]').forEach(function (b) {
      b.addEventListener('click', function () {
        selected.format = b.getAttribute('data-format');
        UI.$$('[data-format]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        updateNote();
        for (var i = 0; i < shots.length; i++) {
          if (shots[i].format === selected.format) { activateShot(shots, i); break; }
        }
      });
    });

    var addBtn = document.querySelector('[data-add-inquiry]');
    if (addBtn) addBtn.setAttribute('data-spec', selected.spec);
  }

  function bindTabs() {
    var tabs = UI.$$('.pdp-tab');
    var panels = UI.$$('.pdp-panel');
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-panel');
        tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t === tab)); });
        panels.forEach(function (pn) { pn.hidden = pn.getAttribute('data-panel') !== target; });
      });
    });
  }

  function renderRelated(current) {
    var el = document.querySelector('[data-related]');
    if (!el) return;
    var list = Store.getProducts({ category: current.category })
      .filter(function (p) { return p.id !== current.id; })
      .slice(0, 4);
    if (list.length < 4) {
      Store.getProducts().forEach(function (p) {
        if (list.length < 4 && p.id !== current.id && list.indexOf(p) === -1) list.push(p);
      });
    }
    el.innerHTML =
      '<div class="section-head"><p class="eyebrow">Related entries</p>' +
      '<h2 class="h-display">Other compounds in the same area</h2></div>' +
      '<div class="grid-products">' + list.map(function (p) { return UI.productCard(p); }).join('') + '</div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    Store.ready(function () {
      UI.init('products');
      if (Store.loadError()) { UI.renderLoadError(); return; }
      var p = Store.getProduct(getId());
      if (!p) { renderNotFound(); return; }
      render(p);
    });
  });
})(window);
