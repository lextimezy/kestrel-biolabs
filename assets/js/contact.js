/* ==========================================================================
   Contact — form validation, enquiry list wiring, submission to the server
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.KBStore;
  var UI = global.KBUI;
  var esc = UI.esc;

  var formStartedAt = 0;
  var submitting = false;

  function renderSide() {
    var c = Store.getContact();
    var el = document.querySelector('[data-contact-side]');
    if (!el) return;
    var rows = [
      { icon: UI.ICON.mail, k: 'Email', v: c.email },
      { icon: UI.ICON.phone, k: 'Phone', v: c.phone },
      { icon: UI.ICON.chat, k: 'Instant messaging', v: c.wechat },
      { icon: UI.ICON.clock, k: 'Service hours', v: c.hours },
      { icon: UI.ICON.pin, k: 'Address', v: c.address }
    ].filter(function (r) { return r.v; });

    el.innerHTML =
      '<div class="card card--flat">' +
      '<h3>Contact details</h3>' +
      (rows.length
        ? '<ul class="contact-list">' +
          rows.map(function (r) {
            return '<li>' + r.icon + '<div><b>' + esc(r.k) + '</b><span>' + esc(r.v) + '</span></div></li>';
          }).join('') +
          '</ul>'
        : '<p class="form-note" style="margin:0">No direct contact details are published yet. Use the form on this page — your enquiry goes straight to the team.</p>') +
      (c.responseNote ? '<p class="form-note">' + esc(c.responseNote) + '</p>' : '') +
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
      /* 名称与批次以当前数据为准，避免清单里残留旧名称 */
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
      { name: 'email', test: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); }, msg: 'Please enter a valid email address' },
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

  function showSuccess(ref) {
    var success = document.querySelector('[data-success]');
    if (!success) return;
    success.hidden = false;
    success.innerHTML =
      '<div class="callout" style="border-color:rgba(46,125,79,.4);background:rgba(46,125,79,.08);color:#1f5c39">' +
      UI.ICON.check +
      '<div><b>Enquiry received (reference ' + esc(ref) + ')</b><br>' +
      'The team will reply by email during service hours. Please quote this reference in any follow-up.' +
      '</div></div>';
    UI.scrollToEl(success, 'center');
  }

  function showFailure(message) {
    var success = document.querySelector('[data-success]');
    if (!success) return;
    success.hidden = false;
    success.innerHTML =
      '<div class="callout" style="border-color:rgba(179,38,30,.4);background:rgba(179,38,30,.06);color:#8a1d17">' +
      '<div><b>Submission failed</b><br>' + esc(message) +
      '<br><span class="field__hint" style="color:inherit">Your enquiry list is still in this browser — nothing has been lost. Please try again, or email us directly.</span>' +
      '</div></div>';
    UI.scrollToEl(success, 'center');
  }

  function bindForm() {
    var form = document.querySelector('[data-contact-form]');
    if (!form) return;

    /* 反自动化：隐藏蜜罐字段（正常用户不可见、不填） */
    var hp = document.createElement('input');
    hp.type = 'text';
    hp.name = 'hp';
    hp.tabIndex = -1;
    hp.autocomplete = 'off';
    hp.setAttribute('aria-hidden', 'true');
    hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
    form.appendChild(hp);

    form.addEventListener('input', function () {
      if (!formStartedAt) formStartedAt = Date.now();
    }, { once: true });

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
      if (submitting) return;
      if (!validate(form)) {
        UI.toast('Please fix the required fields first', 'err');
        var firstErr = form.querySelector('[aria-invalid="true"]');
        if (firstErr) firstErr.focus();
        return;
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      var originalLabel = submitBtn ? submitBtn.innerHTML : '';
      submitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Sending…';
      }

      var payload = {
        name: form.elements.name.value.trim(),
        org: form.elements.org.value.trim(),
        email: form.elements.email.value.trim(),
        phone: form.elements.phone.value.trim(),
        topic: form.elements.topic.value,
        message: form.elements.message.value.trim(),
        items: UI.Inquiry.list(),
        hp: form.elements.hp ? form.elements.hp.value : '',
        elapsed: formStartedAt ? Date.now() - formStartedAt : 6000
      };

      Store.addInquiry(payload).then(function (saved) {
        UI.Inquiry.clear();
        renderInquiryItems();
        UI.refreshInquiryButtons();
        form.reset();
        formStartedAt = 0;
        showSuccess(saved.id);
        UI.toast('Enquiry submitted');
      }).catch(function (err) {
        var msg = err && err.message ? err.message : 'Network error';
        showFailure(msg);
        UI.toast(msg, 'err');
      }).then(function () {
        submitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalLabel;
        }
      });
    });

    form.addEventListener('input', function (e) {
      var field = e.target.closest('.field');
      if (field && e.target.getAttribute('aria-invalid') === 'true') setError(field, '');
    });

    form.addEventListener('reset', function () {
      formStartedAt = 0;
      Array.prototype.forEach.call(form.querySelectorAll('.field'), function (field) {
        setError(field, '');
      });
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
    Store.ready(function () {
      UI.init('contact');
      if (Store.loadError()) { UI.renderLoadError(); return; }
      renderSide();
      renderInquiryItems();
      bindForm();
    });
  });
})(window);
