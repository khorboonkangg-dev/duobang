/*!
 * DuoBang · 首页首次引导（橙色开场 → 3 步教程 → 语言滚轮）
 * 独立模块：仅由 index.html 引入；不修改其它模块。
 *
 * 公开 API:
 *   window.DuoBangOnboarding = {
 *     version,
 *     isFirstRun(),
 *     open({ mode: 'onboarding' | 'replay' | 'language', muted }),
 *     openLanguage(),
 *     close(),
 *     confirm(),
 *     skip(),
 *     getState() -> { open, stage, selectedLang, firstRun }
 *   }
 *
 * 事件:
 *   window: duobang:lang-changed  { detail: { lang } }
 *   window: duobang:onboarded     { detail: { lang } }
 */
(function () {
  'use strict';

  var VERSION = '1.0.0';
  var ONBOARD_KEY = 'duobang_onboarded';
  var LANG_KEY = 'duobang_lang';
  var LANGS = ['zh', 'en', 'ms'];
  var STEPS = 3;
  var Z_INDEX = 1000000;

  var LANG_META = {
    zh: { label: '中文', sub: 'Chinese', htmlLang: 'zh-CN' },
    en: { label: 'English', sub: 'English', htmlLang: 'en' },
    ms: { label: 'Bahasa Melayu', sub: 'Malay', htmlLang: 'ms' }
  };

  /* 扁平 key 字典：可直接交给 DuoBangI18n.tr(dict, key, vars) 使用。
     语言舞台的文案（标题/提示/确认）跟随“当前高亮语言”，其余舞台跟随界面语言。 */
  var DICT = {
    zh: {
      title: '请选择您的语言',
      skip: '跳过教程',
      skipAria: '跳过教程，直接选择语言',
      close: '关闭',
      start: '开始教程',
      coverStep1: '切换项目与训练计划',
      coverStep2: '点击当前任务开始练习',
      coverStep3: '录入成绩，查看进度',
      introTagline: '记录每一次训练，看见每一点进步',
      introHint: '轻触开始，开启你的训练首页',
      next: '下一步',
      nextLastOnboarding: '进入主页',
      nextLastReplay: '完成',
      prev: '上一步',
      tutorialEyebrow: '新手教程',
      tutCount: '{current} / {total}',
      tutStep1Title: '切换项目与训练计划',
      tutStep1Desc: '在顶部切换体能或 100m，选一个今天想练的计划。',
      tutStep2Title: '点击当前任务开始练习',
      tutStep2Desc: '路径上的卡片就是今天的训练，点一下当前任务，跟着节奏完成每一组。',
      tutStep3Title: '录入成绩，查看进度',
      tutStep3Desc: '练完记下成绩，进度与个人最佳会自动更新，每一天都看得见。',
      dotsGroup: '教程步骤',
      dotsAria: '第 {n} 步：{label}',
      dot1: '切换项目',
      dot2: '开始练习',
      dot3: '录入成绩',
      langEyebrow: '语言',
      langTip: '上下滑动滚轮，选择你习惯的语言',
      langHint: '随时可以在菜单里重新打开',
      confirm: '确认',
      wheelAria: '语言滚轮',
      mockFitness: '体能',
      mockSprint: '100m',
      mockSwitch: '切换项目',
      mockPlan1: '今日体能',
      mockPlan1Meta: '3 个动作 · 约 20 分钟',
      mockPlan2: '100m 冲刺',
      mockPlan2Meta: '5 组 · 约 15 分钟',
      mockTask: '高抬腿 3×20',
      mockTaskTag: '当前任务',
      mockStart: '开始',
      mockGroup: '第 2 / 3 组',
      mockProgress: '今日进度',
      mockProgressPct: '66%',
      mockResult: '成绩 12.8 秒',
      mockPB: '个人最佳 12.4s',
      mockTap: '点这里'
    },
    en: {
      title: 'Please select your language',
      skip: 'Skip',
      skipAria: 'Skip the tutorial and choose a language',
      close: 'Close',
      start: 'Start tutorial',
      coverStep1: 'Switch events & training plans',
      coverStep2: 'Tap the current task to start training',
      coverStep3: 'Log your result & track progress',
      introTagline: 'Track every session. See every gain.',
      introHint: 'Tap start to open your training home',
      next: 'Next',
      nextLastOnboarding: 'Open home',
      nextLastReplay: 'Done',
      prev: 'Back',
      tutorialEyebrow: 'Getting started',
      tutCount: '{current} / {total}',
      tutStep1Title: 'Switch events & training plans',
      tutStep1Desc: 'Switch between fitness and 100m at the top, then pick the plan you feel like training today.',
      tutStep2Title: 'Tap the current task to start',
      tutStep2Desc: 'The cards on your path are today’s session. Tap the current task and follow the rhythm for each set.',
      tutStep3Title: 'Log your result & track progress',
      tutStep3Desc: 'Record each result after training. Progress and personal bests update automatically, so every day shows.',
      dotsGroup: 'Tutorial steps',
      dotsAria: 'Step {n}: {label}',
      dot1: 'Switch events',
      dot2: 'Start training',
      dot3: 'Log result',
      langEyebrow: 'Language',
      langTip: 'Swipe the wheel up or down to pick a language',
      langHint: 'You can reopen this anytime from the menu',
      confirm: 'Confirm',
      wheelAria: 'Language wheel',
      mockFitness: 'Fitness',
      mockSprint: '100m',
      mockSwitch: 'Switch event',
      mockPlan1: 'Today’s fitness',
      mockPlan1Meta: '3 moves · about 20 min',
      mockPlan2: '100m sprint',
      mockPlan2Meta: '5 sets · about 15 min',
      mockTask: 'High knees 3×20',
      mockTaskTag: 'Current task',
      mockStart: 'Start',
      mockGroup: 'Set 2 of 3',
      mockProgress: 'Today’s progress',
      mockProgressPct: '66%',
      mockResult: 'Result 12.8 s',
      mockPB: 'Personal best 12.4s',
      mockTap: 'Tap here'
    },
    ms: {
      title: 'Sila pilih bahasa anda',
      skip: 'Langkau',
      skipAria: 'Langkau tutorial dan pilih bahasa',
      close: 'Tutup',
      start: 'Mula tutorial',
      coverStep1: 'Tukar acara & pelan latihan',
      coverStep2: 'Ketik tugasan semasa untuk mula',
      coverStep3: 'Masukkan keputusan & pantau kemajuan',
      introTagline: 'Rekod setiap latihan. Lihat setiap kemajuan.',
      introHint: 'Ketik mula untuk membuka halaman latihan anda',
      next: 'Seterusnya',
      nextLastOnboarding: 'Buka utama',
      nextLastReplay: 'Selesai',
      prev: 'Kembali',
      tutorialEyebrow: 'Panduan permulaan',
      tutCount: '{current} / {total}',
      tutStep1Title: 'Tukar acara & pelan latihan',
      tutStep1Desc: 'Tukar antara kecergasan dan 100m di bahagian atas, kemudian pilih pelan yang ingin anda latih hari ini.',
      tutStep2Title: 'Ketik tugasan semasa untuk mula',
      tutStep2Desc: 'Kad di laluan ialah latihan hari ini. Ketik tugasan semasa dan ikut rentak untuk setiap set.',
      tutStep3Title: 'Masukkan keputusan & pantau kemajuan',
      tutStep3Desc: 'Catat keputusan selepas setiap latihan. Kemajuan dan rekod peribadi dikemas kini secara automatik.',
      dotsGroup: 'Langkah tutorial',
      dotsAria: 'Langkah {n}: {label}',
      dot1: 'Tukar acara',
      dot2: 'Mula latihan',
      dot3: 'Masukkan keputusan',
      langEyebrow: 'Bahasa',
      langTip: 'Leret roda ke atas atau ke bawah untuk pilih bahasa',
      langHint: 'Anda boleh membukanya semula di menu bila-bila masa',
      confirm: 'Sahkan',
      wheelAria: 'Roda bahasa',
      mockFitness: 'Kecergasan',
      mockSprint: '100m',
      mockSwitch: 'Tukar acara',
      mockPlan1: 'Kecergasan hari ini',
      mockPlan1Meta: '3 gerakan · kira-kira 20 minit',
      mockPlan2: 'Pecut 100m',
      mockPlan2Meta: '5 set · kira-kira 15 minit',
      mockTask: 'Lutut tinggi 3×20',
      mockTaskTag: 'Tugasan semasa',
      mockStart: 'Mula',
      mockGroup: 'Set 2 / 3',
      mockProgress: 'Kemajuan hari ini',
      mockProgressPct: '66%',
      mockResult: 'Keputusan 12.8 s',
      mockPB: 'Rekod peribadi 12.4s',
      mockTap: 'Ketik di sini'
    }
  };

  /* ------------------------------------------------------------------ *
   * 状态
   * ------------------------------------------------------------------ */
  var state = {
    open: false,
    stage: 'intro',
    mode: 'onboarding',
    step: 0,
    selectedLang: 'zh',
    firstRun: true,
    muted: false,
    applying: false,
    lastFocus: null
  };

  var refs = null;        /* 当前 DOM 引用集合 */
  var root = null;        /* #dbOnboarding.dbo-overlay */
  var booted = false;
  var drag = null;        /* 滚轮拖拽状态 */
  var suppressClickUntil = 0;
  var wheelAccum = 0;
  var wheelStepAt = 0;
  var melodyPlayed = false;
  var audioCtx = null;
  var audioBroken = false;

  /* ------------------------------------------------------------------ *
   * 小工具
   * ------------------------------------------------------------------ */
  function i18nApi() {
    try { return window.DuoBangI18n || null; } catch (e) { return null; }
  }

  function normLang(value) {
    var s = String(value == null ? '' : value).toLowerCase();
    if (!s) return '';
    if (s.indexOf('zh') === 0 || s.indexOf('cn') === 0 || s.indexOf('chinese') === 0 || s === '中文') return 'zh';
    if (s.indexOf('ms') === 0 || s.indexOf('my') === 0 || s.indexOf('malay') === 0 || s.indexOf('bahasa') === 0) return 'ms';
    if (s.indexOf('en') === 0) return 'en';
    return '';
  }

  function currentLang() {
    var api = i18nApi();
    if (api && typeof api.lang === 'function') {
      try {
        var l = normLang(api.lang());
        if (l) return l;
      } catch (e) {}
    }
    try {
      var s = normLang(window.localStorage.getItem(LANG_KEY));
      if (s) return s;
    } catch (e) {}
    return 'zh';
  }

  function langMeta(code) {
    return LANG_META[code] || LANG_META.zh;
  }

  function inject(str, vars) {
    if (vars == null || str == null) return str;
    return String(str).replace(/\{(\w+)\}/g, function (m, k) {
      return vars[k] != null ? vars[k] : m;
    });
  }

  /* 指定语言的文案（不依赖界面语言；用于语言舞台实时预览） */
  function tFor(code, key, vars) {
    code = normLang(code) || 'zh';
    var dict = DICT[code] || DICT.zh;
    var s = dict[key];
    if (s == null) s = DICT.zh[key];
    if (s == null) s = key;
    return inject(s, vars);
  }

  /* 界面语言文案：优先 DuoBangI18n.tr，缺失时回退到内置字典 */
  function t(key, vars) {
    var api = i18nApi();
    if (api && typeof api.tr === 'function') {
      try {
        var out = api.tr(DICT, key, vars);
        if (out != null && out !== key) return out;
      } catch (e) {}
    }
    return tFor(currentLang(), key, vars);
  }

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function isOnboarded() {
    try {
      var v = window.localStorage.getItem(ONBOARD_KEY);
      return v === '1' || v === 'true' || v === 'yes';
    } catch (e) {
      return false;
    }
  }

  function isFirstRun() {
    return !isOnboarded();
  }

  function emit(name, detail) {
    try {
      var ev;
      if (typeof window.CustomEvent === 'function') {
        ev = new CustomEvent(name, { detail: detail || {}, bubbles: true });
      } else {
        ev = document.createEvent('CustomEvent');
        ev.initCustomEvent(name, true, false, detail || {});
      }
      window.dispatchEvent(ev);
    } catch (e) {}
  }

  function focusEl(el) {
    if (!el || typeof el.focus !== 'function') return;
    try { el.focus({ preventScroll: true }); } catch (e) {
      try { el.focus(); } catch (e2) {}
    }
  }

  function isVisible(el) {
    if (!el || !el.getClientRects) return false;
    if (el.disabled) return false;
    if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') return false;
    try { return el.getClientRects().length > 0; } catch (e) { return false; }
  }

  function pulse(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    /* 强制重排，确保重复触发也能重播动画 */
    void el.offsetWidth;
    el.classList.add(cls);
    if (el.__dboPulseTimer) clearTimeout(el.__dboPulseTimer);
    el.__dboPulseTimer = setTimeout(function () {
      el.classList.remove(cls);
      el.__dboPulseTimer = null;
    }, 760);
  }

  /* 触发震动；不可用 / 被拒绝时返回 false，由调用方回退到动画 */
  function vibrate(pattern) {
    try {
      if (window.navigator && typeof window.navigator.vibrate === 'function') {
        var ok = window.navigator.vibrate(pattern);
        return ok !== false;
      }
    } catch (e) {}
    return false;
  }

  /* ------------------------------------------------------------------ *
   * 音效（WebAudio，不依赖任何音频文件；失败时静默）
   * ------------------------------------------------------------------ */
  function getAudioCtx() {
    if (audioCtx || audioBroken) return audioCtx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { audioBroken = true; return null; }
    try {
      audioCtx = new AC();
    } catch (e) {
      audioBroken = true;
      audioCtx = null;
    }
    return audioCtx;
  }

  function unlockAudio() {
    var ctx = getAudioCtx();
    if (!ctx) return null;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        var p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    } catch (e) {}
    return ctx;
  }

  function playNote(ctx, freq, at, dur, type, vol) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(vol || 0.1, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + dur + 0.04);
    try {
      osc.onended = function () {
        try { osc.disconnect(); } catch (e) {}
        try { gain.disconnect(); } catch (e) {}
      };
    } catch (e) {}
  }

  function playMelody() {
    if (state.muted) return false;
    var ctx = getAudioCtx();
    if (!ctx || ctx.state !== 'running') return false;
    try {
      var t0 = ctx.currentTime + 0.05;
      /* 轻快的 C5 E5 G5 E5 C6 小旋律 */
      playNote(ctx, 523.25, t0, 0.2, 'triangle', 0.11);
      playNote(ctx, 659.25, t0 + 0.15, 0.2, 'triangle', 0.11);
      playNote(ctx, 783.99, t0 + 0.3, 0.22, 'triangle', 0.12);
      playNote(ctx, 659.25, t0 + 0.47, 0.18, 'triangle', 0.095);
      playNote(ctx, 1046.5, t0 + 0.62, 0.36, 'sine', 0.11);
      return true;
    } catch (e) {
      return false;
    }
  }

  function playTick() {
    if (state.muted) return;
    var ctx = audioCtx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      var now = ctx.currentTime + 0.004;
      playNote(ctx, 880, now, 0.05, 'sine', 0.05);
      playNote(ctx, 1320, now + 0.012, 0.04, 'sine', 0.032);
    } catch (e) {}
  }

  function tryIntroMelody() {
    if (melodyPlayed || state.muted || !state.open || state.stage !== 'intro') return;
    var ctx = getAudioCtx();
    if (!ctx) return;
    function go() {
      if (melodyPlayed || state.muted || !state.open || state.stage !== 'intro') return;
      if (!audioCtx || audioCtx.state !== 'running') return;
      melodyPlayed = true;
      playMelody();
    }
    try {
      if (ctx.state === 'running') { go(); return; }
      if (typeof ctx.resume === 'function') {
        var p = ctx.resume();
        if (p && typeof p.then === 'function') p.then(go, function () {});
        else setTimeout(go, 140);
      }
    } catch (e) {}
  }

  function onGesture() {
    if (!state.open) return;
    unlockAudio();
    if (state.stage === 'intro') tryIntroMelody();
  }

  /* ------------------------------------------------------------------ *
   * DOM 构建
   * ------------------------------------------------------------------ */
  function template() {
    var letters = [
      { ch: 'd', rot: '-5deg' },
      { ch: 'u', rot: '3deg' },
      { ch: 'o', rot: '-3deg' },
      { ch: 'b', rot: '3deg' },
      { ch: 'a', rot: '-3deg' },
      { ch: 'n', rot: '2deg' },
      { ch: 'g', rot: '-4deg' }
    ];
    var wordmark = '';
    for (var i = 0; i < letters.length; i++) {
      wordmark += '<span class="dbo-letter" aria-hidden="true" style="--dbo-i:' + i + ';--dbo-rot:' + letters[i].rot + '">' + letters[i].ch + '</span>';
    }

    return '' +
      '<div class="dbo-orbs" aria-hidden="true">' +
        '<span class="dbo-orb dbo-orb-1"></span>' +
        '<span class="dbo-orb dbo-orb-2"></span>' +
        '<span class="dbo-orb dbo-orb-3"></span>' +
        '<span class="dbo-orb dbo-orb-4"></span>' +
      '</div>' +
      '<div class="dbo-topbar">' +
        '<button type="button" class="dbo-skip" id="dboSkip" data-dbo-i18n="skip" data-dbo-i18n-aria="skipAria" aria-label="跳过教程">跳过教程</button>' +
        '<button type="button" class="dbo-close" id="dboClose" data-dbo-i18n-aria="close" aria-label="关闭" hidden>' +
          '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' +
        '</button>' +
      '</div>' +

      /* ---------- 开场：橙底 + 巨大白色圆润 duobang ---------- */
      '<div class="dbo-stage dbo-stage-intro" id="dboIntro" data-stage="intro">' +
        '<div class="dbo-intro">' +
          '<div class="dbo-wordmark" id="dboWordmark" role="img" aria-label="duobang">' + wordmark + '</div>' +
          '<p class="dbo-intro-tagline" data-dbo-i18n="introTagline">记录每一次训练，看见每一点进步</p>' +
          '<h2 class="dbo-cover-lang-title" id="dboCoverLangTitle" aria-live="polite" aria-atomic="true" lang="zh-CN">请选择您的语言</h2>' +
          '<div class="dbo-wheel dbo-cover-wheel" id="dboCoverWheel" role="listbox" data-dbo-i18n-aria="wheelAria" aria-label="语言滚轮" aria-orientation="vertical" aria-activedescendant="dboCovOpt-zh">' +
            '<div class="dbo-wheel-fade dbo-wheel-fade-top" aria-hidden="true"></div>' +
            '<div class="dbo-wheel-fade dbo-wheel-fade-bottom" aria-hidden="true"></div>' +
            '<div class="dbo-wheel-band" aria-hidden="true"></div>' +
            '<button type="button" class="dbo-lang-option is-selected" id="dboCovOpt-zh" data-lang="zh" data-delta="0" role="option" aria-label="中文" aria-selected="true" tabindex="0">' +
              '<span class="dbo-lang-option-inner"><span class="dbo-lang-option-name" data-sub="Chinese">中文</span></span>' +
            '</button>' +
            '<button type="button" class="dbo-lang-option" id="dboCovOpt-en" data-lang="en" data-delta="1" role="option" aria-label="English" aria-selected="false" tabindex="-1">' +
              '<span class="dbo-lang-option-inner"><span class="dbo-lang-option-name" data-sub="English">English</span></span>' +
            '</button>' +
            '<button type="button" class="dbo-lang-option" id="dboCovOpt-ms" data-lang="ms" data-delta="-1" role="option" aria-label="Bahasa Melayu" aria-selected="false" tabindex="-1">' +
              '<span class="dbo-lang-option-inner"><span class="dbo-lang-option-name" data-sub="Malay">Bahasa Melayu</span></span>' +
            '</button>' +
          '</div>' +
          '<p class="dbo-lang-tip dbo-cover-lang-tip" data-dbo-i18n="langTip">上下滑动滚轮，选择你习惯的语言</p>' +
          '<div class="dbo-cover-tutorial" id="dboCoverTutorial">' +
            '<span class="dbo-cover-tut-eyebrow" data-dbo-i18n="tutorialEyebrow">新手教程</span>' +
            '<ol class="dbo-cover-steps">' +
              '<li><span class="dbo-cover-step-n" aria-hidden="true">1</span><span data-dbo-i18n="coverStep1">切换项目与训练计划</span></li>' +
              '<li><span class="dbo-cover-step-n" aria-hidden="true">2</span><span data-dbo-i18n="coverStep2">点击当前任务开始练习</span></li>' +
              '<li><span class="dbo-cover-step-n" aria-hidden="true">3</span><span data-dbo-i18n="coverStep3">录入成绩，查看进度</span></li>' +
            '</ol>' +
          '</div>' +
          '<div class="dbo-cover-actions">' +
            '<button type="button" class="dbo-btn dbo-btn-primary dbo-start" id="dboStart" data-dbo-i18n="start">开始教程</button>' +
            '<button type="button" class="dbo-btn dbo-btn-ghost dbo-skip-inline" id="dboSkipInline" data-dbo-i18n="skip" data-dbo-i18n-aria="skipAria">跳过教程</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      /* ---------- 3 步教程 ---------- */
      '<div class="dbo-stage dbo-stage-tutorial" id="dboTutorial" data-stage="tutorial" hidden>' +
        '<div class="dbo-tut">' +
          '<div class="dbo-tut-head">' +
            '<span class="dbo-eyebrow" data-dbo-i18n="tutorialEyebrow">新手教程</span>' +
            '<span class="dbo-tut-count" id="dboTutCount">1 / 3</span>' +
          '</div>' +
          '<div class="dbo-tut-body">' +
            '<div class="dbo-tut-copy">' +
              '<h2 class="dbo-tut-title" id="dboTutTitle">切换项目与训练计划</h2>' +
              '<p class="dbo-tut-desc" id="dboTutDesc">在顶部切换体能或 100m，选一个今天想练的计划。</p>' +
            '</div>' +
            '<div class="dbo-mock" aria-hidden="true">' +
              '<div class="dbo-mock-frame">' +
                '<div class="dbo-mock-screens">' +
                  /* 步骤 1：切换项目 / 训练计划 */
                  '<div class="dbo-mock-screen" data-mock="1">' +
                    '<div class="dbo-mock-bar">' +
                      '<span class="dbo-mock-tab is-active" data-dbo-i18n="mockFitness">体能</span>' +
                      '<span class="dbo-mock-tab dbo-mock-tab-tap"><span data-dbo-i18n="mockSprint">100m</span><i class="dbo-mock-tapring"></i></span>' +
                    '</div>' +
                    '<div class="dbo-mock-switchrow">' +
                      '<span class="dbo-mock-switch" data-dbo-i18n="mockSwitch">切换项目</span>' +
                      '<span class="dbo-mock-arrow" aria-hidden="true">→</span>' +
                    '</div>' +
                    '<div class="dbo-mock-cards">' +
                      '<div class="dbo-mock-card is-current">' +
                        '<span class="dbo-mock-card-dot"></span>' +
                        '<span class="dbo-mock-card-copy"><strong data-dbo-i18n="mockPlan1">今日体能</strong><em data-dbo-i18n="mockPlan1Meta">3 个动作 · 约 20 分钟</em></span>' +
                      '</div>' +
                      '<div class="dbo-mock-card">' +
                        '<span class="dbo-mock-card-dot"></span>' +
                        '<span class="dbo-mock-card-copy"><strong data-dbo-i18n="mockPlan2">100m 冲刺</strong><em data-dbo-i18n="mockPlan2Meta">5 组 · 约 15 分钟</em></span>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                  /* 步骤 2：点击当前任务 */
                  '<div class="dbo-mock-screen" data-mock="2" hidden>' +
                    '<div class="dbo-mock-path">' +
                      '<div class="dbo-mock-rail">' +
                        '<span class="dbo-mock-node is-done"></span>' +
                        '<span class="dbo-mock-rail-line"></span>' +
                        '<span class="dbo-mock-node is-current"></span>' +
                      '</div>' +
                      '<div class="dbo-mock-task">' +
                        '<div class="dbo-mock-task-head">' +
                          '<span class="dbo-mock-tag" data-dbo-i18n="mockTaskTag">当前任务</span>' +
                          '<span class="dbo-mock-group" data-dbo-i18n="mockGroup">第 2 / 3 组</span>' +
                        '</div>' +
                        '<strong class="dbo-mock-task-title" data-dbo-i18n="mockTask">高抬腿 3×20</strong>' +
                        '<div class="dbo-mock-task-foot">' +
                          '<span class="dbo-mock-pillwrap">' +
                            '<span class="dbo-mock-startpill">' +
                              '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>' +
                              '<span data-dbo-i18n="mockStart">开始</span>' +
                            '</span>' +
                            '<i class="dbo-mock-tapring dbo-mock-tapring-pill"></i>' +
                          '</span>' +
                          '<span class="dbo-mock-tap-label" data-dbo-i18n="mockTap">点这里</span>' +
                        '</div>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                  /* 步骤 3：录入成绩 / 查看进度 */
                  '<div class="dbo-mock-screen" data-mock="3" hidden>' +
                    '<div class="dbo-mock-progress">' +
                      '<div class="dbo-mock-progress-head">' +
                        '<span data-dbo-i18n="mockProgress">今日进度</span>' +
                        '<strong data-dbo-i18n="mockProgressPct">66%</strong>' +
                      '</div>' +
                      '<div class="dbo-mock-progressbar"><i></i></div>' +
                    '</div>' +
                    '<div class="dbo-mock-result">' +
                      '<div class="dbo-mock-result-main">' +
                        '<span class="dbo-mock-check">' +
                          '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" focusable="false"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
                        '</span>' +
                        '<strong data-dbo-i18n="mockResult">成绩 12.8 秒</strong>' +
                      '</div>' +
                      '<span class="dbo-mock-pb" data-dbo-i18n="mockPB">个人最佳 12.4s</span>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="dbo-tut-foot">' +
            '<button type="button" class="dbo-btn dbo-btn-ghost dbo-prev" id="dboPrev" data-dbo-i18n="prev">上一步</button>' +
            '<div class="dbo-dots" id="dboDots" role="group" data-dbo-i18n-aria="dotsGroup" aria-label="教程步骤">' +
              '<button type="button" class="dbo-dot is-active" data-step="0" aria-label="第 1 步"></button>' +
              '<button type="button" class="dbo-dot" data-step="1" aria-label="第 2 步"></button>' +
              '<button type="button" class="dbo-dot" data-step="2" aria-label="第 3 步"></button>' +
            '</div>' +
            '<button type="button" class="dbo-btn dbo-btn-primary dbo-next" id="dboNext" aria-label="下一步">' +
              '<span class="dbo-next-label" id="dboNextLabel">下一步</span>' +
              '<svg class="dbo-next-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M5 12h13M12 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      /* ---------- iOS 风格语言滚轮 ---------- */
      '<div class="dbo-stage dbo-stage-language" id="dboLanguage" data-stage="language" hidden>' +
        '<div class="dbo-lang">' +
          '<span class="dbo-eyebrow" data-dbo-i18n="langEyebrow">语言</span>' +
          '<h2 class="dbo-lang-title" id="dboLangTitle" aria-live="polite" aria-atomic="true" lang="zh-CN">请选择您的语言</h2>' +
          '<p class="dbo-lang-tip" data-dbo-i18n="langTip">上下滑动滚轮，选择你习惯的语言</p>' +
          '<div class="dbo-wheel" id="dboWheel" role="listbox" data-dbo-i18n-aria="wheelAria" aria-label="语言滚轮" aria-orientation="vertical" aria-activedescendant="dboOpt-zh">' +
            '<div class="dbo-wheel-fade dbo-wheel-fade-top" aria-hidden="true"></div>' +
            '<div class="dbo-wheel-fade dbo-wheel-fade-bottom" aria-hidden="true"></div>' +
            '<div class="dbo-wheel-band" aria-hidden="true"></div>' +
            '<button type="button" class="dbo-lang-option is-selected" id="dboOpt-zh" data-lang="zh" data-delta="0" role="option" aria-label="中文" aria-selected="true" tabindex="0">' +
              '<span class="dbo-lang-option-inner"><span class="dbo-lang-option-name" data-sub="Chinese">中文</span></span>' +
            '</button>' +
            '<button type="button" class="dbo-lang-option" id="dboOpt-en" data-lang="en" data-delta="1" role="option" aria-label="English" aria-selected="false" tabindex="-1">' +
              '<span class="dbo-lang-option-inner"><span class="dbo-lang-option-name" data-sub="English">English</span></span>' +
            '</button>' +
            '<button type="button" class="dbo-lang-option" id="dboOpt-ms" data-lang="ms" data-delta="-1" role="option" aria-label="Bahasa Melayu" aria-selected="false" tabindex="-1">' +
              '<span class="dbo-lang-option-inner"><span class="dbo-lang-option-name" data-sub="Malay">Bahasa Melayu</span></span>' +
            '</button>' +
          '</div>' +
          '<p class="dbo-lang-hint" data-dbo-i18n="langHint">随时可以在菜单里重新打开</p>' +
          '<button type="button" class="dbo-btn dbo-btn-primary dbo-confirm" id="dboConfirm" aria-label="确认" lang="zh-CN">确认</button>' +
        '</div>' +
      '</div>';
  }

  function closestEl(target, selector) {
    var el = target;
    while (el && el.nodeType === 1) {
      if (el.matches && el.matches(selector)) return el;
      if (el === root) break;
      el = el.parentNode;
    }
    return null;
  }

  function collect() {
    root = document.getElementById('dbOnboarding');
    if (!root || !root.classList.contains('dbo-overlay')) return null;
    function q(id) { return root.querySelector('#' + id); }
    function optMap(prefix, wheelId) {
      var map = {};
      var wheel = q(wheelId);
      var list = wheel ? wheel.querySelectorAll('.dbo-lang-option') : [];
      for (var k = 0; k < list.length; k++) {
        var code = normLang(list[k].getAttribute('data-lang'));
        if (code) map[code] = list[k];
      }
      return map;
    }
    var coverOpts = optMap('dboCovOpt-', 'dboCoverWheel');
    var langOpts = optMap('dboOpt-', 'dboWheel');
    var dots = [];
    var dotNodes = root.querySelectorAll('.dbo-dot');
    for (var i = 0; i < dotNodes.length; i++) dots.push(dotNodes[i]);
    var mocks = [];
    var mockNodes = root.querySelectorAll('.dbo-mock-screen');
    for (var j = 0; j < mockNodes.length; j++) mocks.push(mockNodes[j]);
    refs = {
      root: root,
      orbs: root.querySelector('.dbo-orbs'),
      topbar: root.querySelector('.dbo-topbar'),
      skip: q('dboSkip'),
      close: q('dboClose'),
      intro: q('dboIntro'),
      tutorial: q('dboTutorial'),
      language: q('dboLanguage'),
      wordmark: q('dboWordmark'),
      start: q('dboStart'),
      skipInline: q('dboSkipInline'),
      cover: q('dboIntro'),
      coverWheel: q('dboCoverWheel'),
      coverOpts: coverOpts,
      coverLangTitle: q('dboCoverLangTitle'),
      tutTitle: q('dboTutTitle'),
      tutDesc: q('dboTutDesc'),
      tutCount: q('dboTutCount'),
      mocks: mocks,
      prev: q('dboPrev'),
      next: q('dboNext'),
      nextLabel: q('dboNextLabel'),
      dots: dots,
      langTitle: q('dboLangTitle'),
      wheel: q('dboWheel'),
      langWheel: q('dboWheel'),
      opts: langOpts,
      langOpts: langOpts,
      confirm: q('dboConfirm')
    };
    return refs;
  }

  function ensureDom() {
    if (refs && root && document.body && document.body.contains(root)) return refs;
    if (!document.body) return null;

    var existing = document.getElementById('dbOnboarding');
    if (existing) {
      if (existing.classList && existing.classList.contains('dbo-overlay')) {
        /* 重复加载：移除旧实例，重建一份干净 DOM */
        if (existing.parentNode) existing.parentNode.removeChild(existing);
      } else {
        /* 旧版静态 #dbOnboarding（js/onboarding.js 持有其引用）：改名让位 */
        var legacyId = 'dbOnboardingLegacy';
        var n = 2;
        while (document.getElementById(legacyId) && document.getElementById(legacyId) !== existing) {
          legacyId = 'dbOnboardingLegacy' + (n++);
        }
        existing.id = legacyId;
      }
    }

    var el = document.createElement('div');
    el.id = 'dbOnboarding';
    el.className = 'dbo-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'dboWordmark');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-stage', state.stage);
    el.setAttribute('data-mode', state.mode);
    el.hidden = true;
    el.style.zIndex = String(Z_INDEX);
    el.innerHTML = template();
    document.body.appendChild(el);

    if (!collect()) return null;
    bindEvents();
    applyStage();
    return refs;
  }

  /* ------------------------------------------------------------------ *
   * 渲染 / 文案
   * ------------------------------------------------------------------ */
  function toggleStage(el, show) {
    if (!el) return;
    if (show) el.removeAttribute('hidden');
    else el.setAttribute('hidden', '');
  }

  function titleFor(code) {
    return tFor(code, 'title');
  }

  function confirmFor(code) {
    return tFor(code, 'confirm');
  }

  function applyCopy() {
    if (!refs) return;
    var ui = currentLang();
    var sel = normLang(state.selectedLang) || ui;
    state.selectedLang = sel;
    var previewStage = state.stage === 'intro' || state.stage === 'language';
    root.setAttribute('lang', langMeta(previewStage ? sel : ui).htmlLang);

    var nodes = root.querySelectorAll('[data-dbo-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-dbo-i18n');
      if (!key) continue;
      var inPreview = (refs.language && refs.language.contains(nodes[i]))
        || (refs.intro && refs.intro.contains(nodes[i]));
      nodes[i].textContent = inPreview ? tFor(sel, key) : t(key);
    }

    var arias = root.querySelectorAll('[data-dbo-i18n-aria]');
    for (var j = 0; j < arias.length; j++) {
      var akey = arias[j].getAttribute('data-dbo-i18n-aria');
      if (!akey) continue;
      var ariaInPreview = (refs.language && refs.language.contains(arias[j]))
        || (refs.intro && refs.intro.contains(arias[j]));
      arias[j].setAttribute('aria-label', ariaInPreview ? tFor(sel, akey) : t(akey));
    }

    if (refs.coverLangTitle) {
      refs.coverLangTitle.textContent = titleFor(sel);
      refs.coverLangTitle.setAttribute('lang', langMeta(sel).htmlLang);
    }
    if (refs.langTitle) {
      refs.langTitle.textContent = titleFor(sel);
      refs.langTitle.setAttribute('lang', langMeta(sel).htmlLang);
    }
    if (refs.confirm) {
      var confirmText = confirmFor(sel);
      refs.confirm.textContent = confirmText;
      refs.confirm.setAttribute('aria-label', confirmText);
      refs.confirm.setAttribute('lang', langMeta(sel).htmlLang);
    }

    applyTutorialStep();
  }

  function applyTutorialStep() {
    if (!refs) return;
    var i = state.step;
    if (i < 0) i = 0;
    if (i > STEPS - 1) i = STEPS - 1;

    if (refs.tutTitle) refs.tutTitle.textContent = t('tutStep' + (i + 1) + 'Title');
    if (refs.tutDesc) refs.tutDesc.textContent = t('tutStep' + (i + 1) + 'Desc');
    if (refs.tutCount) refs.tutCount.textContent = t('tutCount', { current: i + 1, total: STEPS });

    for (var m = 0; m < refs.mocks.length; m++) {
      toggleStage(refs.mocks[m], m === i);
    }

    if (refs.prev) {
      if (i === 0) refs.prev.setAttribute('disabled', '');
      else refs.prev.removeAttribute('disabled');
      refs.prev.setAttribute('aria-disabled', i === 0 ? 'true' : 'false');
    }

    if (refs.next) {
      var isLast = i === STEPS - 1;
      var label;
      if (isLast) label = state.mode === 'onboarding' ? t('nextLastOnboarding') : t('nextLastReplay');
      else label = t('next');
      if (refs.nextLabel) refs.nextLabel.textContent = label;
      refs.next.setAttribute('aria-label', label);
    }

    for (var d = 0; d < refs.dots.length; d++) {
      var dot = refs.dots[d];
      var active = d === i;
      dot.classList.toggle('is-active', active);
      if (active) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
      dot.setAttribute('aria-label', t('dotsAria', { n: d + 1, label: t('dot' + (d + 1)) }));
    }
  }

  function updateWheel(instant) {
    if (!refs || !refs.wheel) return;
    var sel = LANGS.indexOf(state.selectedLang);
    if (sel < 0) { sel = 0; state.selectedLang = 'zh'; }
    var wheels = [refs.coverWheel, refs.langWheel];
    for (var w = 0; w < wheels.length; w++) {
      var wheel = wheels[w];
      if (!wheel) continue;
      if (instant && wheel === refs.wheel) {
        wheel.classList.add('is-instant');
        void wheel.offsetWidth;
        if (wheel.__dboInstant) clearTimeout(wheel.__dboInstant);
        wheel.__dboInstant = setTimeout(function (target) {
          return function () {
            if (target) target.classList.remove('is-instant');
          };
        }(wheel), 60);
      }
      var list = wheel.querySelectorAll('.dbo-lang-option');
      for (var k = 0; k < list.length; k++) {
        var opt = list[k];
        var code = normLang(opt.getAttribute('data-lang'));
        var idx = LANGS.indexOf(code);
        if (idx < 0) continue;
        var d = idx - sel;
        if (d > 1) d -= LANGS.length;
        if (d < -1) d += LANGS.length;
        opt.setAttribute('data-delta', String(d));
        opt.classList.toggle('is-selected', d === 0);
        opt.setAttribute('aria-selected', d === 0 ? 'true' : 'false');
        opt.tabIndex = d === 0 ? 0 : -1;
      }
      var active = wheel.querySelector('.dbo-lang-option[data-lang="' + state.selectedLang + '"]');
      if (active && active.id) wheel.setAttribute('aria-activedescendant', active.id);
    }
  }

  function applyStage() {
    if (!refs) return;
    var stage = state.stage;
    var mode = state.mode;

    toggleStage(refs.intro, stage === 'intro');
    toggleStage(refs.tutorial, stage === 'tutorial');
    toggleStage(refs.language, stage === 'language');

    root.setAttribute('data-stage', stage);
    root.setAttribute('data-mode', mode);
    root.setAttribute('aria-labelledby',
      stage === 'intro' ? 'dboWordmark' : (stage === 'tutorial' ? 'dboTutTitle' : 'dboLangTitle'));

    /* 开场把语言滚轮嵌在封面里；抽屉切换语言仍使用独立 language 舞台 */
    refs.wheel = stage === 'intro' ? refs.coverWheel : refs.langWheel;
    refs.opts = stage === 'intro' ? refs.coverOpts : refs.langOpts;

    if (refs.skip) {
      if (stage === 'language' || stage === 'intro') refs.skip.setAttribute('hidden', '');
      else refs.skip.removeAttribute('hidden');
    }
    if (refs.close) {
      if (mode === 'replay' || mode === 'language') refs.close.removeAttribute('hidden');
      else refs.close.setAttribute('hidden', '');
    }

    applyCopy();
    updateWheel(true);

    if (stage !== 'language') cancelDrag();
  }

  function focusSelected() {
    if (!refs || (state.stage !== 'language' && state.stage !== 'intro')) return;
    focusEl(refs.opts[state.selectedLang] || refs.wheel);
  }

  function focusStage() {
    if (!refs) return;
    if (state.stage === 'intro') focusEl(refs.start);
    else if (state.stage === 'tutorial') focusEl(refs.next);
    else focusSelected();
  }

  function enterIntroFx() {
    melodyPlayed = false;
    if (!vibrate([30])) pulse(refs && refs.wordmark, 'is-boing');
    tryIntroMelody();
  }

  function showStage(stage) {
    state.stage = stage;
    applyStage();
    if (state.open) {
      focusStage();
      if (stage === 'intro') enterIntroFx();
    }
  }

  function setStep(n) {
    n = Number(n);
    if (isNaN(n)) return;
    n = Math.max(0, Math.min(STEPS - 1, Math.floor(n)));
    if (state.step === n) {
      applyTutorialStep();
      return;
    }
    state.step = n;
    applyTutorialStep();
  }

  function selectBy(delta) {
    var idx = LANGS.indexOf(state.selectedLang);
    if (idx < 0) idx = 0;
    var next = mod(idx + Number(delta || 0), LANGS.length);
    setSelectedLang(LANGS[next]);
    focusSelected();
  }

  function setSelectedLang(code, options) {
    code = normLang(code);
    if (!code || !refs) return;
    if (state.selectedLang === code) {
      applyCopy();
      return;
    }
    state.selectedLang = code;
    updateWheel(false);
    applyCopy();
    if (!options || !options.silent) {
      if (!vibrate(20)) pulse(refs.opts[code], 'is-ticking');
      playTick();
    }
  }

  /* ------------------------------------------------------------------ *
   * 打开 / 关闭 / 确认 / 跳过
   * ------------------------------------------------------------------ */
  function isOnboardingMode(mode) {
    return mode === 'onboarding';
  }

  function normalizeMode(mode) {
    if (mode === 'onboarding' || mode === 'replay' || mode === 'language') return mode;
    return '';
  }

  function hideLegacy(flag) {
    try {
      var lo = document.getElementById('langOverlay');
      if (lo) {
        lo.classList.toggle('dbo-suppressed', !!flag);
        if (flag) lo.classList.add('hidden');
      }
      var ids = ['dbuiPicker', 'dbuiCoach'];
      for (var i = 0; i < ids.length; i++) {
        var el = document.getElementById(ids[i]);
        if (el) el.classList.toggle('dbo-suppressed', !!flag);
      }
    } catch (e) {}
  }

  function finishClose() {
    state.open = false;
    if (refs && refs.root) {
      refs.root.hidden = true;
      refs.root.setAttribute('aria-hidden', 'true');
      refs.root.classList.remove('is-open');
      refs.root.removeAttribute('data-stage');
      refs.root.removeAttribute('data-mode');
    }
    cancelDrag();
    wheelAccum = 0;
    wheelStepAt = 0;
    suppressClickUntil = 0;
    drag = null;
    try { document.documentElement.classList.remove('dbo-open'); } catch (e) {}
    try { document.documentElement.classList.remove('hm-first-run'); } catch (e) {}
    hideLegacy(false);
    focusReturn();
  }

  /* 结束首次引导：保存当前高亮语言、标记已引导、进入主页 */
  function finishOnboarding() {
    var selected = normLang(state.selectedLang) || currentLang() || 'zh';
    state.applying = true;
    applyLanguage(selected);
    state.applying = false;
    state.selectedLang = selected;
    try { window.localStorage.setItem(ONBOARD_KEY, '1'); } catch (e) {}
    state.firstRun = false;
    try { document.documentElement.classList.remove('hm-first-run'); } catch (e) {}
    try {
      var lo = document.getElementById('langOverlay');
      if (lo) lo.classList.add('hidden');
    } catch (e) {}
    finishClose();
    emit('duobang:onboarded', { lang: selected });
  }

  function focusReturn() {
    var target = null;
    try {
      var menuBtn = document.getElementById('dbuiMenuBtn');
      if (menuBtn && isVisible(menuBtn)) target = menuBtn;
    } catch (e) {}
    if (!target && state.lastFocus) {
      var lf = state.lastFocus;
      if (lf !== document.body && document.documentElement.contains(lf) && isVisible(lf) && typeof lf.focus === 'function') {
        target = lf;
      }
    }
    if (target) focusEl(target);
  }

  function open(options) {
    var o = {};
    if (typeof options === 'string') o.mode = options;
    else if (options && typeof options === 'object') o = options;
    if (typeof o.muted === 'boolean') state.muted = o.muted;

    var mode = normalizeMode(o.mode);
    if (!mode) mode = isOnboarded() ? 'replay' : 'onboarding';

    if (!ensureDom()) return API;

    state.firstRun = isFirstRun();

    if (state.open) {
      /* 已打开：不重复创建 DOM；同模式只刷新文案，不同模式切换舞台 */
      if (mode === state.mode) {
        applyStage();
        return API;
      }
      state.mode = mode;
      state.selectedLang = currentLang();
      hideLegacy(true);
      if (isOnboardingMode(mode) && !isOnboarded()) {
        try { document.documentElement.classList.add('hm-first-run'); } catch (e) {}
      }
      if (mode === 'onboarding') {
        state.step = 0;
        showStage('intro');
      } else if (mode === 'replay') {
        state.step = 0;
        showStage('tutorial');
      } else {
        state.step = 0;
        showStage('language');
      }
      return API;
    }

    state.lastFocus = document.activeElement;
    state.mode = mode;
    state.selectedLang = currentLang();
    wheelAccum = 0;
    wheelStepAt = 0;
    suppressClickUntil = 0;
    cancelDrag();
    hideLegacy(true);

    root.hidden = false;
    root.removeAttribute('aria-hidden');
    root.classList.add('is-open');
    root.style.zIndex = String(Z_INDEX);
    try { document.documentElement.classList.add('dbo-open'); } catch (e) {}
    if (isOnboardingMode(mode) && !isOnboarded()) {
      try { document.documentElement.classList.add('hm-first-run'); } catch (e) {}
    }

    state.open = true;

    if (mode === 'onboarding') {
      state.step = 0;
      showStage('intro');
    } else if (mode === 'replay') {
      state.step = 0;
      showStage('tutorial');
    } else {
      state.step = 0;
      showStage('language');
    }
    return API;
  }

  function openLanguage() {
    return open({ mode: 'language' });
  }

  function close() {
    if (!state.open) return API;
    finishClose();
    return API;
  }

  function skip() {
    if (!state.open) return API;
    if (isOnboardingMode(state.mode)) {
      finishOnboarding();
      return API;
    }
    close();
    return API;
  }

  function applyLanguage(code, callback) {
    code = normLang(code) || currentLang() || 'zh';
    var emitted = false;
    function mark() { emitted = true; }
    try {
      window.addEventListener('duobang:lang-changed', mark);
      document.addEventListener('duobang:lang-changed', mark);
    } catch (e) {}

    var applied = false;
    try {
      var api = i18nApi();
      if (api && typeof api.set === 'function') {
        api.set(code);
        applied = true;
      } else if (typeof window.setLanguage === 'function') {
        window.setLanguage(code);
        applied = true;
      }
    } catch (e) {
      applied = false;
    }

    try { window.removeEventListener('duobang:lang-changed', mark); } catch (e) {}
    try { document.removeEventListener('duobang:lang-changed', mark); } catch (e) {}

    /* 无论走哪条路径，保证本地存储与文档语言同步 */
    try { window.localStorage.setItem(LANG_KEY, code); } catch (e) {}
    try {
      var htmlLang = langMeta(code).htmlLang;
      document.documentElement.setAttribute('lang', htmlLang);
      if (document.body) document.body.setAttribute('lang', htmlLang);
    } catch (e) {}

    if (!emitted) {
      emit('duobang:lang-changed', { lang: code });
      try { if (typeof callback === 'function') callback(true); } catch (e) {}
    } else if (typeof callback === 'function') {
      try { callback(applied); } catch (e) {}
    }
  }

  function confirm() {
    if (!state.open) return API;
    var selected = normLang(state.selectedLang) || currentLang() || 'zh';
    var mode = state.mode;
    if (isOnboardingMode(mode)) {
      finishOnboarding();
      return API;
    }

    state.applying = true;
    applyLanguage(selected);
    state.applying = false;
    state.selectedLang = selected;

    finishClose();
    return API;
  }

  function getState() {
    return {
      open: !!state.open,
      stage: state.stage,
      selectedLang: state.selectedLang,
      firstRun: isFirstRun()
    };
  }

  /* ------------------------------------------------------------------ *
   * 事件
   * ------------------------------------------------------------------ */
  function wheelStepPx() {
    try {
      var cs = window.getComputedStyle(refs.wheel);
      var n = parseFloat(cs.getPropertyValue('--dbo-step'));
      if (n > 16 && n < 200) return n;
    } catch (e) {}
    return 64;
  }

  function cancelDrag() {
    drag = null;
    if (refs && refs.wheel) {
      refs.wheel.classList.remove('is-dragging');
      refs.wheel.style.removeProperty('--dbo-drag');
    }
  }

  function dragStart(clientY, id) {
    if (!state.open || (state.stage !== 'language' && state.stage !== 'intro') || drag) return;
    var idx = LANGS.indexOf(state.selectedLang);
    drag = { id: id, startY: clientY, startSel: idx < 0 ? 0 : idx, moved: false };
  }

  function dragMove(clientY, id) {
    if (!drag || drag.id !== id) return;
    var dy = clientY - drag.startY;
    if (!drag.moved) {
      if (Math.abs(dy) < 8) return;
      drag.moved = true;
      suppressClickUntil = Date.now() + 500;
      refs.wheel.classList.add('is-dragging');
    }
    var stepPx = wheelStepPx();
    var max = stepPx * 1.6;
    var v = Math.max(-max, Math.min(max, dy));
    refs.wheel.style.setProperty('--dbo-drag', v + 'px');
  }

  function dragEnd(clientY, id, cancelled) {
    if (!drag || drag.id !== id) return;
    var d = drag;
    drag = null;
    var moved = d.moved;
    if (refs && refs.wheel) {
      refs.wheel.classList.remove('is-dragging');
      refs.wheel.style.removeProperty('--dbo-drag');
    }
    if (!moved) return;
    suppressClickUntil = Date.now() + 500;
    if (cancelled) return;
    var stepPx = wheelStepPx();
    var steps = Math.round(-(clientY - d.startY) / stepPx);
    if (!steps) return;
    steps = Math.max(-2, Math.min(2, steps));
    var idx = mod(d.startSel + steps, LANGS.length);
    setSelectedLang(LANGS[idx]);
  }

  function isWheelTarget(target) {
    if (!refs || !refs.root || !target) return false;
    return closestEl(target, '.dbo-wheel') !== null;
  }

  function onPointerDown(e) {
    try {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!isWheelTarget(e.target)) return;
      dragStart(e.clientY, e.pointerId);
    } catch (err) {}
  }
  function onPointerMove(e) {
    if (!drag || drag.id !== e.pointerId) return;
    dragMove(e.clientY, e.pointerId);
  }
  function onPointerUp(e) {
    if (!drag || drag.id !== e.pointerId) return;
    dragEnd(e.clientY, e.pointerId, false);
  }
  function onPointerCancel(e) {
    if (!drag || drag.id !== e.pointerId) return;
    dragEnd(drag.startY, e.pointerId, true);
  }

  /* 不支持 Pointer Events 的旧浏览器回退：鼠标 + 触摸 */
  function touchY(e) {
    var t = e.changedTouches && e.changedTouches[0];
    return t ? t.clientY : null;
  }
  function touchId(e) {
    var t = e.changedTouches && e.changedTouches[0];
    return t ? 't' + t.identifier : null;
  }
  function onMouseDown(e) {
    if (e.button !== 0) return;
    if (!isWheelTarget(e.target)) return;
    dragStart(e.clientY, 'mouse');
  }
  function onMouseMove(e) {
    if (drag && drag.id === 'mouse') dragMove(e.clientY, 'mouse');
  }
  function onMouseUp(e) {
    if (drag && drag.id === 'mouse') dragEnd(e.clientY, 'mouse', false);
  }
  function onTouchStart(e) {
    if (!isWheelTarget(e.target)) return;
    var y = touchY(e);
    var id = touchId(e);
    if (y == null || id == null) return;
    dragStart(y, id);
  }
  function onTouchMove(e) {
    if (!drag || String(drag.id).indexOf('t') !== 0) return;
    var y = touchY(e);
    if (y == null) return;
    if (drag.moved && e.cancelable) e.preventDefault();
    dragMove(y, drag.id);
  }
  function onTouchEnd(e) {
    if (!drag || String(drag.id).indexOf('t') !== 0) return;
    var y = touchY(e);
    dragEnd(y == null ? drag.startY : y, drag.id, false);
  }
  function onTouchCancel() {
    if (!drag || String(drag.id).indexOf('t') !== 0) return;
    dragEnd(drag.startY, drag.id, true);
  }

  function onWheel(e) {
    if (!state.open || (state.stage !== 'language' && state.stage !== 'intro')) return;
    e.preventDefault();
    var d = e.deltaY;
    if (!d) {
      if (e.deltaX) d = e.deltaX;
      else return;
    }
    if (e.deltaMode === 1) d *= 16;
    else if (e.deltaMode === 2) d *= 100;

    var now = Date.now();
    if (now - wheelStepAt > 240) wheelAccum = 0;
    wheelAccum += d;
    if (Math.abs(wheelAccum) < 24) return;
    if (now - wheelStepAt < 90) {
      wheelAccum = wheelAccum > 0 ? 24 : -24;
      return;
    }
    var dir = wheelAccum > 0 ? 1 : -1;
    wheelAccum = 0;
    wheelStepAt = now;
    selectBy(dir);
  }

  function onClick(e) {
    if (!state.open || !refs) return;
    var target = e.target;
    if (!target) return;

    var opt = closestEl(target, '.dbo-lang-option');
    if (opt) {
      if (Date.now() < suppressClickUntil) return;
      var code = normLang(opt.getAttribute('data-lang'));
      if (code) setSelectedLang(code);
      return;
    }

    if (closestEl(target, '#dboSkip') || closestEl(target, '#dboSkipInline')) { skip(); return; }
    if (closestEl(target, '#dboClose')) { close(); return; }
    if (closestEl(target, '#dboStart')) {
      if (state.stage === 'intro') {
        var chosen = normLang(state.selectedLang) || currentLang() || 'zh';
        state.applying = true;
        applyLanguage(chosen);
        state.applying = false;
        state.selectedLang = chosen;
        state.step = 0;
        showStage('tutorial');
      }
      return;
    }
    if (closestEl(target, '#dboNext')) { goNext(); return; }
    if (closestEl(target, '#dboPrev')) { goPrev(); return; }
    if (closestEl(target, '#dboConfirm')) { confirm(); return; }

    var dot = closestEl(target, '.dbo-dot');
    if (dot) {
      var s = parseInt(dot.getAttribute('data-step'), 10);
      if (!isNaN(s)) setStep(s);
      return;
    }
  }

  function goNext() {
    if (!state.open || state.stage !== 'tutorial') return;
    if (state.step < STEPS - 1) {
      setStep(state.step + 1);
      return;
    }
    if (isOnboardingMode(state.mode)) finishOnboarding();
    else close();
  }

  function goPrev() {
    if (!state.open || state.stage !== 'tutorial') return;
    if (state.step > 0) setStep(state.step - 1);
  }

  function getFocusable() {
    if (!refs || !refs.root) return [];
    var all = refs.root.querySelectorAll('button, [href], input, select, textarea, [tabindex]');
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.disabled) continue;
      if (el.getAttribute('tabindex') === '-1') continue;
      if (el.tabIndex < 0) continue;
      if (!el.getClientRects || el.getClientRects().length === 0) continue;
      var hiddenAncestor = false;
      var p = el;
      while (p && p !== refs.root) {
        if (p.hasAttribute && p.hasAttribute('hidden')) { hiddenAncestor = true; break; }
        p = p.parentNode;
      }
      if (hiddenAncestor) continue;
      out.push(el);
    }
    return out;
  }

  function trapTab(e) {
    var list = getFocusable();
    if (!list.length) {
      e.preventDefault();
      return;
    }
    var first = list[0];
    var last = list[list.length - 1];
    var active = document.activeElement;
    var idx = list.indexOf(active);
    if (e.shiftKey) {
      if (idx <= 0) {
        e.preventDefault();
        focusEl(last);
      }
    } else {
      if (idx === -1 || idx === list.length - 1) {
        e.preventDefault();
        focusEl(first);
      }
    }
  }

  function onKeyDown(e) {
    if (!state.open || !refs) return;
    var key = e.key || '';
    if (key === 'Escape' || key === 'Esc') {
      e.preventDefault();
      if (state.mode !== 'onboarding') close();
      return;
    }
    if (key === 'Tab') {
      trapTab(e);
      return;
    }
    if (state.stage === 'language' || state.stage === 'intro') {
      var ae = document.activeElement;
      if (refs.confirm && ae === refs.confirm) return;
      if (key === 'ArrowDown' || key === 'ArrowRight') {
        e.preventDefault();
        selectBy(1);
      } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
        e.preventDefault();
        selectBy(-1);
      } else if (key === 'Home') {
        e.preventDefault();
        setSelectedLang(LANGS[0]);
        focusSelected();
      } else if (key === 'End') {
        e.preventDefault();
        setSelectedLang(LANGS[LANGS.length - 1]);
        focusSelected();
      }
    }
  }

  function onLangChanged(e) {
    var code = '';
    try {
      var d = e && e.detail;
      code = normLang(d && (d.lang || d.language || d.code));
    } catch (err) {}
    if (!code) code = currentLang();
    if (state.applying) {
      state.selectedLang = code;
      return;
    }
    state.selectedLang = code;
    if (state.open && refs) {
      updateWheel(false);
      applyCopy();
    }
  }

  function onFocusIn(e) {
    if (!state.open || !refs || !refs.root) return;
    var target = e.target;
    if (target && refs.root.contains(target)) return;
    setTimeout(function () {
      if (state.open) focusStage();
    }, 0);
  }

  function bindEvents() {
    root.addEventListener('click', onClick, false);
    root.addEventListener('wheel', onWheel, { passive: false });

    if (window.PointerEvent) {
      root.addEventListener('pointerdown', onPointerDown, false);
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerup', onPointerUp, false);
      window.addEventListener('pointercancel', onPointerCancel, false);
    } else {
      root.addEventListener('mousedown', onMouseDown, false);
      window.addEventListener('mousemove', onMouseMove, true);
      window.addEventListener('mouseup', onMouseUp, true);
      root.addEventListener('touchstart', onTouchStart, false);
      window.addEventListener('touchmove', onTouchMove, false);
      window.addEventListener('touchend', onTouchEnd, false);
      window.addEventListener('touchcancel', onTouchCancel, false);
    }

    window.addEventListener('keydown', onKeyDown, false);
    window.addEventListener('pointerdown', onGesture, true);
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, true);
    document.addEventListener('focusin', onFocusIn, false);
  }

  /* ------------------------------------------------------------------ *
   * 启动
   * ------------------------------------------------------------------ */
  function boot() {
    if (booted) return;
    booted = true;
    if (!ensureDom()) return;
    if (!state.open && isFirstRun()) {
      try { document.documentElement.classList.add('hm-first-run'); } catch (e) {}
      try {
        open({ mode: 'onboarding' });
      } catch (e) {
        /* 极端情况下保证首页可见，避免永远停在橙屏 */
        try { document.documentElement.classList.remove('hm-first-run'); } catch (e2) {}
      }
    }
  }

  var API = {
    version: VERSION,
    isFirstRun: isFirstRun,
    open: open,
    openLanguage: openLanguage,
    close: close,
    confirm: confirm,
    skip: skip,
    getState: getState
  };

  try { window.DuoBangOnboarding = API; } catch (e) {}

  /* 语言切换：界面语言变化时同步刷新引导文案（阶段/选项不变） */
  window.addEventListener('duobang:lang-changed', onLangChanged, false);
  document.addEventListener('duobang:lang-changed', onLangChanged, false);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
