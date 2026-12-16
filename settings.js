/* ============================================================
   DuoBang 多帮 · 设置 / 静音 / 重置等
   源: index.html 第 37109-37886 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
(function () {
  'use strict';

  var MUTE_KEY = 'duobang_audio_muted';
  var RESET_FLAG = 'dbui_factory_reset_pending';
  var VERSION = 'v2.0.0';
  var panel = null;
  var lastSettingsFocus = null;
  var clearTimer = 0;
  var clearArmed = false;

  /* =========================================================
     Global audio gate
     Existing modules create their own AudioContexts and connect
     directly to ctx.destination. Intercept that final connection
     and insert a per-context master gain. No core module is edited.
     ========================================================= */
  var audioMuted = false;
  try {
    audioMuted = localStorage.getItem(MUTE_KEY) === '1';
  } catch (err) {
    audioMuted = false;
  }

  var audioMasters = [];
  var audioMasterByContext = typeof WeakMap === 'function' ? new WeakMap() : null;
  var nativeAudioConnect = (window.AudioNode && window.AudioNode.prototype &&
    typeof window.AudioNode.prototype.connect === 'function')
    ? window.AudioNode.prototype.connect
    : null;

  function ensureAudioMaster(context) {
    if (!nativeAudioConnect || !context || !context.destination) return null;
    if (audioMasterByContext) {
      var existing = audioMasterByContext.get(context);
      if (existing) return existing;
    }
    try {
      var gain = context.createGain();
      gain.gain.value = audioMuted ? 0 : 1;
      nativeAudioConnect.call(gain, context.destination);
      var entry = { context: context, gain: gain };
      if (audioMasterByContext) audioMasterByContext.set(context, entry);
      audioMasters.push(entry);
      return entry;
    } catch (err) {
      return null;
    }
  }

  function applyAudioMasterValues() {
    for (var i = 0; i < audioMasters.length; i++) {
      var entry = audioMasters[i];
      try {
        var now = entry.context.currentTime;
        entry.gain.gain.cancelScheduledValues(now);
        entry.gain.gain.setTargetAtTime(audioMuted ? 0 : 1, now, 0.015);
      } catch (err) {
        try { entry.gain.gain.value = audioMuted ? 0 : 1; } catch (e2) { /* ignore */ }
      }
    }
  }

  function syncMediaMuted() {
    try {
      var media = document.querySelectorAll('audio,video');
      for (var i = 0; i < media.length; i++) media[i].muted = audioMuted;
    } catch (err) { /* ignore */ }
  }

  function syncGameSfxMute() {
    try {
      var sfx = window.duobangGame && window.duobangGame.sfx;
      if (sfx && typeof sfx.isMuted === 'function' && typeof sfx.toggleMute === 'function') {
        if (!!sfx.isMuted() !== audioMuted) sfx.toggleMute();
      }
    } catch (err) { /* the game may not be initialized yet */ }
  }

  function setAudioMuted(next, opts) {
    next = !!next;
    var changed = next !== audioMuted;
    audioMuted = next;
    try {
      localStorage.setItem(MUTE_KEY, audioMuted ? '1' : '0');
    } catch (err) { /* ignore */ }
    applyAudioMasterValues();
    syncMediaMuted();
    if (!opts || !opts.skipGame) syncGameSfxMute();
    if (window.speechSynthesis && audioMuted) {
      try { window.speechSynthesis.cancel(); } catch (e2) { /* ignore */ }
    }
    if (changed) {
      try {
        window.dispatchEvent(new CustomEvent('duobang:audio-muted', {
          detail: { muted: audioMuted }
        }));
      } catch (e3) { /* ignore */ }
    }
    return audioMuted;
  }

  if (nativeAudioConnect) {
    try {
      var proto = window.AudioNode.prototype;
      if (!proto.__dbuiAudioPatched) {
        var originalConnect = nativeAudioConnect;
        proto.connect = function (destination) {
          try {
            if (destination && destination.context &&
                destination.context === this.context &&
                destination === this.context.destination &&
                this !== (audioMasterByContext && audioMasterByContext.get(this.context) || {}).gain) {
              var entry = ensureAudioMaster(this.context);
              if (entry) {
                var args = [entry.gain];
                for (var i = 1; i < arguments.length; i++) args.push(arguments[i]);
                return originalConnect.apply(this, args);
              }
            }
          } catch (err) { /* fall through to the native connection */ }
          return originalConnect.apply(this, arguments);
        };
        proto.__dbuiAudioPatched = true;
      }
    } catch (err) { /* AudioNode prototype is frozen in this browser */ }
  }

  if (window.HTMLMediaElement && HTMLMediaElement.prototype) {
    try {
      if (!HTMLMediaElement.prototype.__dbuiAudioPatched) {
        var originalPlay = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function () {
          if (audioMuted) {
            try { this.muted = true; } catch (err) { /* ignore */ }
          }
          return originalPlay.apply(this, arguments);
        };
        HTMLMediaElement.prototype.__dbuiAudioPatched = true;
      }
    } catch (err) { /* ignore */ }
  }

  try {
    Object.defineProperty(window, 'isAudioMuted', {
      configurable: true,
      enumerable: true,
      get: function () { return audioMuted; },
      set: function (value) { setAudioMuted(!!value); }
    });
  } catch (err) {
    window.isAudioMuted = audioMuted;
  }

  window.DuoBangAudio = {
    isMuted: function () { return audioMuted; },
    setMuted: function (value) { return setAudioMuted(!!value); },
    toggle: function () { return setAudioMuted(!audioMuted); },
    getMasterGains: function () {
      return audioMasters.map(function (entry) {
        return {
          state: entry.context.state,
          gain: entry.gain.gain.value
        };
      });
    }
  };

  /* =========================================================
     Settings panel
     ========================================================= */
  function safeKeyList() {
    var keys = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && key.indexOf('duobang_') === 0) keys.push(key);
      }
    } catch (err) { /* ignore */ }
    keys.sort();
    return keys;
  }

  function isFactorySeedKey(key) {
    return key === 'duobang_time_stats' ||
      key === 'duobang_dirt_level' ||
      key === 'duobang_last_visit' ||
      key.indexOf('duobang_pb_') === 0;
  }

  function purgeFactorySeedKeys() {
    safeKeyList().forEach(function (key) {
      if (!isFactorySeedKey(key)) return;
      try { localStorage.removeItem(key); } catch (err) { /* ignore */ }
    });
  }

  function scheduleFactoryResetPurge() {
    var pending = false;
    try {
      pending = sessionStorage.getItem(RESET_FLAG) === '1';
      if (pending) sessionStorage.removeItem(RESET_FLAG);
    } catch (err) { /* ignore */ }
    if (!pending) return;

    function startPurge() {
      [0, 500, 1200, 2400].forEach(function (delay) {
        setTimeout(purgeFactorySeedKeys, delay);
      });
    }

    if (document.readyState === 'complete') {
      startPurge();
    } else {
      window.addEventListener('load', startPurge);
    }
  }

  function buildExportPayload() {
    var data = {};
    safeKeyList().forEach(function (key) {
      try { data[key] = localStorage.getItem(key); } catch (err) { /* ignore */ }
    });
    return {
      app: 'DuoBang',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: data
    };
  }

  function setDataStatus(text, isError) {
    var el = document.getElementById('dbuiDataStatus');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-error', !!isError);
  }

  function resetClearConfirm() {
    clearArmed = false;
    if (clearTimer) {
      clearTimeout(clearTimer);
      clearTimer = 0;
    }
    var button = document.getElementById('dbuiClearBtn');
    if (!button) return;
    button.classList.remove('is-armed');
    var title = button.querySelector('[data-dbui-clear-title]');
    if (title) title.textContent = '清除所有数据';
  }

  function armClearConfirm() {
    clearArmed = true;
    var button = document.getElementById('dbuiClearBtn');
    if (!button) return;
    button.classList.add('is-armed');
    var title = button.querySelector('[data-dbui-clear-title]');
    if (title) title.textContent = '再次点击确认清除';
    setDataStatus('此操作会清空全部本地数据并恢复出厂设置，4 秒内再次点击才会执行。', false);
    clearTimer = setTimeout(function () {
      resetClearConfirm();
      setDataStatus('已取消清除。', false);
    }, 4000);
  }

  function clearAllLocalData() {
    try { localStorage.clear(); } catch (err) { /* ignore */ }
    try {
      sessionStorage.clear();
      sessionStorage.setItem(RESET_FLAG, '1');
    } catch (err2) { /* ignore */ }
    setDataStatus('本地数据已清除，正在恢复出厂设置…', false);
    setTimeout(function () { location.reload(); }, 520);
  }

  function downloadExport() {
    var keys = safeKeyList();
    if (!keys.length) {
      setDataStatus('当前没有可导出的 DuoBang 本地数据。', true);
      return;
    }
    var payload = buildExportPayload();
    var blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8'
    });
    var url = URL.createObjectURL(blob);
    var stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'duobang-backup-' + stamp + '.json';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1600);
    setDataStatus('已导出 ' + keys.length + ' 项数据，请妥善保管 JSON 文件。', false);
  }

  function parseBackupText(text) {
    var parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('备份文件格式不正确。');
    }
    var data = parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? parsed.data
      : parsed;
    var entries = [];
    Object.keys(data).forEach(function (key) {
      if (key.indexOf('duobang_') !== 0) return;
      var value = data[key];
      if (value === null || value === undefined) return;
      entries.push([key, typeof value === 'string' ? value : JSON.stringify(value)]);
    });
    if (!entries.length) throw new Error('文件中没有找到 duobang_ 数据。');
    return entries;
  }

  function applyImportEntries(entries) {
    safeKeyList().forEach(function (key) {
      try { localStorage.removeItem(key); } catch (err) { /* ignore */ }
    });
    entries.forEach(function (entry) {
      localStorage.setItem(entry[0], entry[1]);
    });
  }

  function importBackupText(text) {
    try {
      var entries = parseBackupText(text);
      applyImportEntries(entries);
      setDataStatus('已导入 ' + entries.length + ' 项数据，正在刷新页面…', false);
      setTimeout(function () { location.reload(); }, 620);
      return true;
    } catch (err) {
      setDataStatus('导入失败：' + (err && err.message ? err.message : '无法读取该文件'), true);
      return false;
    }
  }

  function readBackupFile(file) {
    if (!file) return;
    setDataStatus('正在读取备份文件…', false);
    var reader = new FileReader();
    reader.onload = function () {
      importBackupText(String(reader.result || ''));
    };
    reader.onerror = function () {
      setDataStatus('导入失败：文件读取异常。', true);
    };
    reader.readAsText(file, 'application/json');
  }

  function currentSettingsUser() {
    try {
      if (window.DuoBangAuth && typeof window.DuoBangAuth.getCurrentUser === 'function') {
        var name = String(window.DuoBangAuth.getCurrentUser() || '').trim();
        return /^(?:👤\s*)?(?:登录|注册|游客|guest)/i.test(name) ? '' : name;
      }
    } catch (err) { /* ignore */ }
    var label = document.getElementById('authStatusLabel');
    if (!label) return '';
    var text = String(label.textContent || '').replace(/^👤\s*/, '').trim();
    return /^(?:登录|注册|游客|guest)/i.test(text) ? '' : text;
  }

  function avatarFor(name) {
    var emojis = ['🧑‍🚀', '🧑‍🔧', '🧑‍🎓', '🧑‍💻', '🧑‍🎨', '🧑‍🏫'];
    var hash = 0;
    for (var i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    return emojis[hash % emojis.length];
  }

  function updateSettingsAccount() {
    if (!panel) return;
    var name = currentSettingsUser();
    var loggedIn = !!name;
    var nameEl = document.getElementById('dbuiSettingsName');
    var subEl = document.getElementById('dbuiSettingsSub');
    var avatar = document.getElementById('dbuiSettingsAvatar');
    var auth = document.getElementById('dbuiSettingsAuth');
    if (nameEl) nameEl.textContent = loggedIn ? name : '未登录';
    if (subEl) {
      subEl.textContent = loggedIn
        ? '已登录 · 数据保存在本机'
        : '游客模式 · 登录后可保存作品、档案与进度';
    }
    if (avatar) avatar.textContent = loggedIn ? avatarFor(name) : '👤';
    if (auth) auth.textContent = loggedIn ? '退出登录' : '登录 / 注册';
  }

  function currentTheme() {
    return document.body.classList.contains('dark-mode') ? 'dark' : 'light';
  }

  function syncThemeChoices() {
    if (!panel) return;
    var theme = currentTheme();
    var choices = panel.querySelectorAll('[data-dbui-theme-choice]');
    for (var i = 0; i < choices.length; i++) {
      var active = choices[i].getAttribute('data-dbui-theme-choice') === theme;
      choices[i].classList.toggle('is-active', active);
      choices[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function chooseTheme(theme) {
    if (theme !== 'dark' && theme !== 'light') return;
    if (theme === currentTheme()) {
      syncThemeChoices();
      return;
    }
    if (typeof window.toggleTheme === 'function') {
      window.toggleTheme();
    } else {
      document.body.classList.toggle('dark-mode', theme === 'dark');
      try {
        localStorage.setItem('duobang_theme', theme);
      } catch (err) { /* ignore */ }
    }
    syncThemeChoices();
  }

  function currentRenderMode() {
    if (window.DuoBangRenderMode && typeof window.DuoBangRenderMode.get === 'function') {
      return window.DuoBangRenderMode.get();
    }
    return 'beauty';
  }

  function syncRenderModeChoices() {
    if (!panel) return;
    var mode = currentRenderMode();
    var choices = panel.querySelectorAll('[data-dbui-render-choice]');
    for (var i = 0; i < choices.length; i++) {
      var active = choices[i].getAttribute('data-dbui-render-choice') === mode;
      choices[i].classList.toggle('is-active', active);
      choices[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    var sub = document.getElementById('dbuiRenderSub');
    if (sub) {
      sub.textContent = mode === 'lite'
        ? '极简模式 · 已关闭实时阴影、粒子与复杂动画'
        : '美观模式 · 保留阴影、材质高光与呼吸动画';
    }
  }

  function chooseRenderMode(mode) {
    if (mode !== 'lite' && mode !== 'beauty') return;
    if (window.DuoBangRenderMode && typeof window.DuoBangRenderMode.set === 'function') {
      window.DuoBangRenderMode.set(mode);
    }
    syncRenderModeChoices();
  }

  function syncAudioControls() {
    if (!panel) return;
    var toggle = document.getElementById('dbuiAudioSwitch');
    var sub = document.getElementById('dbuiAudioSub');
    var muted = !!window.isAudioMuted;
    if (toggle) {
      toggle.setAttribute('aria-checked', muted ? 'true' : 'false');
      toggle.setAttribute('aria-label', muted ? '音效已静音，点击开启' : '音效已开启，点击静音');
    }
    if (sub) {
      sub.textContent = muted
        ? '已静音 · 赛车、答题与维修音效全部停止'
        : '已开启 · 赛车、答题与维修音效使用同一个总开关';
    }
  }

  function openSettings() {
    if (!panel) return;
    var drawerClose = document.getElementById('dbuiDrawerClose');
    lastSettingsFocus = document.activeElement;
    if (drawerClose && document.body.classList.contains('dbui-drawer-open')) {
      drawerClose.click();
    }
    resetClearConfirm();
    updateSettingsAccount();
    syncThemeChoices();
    syncRenderModeChoices();
    syncAudioControls();
    setDataStatus('', false);
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    document.body.classList.add('dbui-settings-open');
    setTimeout(function () {
      var back = document.getElementById('dbuiSettingsBack');
      if (back) back.focus({ preventScroll: true });
    }, 90);
  }

  function closeSettings() {
    if (!panel || !panel.classList.contains('is-open')) return;
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('dbui-settings-open');
    resetClearConfirm();
    var target = document.getElementById('dbuiMenuBtn');
    if (target && typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
    } else if (lastSettingsFocus && document.contains(lastSettingsFocus)) {
      lastSettingsFocus.focus({ preventScroll: true });
    }
    lastSettingsFocus = null;
  }

  function createSettingsPanel() {
    if (document.getElementById('dbuiSettings')) {
      panel = document.getElementById('dbuiSettings');
      return;
    }
    panel = document.createElement('div');
    panel.id = 'dbuiSettings';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-hidden', 'true');
    panel.setAttribute('aria-labelledby', 'dbuiSettingsTitle');
    panel.innerHTML = [
      '<div class="dbui-settings-shell">',
      '  <div class="dbui-settings-topbar">',
      '    <div class="dbui-settings-topbar-inner">',
      '      <button type="button" class="dbui-settings-back" id="dbuiSettingsBack">',
      '        <span aria-hidden="true">←</span>',
      '        <span class="dbui-settings-back-label">返回</span>',
      '      </button>',
      '      <div class="dbui-settings-heading">',
      '        <h2 id="dbuiSettingsTitle">⚙️ 系统设置</h2>',
      '        <p>SETTINGS &amp; PERSONAL CENTER</p>',
      '      </div>',
      '      <span class="dbui-settings-version">' + VERSION + '</span>',
      '    </div>',
      '  </div>',
      '  <main class="dbui-settings-main">',
      '    <p class="dbui-settings-lead">把 <strong>DuoBang</strong> 的账户、数据与声音收在一个地方。所有设置只保存在这台设备上。</p>',
      '    <div class="dbui-settings-grid">',
      '      <section class="dbui-settings-card" aria-labelledby="dbuiAccountCardTitle">',
      '        <div class="dbui-settings-card-head">',
      '          <span class="dbui-settings-card-icon" aria-hidden="true">👤</span>',
      '          <div>',
      '            <h3 class="dbui-settings-card-title" id="dbuiAccountCardTitle">账户与数据</h3>',
      '            <p class="dbui-settings-card-sub">管理本机账户与整站备份，随时带走你的进度。</p>',
      '          </div>',
      '        </div>',
      '        <div class="dbui-settings-account">',
      '          <span class="dbui-settings-avatar" id="dbuiSettingsAvatar" aria-hidden="true">👤</span>',
      '          <span class="dbui-settings-account-meta">',
      '            <span class="dbui-settings-name" id="dbuiSettingsName">未登录</span>',
      '            <span class="dbui-settings-account-sub" id="dbuiSettingsSub">游客模式 · 登录后可保存作品、档案与进度</span>',
      '          </span>',
      '          <button type="button" class="dbui-settings-auth" id="dbuiSettingsAuth">登录 / 注册</button>',
      '        </div>',
      '        <div class="dbui-data-list">',
      '          <button type="button" class="dbui-data-action" id="dbuiExportBtn">',
      '            <span class="dbui-data-action-icon" aria-hidden="true">📤</span>',
      '            <span class="dbui-data-action-text"><strong>导出全站数据</strong><small>打包所有 duobang_ 本地数据为 JSON</small></span>',
      '          </button>',
      '          <button type="button" class="dbui-data-action" id="dbuiImportBtn">',
      '            <span class="dbui-data-action-icon" aria-hidden="true">📥</span>',
      '            <span class="dbui-data-action-text"><strong>导入数据</strong><small>读取 JSON 并覆盖当前存档</small></span>',
      '          </button>',
      '          <input type="file" id="dbuiImportFile" accept="application/json,.json" hidden>',
      '          <button type="button" class="dbui-data-action is-danger" id="dbuiClearBtn">',
      '            <span class="dbui-data-action-icon" aria-hidden="true">🗑️</span>',
      '            <span class="dbui-data-action-text"><strong data-dbui-clear-title>清除所有数据</strong><small>恢复出厂设置 · 需要再次点击确认</small></span>',
      '          </button>',
      '        </div>',
      '        <p class="dbui-settings-status" id="dbuiDataStatus" role="status" aria-live="polite"></p>',
      '      </section>',
      '      <section class="dbui-settings-card" aria-labelledby="dbuiGlobalCardTitle">',
      '        <div class="dbui-settings-card-head">',
      '          <span class="dbui-settings-card-icon" aria-hidden="true">🎛️</span>',
      '          <div>',
      '            <h3 class="dbui-settings-card-title" id="dbuiGlobalCardTitle">全局设置</h3>',
      '            <p class="dbui-settings-card-sub">主题与声音在这里统一控制，立即生效。</p>',
      '          </div>',
      '        </div>',
      '        <div class="dbui-settings-row">',
      '          <div class="dbui-settings-row-copy">',
      '            <span class="dbui-settings-row-title">外观主题</span>',
      '            <span class="dbui-settings-row-sub">亮色 / 暗色 · 右上角旧按钮已收纳到这里</span>',
      '          </div>',
      '          <div class="dbui-theme-seg" role="group" aria-label="外观主题">',
      '            <button type="button" class="dbui-theme-choice" data-dbui-theme-choice="light" aria-pressed="false">☀️ 亮色</button>',
      '            <button type="button" class="dbui-theme-choice" data-dbui-theme-choice="dark" aria-pressed="false">🌙 暗色</button>',
      '          </div>',
      '        </div>',
      '        <div class="dbui-settings-row">',
      '          <div class="dbui-settings-row-copy">',
      '            <span class="dbui-settings-row-title">画质模式</span>',
      '            <span class="dbui-settings-row-sub" id="dbuiRenderSub">美观模式 · 保留阴影、材质高光与呼吸动画</span>',
      '          </div>',
      '          <div class="dbui-theme-seg" role="group" aria-label="画质模式">',
      '            <button type="button" class="dbui-theme-choice" data-dbui-render-choice="lite" aria-pressed="false">🚀 极简</button>',
      '            <button type="button" class="dbui-theme-choice" data-dbui-render-choice="beauty" aria-pressed="false">✨ 美观</button>',
      '          </div>',
      '        </div>',
      '        <div class="dbui-settings-row">',
      '          <div class="dbui-settings-row-copy">',
      '            <span class="dbui-settings-row-title">音效总开关</span>',
      '            <span class="dbui-settings-row-sub" id="dbuiAudioSub">已开启 · 赛车、答题与维修音效使用同一个总开关</span>',
      '          </div>',
      '          <button type="button" class="dbui-switch" id="dbuiAudioSwitch" role="switch" aria-checked="false" aria-label="音效总开关"></button>',
      '        </div>',
      '        <p class="dbui-settings-status">关闭后，所有 Web Audio 音效会立即静音；开启后恢复。</p>',
      '      </section>',
      '      <section class="dbui-settings-card dbui-settings-card--about" aria-labelledby="dbuiAboutCardTitle">',
      '        <div class="dbui-settings-card-head">',
      '          <span class="dbui-settings-card-icon" aria-hidden="true">✨</span>',
      '          <div>',
      '            <h3 class="dbui-settings-card-title" id="dbuiAboutCardTitle">关于 DuoBang</h3>',
      '            <p class="dbui-settings-card-sub">硬核学习、创造与本地优先的实验场。</p>',
      '          </div>',
      '        </div>',
      '        <div class="dbui-about">',
      '          <span class="dbui-version-chip">' + VERSION + '</span>',
      '          <div class="dbui-about-copy">',
      '            <p>DuoBang 是一个基于 Web 技术的硬核学习与创造平台。</p>',
      '            <small>所有作品与设置默认保存在本机浏览器；导出 JSON 即可迁移到另一台设备。</small>',
      '          </div>',
      '        </div>',
      '      </section>',
      '    </div>',
      '  </main>',
      '</div>'
    ].join('');
    document.body.appendChild(panel);
  }

  function settingsEntryLabels() {
    var lang = 'zh';
    try {
      if (window.DuoBangI18n && typeof window.DuoBangI18n.lang === 'function') lang = window.DuoBangI18n.lang();
      else if (window.localStorage) lang = window.localStorage.getItem('duobang_lang') || 'zh';
    } catch (err) {}
    if (lang === 'en') return { title: 'System settings', sub: 'Account · data · sound' };
    if (lang === 'ms') return { title: 'Tetapan sistem', sub: 'Akaun · data · bunyi' };
    return { title: '系统设置', sub: '账户 · 数据 · 音效' };
  }

  function syncSettingsEntryLabel() {
    var btn = document.getElementById('dbuiSettingsBtn');
    if (!btn) return;
    var labels = settingsEntryLabels();
    var strong = btn.querySelector('.dbui-system-entry-text strong');
    var small = btn.querySelector('.dbui-system-entry-text small');
    if (strong) strong.textContent = labels.title;
    if (small) small.textContent = labels.sub;
    btn.setAttribute('aria-label', labels.title + ' · ' + labels.sub);
  }

  function injectSettingsEntry() {
    var footer = document.querySelector('#dbuiDrawer .dbui-drawer-foot');
    if (!footer || document.getElementById('dbuiSettingsBtn')) return false;
    var labels = settingsEntryLabels();
    var button = document.createElement('button');
    button.type = 'button';
    button.id = 'dbuiSettingsBtn';
    button.className = 'dbui-system-entry';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', labels.title + ' · ' + labels.sub);
    button.innerHTML = [
      '<span class="dbui-system-entry-icon" aria-hidden="true">⚙️</span>',
      '<span class="dbui-system-entry-text"><strong>' + labels.title + '</strong><small>' + labels.sub + '</small></span>',
      '<span class="dbui-system-entry-arrow" aria-hidden="true">›</span>'
    ].join('');
    button.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      openSettings();
    });
    footer.insertBefore(button, footer.firstChild);
    return true;
  }

  function wireSettingsPanel() {
    var back = document.getElementById('dbuiSettingsBack');
    if (back) back.addEventListener('click', closeSettings);

    var auth = document.getElementById('dbuiSettingsAuth');
    if (auth) {
      auth.addEventListener('click', function () {
        if (typeof window.handleAuthStatusClick === 'function') {
          window.handleAuthStatusClick();
        } else if (typeof window.openAuthModal === 'function') {
          window.openAuthModal('登录后可保存你的数据');
        }
      });
    }

    var exportBtn = document.getElementById('dbuiExportBtn');
    if (exportBtn) exportBtn.addEventListener('click', downloadExport);

    var importBtn = document.getElementById('dbuiImportBtn');
    var importFile = document.getElementById('dbuiImportFile');
    if (importBtn && importFile) {
      importBtn.addEventListener('click', function () { importFile.click(); });
      importFile.addEventListener('change', function () {
        var file = importFile.files && importFile.files[0];
        readBackupFile(file);
        importFile.value = '';
      });
    }

    var clearBtn = document.getElementById('dbuiClearBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (!clearArmed) {
          armClearConfirm();
        } else {
          resetClearConfirm();
          clearAllLocalData();
        }
      });
    }

    var themeChoices = panel.querySelectorAll('[data-dbui-theme-choice]');
    for (var i = 0; i < themeChoices.length; i++) {
      themeChoices[i].addEventListener('click', function () {
        chooseTheme(this.getAttribute('data-dbui-theme-choice'));
      });
    }

    var renderChoices = panel.querySelectorAll('[data-dbui-render-choice]');
    for (var j = 0; j < renderChoices.length; j++) {
      renderChoices[j].addEventListener('click', function () {
        chooseRenderMode(this.getAttribute('data-dbui-render-choice'));
      });
    }

    var audioSwitch = document.getElementById('dbuiAudioSwitch');
    if (audioSwitch) {
      audioSwitch.addEventListener('click', function () {
        setAudioMuted(!audioMuted);
        syncAudioControls();
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && panel && panel.classList.contains('is-open')) {
        var authOverlay = document.getElementById('auth-overlay');
        if (authOverlay && !authOverlay.classList.contains('auth-hidden')) return;
        event.preventDefault();
        event.stopPropagation();
        closeSettings();
      }
    }, true);

  window.addEventListener('duobang:auth-changed', function () {
      if (panel && panel.classList.contains('is-open')) updateSettingsAccount();
      syncAudioControls();
  });
  window.addEventListener('duobang:lang-changed', syncSettingsEntryLabel);
    window.addEventListener('duobang:audio-muted', syncAudioControls);
    window.addEventListener('duobang:render-mode', syncRenderModeChoices);

    if (window.MutationObserver) {
      new MutationObserver(function () {
        if (panel && panel.classList.contains('is-open')) syncThemeChoices();
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
  }

  function bootSettings() {
    if (!document.querySelector('#dbuiDrawer .dbui-drawer-foot')) {
      setTimeout(bootSettings, 120);
      return;
    }
    if (!injectSettingsEntry()) return;
    createSettingsPanel();
    wireSettingsPanel();
    syncAudioControls();
    updateSettingsAccount();
    syncThemeChoices();
    syncRenderModeChoices();
    if (audioMuted) syncMediaMuted();
  }

  window.DuoBangSettings = {
    open: openSettings,
    close: closeSettings,
    refresh: function () {
      updateSettingsAccount();
      syncThemeChoices();
      syncRenderModeChoices();
      syncAudioControls();
    },
    buildExportPayload: buildExportPayload,
    parseBackupText: parseBackupText,
    importText: importBackupText,
    version: VERSION
  };

  scheduleFactoryResetPurge();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootSettings);
  } else {
    bootSettings();
  }
})();
