/* ==========================================================================
   Product centre (list page) — filter / search / sort / view toggle / paging
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.KBStore;
  var UI = global.KBUI;
  var esc = UI.esc;

  var state = {
    category: 'all',
    format: 'all',
    q: '',
    sort: 'rank',
    view: 'grid',
    page: 1,
    per: 9
  };

  function readQuery() {
    var p = new URLSearchParams(global.location.search);
    state.category = p.get('category') || 'all';
    state.format = p.get('format') || 'all';
    state.q = p.get('q') || '';
    var sort = p.get('sort');
    if (sort === 'name' || sort === 'new') state.sort = sort;
    var view = p.get('view');
    if (view === 'list' || view === 'grid') state.view = view;
  }

  function writeQuery() {
    var p = new URLSearchParams();
    if (state.category !== 'all') p.set('category', state.category);
    if (state.format !== 'all') p.set('format', state.format);
    if (state.q) p.set('q', state.q);
    if (state.sort !== 'rank') p.set('sort', state.sort);
    if (state.view !== 'grid') p.set('view', state.view);
    var qs = p.toString();
    global.history.replaceState(null, '', 'products.html' + (qs ? '?' + qs : ''));
  }

  function getList() {
    var list = Store.getProducts({ category: state.category, format: state.format, q: state.q });
    if (state.sort === 'name') {
      list.sort(function (a, b) { return a.name.localeCompare(b.name, 'en'); });
    } else if (state.sort === 'new') {
      list.sort(function (a, b) { return String(b.addedAt || '').localeCompare(String(a.addedAt || '')); });
    }
    return list;
  }

  function renderHead() {
    var el = document.querySelector('[data-page-head]');
    if (!el) return;
    var parts = ['<nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Product centre</span></nav>'];
    var title = 'Product centre';
    var lead = 'Browse the catalogue by research area and format. Every entry carries a batch number, specifications, a supplier-declared purity value and storage conditions, plus an index of any test reports published for that batch.';

    if (state.category !== 'all') {
      var c = Store.getCategory(state.category);
      title = c.name;
      lead = 'Research area: ' + c.name + ' (' + c.en + '). Every entry below carries a batch number and a test report index.';
      parts = ['<nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="products.html">Product centre</a><span aria-hidden="true">/</span><span aria-current="page">' + esc(c.name) + '</span></nav>'];
    } else if (state.format !== 'all') {
      var f = Store.getFormat(state.format);
      title = f.name;
      lead = f.note + '. The entries below are all filled from the same batch of material.';
      parts = ['<nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="products.html">Product centre</a><span aria-hidden="true">/</span><span aria-current="page">' + esc(f.name) + '</span></nav>'];
    }

    el.innerHTML = parts.join('') +
      '<h1 class="h-display">' + esc(title) + '</h1>' +
      '<p class="section-lead">' + esc(lead) + '</p>' +
      '<p class="section-lead" style="font-size:14px;margin-top:10px"><b>Note:</b> this site is a product data showcase. There are no prices, no cart and no online payment.</p>';
  }

  function renderFilters() {
    var el = document.querySelector('[data-filters]');
    if (!el) return;
    var cats = Store.getCategories();
    var formats = Store.getFormats();

    var catChips = '<button class="filter-chip" type="button" data-cat="all" aria-pressed="' + (state.category === 'all') + '">All areas<em>' +
      Store.getProducts().length + '</em></button>' +
      cats.map(function (c) {
        return '<button class="filter-chip" type="button" data-cat="' + esc(c.id) + '" aria-pressed="' + (state.category === c.id) + '">' +
          esc(c.name) + '<em>' + Store.getProducts({ category: c.id }).length + '</em></button>';
      }).join('');

    var fmtChips = '<button class="filter-chip" type="button" data-fmt="all" aria-pressed="' + (state.format === 'all') + '">All formats</button>' +
      formats.map(function (f) {
        return '<button class="filter-chip" type="button" data-fmt="' + esc(f.id) + '" aria-pressed="' + (state.format === f.id) + '">' +
          esc(f.name) + '<em>' + Store.getProducts({ format: f.id }).length + '</em></button>';
      }).join('');

    el.innerHTML =
      '<div class="toolbar">' +
      '<label class="toolbar__search">' + UI.ICON.search +
      '<input type="search" data-q placeholder="Search compounds, batch no., CAS…" value="' + esc(state.q) + '" aria-label="Search products"></label>' +
      '<select class="select" data-sort aria-label="Sort by">' +
      '<option value="rank">Default order</option>' +
      '<option value="name">By name</option>' +
      '<option value="new">By date added</option>' +
      '</select>' +
      '<div class="view-toggle" role="group" aria-label="View mode">' +
      '<button type="button" data-view="grid" aria-pressed="true" aria-label="Grid view">' + UI.ICON.grid + '</button>' +
      '<button type="button" data-view="list" aria-pressed="false" aria-label="List view">' + UI.ICON.list + '</button>' +
      '</div>' +
      '<span class="toolbar__count" data-count></span>' +
      '</div>' +
      '<div class="filter-row" role="group" aria-label="Filter by research area">' + catChips + '</div>' +
      '<div class="filter-row" role="group" aria-label="Filter by format">' + fmtChips + '</div>';

    var sortSel = el.querySelector('[data-sort]');
    sortSel.value = state.sort;

    el.querySelector('[data-q]').addEventListener('input', UI.debounce(function (e) {
      state.q = e.target.value.trim();
      state.page = 1;
      refresh();
    }, 220));

    sortSel.addEventListener('change', function () { state.sort = sortSel.value; state.page = 1; refresh(); });

    UI.$$('[data-cat]', el).forEach(function (b) {
      b.addEventListener('click', function () { state.category = b.getAttribute('data-cat'); state.page = 1; refresh(); });
    });
    UI.$$('[data-fmt]', el).forEach(function (b) {
      b.addEventListener('click', function () { state.format = b.getAttribute('data-fmt'); state.page = 1; refresh(); });
    });
    UI.$$('[data-view]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        state.view = b.getAttribute('data-view');
        UI.$$('[data-view]', el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        refresh();
      });
    });
  }

  function syncFilterUI() {
    UI.$$('[data-cat]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-cat') === state.category));
    });
    UI.$$('[data-fmt]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-fmt') === state.format));
    });
    UI.$$('[data-view]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === state.view));
    });
    var sortSel = document.querySelector('[data-sort]');
    if (sortSel && sortSel.value !== state.sort) sortSel.value = state.sort;
    var qInput = document.querySelector('[data-q]');
    if (qInput && qInput.value !== state.q) qInput.value = state.q;
  }

  function renderGrid() {
    var el = document.querySelector('[data-grid]');
    if (!el) return;
    var list = getList();
    var count = document.querySelector('[data-count]');
    if (count) count.textContent = list.length + (list.length === 1 ? ' item' : ' items');

    if (!list.length) {
      el.className = '';
      el.innerHTML = '<div class="empty-state"><h3>No matching products</h3>' +
        '<p>Try adjusting the filters, or clear the search keyword.</p>' +
        '<button class="btn btn--ghost" type="button" data-reset>Reset filters</button></div>';
      var reset = el.querySelector('[data-reset]');
      if (reset) {
        reset.addEventListener('click', function () {
          state.category = 'all';
          state.format = 'all';
          state.q = '';
          state.page = 1;
          refresh();
        });
      }
      renderPager(0);
      return;
    }

    var totalPages = Math.max(1, Math.ceil(list.length / state.per));
    if (state.page > totalPages) state.page = totalPages;
    var start = (state.page - 1) * state.per;
    var slice = list.slice(start, start + state.per);

    el.className = 'grid-products' + (state.view === 'list' ? ' is-list' : '');
    el.innerHTML = slice.map(function (p) { return UI.productCard(p); }).join('');
    renderPager(totalPages);
  }

  function renderPager(totalPages) {
    var el = document.querySelector('[data-pager]');
    if (!el) return;
    if (totalPages <= 1) { el.innerHTML = ''; return; }

    var html = '<button type="button" data-page="' + (state.page - 1) + '"' + (state.page === 1 ? ' disabled' : '') + ' aria-label="Previous page">‹</button>';
    for (var i = 1; i <= totalPages; i++) {
      html += '<button type="button" data-page="' + i + '"' + (i === state.page ? ' aria-current="true"' : '') + '>' + i + '</button>';
    }
    html += '<button type="button" data-page="' + (state.page + 1) + '"' + (state.page === totalPages ? ' disabled' : '') + ' aria-label="Next page">›</button>';
    el.innerHTML = html;

    UI.$$('[data-page]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var n = parseInt(b.getAttribute('data-page'), 10);
        if (isNaN(n) || n < 1 || n > totalPages) return;
        state.page = n;
        renderGrid();
        var top = document.querySelector('[data-filters]');
        if (top) UI.scrollToEl(top, 'start');
      });
    });
  }

  function refresh() {
    renderHead();
    syncFilterUI();
    renderGrid();
    writeQuery();
  }

  document.addEventListener('DOMContentLoaded', function () {
    Store.ready(function () {
      UI.init('products');
      if (Store.loadError()) { UI.renderLoadError(); return; }
      readQuery();
      renderFilters();
      refresh();
    });
  });
})(window);
