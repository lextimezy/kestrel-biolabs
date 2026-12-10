/* ==========================================================================
   Test report library
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.KBStore;
  var UI = global.KBUI;
  var esc = UI.esc;

  var state = { q: '', type: 'all', product: 'all' };

  function types() {
    var set = {};
    Store.getReports().forEach(function (r) { set[r.type] = true; });
    return Object.keys(set);
  }

  function renderFilters() {
    var el = document.querySelector('[data-filters]');
    if (!el) return;
    var products = Store.getProducts();
    var tps = types();

    el.innerHTML =
      '<div class="toolbar">' +
      '<label class="toolbar__search">' + UI.ICON.search +
      '<input type="search" data-q placeholder="Search report titles, batch no.…" aria-label="Search reports"></label>' +
      '<select class="select" data-product aria-label="Filter by product">' +
      '<option value="all">All products</option>' +
      products.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('') +
      '</select>' +
      '<span class="toolbar__count" data-count></span>' +
      '</div>' +
      '<div class="filter-row" role="group" aria-label="Filter by test type">' +
      '<button class="filter-chip" type="button" data-type="all" aria-pressed="true">All types</button>' +
      tps.map(function (t) {
        return '<button class="filter-chip" type="button" data-type="' + esc(t) + '" aria-pressed="false">' + esc(t) + '</button>';
      }).join('') +
      '</div>';

    el.querySelector('[data-q]').addEventListener('input', UI.debounce(function (e) {
      state.q = e.target.value.trim();
      renderList();
    }, 200));

    el.querySelector('[data-product]').addEventListener('change', function (e) {
      state.product = e.target.value;
      renderList();
    });

    UI.$$('[data-type]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        state.type = b.getAttribute('data-type');
        UI.$$('[data-type]', el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        renderList();
      });
    });
  }

  function renderList() {
    var el = document.querySelector('[data-list]');
    if (!el) return;
    var all = Store.getReports();

    /* 整个报告库为空：不是筛选没命中，而是还没有任何报告，两者文案必须区分开 */
    if (!all.length) {
      var filters = document.querySelector('[data-filters]');
      if (filters) filters.innerHTML = '';
      el.innerHTML = UI.emptyNote(UI.t('noReports'), UI.t('noReportsHint'),
        '<a class="btn btn--dark" href="contact.html">' + esc(UI.t('askForDocs')) + ' <span class="arrow">→</span></a>');
      return;
    }

    var list = all;
    if (state.type !== 'all') list = list.filter(function (r) { return r.type === state.type; });
    if (state.product !== 'all') list = list.filter(function (r) { return r.productId === state.product; });
    if (state.q) {
      var q = state.q.toLowerCase();
      list = list.filter(function (r) {
        return [r.title, r.batch, r.type, r.lab, r.result].join(' ').toLowerCase().indexOf(q) !== -1;
      });
    }

    var count = document.querySelector('[data-count]');
    if (count) count.textContent = list.length + (list.length === 1 ? ' report' : ' reports');

    if (!list.length) {
      el.innerHTML = '<div class="empty-state"><h3>No matching reports</h3><p>Adjust the filters or clear the search keyword.</p></div>';
      return;
    }

    el.innerHTML = '<div class="doc-list">' + list.map(function (r) {
      var p = Store.getProduct(r.productId);
      var meta = [esc(r.id), esc(r.type), 'Batch ' + esc(r.batch || '—'), esc(r.date || '—')];
      if (r.result) meta.push(esc(r.result));
      if (r.lab) meta.push(esc(r.lab));
      return '<article class="doc-item" id="' + esc(r.id) + '">' +
        '<span class="doc-item__ico" aria-hidden="true">' + UI.ICON.doc + '</span>' +
        '<span><span class="doc-item__t">' + esc(r.title) + '</span><br>' +
        '<span class="doc-item__s">' + meta.join(' · ') + '</span></span>' +
        '<span class="doc-item__r" style="display:flex;gap:8px;flex-wrap:wrap">' +
        (p ? '<a class="mini-btn" href="product.html?id=' + esc(p.id) + '">Related product</a>' : '') +
        '<button class="mini-btn" type="button" data-open-report="' + esc(r.id) + '">View details</button>' +
        '</span></article>';
    }).join('') + '</div>';
  }

  function mountModal() {
    var api = UI.mountReportModal();
    if (!api) return;
    if (global.location.hash) {
      var id = decodeURIComponent(global.location.hash.slice(1));
      if (Store.getReport(id)) setTimeout(function () { api.open(id, null); }, 60);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    Store.ready(function () {
      UI.init('reports');
      if (Store.loadError()) { UI.renderLoadError(); return; }
      renderFilters();
      renderList();
      mountModal();
    });
  });
})(window);
