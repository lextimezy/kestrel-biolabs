/* 页面上静态标记的图标填充（原先散落在各页面的内联脚本里）。
   抽成外部文件后，CSP 可以对 script-src 收紧到 'self'，不再需要 unsafe-inline。 */
(function () {
  'use strict';

  function fillIcons() {
    if (!window.KBUI) return;
    var nodes = document.querySelectorAll('[data-icon]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-icon');
      if (window.KBUI.ICON[key]) nodes[i].innerHTML = window.KBUI.ICON[key];
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fillIcons);
  } else {
    fillIcons();
  }
})();
