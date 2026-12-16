/* ============================================================
   DuoBang 多帮 · UI refactor 交互层
   源: index.html 第 35769-37108 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* =========================================================
   DuoBang UI refactor runtime — additive, self-contained.
   Installed after all original inline scripts so it can wrap
   showTab/toggleTheme without touching the core IIFEs.
   ========================================================= */
(function () {
  'use strict';

  if (window.__dbuiRefactorInstalled) return;
  window.__dbuiRefactorInstalled = true;

  var ONBOARD_KEY = 'duobang_onboarded';
  var FEATURE_COUNT = 16;
  var HOME_PROFILE_KEY = 'duobang_home_profile_v1';
  var ACCOUNT_FALLBACK = { name: '许文康', handle: 'khor' };
  var themeObserver = null;

  var LANGS = [
    { id: 'zh', flag: '🇨🇳', name: '中文', hint: 'Chinese' },
    { id: 'en', flag: '🇬🇧', name: 'English', hint: 'English' },
    { id: 'ms', flag: '🇲🇾', name: 'Bahasa Melayu', hint: 'Malay' }
  ];

  var XT = {
    zh: {
      openMenu: '展开菜单',
      closeMenu: '收起菜单',
      close: '关闭',
      brandSub: 'CREATOR HALL',
      sectionStart: '开始',
      sectionInterest: '兴趣',
      sectionHobby: '爱好',
      sectionWork: '工作与学习',
      sectionGoal: '个人目标',
      sectionCreate: '创造',
      sectionSettings: '设置',
      home: '首页',
      dashboard: '我的仪表盘',
      discover: '发现广场',
      library: '我的作品库',
      community: '社区交流',
      map: '地图探索',
      languageLab: '语言角',
      game: '赛车游戏',
      track: '田径 PB',
      study: '学习中心',
      circuit: '电路实验室',
      carRepair: '汽车维修',
      tech: '维修档案',
      booking: '维修预约',
      news: '汽车工具',
      notes: '个人画板',
      time: '时间记录',
      myApps: '我的应用',
      creator: '创造模式',
      layout: '布局模式',
      data: '数据管理',
      language: '界面语言',
      theme: '主题模式',
      themeDark: '暗色模式',
      themeLight: '亮色模式',
      themeToggle: '暗黑模式',
      logout: '退出',
      accountCurrent: '当前账号：',
      accountLogoutHint: ' · 点击退出登录',
      about: '关于 DuoBang',
      replayGuide: '重看新手引导',
      accountGuest: '登录 / 注册',
      accountHint: '游客模式 · 本地数据',
      footNote: '数据保存在本机 · 无需云端',
      pickerTitle: '选择你的语言',
      pickerSub: 'CHOOSE YOUR LANGUAGE · 选择语言',
      pickerDesc: 'DuoBang 会用你选择的语言展示界面。之后可在菜单 → 设置中随时更改。',
      pickerNote: '语言偏好只保存在本机浏览器。',
      pickerSettingsDesc: '切换界面语言后会立即生效，并记住你的选择。',
      continue: '继续',
      done: '完成',
      skip: '跳过引导',
      next: '下一步',
      gotIt: '知道了',
      coachKicker: '新手引导',
      step1Title: '从这里展开全部功能',
      step1Desc: '点击左上角的 ☰ 按钮，打开抽屉菜单。首页、兴趣、爱好、工作与学习、个人目标、语言角、仪表盘、创造模式和设置都在里面。',
      step2Title: '点开卡片，进入全屏应用',
      step2Desc: '点击首页任意功能卡片，对应功能会全屏打开。左上角始终有「✕ 关闭」按钮，随时回到主页。',
      onboardDone: '引导已完成',
      statsEntries: '功能入口',
      statsApps: '创作应用',
      statsLangs: '支持语言',
      statsLocal: '本地数据',
      fullscreenClose: '关闭',
      menuTitle: 'DuoBang 菜单'
    },
    en: {
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
      close: 'Close',
      brandSub: 'CREATOR HALL',
      sectionStart: 'Start',
      sectionInterest: 'Interests',
      sectionHobby: 'Hobbies',
      sectionWork: 'Work & Learning',
      sectionGoal: 'Personal Goals',
      sectionCreate: 'Create',
      sectionSettings: 'Settings',
      home: 'Home',
      dashboard: 'My dashboard',
      discover: 'Discover',
      library: 'My library',
      community: 'Community',
      map: 'Map',
      languageLab: 'Language corner',
      game: 'Racing game',
      track: 'Athletics PB',
      study: 'Study center',
      circuit: 'Circuit lab',
      carRepair: 'Car repair',
      tech: 'Service records',
      booking: 'Book a service',
      news: 'Car tools',
      notes: 'Personal canvas',
      time: 'Time log',
      myApps: 'My apps',
      creator: 'Creator mode',
      layout: 'Layout mode',
      data: 'Data manager',
      language: 'Interface language',
      theme: 'Theme',
      themeDark: 'Dark mode',
      themeLight: 'Light mode',
      themeToggle: 'Dark mode',
      logout: 'Log out',
      accountCurrent: 'Current account: ',
      accountLogoutHint: ' · Click to log out',
      about: 'About DuoBang',
      replayGuide: 'Replay onboarding',
      accountGuest: 'Sign in / Sign up',
      accountHint: 'Guest · local data',
      footNote: 'Stored on this device · no cloud required',
      pickerTitle: 'Choose your language',
      pickerSub: 'CHOOSE YOUR LANGUAGE · 选择语言',
      pickerDesc: 'DuoBang will use the language you choose. You can change it later in Menu → Settings.',
      pickerNote: 'Your language preference stays in this browser.',
      pickerSettingsDesc: 'Switching the interface language takes effect immediately and is remembered.',
      continue: 'Continue',
      done: 'Done',
      skip: 'Skip guide',
      next: 'Next',
      gotIt: 'Got it',
      coachKicker: 'Quick tour',
      step1Title: 'Everything starts here',
      step1Desc: 'Tap the ☰ button in the top-left corner to open the drawer. Home, interests, hobbies, work & learning, goals, language corner, dashboard, creator mode and settings all live there.',
      step2Title: 'Open a card to go fullscreen',
      step2Desc: 'Tap any card on the home page and that feature opens fullscreen. The floating ✕ Close button in the top-left always takes you back home.',
      onboardDone: 'Tour completed',
      statsEntries: 'Feature entries',
      statsApps: 'My apps',
      statsLangs: 'Languages',
      statsLocal: 'Local data',
      fullscreenClose: 'Close',
      menuTitle: 'DuoBang menu'
    },
    ms: {
      openMenu: 'Buka menu',
      closeMenu: 'Tutup menu',
      close: 'Tutup',
      brandSub: 'CREATOR HALL',
      sectionStart: 'Mula',
      sectionInterest: 'Minat',
      sectionHobby: 'Hobi',
      sectionWork: 'Kerja & Pembelajaran',
      sectionGoal: 'Matlamat Peribadi',
      sectionCreate: 'Cipta',
      sectionSettings: 'Tetapan',
      home: 'Utama',
      dashboard: 'Papan pemuka',
      discover: 'Terokai',
      library: 'Pustaka saya',
      community: 'Komuniti',
      map: 'Peta',
      languageLab: 'Sudut bahasa',
      game: 'Permainan lumba',
      track: 'Olahraga PB',
      study: 'Pusat pembelajaran',
      circuit: 'Makmal litar',
      carRepair: 'Baiki kereta',
      tech: 'Rekod servis',
      booking: 'Tempah servis',
      news: 'Alatan kereta',
      notes: 'Kanvas peribadi',
      time: 'Log masa',
      myApps: 'Aplikasi saya',
      creator: 'Mod pencipta',
      layout: 'Mod susun atur',
      data: 'Pengurus data',
      language: 'Bahasa antara muka',
      theme: 'Tema',
      themeDark: 'Mod gelap',
      themeLight: 'Mod cerah',
      themeToggle: 'Mod gelap',
      logout: 'Log keluar',
      accountCurrent: 'Akaun semasa: ',
      accountLogoutHint: ' · Ketik untuk log keluar',
      about: 'Tentang DuoBang',
      replayGuide: 'Ulang panduan',
      accountGuest: 'Masuk / Daftar',
      accountHint: 'Tetamu · data setempat',
      footNote: 'Disimpan pada peranti ini · tanpa awan',
      pickerTitle: 'Pilih bahasa anda',
      pickerSub: 'CHOOSE YOUR LANGUAGE · 选择语言',
      pickerDesc: 'DuoBang akan menggunakan bahasa pilihan anda. Anda boleh menukarnya kemudian dalam Menu → Tetapan.',
      pickerNote: 'Pilihan bahasa disimpan dalam pelayar ini sahaja.',
      pickerSettingsDesc: 'Menukar bahasa antara muka akan berkuat kuasa serta-merta dan diingati.',
      continue: 'Teruskan',
      done: 'Selesai',
      skip: 'Langkau panduan',
      next: 'Seterusnya',
      gotIt: 'Faham',
      coachKicker: 'Panduan pantas',
      step1Title: 'Semua bermula di sini',
      step1Desc: 'Ketik butang ☰ di penjuru kiri atas untuk membuka laci. Utama, minat, hobi, kerja & pembelajaran, matlamat, sudut bahasa, papan pemuka, mod pencipta dan tetapan semuanya ada di sana.',
      step2Title: 'Buka kad untuk skrin penuh',
      step2Desc: 'Ketik mana-mana kad di halaman utama dan ciri itu dibuka skrin penuh. Butang ✕ Tutup di kiri atas sentiasa membawa anda pulang.',
      onboardDone: 'Panduan selesai',
      statsEntries: 'Entri ciri',
      statsApps: 'Aplikasi saya',
      statsLangs: 'Bahasa',
      statsLocal: 'Data setempat',
      fullscreenClose: 'Tutup',
      menuTitle: 'Menu DuoBang'
    }
  };

  var pickerMode = 'onboarding';
  var selectedLang = 'zh';
  var drawerLang = null;
  var coachActive = false;
  var coachStep = 1;
  var coachTarget = null;
  var lastFocus = null;
  var lastPickerFocus = null;
  var ui = {};
  var homeStatsTimer = null;

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function safe(fn, fallback) {
    try {
      return fn();
    } catch (err) {
      if (window.console && console.warn) console.warn('[dbui]', err);
      return fallback;
    }
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function normalizeLang(value) {
    var v = String(value || '').toLowerCase();
    if (v.indexOf('zh') === 0) return 'zh';
    if (v.indexOf('ms') === 0 || v === 'my') return 'ms';
    if (v.indexOf('en') === 0) return 'en';
    return 'zh';
  }

  function langCode() {
    var live = '';
    try {
      if (typeof currentLang !== 'undefined' && currentLang) live = currentLang;
    } catch (err) {
      live = '';
    }
    if (!live) {
      try {
        live = localStorage.getItem('duobang_lang') || '';
      } catch (err) {
        live = '';
      }
    }
    return normalizeLang(live || 'zh');
  }

  function x(key) {
    var code = langCode();
    var dict = XT[code] || XT.zh;
    return dict[key] || XT.zh[key] || key;
  }

  function themeLabel() {
    return x('themeToggle') || '暗黑模式';
  }

  function tLabel(key, fallback) {
    try {
      if (typeof window.t === 'function') {
        var value = window.t(key);
        if (value && value !== key) return value;
      }
    } catch (err) {
      /* fall through */
    }
    return fallback || '';
  }

  function cleanLabel(value, fallback) {
    var text = String(value == null ? '' : value)
      .replace(/^[^\p{L}\p{N}]+/u, '')
      .replace(/\s*·.*$/, '')
      .trim();
    return text || fallback || '';
  }

  function safeGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function safeSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  function isOnboarded() {
    var value = safeGet(ONBOARD_KEY);
    return value === 'true' || value === '1' || value === 'yes';
  }

  function markOnboarded() {
    safeSet(ONBOARD_KEY, 'true');
  }

  function isDark() {
    return document.body.classList.contains('dark-mode');
  }

  function activeTab() {
    var el = document.querySelector('.tab.active');
    if (!el || !el.id) return 'home';
    return el.id.slice(-3) === 'Tab' ? el.id.slice(0, -3) : el.id;
  }

  function isElementVisible(el) {
    if (!el) return false;
    var rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    var style = window.getComputedStyle(el);
    return (
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      parseFloat(style.opacity || '1') > 0.05
    );
  }

  function countLocalKeys() {
    try {
      var count = 0;
      for (var i = 0; i < localStorage.length; i += 1) {
        var key = localStorage.key(i);
        if (key && key.indexOf('duobang_') === 0) count += 1;
      }
      return count;
    } catch (err) {
      return 0;
    }
  }

  function countApps() {
    var count = $$('#myAppsGrid .myapp, #myAppsGrid .myapp-card, #myAppsGrid > *').length;
    if (count) return count;
    var label = $('#myAppsCount');
    var match = label ? String(label.textContent || '').match(/\d+/) : null;
    return match ? parseInt(match[0], 10) : 0;
  }

  /* -------------------------------------------------------
     Markup
     ------------------------------------------------------- */
  function brandMark() {
    return (
      '<div class="dbui-brand">' +
      '<img src="logo.png" alt="DuoBang" onerror="this.style.display=\'none\'">' +
      '<div><p class="dbui-brand-name">DuoBang</p>' +
      '<p class="dbui-brand-sub">' +
      esc(x('brandSub')) +
      '</p></div></div>'
    );
  }

  function injectUi() {
    var menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.id = 'dbuiMenuBtn';
    menuBtn.setAttribute('aria-haspopup', 'dialog');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.innerHTML = '<span aria-hidden="true">☰</span>';

    var backdrop = document.createElement('div');
    backdrop.id = 'dbuiDrawerBackdrop';
    backdrop.setAttribute('aria-hidden', 'true');

    var drawer = document.createElement('div');
    drawer.id = 'dbuiDrawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.setAttribute('inert', '');
    drawer.innerHTML =
      '<div class="dbui-drawer-head">' +
      brandMark() +
      '<button type="button" class="dbui-drawer-close" id="dbuiDrawerClose" aria-label="' +
      esc(x('close')) +
      '">✕</button>' +
      '</div>' +
      '<div class="dbui-drawer-body"></div>' +
      '<div class="dbui-drawer-foot">' +
      '<button type="button" class="dbui-theme-toggle" id="dbuiThemeToggle" data-dbui-theme-toggle="1" aria-pressed="false" aria-label="' +
      esc(themeLabel()) +
      '">' +
      '<span class="dbui-theme-toggle-icon" aria-hidden="true">🌙</span>' +
      '<span class="dbui-theme-toggle-text">' +
      esc(themeLabel()) +
      '</span>' +
      '<span class="dbui-theme-toggle-switch" aria-hidden="true">' +
      '<span class="dbui-theme-toggle-knob"></span>' +
      '</span>' +
      '</button>' +
      '<button type="button" class="dbui-account-btn" data-dbui-action="account">' +
      '<span class="dbui-avatar" id="dbuiAvatar" aria-hidden="true">👤</span>' +
      '<span class="dbui-account-meta">' +
      '<span class="dbui-account-name" id="dbuiAccountName">' +
      esc(x('accountGuest')) +
      '</span>' +
      '<span class="dbui-account-sub" id="dbuiAccountSub">' +
      esc(x('accountHint')) +
      '</span>' +
      '</span>' +
      '<span aria-hidden="true" class="dbui-account-arrow">›</span>' +
      '</button>' +
      '<p class="dbui-drawer-foot-note" id="dbuiFootNote">' +
      esc(x('footNote')) +
      '</p>' +
      '</div>';

    var fsClose = document.createElement('button');
    fsClose.type = 'button';
    fsClose.id = 'dbuiFsClose';
    fsClose.innerHTML =
      '<span aria-hidden="true" style="font-size:14px;line-height:1">✕</span>' +
      '<span class="dbui-fs-close-label"></span>';

    var picker = document.createElement('div');
    picker.id = 'dbuiPicker';
    picker.setAttribute('role', 'dialog');
    picker.setAttribute('aria-modal', 'true');
    picker.setAttribute('aria-hidden', 'true');
    picker.innerHTML =
      '<div class="dbui-picker-card">' +
      '<button type="button" class="dbui-picker-close" id="dbuiPickerClose" aria-label="' +
      esc(x('close')) +
      '">✕</button>' +
      '<div class="dbui-picker-head">' +
      '<img class="dbui-picker-logo" src="logo.png" alt="DuoBang" onerror="this.style.display=\'none\'">' +
      '<div><h2 class="dbui-picker-title" id="dbuiPickerTitle">' +
      esc(x('pickerTitle')) +
      '</h2><p class="dbui-picker-sub" id="dbuiPickerSub">' +
      esc(x('pickerSub')) +
      '</p></div></div>' +
      '<p class="dbui-picker-desc" id="dbuiPickerDesc">' +
      esc(x('pickerDesc')) +
      '</p>' +
      '<div class="dbui-lang-grid" role="listbox" aria-labelledby="dbuiPickerTitle">' +
      LANGS.map(function (item) {
        return (
          '<button type="button" class="dbui-lang-btn" role="option" data-lang="' +
          item.id +
          '" aria-selected="false">' +
          '<span class="dbui-lang-flag" aria-hidden="true">' +
          item.flag +
          '</span>' +
          '<span class="dbui-lang-name">' +
          esc(item.name) +
          '<span class="dbui-lang-native">' +
          esc(item.hint) +
          '</span></span></button>'
        );
      }).join('') +
      '</div>' +
      '<p class="dbui-picker-note" id="dbuiPickerNote">' +
      esc(x('pickerNote')) +
      '</p>' +
      '<div class="dbui-picker-actions">' +
      '<button type="button" class="dbui-primary-btn" id="dbuiPickerContinue">' +
      esc(x('continue')) +
      '</button></div>' +
      '</div>';

    var coach = document.createElement('div');
    coach.id = 'dbuiCoach';
    coach.setAttribute('role', 'dialog');
    coach.setAttribute('aria-modal', 'true');
    coach.setAttribute('aria-label', x('coachKicker'));
    coach.setAttribute('aria-hidden', 'true');
    coach.innerHTML =
      '<div class="dbui-coach-spot"></div>' +
      '<div class="dbui-coach-tip" role="status" aria-live="polite">' +
      '<div class="dbui-coach-kicker"><span>' +
      esc(x('coachKicker')) +
      '</span><span class="dbui-coach-stepnum">1 / 2</span></div>' +
      '<h3 class="dbui-coach-title"></h3>' +
      '<p class="dbui-coach-desc"></p>' +
      '<div class="dbui-coach-actions">' +
      '<button type="button" class="dbui-coach-skip">' +
      esc(x('skip')) +
      '</button>' +
      '<button type="button" class="dbui-coach-next">' +
      esc(x('next')) +
      '</button>' +
      '</div>' +
      '<div class="dbui-coach-dots" aria-hidden="true"><i class="on"></i><i></i></div>' +
      '</div>';

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
    document.body.appendChild(menuBtn);
    document.body.appendChild(fsClose);
    document.body.appendChild(picker);
    document.body.appendChild(coach);

    ui.menuBtn = menuBtn;
    ui.backdrop = backdrop;
    ui.drawer = drawer;
    ui.drawerClose = drawer.querySelector('#dbuiDrawerClose');
    ui.drawerBody = drawer.querySelector('.dbui-drawer-body');
    ui.fsClose = fsClose;
    ui.picker = picker;
    ui.pickerClose = picker.querySelector('#dbuiPickerClose');
    ui.coach = coach;
    ui.spot = coach.querySelector('.dbui-coach-spot');
    ui.tip = coach.querySelector('.dbui-coach-tip');
    ui.coachTitle = coach.querySelector('.dbui-coach-title');
    ui.coachDesc = coach.querySelector('.dbui-coach-desc');
    ui.coachStepnum = coach.querySelector('.dbui-coach-stepnum');
    ui.coachDots = coach.querySelectorAll('.dbui-coach-dots i');
    ui.coachNext = coach.querySelector('.dbui-coach-next');
    ui.coachSkip = coach.querySelector('.dbui-coach-skip');
    ui.pickerTitle = picker.querySelector('#dbuiPickerTitle');
    ui.pickerSub = picker.querySelector('#dbuiPickerSub');
    ui.pickerDesc = picker.querySelector('#dbuiPickerDesc');
    ui.pickerNote = picker.querySelector('#dbuiPickerNote');
    ui.pickerContinue = picker.querySelector('#dbuiPickerContinue');
    ui.langGrid = picker.querySelector('.dbui-lang-grid');
    ui.themeToggle = drawer.querySelector('#dbuiThemeToggle');
    ui.accountBtn = drawer.querySelector('[data-dbui-action="account"]');

    wireUiEvents();
  }

  /* -------------------------------------------------------
     Labels, theme, account, layout
     ------------------------------------------------------- */
  function applyUiLabels() {
    if (!ui.menuBtn) return;
    ui.menuBtn.setAttribute('aria-label', x('openMenu'));
    ui.menuBtn.setAttribute('title', x('openMenu'));
    ui.drawer.setAttribute('aria-label', x('menuTitle'));
    ui.drawerClose.setAttribute('aria-label', x('close'));
    ui.pickerClose.setAttribute('aria-label', x('close'));
    var closeLabel = ui.fsClose.querySelector('.dbui-fs-close-label');
    if (closeLabel) closeLabel.textContent = x('fullscreenClose');
    ui.fsClose.setAttribute('aria-label', x('fullscreenClose'));
    var footNote = $('#dbuiFootNote');
    if (footNote) footNote.textContent = x('footNote');
    ui.coach.setAttribute('aria-label', x('coachKicker'));
    if (!coachActive) {
      ui.coachSkip.textContent = x('skip');
      ui.coachNext.textContent = x('next');
    }
    syncThemeUi();
  }

  function readHomeProfile() {
    var profile = { name: '', handle: '' };
    var raw = safeGet(HOME_PROFILE_KEY);
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (typeof parsed.name === 'string') profile.name = parsed.name.trim();
          if (typeof parsed.handle === 'string') profile.handle = parsed.handle.trim();
        }
      } catch (err) {
        /* malformed value -> fall back to the built-in profile */
      }
    }
    return {
      name: profile.name || ACCOUNT_FALLBACK.name,
      handle: profile.handle || ACCOUNT_FALLBACK.handle
    };
  }

  function isGuestAccountLabel(name) {
    return /登录|注册|sign\s*in|sign\s*up|masuk|daftar|guest|游客/i.test(name);
  }

  function authUsername() {
    try {
      if (window.DuoBangAuth && typeof window.DuoBangAuth.getCurrentUser === 'function') {
        var live = String(window.DuoBangAuth.getCurrentUser() || '').trim();
        if (live && !isGuestAccountLabel(live)) return live;
      }
    } catch (err) {
      /* fall through to the DOM label */
    }
    var label = $('#authStatusLabel');
    var fromLabel = cleanLabel(label ? label.textContent : '', '');
    if (fromLabel && !isGuestAccountLabel(fromLabel)) return fromLabel;
    if (!window.DuoBangAuth) {
      var stored = safeGet('duobang_current_user') || safeGet('duobang_session') || '';
      stored = String(stored).trim();
      if (stored && !isGuestAccountLabel(stored)) return stored;
    }
    return '';
  }

  function updateAccount() {
    if (!ui.drawer || !ui.drawerBody) return;
    var nameEl = $('#dbuiAccountName');
    var subEl = $('#dbuiAccountSub');
    var avatar = $('#dbuiAvatar');
    var accountBtn = ui.drawer.querySelector('[data-dbui-action="account"]');
    var username = authUsername();
    var guest = !username;
    var name;
    var sub;
    if (guest) {
      var profile = readHomeProfile();
      name = profile.name;
      sub = profile.handle + ' · ' + x('logout');
    } else {
      var note = $('#authStatusNote');
      name = cleanLabel(username, x('accountGuest'));
      sub = (note ? String(note.textContent || '').trim() : '') || x('accountHint');
    }
    if (nameEl) nameEl.textContent = name;
    if (subEl) subEl.textContent = sub;
    if (avatar) {
      var chars = Array.from(name);
      avatar.textContent = chars.length ? chars[0] : '👤';
    }
    if (accountBtn) {
      accountBtn.setAttribute('data-account-state', guest ? 'guest' : 'member');
      accountBtn.classList.toggle('is-guest', guest);
      accountBtn.classList.toggle('is-logged-in', !guest);
      var accountAria = guest
        ? name + ' · ' + sub
        : x('accountCurrent') + name + x('accountLogoutHint');
      accountBtn.setAttribute('aria-label', accountAria);
      accountBtn.setAttribute('title', accountAria);
    }
  }

  function updateThemeItem() {
    if (!ui.drawer) return;
    var item = ui.drawer.querySelector('[data-dbui-theme="1"]');
    if (!item) return;
    var dark = isDark();
    var icon = item.querySelector('.dbui-nav-icon');
    var text = item.querySelector('[data-dbui-theme-text]');
    if (icon) icon.textContent = dark ? '☀️' : '🌙';
    if (text) text.textContent = dark ? x('themeLight') : x('themeDark');
  }

  function updateThemeToggle() {
    var btn = ui.themeToggle || $('#dbuiThemeToggle');
    if (!btn) return;
    var dark = isDark();
    var label = themeLabel();
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    btn.setAttribute('aria-label', label);
    btn.setAttribute('data-state', dark ? 'on' : 'off');
    btn.classList.toggle('is-on', dark);
    btn.classList.toggle('is-dark', dark);
    var text = btn.querySelector('.dbui-theme-toggle-text');
    if (text && text.textContent !== label) text.textContent = label;
  }

  function syncThemeUi() {
    updateThemeToggle();
    updateThemeItem();
  }

  /* Toggle through the site's own theme path (main.js toggleTheme -> body.dark-mode
     + duobang_theme). Fall back to the same state change when that helper is absent,
     so the drawer button keeps working even in a stripped-down page. */
  function toggleDarkMode() {
    var next = !isDark();
    if (typeof window.toggleTheme === 'function') {
      try {
        window.toggleTheme();
      } catch (err) {
        if (window.console && console.warn) console.warn('[dbui] toggleTheme', err);
      }
    }
    if (isDark() !== next) {
      document.body.classList.toggle('dark-mode', next);
    }
    safeSet('duobang_theme', isDark() ? 'dark' : 'light');
    var legacy = document.getElementById('theme-toggle');
    if (legacy) legacy.textContent = isDark() ? '☀️' : '🌙';
    syncThemeUi();
    return isDark();
  }

  /* Keep old floating theme/info buttons out of the new minimal homepage.
     CSS in css/home-drawer.css does the same; this inline fallback keeps the
     top bar clean even if that stylesheet is not linked yet. */
  function syncHomeChrome() {
    if (!document.body) return;
    var home = document.body.classList.contains('hm-home-active');
    ['theme-toggle', 'info-toggle'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      if (home) {
        el.setAttribute('data-dbui-home-hidden', '1');
        el.style.setProperty('display', 'none', 'important');
      } else if (el.getAttribute('data-dbui-home-hidden') === '1') {
        el.removeAttribute('data-dbui-home-hidden');
        el.style.removeProperty('display');
      }
    });
  }

  function installThemeSync() {
    syncThemeUi();
    syncHomeChrome();
    if (themeObserver || !document.body || typeof MutationObserver !== 'function') return;
    themeObserver = new MutationObserver(function () {
      syncThemeUi();
      syncHomeChrome();
    });
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  function syncLayoutSelect() {
    var select = $('#dbuiLayoutSelect');
    if (!select) return;
    var mode = safe(function () {
      if (window.DuoBangLayout && typeof window.DuoBangLayout.getMode === 'function') {
        return window.DuoBangLayout.getMode();
      }
      return safeGet('duobang_layout_mode') || 'default';
    }, 'default');
    select.value = mode === 'custom' ? 'custom' : 'default';
  }

  /* -------------------------------------------------------
     Drawer model + rendering
     ------------------------------------------------------- */
  function navItem(item) {
    var attrs =
      ' type="button" class="dbui-nav-item"' +
      (item.tab ? ' data-dbui-tab="' + esc(item.tab) + '"' : '') +
      (item.action ? ' data-dbui-action="' + esc(item.action) + '"' : '') +
      (item.scroll ? ' data-dbui-scroll="' + esc(item.scroll) + '"' : '') +
      (item.primary ? ' data-dbui-primary="1"' : '') +
      (item.theme ? ' data-dbui-theme="1"' : '');
    return (
      '<button' +
      attrs +
      '><span class="dbui-nav-icon" aria-hidden="true">' +
      esc(item.icon) +
      '</span><span class="dbui-nav-text"' +
      (item.theme ? ' data-dbui-theme-text' : '') +
      '>' +
      esc(item.label) +
      '</span>' +
      (item.badge ? '<span class="dbui-nav-badge">' + esc(item.badge) + '</span>' : '') +
      '</button>'
    );
  }

  function buildNavModel() {
    return [
      {
        label: x('sectionStart'),
        items: [
          { tab: 'home', icon: '🏠', label: cleanLabel(tLabel('tabHome', x('home')), x('home')), primary: true },
          { tab: 'dashboard', icon: '📊', label: cleanLabel(tLabel('tabDashboard', x('dashboard')), x('dashboard')), primary: true },
          { tab: 'discover', icon: '🌐', label: cleanLabel(tLabel('tabDiscover', x('discover')), x('discover')), primary: true },
          { tab: 'library', icon: '📁', label: cleanLabel(tLabel('tabLibrary', x('library')), x('library')), primary: true }
        ]
      },
      {
        label: x('sectionInterest'),
        items: [
          { tab: 'community', icon: '💬', label: cleanLabel(tLabel('communityLink', x('community')), x('community')), primary: true },
          { tab: 'map', icon: '🗺️', label: cleanLabel(tLabel('mapLink', x('map')), x('map')), primary: true },
          { action: 'languageLab', icon: '🗣️', label: x('languageLab') }
        ]
      },
      {
        label: x('sectionHobby'),
        items: [
          { tab: 'game', icon: '🏎️', label: cleanLabel(tLabel('gameLink', x('game')), x('game')), primary: true },
          { tab: 'study', scroll: '#trackCard', icon: '🏃', label: cleanLabel(tLabel('trackLink', x('track')), x('track')) }
        ]
      },
      {
        label: x('sectionWork'),
        items: [
          { tab: 'study', icon: '📚', label: cleanLabel(tLabel('tabStudy', x('study')), x('study')), primary: true },
          { tab: 'study', scroll: '#circuitSandbox', icon: '⚡', label: cleanLabel(tLabel('circuitLink', x('circuit')), x('circuit')) },
          { tab: 'study', scroll: '#carRepairWorkbench', icon: '🔧', label: x('carRepair') },
          { tab: 'tech', icon: '🗂️', label: cleanLabel(tLabel('recordsLink', x('tech')), x('tech')), primary: true },
          { tab: 'booking', icon: '🛠️', label: cleanLabel(tLabel('tabBooking', x('booking')), x('booking')), primary: true },
          { tab: 'news', icon: '🧰', label: cleanLabel(tLabel('tabNews', x('news')), x('news')), primary: true }
        ]
      },
      {
        label: x('sectionGoal'),
        items: [
          { action: 'notes', icon: '🎨', label: cleanLabel(tLabel('notesLink', x('notes')), x('notes')) },
          { action: 'about', icon: '⏱️', label: cleanLabel(tLabel('timeLink', x('time')), x('time')) },
          { action: 'myApps', icon: '🧩', label: cleanLabel(tLabel('myAppsTitle', x('myApps')), x('myApps')) }
        ]
      },
      {
        label: x('sectionCreate'),
        items: [{ action: 'creator', icon: '🧩', label: cleanLabel(tLabel('creatorBtn', x('creator')), x('creator')) }]
      }
    ];
  }

  function settingsMarkup() {
    var layoutDefault = tLabel('layoutModeDefault', 'Default');
    var layoutCustom = tLabel('layoutModeCustom', 'Custom');
    return (
      '<div class="dbui-section">' +
      '<p class="dbui-label">' +
      esc(x('sectionSettings')) +
      '</p>' +
      navItem({ action: 'data', icon: '🗄️', label: cleanLabel(tLabel('dataManagerBtn', x('data')), x('data')) }) +
      '<div class="dbui-setting">' +
      '<span class="dbui-nav-icon" aria-hidden="true">🎛️</span>' +
      '<label class="dbui-setting-label" for="dbuiLayoutSelect">' +
      esc(x('layout')) +
      '</label>' +
      '<select id="dbuiLayoutSelect" aria-label="' +
      esc(x('layout')) +
      '">' +
      '<option value="default">' +
      esc(layoutDefault) +
      '</option>' +
      '<option value="custom">' +
      esc(layoutCustom) +
      '</option>' +
      '</select></div>' +
      navItem({ action: 'language', icon: '🌐', label: x('language') }) +
      navItem({
        action: 'theme',
        icon: isDark() ? '☀️' : '🌙',
        label: isDark() ? x('themeLight') : x('themeDark'),
        theme: true
      }) +
      navItem({ action: 'replay', icon: '💡', label: x('replayGuide') }) +
      navItem({ action: 'about', icon: 'ℹ️', label: x('about') }) +
      '</div>'
    );
  }

  function renderDrawer() {
    if (!ui.drawerBody) return;
    var html = '';
    buildNavModel().forEach(function (group) {
      html += '<div class="dbui-section"><p class="dbui-label">' + esc(group.label) + '</p>';
      group.items.forEach(function (item) {
        html += navItem(item);
      });
      html += '</div>';
    });
    html += settingsMarkup();
    ui.drawerBody.innerHTML = html;
    drawerLang = langCode();
    updateAccount();
    updateThemeItem();
    syncLayoutSelect();
    updateDrawerActive();
  }

  function renderDrawerIfNeeded() {
    if (!ui.drawerBody) return;
    if (drawerLang !== langCode() || !ui.drawerBody.childElementCount) renderDrawer();
  }

  function updateDrawerActive() {
    if (!ui.drawer) return;
    var current = activeTab();
    $$('#dbuiDrawer [data-dbui-tab][data-dbui-primary]').forEach(function (item) {
      item.classList.toggle('is-active', item.getAttribute('data-dbui-tab') === current);
    });
  }

  function openDrawer() {
    if (!ui.drawer || document.body.classList.contains('dbui-drawer-open')) return;
    if (ui.picker.classList.contains('is-open') || coachActive) return;
    lastFocus = document.activeElement;
    renderDrawerIfNeeded();
    updateAccount();
    syncThemeUi();
    syncLayoutSelect();
    document.body.classList.add('dbui-drawer-open');
    ui.drawer.removeAttribute('inert');
    ui.drawer.setAttribute('aria-hidden', 'false');
    ui.menuBtn.setAttribute('aria-expanded', 'true');
    setTimeout(function () {
      if (document.body.classList.contains('dbui-drawer-open')) {
        ui.drawerClose.focus({ preventScroll: true });
      }
    }, 90);
  }

  function closeDrawer() {
    if (!ui.drawer || !document.body.classList.contains('dbui-drawer-open')) return;
    document.body.classList.remove('dbui-drawer-open');
    ui.drawer.setAttribute('inert', '');
    ui.drawer.setAttribute('aria-hidden', 'true');
    ui.menuBtn.setAttribute('aria-expanded', 'false');
    if (lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === 'function') {
      lastFocus.focus({ preventScroll: true });
    }
    lastFocus = null;
  }

  /* -------------------------------------------------------
     Fullscreen tab handling
     ------------------------------------------------------- */
  function syncFullscreen() {
    if (!document.body) return;
    var current = activeTab();
    var target = current === 'home' ? null : document.getElementById(current + 'Tab');
    $$('.tab.dbui-fullscreen').forEach(function (tab) {
      if (!target || tab !== target) tab.classList.remove('dbui-fullscreen');
    });
    if (target) target.classList.add('dbui-fullscreen');
    document.body.classList.toggle('dbui-fs-open', !!target);
    updateDrawerActive();
    resizeGameStage();
  }

  /* showTab('game') calls duobangGame.show() before our full-screen class
     lands, so the renderer starts at the 500px inline tab height. Re-apply
     the engine resize once (and after its delayed show) the stage is tall. */
  function resizeGameStage() {
    if (activeTab() !== 'game') return;
    [120, 460].forEach(function (delay) {
      setTimeout(function () {
        if (activeTab() !== 'game') return;
        try {
          if (window.duobangGame && typeof window.duobangGame.resize === 'function') {
            window.duobangGame.resize();
          }
        } catch (err) {
          if (window.console && console.warn) console.warn('[dbui] game resize', err);
        }
      }, delay);
    });
  }

  function installShowTabWrapper() {
    var original = window.showTab;
    if (typeof original !== 'function' || original.__dbuiWrapped) return;
    function wrappedShowTab() {
      closeDrawer();
      try {
        return original.apply(this, arguments);
      } finally {
        try {
          syncFullscreen();
        } catch (err) {
          if (window.console && console.warn) console.warn('[dbui]', err);
        }
        var current = activeTab();
        if (current !== 'home') {
          var el = document.getElementById(current + 'Tab');
          if (el) el.scrollTop = 0;
          if (ui.fsClose && document.body.classList.contains('dbui-fs-open')) {
            setTimeout(function () {
              ui.fsClose.focus({ preventScroll: true });
            }, 20);
          }
        } else {
          clearTimeout(homeStatsTimer);
          homeStatsTimer = setTimeout(updateHomeStats, 160);
        }
      }
    }
    wrappedShowTab.__dbuiWrapped = true;
    wrappedShowTab.__dbuiOriginal = original;
    window.showTab = wrappedShowTab;
  }

  function installThemeWrapper() {
    var original = window.toggleTheme;
    if (typeof original !== 'function' || original.__dbuiWrapped) return;
    window.toggleTheme = function () {
      document.documentElement.classList.add('dbui-theme-anim');
      try {
        return original.apply(this, arguments);
      } finally {
        setTimeout(function () {
          document.documentElement.classList.remove('dbui-theme-anim');
        }, 420);
      }
    };
    window.toggleTheme.__dbuiWrapped = true;
    window.toggleTheme.__dbuiOriginal = original;
    new MutationObserver(function () {
      updateThemeItem();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  function navigateTo(tab, scroll, gated) {
    closeDrawer();
    function run() {
      if (scroll && typeof window.goFeature === 'function') {
        window.goFeature(tab, scroll);
      } else {
        window.showTab(tab);
      }
    }
    if (gated && typeof window.requireAuth === 'function') {
      window.requireAuth(function () {
        run();
      });
      return;
    }
    setTimeout(run, 90);
  }

  /* -------------------------------------------------------
     Home data overview + card affordance
     ------------------------------------------------------- */
  function updateHomeStats() {
    var stats = $('#dbuiHomeStats');
    if (!stats) return;
    var values = {
      entries: String(FEATURE_COUNT),
      apps: String(countApps()),
      langs: String(LANGS.length),
      local: String(countLocalKeys())
    };
    var labels = {
      entries: x('statsEntries'),
      apps: x('statsApps'),
      langs: x('statsLangs'),
      local: x('statsLocal')
    };
    $$('.dbui-stat', stats).forEach(function (card) {
      var key = card.getAttribute('data-stat');
      var valueEl = card.querySelector('.dbui-stat-value');
      var labelEl = card.querySelector('.dbui-stat-label');
      if (valueEl && key in values) valueEl.textContent = values[key];
      if (labelEl && key in labels) labelEl.textContent = labels[key];
    });
  }

  function injectHomeStats() {
    if ($('#dbuiHomeStats')) return;
    var hero = $('#homeTab .home-hero');
    if (!hero) return;
    var stats = document.createElement('div');
    stats.id = 'dbuiHomeStats';
    stats.className = 'dbui-home-stats';
    stats.setAttribute('aria-label', x('statsEntries'));
    stats.innerHTML =
      '<div class="dbui-stat" data-stat="entries"><span class="dbui-stat-value">0</span><span class="dbui-stat-label"></span></div>' +
      '<div class="dbui-stat" data-stat="apps"><span class="dbui-stat-value">0</span><span class="dbui-stat-label"></span></div>' +
      '<div class="dbui-stat" data-stat="langs"><span class="dbui-stat-value">0</span><span class="dbui-stat-label"></span></div>' +
      '<div class="dbui-stat" data-stat="local"><span class="dbui-stat-value">0</span><span class="dbui-stat-label"></span></div>';
    var actions = hero.querySelector('.home-hero-actions');
    if (actions && actions.parentNode === hero) hero.insertBefore(stats, actions);
    else hero.appendChild(stats);
    updateHomeStats();
  }

  function wireHomeCards() {
    $$('#homeTab .home-card').forEach(function (card) {
      if (card.__dbuiWired) return;
      card.__dbuiWired = true;
      card.addEventListener('click', function (event) {
        if (event.target.closest('button, a, input, select, textarea, label')) return;
        var first = card.querySelector('.home-link');
        if (first) first.click();
      });
    });
  }

  function hideLegacyChrome() {
    var brand = $('body > .card > .brand');
    if (brand) {
      var card = brand.closest('.card');
      if (card) card.classList.add('dbui-old-header');
    }
  }

  /* -------------------------------------------------------
     First-run language picker
     ------------------------------------------------------- */
  function renderPicker() {
    if (!ui.picker) return;
    ui.picker.classList.toggle('is-settings', pickerMode === 'settings');
    ui.pickerTitle.textContent = pickerMode === 'onboarding' ? x('pickerTitle') : x('language');
    ui.pickerSub.textContent = pickerMode === 'onboarding' ? x('pickerSub') : 'DUOBANG · SETTINGS';
    ui.pickerDesc.textContent = pickerMode === 'onboarding' ? x('pickerDesc') : x('pickerSettingsDesc');
    ui.pickerNote.textContent = x('pickerNote');
    ui.pickerContinue.textContent = pickerMode === 'onboarding' ? x('continue') : x('done');
    $$('.dbui-lang-btn', ui.langGrid).forEach(function (button) {
      var selected = button.getAttribute('data-lang') === selectedLang;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
  }

  function openPicker(mode) {
    if (!ui.picker || coachActive) return;
    pickerMode = mode === 'settings' ? 'settings' : 'onboarding';
    lastPickerFocus = document.activeElement;
    closeDrawer();
    selectedLang = langCode();
    renderPicker();
    document.body.classList.add('dbui-picker-open');
    ui.picker.classList.add('is-open');
    ui.picker.setAttribute('aria-hidden', 'false');
    setTimeout(function () {
      if (!ui.picker.classList.contains('is-open')) return;
      var focusTarget =
        ui.picker.querySelector('.dbui-lang-btn.is-selected') ||
        ui.picker.querySelector('.dbui-lang-btn');
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    }, 110);
  }

  function closePicker(restoreFocus) {
    if (!ui.picker || !ui.picker.classList.contains('is-open')) return;
    ui.picker.classList.remove('is-open');
    ui.picker.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('dbui-picker-open');
    if (restoreFocus) {
      var target = lastPickerFocus || ui.menuBtn;
      setTimeout(function () {
        if (target && document.contains(target) && typeof target.focus === 'function') {
          target.focus({ preventScroll: true });
        }
      }, 60);
    }
    lastPickerFocus = null;
  }

  function confirmPicker() {
    var chosen = selectedLang || langCode();
    try {
      if (typeof window.setLanguage === 'function') window.setLanguage(chosen);
      else if (typeof setLanguage === 'function') setLanguage(chosen);
    } catch (err) {
      if (window.console && console.warn) console.warn('[dbui] setLanguage', err);
    }
    drawerLang = null;
    applyUiLabels();
    updateHomeStats();
    if (pickerMode === 'onboarding') {
      closePicker(false);
      setTimeout(startCoach, 330);
    } else {
      closePicker(true);
    }
  }

  /* -------------------------------------------------------
     Onboarding coach marks
     ------------------------------------------------------- */
  function findStepTwoTarget() {
    var candidates = [
      '#homeTab .home-card',
      '#mobileSlider .ms-card',
      '#customLayoutRoot > *',
      '#homeTab .home-hero'
    ];
    for (var i = 0; i < candidates.length; i += 1) {
      var list = $$(candidates[i]);
      for (var j = 0; j < list.length; j += 1) {
        if (isElementVisible(list[j])) return list[j];
      }
    }
    return null;
  }

  function renderCoachStep() {
    if (!coachActive) return;
    coachTarget = coachStep === 1 ? ui.menuBtn : findStepTwoTarget();
    var title = coachStep === 1 ? x('step1Title') : x('step2Title');
    var desc = coachStep === 1 ? x('step1Desc') : x('step2Desc');
    ui.coachTitle.textContent = title;
    ui.coachDesc.textContent = desc;
    ui.coachStepnum.textContent = coachStep + ' / 2';
    ui.coachNext.textContent = coachStep === 1 ? x('next') : x('gotIt');
    ui.coachSkip.textContent = x('skip');
    for (var i = 0; i < ui.coachDots.length; i += 1) {
      ui.coachDots[i].classList.toggle('on', i === coachStep - 1);
    }
    if (coachStep === 2 && coachTarget) {
      document.body.classList.remove('dbui-coach-open');
      try {
        coachTarget.scrollIntoView({ block: 'center', inline: 'nearest' });
      } catch (err) {
        /* ignore scroll errors */
      }
      document.body.classList.add('dbui-coach-open');
    }
    ui.spot.style.opacity = coachTarget ? '1' : '0';
    setTimeout(placeCoach, 120);
    setTimeout(placeCoach, 460);
  }

  function placeCoach() {
    if (!coachActive || !ui.tip) return;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var tipW = ui.tip.offsetWidth;
    var tipH = ui.tip.offsetHeight;
    if (!coachTarget || !isElementVisible(coachTarget)) {
      ui.spot.style.opacity = '0';
      ui.tip.style.left = Math.max(14, (vw - tipW) / 2) + 'px';
      ui.tip.style.top = Math.max(14, (vh - tipH) / 2) + 'px';
      return;
    }
    var rect = coachTarget.getBoundingClientRect();
    var pad = 8;
    ui.spot.style.left = Math.max(4, rect.left - pad) + 'px';
    ui.spot.style.top = Math.max(4, rect.top - pad) + 'px';
    ui.spot.style.width = Math.max(2, rect.width + pad * 2) + 'px';
    ui.spot.style.height = Math.max(2, rect.height + pad * 2) + 'px';
    ui.spot.style.opacity = '1';
    var below = vh - rect.bottom;
    var above = rect.top;
    var top;
    if (below >= tipH + 24) top = rect.bottom + 18;
    else if (above >= tipH + 24) top = rect.top - tipH - 18;
    else top = vh - tipH - 14;
    top = Math.max(12, Math.min(top, vh - tipH - 12));
    var left = Math.max(14, Math.min(rect.left, vw - tipW - 14));
    ui.tip.style.left = left + 'px';
    ui.tip.style.top = top + 'px';
  }

  function startCoach() {
    if (coachActive || !ui.coach) return;
    closeDrawer();
    if (ui.picker.classList.contains('is-open')) closePicker(false);
    if (activeTab() !== 'home') {
      try {
        window.showTab('home');
      } catch (err) {
        /* ignore */
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    var home = $('#homeTab');
    if (home) home.scrollTop = 0;
    coachActive = true;
    coachStep = 1;
    coachTarget = ui.menuBtn;
    ui.coach.classList.add('is-open');
    ui.coach.setAttribute('aria-hidden', 'false');
    document.body.classList.add('dbui-coach-open');
    renderCoachStep();
    setTimeout(function () {
      if (coachActive) ui.coachNext.focus({ preventScroll: true });
    }, 140);
  }

  function finishCoach() {
    if (!coachActive) return;
    markOnboarded();
    coachActive = false;
    coachTarget = null;
    ui.coach.classList.remove('is-open');
    ui.coach.setAttribute('aria-hidden', 'true');
    ui.spot.style.opacity = '0';
    document.body.classList.remove('dbui-coach-open');
    updateHomeStats();
    setTimeout(function () {
      if (ui.menuBtn) ui.menuBtn.focus({ preventScroll: true });
    }, 40);
  }

  function nextCoach() {
    if (!coachActive) return;
    if (coachStep === 1) {
      coachStep = 2;
      renderCoachStep();
    } else {
      finishCoach();
    }
  }

  /* -------------------------------------------------------
     Actions
     ------------------------------------------------------- */
  function runAction(action) {
    if (action === 'theme') {
      toggleDarkMode();
      return;
    }
    closeDrawer();
    setTimeout(function () {
      try {
        if (action === 'languageLab') {
          if (typeof window.openDuoBangLanguageLab === 'function') window.openDuoBangLanguageLab();
          else if (typeof openDuoBangLanguageLab === 'function') openDuoBangLanguageLab();
        } else if (action === 'notes') {
          if (typeof window.openNotes === 'function') window.openNotes();
          else if (typeof openNotes === 'function') openNotes();
        } else if (action === 'about') {
          if (typeof window.openSiteInfo === 'function') window.openSiteInfo();
          else if (typeof openSiteInfo === 'function') openSiteInfo();
        } else if (action === 'data') {
          if (typeof window.openDataManager === 'function') window.openDataManager();
          else if (typeof openDataManager === 'function') openDataManager();
        } else if (action === 'account') {
          if (typeof window.handleAuthStatusClick === 'function') window.handleAuthStatusClick();
          else if (typeof handleAuthStatusClick === 'function') handleAuthStatusClick();
        } else if (action === 'creator') {
          if (typeof window.requireAuth === 'function' && typeof window.openCreatorModal === 'function') {
            window.requireAuth(function () {
              window.openCreatorModal();
            });
          } else if (typeof window.openCreatorModal === 'function') {
            window.openCreatorModal();
          }
        } else if (action === 'language') {
          if (window.DuoBangOnboarding && typeof window.DuoBangOnboarding.openLanguage === 'function') {
            window.DuoBangOnboarding.openLanguage();
          } else {
            openPicker('settings');
          }
        } else if (action === 'replay') {
          if (window.DuoBangOnboarding && typeof window.DuoBangOnboarding.open === 'function') {
            window.DuoBangOnboarding.open({ mode: 'replay' });
          } else {
            startCoach();
          }
        } else if (action === 'myApps') {
          window.showTab('home');
          setTimeout(function () {
            var section = $('#myAppsSection');
            if (section) section.scrollIntoView({ behavior: 'auto', block: 'start' });
          }, 360);
        }
      } catch (err) {
        if (window.console && console.warn) console.warn('[dbui] action ' + action, err);
      }
    }, 110);
  }

  /* -------------------------------------------------------
     Events
     ------------------------------------------------------- */
  function wireUiEvents() {
    ui.menuBtn.addEventListener('click', openDrawer);
    ui.drawerClose.addEventListener('click', closeDrawer);
    ui.backdrop.addEventListener('click', closeDrawer);

    if (ui.themeToggle) {
      ui.themeToggle.addEventListener('click', function (event) {
        event.preventDefault();
        toggleDarkMode();
      });
    }

    ui.drawer.addEventListener('click', function (event) {
      var button = event.target.closest('button');
      if (!button || !ui.drawer.contains(button)) return;
      var tab = button.getAttribute('data-dbui-tab');
      if (tab) {
        navigateTo(tab, button.getAttribute('data-dbui-scroll'), tab === 'tech' || tab === 'dashboard');
        return;
      }
      var action = button.getAttribute('data-dbui-action');
      if (action) runAction(action);
    });

    ui.drawer.addEventListener('change', function (event) {
      if (!event.target || event.target.id !== 'dbuiLayoutSelect') return;
      var mode = event.target.value === 'custom' ? 'custom' : 'default';
      try {
        if (window.DuoBangLayout && typeof window.DuoBangLayout.setMode === 'function') {
          window.DuoBangLayout.setMode(mode);
        } else {
          safeSet('duobang_layout_mode', mode);
        }
      } catch (err) {
        if (window.console && console.warn) console.warn('[dbui] layout', err);
      }
    });

    ui.fsClose.addEventListener('click', function () {
      window.showTab('home');
    });

    ui.langGrid.addEventListener('click', function (event) {
      var button = event.target.closest('.dbui-lang-btn');
      if (!button) return;
      selectedLang = normalizeLang(button.getAttribute('data-lang'));
      renderPicker();
    });

    ui.pickerContinue.addEventListener('click', confirmPicker);
    ui.pickerClose.addEventListener('click', function () {
      if (pickerMode === 'settings') closePicker(true);
    });
    ui.picker.addEventListener('click', function (event) {
      if (event.target === ui.picker && pickerMode === 'settings') closePicker(true);
    });

    ui.coachNext.addEventListener('click', nextCoach);
    ui.coachSkip.addEventListener('click', finishCoach);

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      if (ui.picker.classList.contains('is-open') && pickerMode === 'settings') {
        event.preventDefault();
        closePicker(true);
        return;
      }
      if (document.body.classList.contains('dbui-drawer-open')) {
        event.preventDefault();
        closeDrawer();
      }
    });

    window.addEventListener('resize', function () {
      if (coachActive) placeCoach();
    });
    window.addEventListener('orientationchange', function () {
      if (coachActive) setTimeout(placeCoach, 160);
    });

    function refreshAuth() {
      updateAccount();
    }
    window.addEventListener('duobang:auth-changed', refreshAuth);
    document.addEventListener('duobang:auth-changed', refreshAuth);
    window.addEventListener('storage', function (event) {
      if (event && event.key === HOME_PROFILE_KEY) updateAccount();
    });
    window.addEventListener('duobang:tab-changed', function () {
      syncFullscreen();
    });
    window.addEventListener('duobang:lang-changed', function () {
      drawerLang = null;
      try {
        applyUiLabels();
        updateAccount();
        if (ui.drawerBody && ui.drawerBody.childElementCount) renderDrawer();
      } catch (err) {
        if (window.console && console.warn) console.warn('[dbui] lang change', err);
      }
    });
  }

  /* -------------------------------------------------------
     Boot
     ------------------------------------------------------- */
  function boot() {
    hideLegacyChrome();
    injectHomeStats();
    wireHomeCards();
    applyUiLabels();
    installThemeSync();
    updateAccount();
    syncFullscreen();
    setTimeout(updateHomeStats, 900);
    setTimeout(updateHomeStats, 2600);
    if (!isOnboarded() && !(window.DuoBangOnboarding && typeof window.DuoBangOnboarding.open === 'function')) {
      setTimeout(function () {
        openPicker('onboarding');
      }, 520);
    } else if (!isOnboarded()) {
      /* 新开屏模块异常时兜底：别让 hm-first-run 把页面永远盖住，退回旧语言选择 */
      setTimeout(function () {
        if (isOnboarded()) return;
        var ov = document.getElementById('dbOnboarding');
        var rect = ov && ov.getBoundingClientRect ? ov.getBoundingClientRect() : null;
        if (rect && rect.width > 0 && rect.height > 0) return;
        document.documentElement.classList.remove('hm-first-run');
        openPicker('onboarding');
      }, 1800);
    }
  }

  injectUi();
  installShowTabWrapper();
  installThemeWrapper();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
