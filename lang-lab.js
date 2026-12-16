/* ============================================================
   DuoBang 多帮 · 语言角 LANG LAB
   源: index.html 第 30959-31967 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ============================================================
   DuoBang 语言角 · Language Lab
   独立脚本：只读取 / 写入自己的 DOM 与 localStorage，
   不修改主站任何模块、变量或事件。
   ============================================================ */
(function () {
  'use strict';

  if (window.DuoBangLanguageLab && window.DuoBangLanguageLab.mounted) { return; }

  var root = document.getElementById('dbLangLab');
  if (!root) { return; }

  /* ---------- 常量 ---------- */
  var TOTAL_XP_KEY = 'duobang_lang_total_xp';
  var BEST_KEY = 'duobang_lang_best_v1';
  var SOUND_KEY = 'duobang_lang_sound_v1';
  var TOTAL_HEARTS = 3;
  var XP_PER_MATCH = 10;
  var XP_LEVEL_BONUS = 20;

  /* ---------- 题库（全局暴露，便于扩展） ----------
     每种语言 5 个基础词：苹果、水、猫、狗、你好。
     中文模式的 word 使用拼音，meaning 使用汉字。 */
  var vocabData = {
    zh: [
      { word: 'Píngguǒ', meaning: '苹果', icon: '🍎' },
      { word: 'Shuǐ', meaning: '水', icon: '💧' },
      { word: 'Māo', meaning: '猫', icon: '🐱' },
      { word: 'Gǒu', meaning: '狗', icon: '🐶' },
      { word: 'Nǐ hǎo', meaning: '你好', icon: '👋' }
    ],
    en: [
      { word: 'Apple', meaning: '苹果', icon: '🍎' },
      { word: 'Water', meaning: '水', icon: '💧' },
      { word: 'Cat', meaning: '猫', icon: '🐱' },
      { word: 'Dog', meaning: '狗', icon: '🐶' },
      { word: 'Hello', meaning: '你好', icon: '👋' }
    ],
    ms: [
      { word: 'Epal', meaning: '苹果', icon: '🍎' },
      { word: 'Air', meaning: '水', icon: '💧' },
      { word: 'Kucing', meaning: '猫', icon: '🐱' },
      { word: 'Anjing', meaning: '狗', icon: '🐶' },
      { word: 'Helo', meaning: '你好', icon: '👋' }
    ],
    ta: [
      { word: 'ஆப்பிள்', meaning: '苹果', icon: '🍎' },
      { word: 'தண்ணீர்', meaning: '水', icon: '💧' },
      { word: 'பூனை', meaning: '猫', icon: '🐱' },
      { word: 'நாய்', meaning: '狗', icon: '🐶' },
      { word: 'வணக்கம்', meaning: '你好', icon: '👋' }
    ],
    pt: [
      { word: 'Maçã', meaning: '苹果', icon: '🍎' },
      { word: 'Água', meaning: '水', icon: '💧' },
      { word: 'Gato', meaning: '猫', icon: '🐱' },
      { word: 'Cão', meaning: '狗', icon: '🐶' },
      { word: 'Olá', meaning: '你好', icon: '👋' }
    ],
    es: [
      { word: 'Manzana', meaning: '苹果', icon: '🍎' },
      { word: 'Agua', meaning: '水', icon: '💧' },
      { word: 'Gato', meaning: '猫', icon: '🐱' },
      { word: 'Perro', meaning: '狗', icon: '🐶' },
      { word: 'Hola', meaning: '你好', icon: '👋' }
    ]
  };
  window.vocabData = vocabData;

  var LANGS = [
    { id: 'zh', name: '中文', native: 'Pinyin 拼音', flag: '🇨🇳', color: '#ff4b4b', soft: '#ffeded', deep: '#c62828', shadow: '#d93a3a' },
    { id: 'en', name: '英文', native: 'English', flag: '🇬🇧', color: '#1cb0f6', soft: '#e8f7ff', deep: '#0b7fb3', shadow: '#0e8ed1' },
    { id: 'ms', name: '马来文', native: 'Bahasa Melayu', flag: '🇲🇾', color: '#00b894', soft: '#e4fff8', deep: '#008060', shadow: '#009a7b' },
    { id: 'ta', name: '泰米尔文', native: 'தமிழ்', flag: '🇮🇳', color: '#a560e8', soft: '#f6edff', deep: '#7b3bc4', shadow: '#8a4bd0' },
    { id: 'pt', name: '葡萄牙语', native: 'Português', flag: '🇵🇹', color: '#2fbf71', soft: '#e9fff2', deep: '#1e8a50', shadow: '#24a15f' },
    { id: 'es', name: '西班牙语', native: 'Español', flag: '🇪🇸', color: '#ff9600', soft: '#fff3e0', deep: '#c76f00', shadow: '#d97e00' }
  ];

  var LANG_MAP = {};
  for (var li = 0; li < LANGS.length; li++) { LANG_MAP[LANGS[li].id] = LANGS[li]; }

  var CONFETTI_COLORS = ['#58cc02', '#1cb0f6', '#ffc800', '#ff4b4b', '#a560e8', '#ff9600'];

  /* ---------- 元素缓存 ---------- */
  function byId(id) { return document.getElementById(id); }

  var el = {
    shell: byId('dblShell'),
    back: byId('dblBack'),
    hearts: byId('dblHearts'),
    xp: byId('dblXp'),
    sound: byId('dblSound'),
    picker: byId('dblPicker'),
    game: byId('dblGame'),
    langGrid: byId('dblLangGrid'),
    pickerXp: byId('dblPickerXp'),
    levelFlag: byId('dblLevelFlag'),
    levelName: byId('dblLevelName'),
    levelSub: byId('dblLevelSub'),
    levelCount: byId('dblLevelCount'),
    progress: byId('dblProgress'),
    progressBar: byId('dblProgressBar'),
    tip: byId('dblTip'),
    board: byId('dblBoard'),
    leftFlag: byId('dblLeftFlag'),
    leftLabel: byId('dblLeftLabel'),
    rightLabel: byId('dblRightLabel'),
    leftCards: byId('dblLeftCards'),
    rightCards: byId('dblRightCards'),
    feedback: byId('dblFeedback'),
    flash: byId('dblFlash'),
    modal: byId('dblModal'),
    modalMedal: byId('dblModalMedal'),
    modalKicker: byId('dblModalKicker'),
    modalTitle: byId('dblModalTitle'),
    modalDesc: byId('dblModalDesc'),
    modalStats: byId('dblModalStats'),
    modalWords: byId('dblModalWords'),
    modalPrimary: byId('dblModalPrimary'),
    modalSecondary: byId('dblModalSecondary'),
    modalAlt: byId('dblModalAlt'),
    confetti: byId('dblConfetti')
  };

  if (!el.shell || !el.picker || !el.game || !el.leftCards || !el.rightCards || !el.modal) {
    return;
  }

  /* ---------- 本地存储 ---------- */
  function loadTotalXp() {
    try {
      var n = parseInt(localStorage.getItem(TOTAL_XP_KEY) || '0', 10);
      return isNaN(n) || n < 0 ? 0 : n;
    } catch (e) { return 0; }
  }

  function loadBest() {
    try {
      var raw = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
      var clean = {};
      if (raw && typeof raw === 'object') {
        for (var key in raw) {
          if (Object.prototype.hasOwnProperty.call(raw, key)) {
            var n = Number(raw[key]);
            if (isFinite(n) && n > 0) { clean[key] = Math.floor(n); }
          }
        }
      }
      return clean;
    } catch (e) { return {}; }
  }

  function saveBest() {
    try { localStorage.setItem(BEST_KEY, JSON.stringify(state.best)); } catch (e) { /* 忽略 */ }
  }

  function loadSound() {
    try {
      var v = localStorage.getItem(SOUND_KEY);
      return v === null ? true : v === '1';
    } catch (e) { return true; }
  }

  function saveSound() {
    try { localStorage.setItem(SOUND_KEY, state.sound ? '1' : '0'); } catch (e) { /* 忽略 */ }
  }

  /* ---------- 状态 ---------- */
  var state = {
    lang: null,
    level: 1,
    hearts: TOTAL_HEARTS,
    matched: 0,
    round: [],
    selectedId: null,
    levelXp: 0,
    totalXp: loadTotalXp(),
    best: loadBest(),
    sound: loadSound(),
    locked: false,
    modalOpen: false,
    modalMode: null
  };

  var audioCtx = null;

  /* ---------- 小工具 ---------- */
  function repeat(str, n) {
    var out = '';
    for (var i = 0; i < n; i++) { out += str; }
    return out;
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function setFeedback(text, tone) {
    el.feedback.textContent = text || '';
    el.feedback.className = 'dbl-feedback' + (tone ? ' is-' + tone : '');
  }

  function showView(name) {
    var picker = name === 'picker';
    el.picker.classList.toggle('is-active', picker);
    el.game.classList.toggle('is-active', !picker);
    if (picker) { el.picker.scrollTop = 0; }
    else { el.game.scrollTop = 0; }
  }

  function findLang(id) { return LANG_MAP[id] || null; }

  /* ---------- 音效（Web Audio 实时合成，无外部资源） ---------- */
  function ensureAudio() {
    if (!state.sound) { return null; }
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { return null; }
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended' && audioCtx.resume) {
        audioCtx.resume();
      }
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  function beep(freq, delay, duration, level, type, endFreq) {
    var ctx = ensureAudio();
    if (!ctx) { return; }
    try {
      var t0 = ctx.currentTime + delay;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(level, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.03);
    } catch (e) { /* 静默失败，不影响游戏 */ }
  }

  function playTap() {
    if (!state.sound) { return; }
    beep(660, 0, 0.06, 0.035, 'sine');
  }

  function playDing() {
    if (!state.sound) { return; }
    beep(880, 0, 0.18, 0.16, 'sine');
    beep(1318.51, 0.06, 0.22, 0.12, 'sine');
    beep(1760, 0.12, 0.18, 0.05, 'triangle');
  }

  function playBuzz() {
    if (!state.sound) { return; }
    beep(170, 0, 0.16, 0.12, 'sawtooth', 92);
    beep(150, 0.09, 0.18, 0.10, 'square', 80);
  }

  function syncSound() {
    el.sound.textContent = state.sound ? '🔊' : '🔇';
    el.sound.setAttribute('aria-label', state.sound ? '关闭音效' : '开启音效');
    el.sound.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
  }

  /* ---------- 经验 ---------- */
  function currentUser() {
    try {
      if (window.DuoBangAuth && typeof window.DuoBangAuth.getCurrentUser === 'function') {
        var name = window.DuoBangAuth.getCurrentUser();
        if (name) { return String(name); }
      }
    } catch (e) { /* 账户模块未加载时忽略 */ }
    try { return localStorage.getItem('duobang_current_user') || ''; } catch (e) { return ''; }
  }

  function creditAccount(amount) {
    var user = currentUser();
    if (!user || !amount) { return; }
    var key = 'duobang_xp_' + user;
    var current = 0;
    try { current = parseInt(localStorage.getItem(key) || '0', 10) || 0; } catch (e) { current = 0; }
    var next = current + amount;
    try { localStorage.setItem(key, String(next)); } catch (e) { /* 忽略 */ }
    try {
      window.dispatchEvent(new CustomEvent('duobang:language-xp', {
        detail: { user: user, amount: amount, total: next, module: 'language-lab' }
      }));
    } catch (e) { /* 忽略 */ }
  }

  function updateHud() {
    var hearts = Math.max(0, Math.min(TOTAL_HEARTS, state.hearts));
    el.hearts.textContent = repeat('❤️', hearts) + repeat('🤍', TOTAL_HEARTS - hearts);
    el.hearts.setAttribute('aria-label', '剩余生命 ' + hearts + ' 颗，共 ' + TOTAL_HEARTS + ' 颗');
    el.xp.textContent = '⚡ ' + state.totalXp + ' XP';
    el.xp.setAttribute('aria-label', '语言角累计经验 ' + state.totalXp);
    el.pickerXp.textContent = '⚡ 累计 ' + state.totalXp + ' XP';
  }

  function addXp(amount) {
    if (!amount) { return; }
    state.totalXp = Math.max(0, state.totalXp + amount);
    try { localStorage.setItem(TOTAL_XP_KEY, String(state.totalXp)); } catch (e) { /* 忽略 */ }
    creditAccount(amount);
    updateHud();
  }

  function updateProgress() {
    var total = state.round.length || 5;
    var pct = total ? Math.round((state.matched * 100) / total) : 0;
    el.progressBar.style.width = pct + '%';
    el.progress.setAttribute('aria-valuenow', String(pct));
    el.levelCount.textContent = state.matched + ' / ' + total + ' 配对';
  }

  function floatXp(clientX, clientY, text) {
    var rect = el.shell.getBoundingClientRect();
    var node = document.createElement('span');
    node.className = 'dbl-float';
    node.textContent = text;
    node.style.left = (clientX - rect.left) + 'px';
    node.style.top = (clientY - rect.top) + 'px';
    el.shell.appendChild(node);
    setTimeout(function () {
      if (node.parentNode) { node.parentNode.removeChild(node); }
    }, 1000);
  }

  function flashRed() {
    el.flash.classList.remove('is-on');
    void el.flash.offsetWidth;
    el.flash.classList.add('is-on');
    setTimeout(function () { el.flash.classList.remove('is-on'); }, 500);
  }

  /* ---------- 语言选择界面 ---------- */
  function renderPicker() {
    el.langGrid.innerHTML = '';
    for (var i = 0; i < LANGS.length; i++) {
      (function (lang) {
        var cell = document.createElement('div');
        cell.className = 'dbl-lang-cell';
        cell.setAttribute('data-lang', lang.id);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dbl-lang';
        btn.setAttribute('data-lang', lang.id);
        btn.style.setProperty('--dbl-lang', lang.color);
        btn.style.setProperty('--dbl-lang-soft', lang.soft);
        btn.style.setProperty('--dbl-lang-deep', lang.deep);
        btn.style.setProperty('--dbl-lang-shadow', lang.shadow);
        btn.setAttribute('aria-label', '开始学习' + lang.name + '（' + lang.native + '）');

        var flag = document.createElement('span');
        flag.className = 'dbl-lang-flag';
        flag.setAttribute('aria-hidden', 'true');
        flag.textContent = lang.flag;

        var name = document.createElement('span');
        name.className = 'dbl-lang-name';
        name.textContent = lang.name;

        btn.appendChild(flag);
        btn.appendChild(name);
        btn.addEventListener('click', function () {
          playTap();
          startLanguage(lang.id);
        });
        cell.appendChild(btn);

        var native = document.createElement('span');
        native.className = 'dbl-lang-native';
        native.textContent = lang.native;
        cell.appendChild(native);

        var best = Math.max(0, Number(state.best[lang.id] || 0) || 0);
        var badge = document.createElement('span');
        badge.className = 'dbl-lang-best' + (best > 0 ? ' is-done' : '');
        badge.textContent = best > 0 ? '🏆 通关 ' + best + ' 关' : '未闯关';
        cell.appendChild(badge);

        el.langGrid.appendChild(cell);
      })(LANGS[i]);
    }
    el.pickerXp.textContent = '⚡ 累计 ' + state.totalXp + ' XP';
  }

  /* ---------- 关卡 ---------- */
  function makeRound(langId) {
    var source = vocabData[langId] || [];
    return source.map(function (item, index) {
      return { id: index, word: item.word, meaning: item.meaning, icon: item.icon };
    });
  }

  function makeCard(item, side) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dbl-card';
    btn.setAttribute('data-side', side);
    btn.setAttribute('data-key', String(item.id));
    btn.setAttribute('lang', side === 'left' ? state.lang : 'zh');
    if (side === 'left') { btn.setAttribute('aria-pressed', 'false'); }
    btn.textContent = side === 'left' ? item.word : item.meaning;
    btn.addEventListener('click', function () { onCardClick(item, side, btn); });
    return btn;
  }

  function onCardClick(item, side, btn) {
    if (state.locked || state.modalOpen) { return; }
    if (side === 'left') {
      selectLeft(item, btn);
    } else {
      tryMatch(item, btn);
    }
  }

  function startLanguage(langId) {
    if (!vocabData[langId]) { return; }
    state.lang = langId;
    state.level = 1;
    startLevel();
    showView('game');
    setFeedback('', '');
  }

  function startLevel() {
    var lang = findLang(state.lang);
    if (!lang) { return; }

    var round = makeRound(state.lang);
    state.round = round;
    state.hearts = TOTAL_HEARTS;
    state.selectedId = null;
    state.matched = 0;
    state.levelXp = 0;
    state.locked = false;

    el.leftCards.innerHTML = '';
    el.rightCards.innerHTML = '';

    shuffle(round).forEach(function (item) {
      el.leftCards.appendChild(makeCard(item, 'left'));
    });
    shuffle(round).forEach(function (item) {
      el.rightCards.appendChild(makeCard(item, 'right'));
    });

    root.setAttribute('data-lang', state.lang);
    el.levelFlag.textContent = lang.flag;
    el.levelName.textContent = lang.name;
    el.levelSub.textContent = '第 ' + state.level + ' 关 · 新手配对';
    el.leftFlag.textContent = lang.flag;
    el.leftLabel.textContent = state.lang === 'zh' ? '拼音 Pinyin' : lang.native;
    el.rightLabel.textContent = state.lang === 'zh' ? '汉字' : '中文意思';
    el.tip.textContent = state.lang === 'zh'
      ? '👆 先点左边拼音，再点右边汉字'
      : '👆 先点左边外语单词，再点右边中文意思';

    updateHud();
    updateProgress();
    setFeedback('', '');
    el.game.scrollTop = 0;
  }

  function selectLeft(item, btn) {
    if (state.selectedId === item.id) {
      btn.classList.remove('is-selected');
      btn.setAttribute('aria-pressed', 'false');
      state.selectedId = null;
      setFeedback('', '');
      return;
    }

    playTap();
    var cards = el.leftCards.children;
    for (var i = 0; i < cards.length; i++) {
      cards[i].classList.remove('is-selected');
      if (cards[i].hasAttribute('aria-pressed')) { cards[i].setAttribute('aria-pressed', 'false'); }
    }
    state.selectedId = item.id;
    btn.classList.add('is-selected');
    btn.setAttribute('aria-pressed', 'true');
    setFeedback(
      '已选中「' + item.word + '」 👉 ' + (state.lang === 'zh' ? '再点右边的汉字' : '再点右边的中文意思'),
      ''
    );
  }

  function tryMatch(item, rightBtn) {
    if (state.selectedId === null) {
      playTap();
      setFeedback('👆 先点左边的单词，再点右边哦', 'warn');
      rightBtn.classList.add('is-hint');
      setTimeout(function () { rightBtn.classList.remove('is-hint'); }, 380);
      return;
    }

    var leftBtn = el.leftCards.querySelector('.dbl-card.is-selected');
    if (!leftBtn) {
      state.selectedId = null;
      return;
    }

    if (Number(leftBtn.getAttribute('data-key')) === Number(item.id)) {
      resolveCorrect(leftBtn, rightBtn, item);
    } else {
      resolveWrong(leftBtn, rightBtn);
    }
  }

  function resolveCorrect(leftBtn, rightBtn) {
    state.locked = true;
    state.selectedId = null;
    leftBtn.classList.remove('is-selected');
    leftBtn.setAttribute('aria-pressed', 'false');
    leftBtn.classList.add('is-correct');
    rightBtn.classList.add('is-correct');

    playDing();
    state.matched += 1;
    state.levelXp += XP_PER_MATCH;
    addXp(XP_PER_MATCH);
    updateProgress();

    var rect = rightBtn.getBoundingClientRect();
    floatXp(rect.left + rect.width / 2, rect.top + rect.height / 2, '+' + XP_PER_MATCH);

    var remaining = state.round.length - state.matched;
    setFeedback(
      remaining > 0
        ? '✅ 配对成功 +' + XP_PER_MATCH + ' XP · 还剩 ' + remaining + ' 组'
        : '✅ 全部配对成功！正在结算…',
      remaining > 0 ? 'good' : ''
    );

    setTimeout(function () {
      leftBtn.classList.add('is-gone');
      rightBtn.classList.add('is-gone');
      leftBtn.disabled = true;
      rightBtn.disabled = true;
      state.locked = false;
      if (state.matched >= state.round.length) {
        setTimeout(completeLevel, 300);
      }
    }, 380);
  }

  function resolveWrong(leftBtn, rightBtn) {
    state.locked = true;
    state.selectedId = null;
    state.hearts = Math.max(0, state.hearts - 1);

    leftBtn.classList.remove('is-selected');
    leftBtn.setAttribute('aria-pressed', 'false');
    leftBtn.classList.add('is-wrong');
    rightBtn.classList.add('is-wrong');

    playBuzz();
    flashRed();

    el.board.classList.remove('is-shaking');
    void el.board.offsetWidth;
    el.board.classList.add('is-shaking');

    el.hearts.classList.remove('is-hit');
    void el.hearts.offsetWidth;
    el.hearts.classList.add('is-hit');

    updateHud();
    setFeedback(
      '❌ 配对不对，扣 1 颗心' + (state.hearts > 0 ? ' · 再试一次！' : ' · 生命值用完了'),
      'bad'
    );

    setTimeout(function () {
      leftBtn.classList.remove('is-wrong');
      rightBtn.classList.remove('is-wrong');
      el.hearts.classList.remove('is-hit');
      el.board.classList.remove('is-shaking');
      state.locked = false;
      if (state.hearts <= 0) {
        gameOver();
      }
    }, 540);
  }

  /* ---------- 结算 ---------- */
  function completeLevel() {
    if (state.modalOpen || state.lang === null) { return; }
    var completedLevel = state.level;
    var earned = state.levelXp + XP_LEVEL_BONUS;
    state.levelXp = earned;
    addXp(XP_LEVEL_BONUS);

    var best = Number(state.best[state.lang] || 0) || 0;
    state.best[state.lang] = Math.max(best, completedLevel);
    saveBest();

    state.level = completedLevel + 1;
    openModal('complete', { earned: earned, level: completedLevel });
  }

  function gameOver() {
    if (state.modalOpen) { return; }
    openModal('over', { earned: state.levelXp, level: state.level });
  }

  function statItem(label, value) {
    var box = document.createElement('div');
    box.className = 'dbl-modal-stat';
    var strong = document.createElement('strong');
    strong.textContent = value;
    var span = document.createElement('span');
    span.textContent = label;
    box.appendChild(strong);
    box.appendChild(span);
    return box;
  }

  function renderStats(items) {
    el.modalStats.innerHTML = '';
    for (var i = 0; i < items.length; i++) {
      el.modalStats.appendChild(statItem(items[i].label, items[i].value));
    }
  }

  function renderWords() {
    el.modalWords.innerHTML = '';
    for (var i = 0; i < state.round.length; i++) {
      var item = state.round[i];
      var chip = document.createElement('span');
      chip.className = 'dbl-word-chip' + (state.lang === 'ta' ? ' is-ta' : '');
      chip.textContent = (item.icon || '•') + ' ' + item.meaning + ' · ' + item.word;
      el.modalWords.appendChild(chip);
    }
  }

  function clearConfetti() {
    el.confetti.innerHTML = '';
  }

  function spawnConfetti() {
    clearConfetti();
    for (var i = 0; i < 26; i++) {
      var piece = document.createElement('span');
      piece.style.left = (Math.random() * 100).toFixed(2) + '%';
      piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      piece.style.animationDelay = (Math.random() * 0.8).toFixed(2) + 's';
      piece.style.animationDuration = (1.4 + Math.random() * 1.1).toFixed(2) + 's';
      piece.style.width = (6 + Math.random() * 5).toFixed(1) + 'px';
      piece.style.height = (10 + Math.random() * 8).toFixed(1) + 'px';
      el.confetti.appendChild(piece);
    }
  }

  function openModal(mode, info) {
    state.modalOpen = true;
    state.modalMode = mode;
    el.modal.classList.toggle('is-over', mode === 'over');
    el.modal.classList.add('is-open');
    el.modal.setAttribute('aria-hidden', 'false');

    if (mode === 'complete') {
      el.modalMedal.textContent = '🎉';
      el.modalKicker.textContent = 'LEVEL COMPLETE';
      el.modalTitle.textContent = '🎉 本关完成！';
      el.modalDesc.innerHTML = '获得 <b>' + info.earned + '</b> 经验';
      el.modalPrimary.textContent = '继续下一关';
      el.modalPrimary.className = 'dbl-btn dbl-btn--primary';
      renderStats([
        { label: '本关经验', value: '+' + info.earned },
        { label: '配对', value: state.matched + ' / ' + state.round.length },
        { label: '剩余生命', value: repeat('❤️', state.hearts) || '0' }
      ]);
      el.modalWords.hidden = false;
      renderWords();
      spawnConfetti();
      setFeedback('', '');
    } else {
      el.modalMedal.textContent = '💔';
      el.modalKicker.textContent = 'OUT OF HEARTS';
      el.modalTitle.textContent = '生命值用完了';
      el.modalDesc.textContent = '别灰心，再试一次就能过关！';
      el.modalPrimary.textContent = '重试本关';
      el.modalPrimary.className = 'dbl-btn dbl-btn--blue';
      renderStats([
        { label: '已配对', value: state.matched + ' / ' + state.round.length },
        { label: '本关经验', value: '+' + info.earned },
        { label: '剩余生命', value: '0 / ' + TOTAL_HEARTS }
      ]);
      el.modalWords.hidden = true;
      el.modalWords.innerHTML = '';
      clearConfetti();
    }

    el.modalSecondary.textContent = '返回主页';
    el.modalAlt.textContent = '换个语言';
    setTimeout(function () {
      try { el.modalPrimary.focus(); } catch (e) { /* 忽略 */ }
    }, 60);
  }

  function closeModal() {
    if (el.modal.classList.contains('is-open')) {
      el.modal.classList.remove('is-open');
      el.modal.setAttribute('aria-hidden', 'true');
    }
    state.modalOpen = false;
    state.modalMode = null;
    clearConfetti();
  }

  /* ---------- 打开 / 关闭 / 切换 ---------- */
  function goPicker() {
    closeModal();
    state.lang = null;
    state.hearts = TOTAL_HEARTS;
    state.selectedId = null;
    state.locked = false;
    root.removeAttribute('data-lang');
    updateHud();
    renderPicker();
    showView('picker');
    setFeedback('', '');
    setTimeout(function () {
      var first = el.langGrid.querySelector('.dbl-lang');
      if (first) { try { first.focus(); } catch (e) { /* 忽略 */ } }
    }, 40);
  }

  function openLab() {
    closeModal();
    state.totalXp = loadTotalXp();
    state.best = loadBest();
    state.sound = loadSound();
    syncSound();

    state.lang = null;
    state.level = 1;
    state.hearts = TOTAL_HEARTS;
    state.selectedId = null;
    state.locked = false;
    root.removeAttribute('data-lang');

    renderPicker();
    updateHud();
    showView('picker');
    el.modal.classList.remove('is-over');
    el.modal.setAttribute('aria-hidden', 'true');

    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('dbl-open');
    setFeedback('', '');
    el.picker.scrollTop = 0;

    setTimeout(function () {
      try { el.back.focus(); } catch (e) { /* 忽略 */ }
    }, 40);
  }

  function closeLab() {
    closeModal();
    root.classList.remove('is-open');
    root.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('dbl-open');
    state.lang = null;
    state.selectedId = null;
    state.locked = false;
    root.removeAttribute('data-lang');
    setFeedback('', '');
    var entry = document.getElementById('dbLangEntryDesktop');
    if (entry && entry.offsetParent !== null) {
      try { entry.focus(); } catch (e) { /* 忽略 */ }
    }
  }

  /* ---------- 事件绑定 ---------- */
  el.back.addEventListener('click', function () {
    playTap();
    if (state.modalOpen) { return; }
    if (state.lang) { goPicker(); }
    else { closeLab(); }
  });

  el.sound.addEventListener('click', function () {
    state.sound = !state.sound;
    saveSound();
    syncSound();
    if (state.sound) { playTap(); }
  });

  el.modalPrimary.addEventListener('click', function () {
    playTap();
    var mode = state.modalMode;
    closeModal();
    startLevel();
    showView('game');
    setFeedback('', '');
    setTimeout(function () {
      var first = el.leftCards.querySelector('.dbl-card');
      if (first) { try { first.focus(); } catch (e) { /* 忽略 */ } }
    }, 40);
  });

  el.modalSecondary.addEventListener('click', function () {
    playTap();
    closeModal();
    closeLab();
  });

  el.modalAlt.addEventListener('click', function () {
    playTap();
    closeModal();
    goPicker();
  });

  document.addEventListener('keydown', function (event) {
    if (!root.classList.contains('is-open')) { return; }

    if (event.key === 'Escape') {
      if (state.modalOpen) { return; }
      event.preventDefault();
      event.stopPropagation();
      if (state.lang) { goPicker(); }
      else { closeLab(); }
      return;
    }

    if (event.key === 'Tab') {
      var scope = state.modalOpen ? el.modal : el.shell;
      var nodes = scope.querySelectorAll('button:not([disabled])');
      var list = [];
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].offsetParent !== null) { list.push(nodes[i]); }
      }
      if (!list.length) { return; }
      var first = list[0];
      var last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }, true);

  /* ---------- 主站入口注入（只新增节点，不改原代码） ---------- */
  function injectDesktopEntry() {
    if (document.getElementById('dbLangEntryDesktop')) { return true; }
    var links = document.querySelector('#homeTab .home-card--work .home-links');
    if (!links) { return false; }

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'dbLangEntryDesktop';
    btn.className = 'home-link dbl-entry-link';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-label', '打开 DuoBang 语言角，6 种语言单词连线配对');

    var emoji = document.createElement('span');
    emoji.className = 'home-link-emoji dbl-entry-emoji';
    emoji.setAttribute('aria-hidden', 'true');
    emoji.textContent = '🌍';

    var text = document.createElement('span');
    text.className = 'dbl-entry-text';

    var title = document.createElement('strong');
    title.appendChild(document.createTextNode('语言角 '));
    var badge = document.createElement('span');
    badge.className = 'dbl-entry-new';
    badge.textContent = 'NEW';
    title.appendChild(badge);

    var sub = document.createElement('small');
    sub.textContent = '6 种语言 · 连线配对';

    text.appendChild(title);
    text.appendChild(sub);

    var arrow = document.createElement('span');
    arrow.className = 'home-link-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';

    btn.appendChild(emoji);
    btn.appendChild(text);
    btn.appendChild(arrow);
    btn.addEventListener('click', function () { openLab(); });
    links.appendChild(btn);
    return true;
  }

  function injectMobileEntry() {
    var api = window.DuoBangLayout;
    if (!api || !Array.isArray(api.defaultPages)) { return false; }

    var work = null;
    for (var i = 0; i < api.defaultPages.length; i++) {
      if (api.defaultPages[i] && api.defaultPages[i].id === 'work') {
        work = api.defaultPages[i];
        break;
      }
    }
    if (!work || !Array.isArray(work.cards)) { return false; }

    var exists = false;
    for (var j = 0; j < work.cards.length; j++) {
      var card = work.cards[j];
      if (card && (card.val === 'openDuoBangLanguageLab' || card.title === '语言角')) {
        exists = true;
        break;
      }
    }

    if (!exists) {
      work.cards.push({
        emoji: '🌍',
        title: '语言角',
        desc: '6 种语言 · 单词连线配对，边玩边记词',
        act: 'action',
        val: 'openDuoBangLanguageLab'
      });
      if (typeof api.refresh === 'function') { api.refresh(); }
    }
    return true;
  }

  function bootEntries() {
    injectDesktopEntry();
    injectMobileEntry();
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      var desktopOk = injectDesktopEntry();
      var mobileOk = injectMobileEntry();
      if ((desktopOk && mobileOk) || tries >= 20) { clearInterval(timer); }
    }, 250);
  }

  /* ---------- 对外 API ---------- */
  window.openDuoBangLanguageLab = openLab;
  window.closeDuoBangLanguageLab = closeLab;
  window.DuoBangLanguageLab = {
    mounted: true,
    version: '1.0.0',
    open: openLab,
    close: closeLab,
    openPicker: goPicker,
    getState: function () {
      return {
        lang: state.lang,
        level: state.level,
        hearts: state.hearts,
        matched: state.matched,
        levelXp: state.levelXp,
        totalXp: state.totalXp,
        selectedId: state.selectedId,
        locked: state.locked,
        modalOpen: state.modalOpen,
        modalMode: state.modalMode
      };
    },
    getVocab: function () { return vocabData; },
    getRound: function () {
      return state.round.map(function (item) {
        return { id: item.id, word: item.word, meaning: item.meaning, icon: item.icon };
      });
    }
  };

  /* ---------- 初始化 ---------- */
  syncSound();
  renderPicker();
  updateHud();
  showView('picker');

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootEntries);
  } else {
    bootEntries();
  }
})();
