/* ============================================================
   DuoBang 多帮 · 全局画质模式（localStorage 持久化，即时切换）
   源: index.html 第 5539-5592 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* 全局画质模式：localStorage 持久化，切换即时生效，不刷新页面。 */
(function () {
  'use strict';
  var KEY = 'duobang_render_mode';
  var root = document.documentElement;
  var mode = 'beauty';

  function normalize(value) {
    if (value === 'lite' || value === 'minimal' || value === 'fast') return 'lite';
    return 'beauty';
  }

  try {
    mode = normalize(window.localStorage.getItem(KEY));
  } catch (e) {
    mode = 'beauty';
  }

  function paint(next) {
    mode = normalize(next);
    root.setAttribute('data-render-mode', mode);
    root.classList.toggle('render-lite', mode === 'lite');
  }

  paint(mode);

  function get() {
    return mode;
  }

  function set(next) {
    next = normalize(next);
    var changed = next !== mode;
    paint(next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch (e) { /* 隐私模式下忽略 */ }
    if (changed) {
      try {
        window.dispatchEvent(new CustomEvent('duobang:render-mode', { detail: { mode: next } }));
      } catch (e) { /* 旧浏览器忽略 */ }
    }
    return next;
  }

  window.DuoBangRenderMode = {
    KEY: KEY,
    get: get,
    set: set,
    isLite: function () { return mode === 'lite'; }
  };
})();
