/* ==========================================================================
   About us
   ========================================================================== */
(function (global) {
  'use strict';

  var Store = global.KBStore;
  var UI = global.KBUI;
  var esc = UI.esc;

  function renderStory() {
    var s = Store.getStory();
    var el = document.querySelector('[data-story]');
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

  function renderCompany() {
    var c = Store.getCompany();
    var contact = Store.getContact();
    var el = document.querySelector('[data-company]');
    if (!el) return;

    /* 空值不占一行：未填写的信息不应该在页面上留一排「—」 */
    function row(k, v) {
      if (!v) return '';
      return '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>';
    }

    el.innerHTML =
      '<div class="section-head"><p class="eyebrow">Company information</p>' +
      '<h2 class="h-display">The basics</h2>' +
      '<p class="section-lead">The details below are placeholders and can be replaced with real entity information in the admin console.</p></div>' +
      '<div class="info-table"><dl>' +
      row('Legal entity', Store.getSite().legalName) +
      row('Founded', c.founded) +
      row('Scope of work', c.focus) +
      row('Testing', c.testing) +
      row('Formats', c.formats) +
      row('Storage guidance', c.storage) +
      row('Support', c.support) +
      row('Compliance boundary', c.compliance) +
      row('Contact email', contact.email) +
      row('Service hours', contact.hours) +
      '</dl></div>';
  }

  function renderProcess() {
    var el = document.querySelector('[data-process]');
    if (!el) return;
    var steps = [
      { n: '01', t: 'Browse and filter', d: 'Filter entries in the product centre by research area or format, and read the specifications and storage conditions.' },
      { n: '02', t: 'Build an enquiry list', d: 'Add the entries you care about to the enquiry list, optionally with a specification, so you can raise everything at once.' },
      { n: '03', t: 'Submit the enquiry', d: 'Describe your intended use and requirements on the contact page. Once submitted it enters the team queue.' },
      { n: '04', t: 'Documentation and checks', d: 'The team provides the documentation pack and original test reports, and helps you verify batch numbers against test items.' }
    ];
    el.innerHTML =
      '<div class="section-head"><p class="eyebrow">How to get documentation</p>' +
      '<h2 class="h-display">From browsing to holding the report, <em>in four steps</em>.</h2>' +
      '<p class="section-lead">There is no online ordering or payment anywhere in the process, and the conversation is kept on record.</p></div>' +
      '<div class="story-grid">' +
      steps.map(function (s) {
        return '<article class="story-item"><p class="story-item__n">' + s.n + '</p>' +
          '<h3 class="story-item__t">' + esc(s.t) + '</h3>' +
          '<p class="story-item__d">' + esc(s.d) + '</p></article>';
      }).join('') +
      '</div>';
  }

  function renderCompliance() {
    var el = document.querySelector('[data-compliance]');
    if (!el) return;
    el.innerHTML =
      '<div class="split">' +
      '<div>' +
      '<p class="eyebrow">Compliance and boundaries</p>' +
      '<h2 class="h-display">Stating the scope clearly <em>matters more than stating a lot</em>.</h2>' +
      '<ul class="check-list" style="color:var(--text-2)">' +
      '<li>' + UI.ICON.check + '<span>All products are for laboratory research use only, and must not be used to diagnose, treat or prevent disease in humans or animals.</span></li>' +
      '<li>' + UI.ICON.check + '<span>Page content is informational and does not constitute medical advice or usage guidance.</span></li>' +
      '<li>' + UI.ICON.check + '<span>This site offers no online ordering, cart or payment, and shows no prices.</span></li>' +
      '<li>' + UI.ICON.check + '<span>Users are responsible for confirming the rules that apply in their region and institution.</span></li>' +
      '</ul>' +
      '<a class="btn btn--dark" href="contact.html">Questions about compliance? Talk to the team <span class="arrow">→</span></a>' +
      '</div>' +
      '<div class="split__media" style="border-color:var(--line-soft)">' +
      '<img src="' + UI.placeholderImage({ label: 'LAB', sub: 'research use only', kind: 'lab' }) + '" alt="Laboratory illustration" width="800" height="600" loading="lazy">' +
      '</div></div>';
  }

  function renderCta() {
    var el = document.querySelector('[data-cta]');
    if (!el) return;
    el.innerHTML =
      '<div class="cta-band"><div><h2>Want to read the data before deciding?</h2>' +
      '<p>Both the product centre and the test report library are public — no registration required. Contact us only when you need the fuller documentation pack.</p></div>' +
      '<div class="cta-band__actions">' +
      '<a class="btn btn--on-dark btn--lg" href="products.html">Browse the product centre <span class="arrow">→</span></a>' +
      '<a class="btn btn--line btn--lg" style="color:#e9d48f;border-color:rgba(199,163,58,.5)" href="contact.html">Submit an enquiry</a>' +
      '</div></div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    Store.ready(function () {
      UI.init('about');
      if (Store.loadError()) { UI.renderLoadError(); return; }
      renderStory();
      renderCompany();
      renderProcess();
      renderCompliance();
      renderCta();
    });
  });
})(window);
