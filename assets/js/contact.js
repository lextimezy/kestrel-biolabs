/* ==========================================================================
   Contact — form validation, enquiry list wiring, submission (written to the
   local data layer and visible in the admin console)
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.KBStore;
  var UI = global.KBUI;
  var esc = UI.esc;

  function renderSide() {
    var c = Store.getContact();
    var el = document.querySelector('[data-contact-side]');
    if (!el) return;
    el.innerHTML =
      '<div class="card card--flat">' +
      '<h3>Contact details</h3>' +
      '<ul class="contact-list">' +
      '<li>' + UI.ICON.mail + '<div><b>Email</b><span>' + esc(c.email) + '</span></div></li>' +
      '<li>' + UI.ICON.phone + '<div><b>Phone</b><span>' + esc(c.phone) + '</span></div></li>' +
      '<li>' + UI.ICON.chat + '<div><b>Instant messaging</b><span>' + esc(c.wechat) + '</span></div></li>' +
      '<li>' + UI.ICON.clock + '<div><b>Service hours</b><span>' + esc(c.hours) + '</span></div></li>' +
      '<li>' + UI.ICON.pin + '<div><b>Address</b><span>' + esc(c.address) + '</span></div></li>' +
      '</ul>' +
      '<p class="form-note">' + esc(c.responseNote) + '</p>' +
      '</div>' +
      '<div class="card" style="margin-top:20px">' +
      '<h3>Worth reading first</h3>' +
      '<ul class="contact-list" style="margin-top:16px">' +
      '<li>' + UI.ICON.doc + '<div><b>Test report library</b><span>Check test items and results by batch number.<br><a class="link-gold" href="reports.html">Open the library →</a></span></div></li>' +
      '<li>' + UI.ICON.flask + '<div><b>Product centre</b><span>Specifications, storage conditions and research focus.<br><a class="link-gold" href="products.html">Open the catalogue →</a></span></div></li>' +
      '</ul>' +
      '<p class="form-note">This site offers no online ordering, cart or payment. Enquiries are used only for documentation requests and batch verification.</p>' +
      '</div>';
  }

  function renderInquiryItems() {
    var el = document.querySelector('[data-inq-items]');
    if (!el) return;
    var arr = UI.Inquiry.list();
    if (!arr.length) {
      el.innerHTML = '<p class="field__hint">Your enquiry list is empty. Use "Add to enquiry" in the product centre or on a product page, or simply write your request below.</p>';
      return;
    }
    el.innerHTML = '<ul style="display:grid;gap:8px">' + arr.map(function (it) {
      /* 名称与批次以当前数据为准，避免清单里残留旧语言或已改名的条目 */
      var p = Store.getProduct(it.productId);
      var name = p ? p.name : it.name;
      var batch = p ? p.batch : it.batch;
      return '<li class="inq-item" style="border:1px solid var(--line-faint);border-radius:10px;padding:10px 12px">' +
        '<div><p class="inq-item__t">' + esc(name) + '</p>' +
        '<p class="inq-item__s">' + esc(batch || '') + (it.spec ? ' · ' + esc(it.spec) : '') + '</p></div>' +
        '<button class="inq-item__x" type="button" data-remove-inq="' + esc(it.productId) + '" aria-label="Remove ' + esc(name) + '">×</button></li>';
    }).join('') + '</ul>';
  }

  function setError(field, msg) {
    var input = field.querySelector('input, textarea, select');
    var err = field.querySelector('.field__err');
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (err) err.textContent = msg || '';
  }

  function validate(form) {
    var ok = true;
    var rules = [
      { name: 'name', test: function (v) { return v.trim().length >= 2; }, msg: 'Please enter your name or how we should address you (at least 2 characters)' },
      { name: 'email', test: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()); }, msg: 'Please enter a valid email address' },
      { name: 'message', test: function (v) { return v.trim().length >= 10; }, msg: 'Please describe your request briefly (at least 10 characters)' }
    ];
    rules.forEach(function (r) {
      var input = form.elements[r.name];
      if (!input) return;
      var field = input.closest('.field');
      var pass = r.test(input.value || '');
      if (!pass) ok = false;
      if (field) setError(field, pass ? '' : r.msg);
    });
    return ok;
  }

  function bindForm() {
    var form = document.querySelector('[data-contact-form]');
    if (!form) return;

    var prefill = new URLSearchParams(global.location.search).get('product');
    if (prefill && Store.getProduct(prefill)) {
      UI.Inquiry.add(prefill);
      renderInquiryItems();
      UI.refreshInquiryButtons();
      /* Prefill applies once only, so a refresh does not add it again */
      try {
        global.history.replaceState(null, '', global.location.pathname);
      } catch (err) { /* ignore */ }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate(form)) {
        UI.toast('Please fix the required fields first', 'err');
        var firstErr = form.querySelector('[aria-invalid="true"]');
        if (firstErr) firstErr.focus();
        return;
      }

      var payload = {
        name: form.elements.name.value.trim(),
        org: form.elements.org.value.trim(),
        email: form.elements.email.value.trim(),
        phone: form.elements.phone.value.trim(),
        topic: form.elements.topic.value,
        message: form.elements.message.value.trim(),
        items: UI.Inquiry.list()
      };

      var saved = Store.addInquiry(payload);
      UI.Inquiry.clear();
      renderInquiryItems();
      UI.refreshInquiryButtons();
      form.reset();

      var success = document.querySelector('[data-success]');
      if (success) {
        success.hidden = false;
        success.innerHTML =
          '<div class="callout" style="border-color:rgba(46,125,79,.4);background:rgba(46,125,79,.08);color:#1f5c39">' +
          UI.ICON.check +
          '<div><b>Enquiry submitted (reference ' + esc(saved.id) + ')</b><br>' +
          'We will reply by email during service hours. The record can be reviewed under "Admin console → Enquiries".<br>' +
          '<span class="field__hint" style="color:inherit">Note: this is a front-end demo. Data is kept in the browser local storage; connect a back end to make it a real submission.</span>' +
          '</div></div>';
        UI.scrollToEl(success, 'center');
      }
      UI.toast('Enquiry submitted');
    });

    form.addEventListener('input', function (e) {
      var field = e.target.closest('.field');
      if (field && e.target.getAttribute('aria-invalid') === 'true') setError(field, '');
    });

    document.addEventListener('click', function (e) {
      var rm = e.target.closest('[data-remove-inq]');
      if (!rm) return;
      UI.Inquiry.remove(rm.getAttribute('data-remove-inq'));
      renderInquiryItems();
      UI.refreshInquiryButtons();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    UI.init('contact');
    renderSide();
    renderInquiryItems();
    bindForm();
  });
})(window);
