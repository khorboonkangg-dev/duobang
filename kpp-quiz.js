/* ============================================================
   DuoBang 多帮 · KPP 驾考闯关
   源: index.html 第 34840-35768 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ============================================================
   DuoBang KPP 驾考闯关 · Undang-Quiz（独立模块 · script）
   只新增本模块，不改动现有赛车 / 电路 / UGC 代码
   ============================================================ */
(function () {
  'use strict';

  if (window.DuoBangKppQuiz && window.DuoBangKppQuiz.mounted) { return; }
  var root = document.getElementById('dbKppQuiz');
  if (!root) { return; }

  /* ---------- 题库（10 道 KPP / Undang 核心题） ---------- */
  var QUESTIONS = [
    {
      id: 1,
      kind: 'sign',
      sign: 'diamond',
      glyph: '⚠️',
      signLabel: '急弯',
      signCaption: '危险警告标志 · ISYARAT BAHAYA',
      tag: '交通标志 · ISYARAT',
      q: '看到这个标志，你应该怎么做？',
      options: ['加速通过', '减速并小心驾驶', '立即停车'],
      answer: 1,
      explain: '这是危险警告标志（Isyarat Bahaya），前方有急弯，必须减速。'
    },
    {
      id: 2,
      kind: 'sign',
      sign: 'limit',
      signValue: '110',
      signUnit: 'km/j',
      signCaption: '限速标志 · HAD LAJU',
      tag: '交通标志 · ISYARAT',
      q: '这个标志代表什么？',
      options: ['最低时速 110', '最高时速 110', '距离目的地 110 公里'],
      answer: 1,
      explain: '这是限速标志，高速公路最高时速不可超过 110 km/j。'
    },
    {
      id: 3,
      kind: 'text',
      scene: '⏱️',
      tag: '安全距离 · JARAK',
      q: '在干燥路面上，安全的跟车距离（2秒规则）指的是？',
      options: ['跟前车保持 2 秒钟的距离', '距离前车 2 米', '跟车 2 分钟'],
      answer: 0,
      explain: '2秒规则确保你有足够的时间对前车的急刹做出反应。'
    },
    {
      id: 4,
      kind: 'text',
      scene: '🚦',
      tag: '交通信号 · LAMPU ISYARAT',
      q: '交通灯闪烁黄灯（Jingga / Kuning）代表什么？',
      options: ['立即冲过去', '准备停车', '道路畅通'],
      answer: 1,
      explain: '黄灯意味着红灯即将亮起，需减速并准备停车。'
    },
    {
      id: 5,
      kind: 'text',
      scene: '🛞',
      tag: '紧急情况 · KECEMASAN',
      q: '如果车辆在高速公路上爆胎（Tayar Pecah），你应该怎么做？',
      options: ['猛踩刹车', '紧握方向盘，缓慢减速，停到紧急车道', '立即急打方向盘靠边'],
      answer: 1,
      explain: '爆胎时猛踩刹车或急打方向会导致车辆失控翻车，必须紧握方向盘自然减速。'
    },
    {
      id: 6,
      kind: 'text',
      scene: '👀',
      tag: '盲区 · TITIK BUTA',
      q: '什么是“盲区（Titik Buta）”？',
      options: ['夜间看不见的地方', '后视镜无法看到的左右两侧区域', '车底下的区域'],
      answer: 1,
      explain: '盲区是后视镜视野之外的区域，变换车道前必须转头检查盲区。'
    },
    {
      id: 7,
      kind: 'text',
      scene: '🧒',
      tag: '儿童安全 · KESELAMATAN',
      q: '儿童安全座椅（Child Restraint）应该安装在哪里？',
      options: ['副驾驶座', '后排座位', '哪里都可以'],
      answer: 1,
      explain: '绝不能在副驾驶安装儿童座椅，安全气囊弹出的力量会对儿童造成致命伤害。'
    },
    {
      id: 8,
      kind: 'text',
      scene: '🛑',
      tag: '安全科技 · ABS',
      q: 'ABS（Anti-lock Braking System）的主要功能是什么？',
      options: ['缩短刹车距离', '防止车轮在紧急刹车时锁死，保持转向能力', '自动泊车'],
      answer: 1,
      explain: 'ABS 防止轮胎抱死打滑，让你在紧急刹车时依然能控制方向盘。'
    },
    {
      id: 9,
      kind: 'text',
      scene: '🌧️',
      tag: '恶劣天气 · CUACA',
      q: '在大雨中行驶，如果感觉方向盘变轻、车辆失去控制（Aquaplaning），应该怎么办？',
      options: ['猛踩油门', '松开油门，握紧方向盘，慢慢减速', '急刹车'],
      answer: 1,
      explain: '这是轮胎与路面之间有水膜导致的水滑现象，急刹或加速都会导致打滑。'
    },
    {
      id: 10,
      kind: 'text',
      scene: '🚑',
      tag: '优先权 · KEHUTAMAAN',
      q: '当你在路上听到救护车（Ambulans）的鸣笛声，你应该怎么做？',
      options: ['加速跟在它后面', '减速并靠边，让出车道', '保持速度不变'],
      answer: 1,
      explain: '必须礼让鸣笛的紧急车辆，阻碍紧急车辆是违法的。'
    }
  ];

  /* ---------- 常量与元素缓存 ---------- */
  var TOTAL_HEARTS = 3;
  var TOTAL = QUESTIONS.length;
  var LETTERS = ['A', 'B', 'C'];
  var STATS_KEY = 'duobang_kpp_stats_v1';
  var SOUND_KEY = 'duobang_kpp_sound_v1';

  function byId(id) { return document.getElementById(id); }

  var el = {
    shell: byId('dkqShell'),
    close: byId('dkqClose'),
    sound: byId('dkqSound'),
    progress: byId('dkqProgress'),
    progressBar: byId('dkqProgressBar'),
    hearts: byId('dkqHearts'),
    intro: byId('dkqIntro'),
    best: byId('dkqBest'),
    start: byId('dkqStart'),
    guide: byId('dkqGuide'),
    quizView: byId('dkqQuizView'),
    main: byId('dkqMain'),
    count: byId('dkqCount'),
    tag: byId('dkqTag'),
    visual: byId('dkqVisual'),
    question: byId('dkqQuestion'),
    streak: byId('dkqStreak'),
    streakNum: byId('dkqStreakNum'),
    options: byId('dkqOptions'),
    footer: byId('dkqFooter'),
    feedbackIcon: byId('dkqFeedbackIcon'),
    feedbackTitle: byId('dkqFeedbackTitle'),
    feedbackText: byId('dkqFeedbackText'),
    feedbackAnswer: byId('dkqFeedbackAnswer'),
    next: byId('dkqNext'),
    result: byId('dkqResult'),
    resultEmoji: byId('dkqResultEmoji'),
    resultKicker: byId('dkqResultKicker'),
    resultTitle: byId('dkqResultTitle'),
    resultDesc: byId('dkqResultDesc'),
    resultStats: byId('dkqResultStats'),
    confetti: byId('dkqConfetti'),
    restart: byId('dkqRestart'),
    exit: byId('dkqExit')
  };

  if (!el.shell || !el.close || !el.start || !el.options || !el.footer ||
      !el.next || !el.result || !el.resultStats || !el.hearts) {
    return;
  }

  /* ---------- 存储 ---------- */
  function loadStats() {
    try {
      var raw = window.localStorage.getItem(STATS_KEY);
      if (raw) {
        var data = JSON.parse(raw);
        return {
          best: Math.max(0, Math.min(TOTAL, parseInt(data.best, 10) || 0)),
          plays: Math.max(0, parseInt(data.plays, 10) || 0)
        };
      }
    } catch (err) { /* 忽略本地存储异常 */ }
    return { best: 0, plays: 0 };
  }

  function saveStats() {
    try {
      window.localStorage.setItem(STATS_KEY, JSON.stringify({ best: state.best, plays: state.plays }));
    } catch (err) { /* 忽略本地存储异常 */ }
  }

  function loadSound() {
    try { return window.localStorage.getItem(SOUND_KEY) !== '0'; } catch (err) { return true; }
  }

  function saveSound() {
    try { window.localStorage.setItem(SOUND_KEY, state.sound ? '1' : '0'); } catch (err) { /* 忽略 */ }
  }

  var savedStats = loadStats();

  /* ---------- 状态 ---------- */
  var state = {
    open: false,
    started: false,
    finished: false,
    index: 0,
    hearts: TOTAL_HEARTS,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    bestStreak: 0,
    answers: [],
    selected: -1,
    locked: true,
    sound: loadSound(),
    best: savedStats.best,
    plays: savedStats.plays,
    heartEls: [],
    shakeTimer: 0,
    runStart: 0
  };

  var audioCtx = null;

  /* ---------- Web Audio API 合成音效 ---------- */
  function ensureAudio() {
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { return null; }
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume();
      }
      return audioCtx;
    } catch (err) {
      return null;
    }
  }

  function tone(freq, delay, duration, volume, type, endFreq) {
    if (!state.sound) { return; }
    var ctx = ensureAudio();
    if (!ctx) { return; }
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq) { osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration); }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(volume || 0.06, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.04);
    } catch (err) { /* 音频失败不影响答题 */ }
  }

  function playTap() { tone(620, 0, 0.06, 0.03, 'sine'); }
  function playDing() {
    tone(1046.5, 0, 0.18, 0.07, 'sine');
    tone(1568, 0.07, 0.24, 0.055, 'triangle');
  }
  function playBuzz() {
    tone(170, 0, 0.22, 0.07, 'sawtooth', 92);
    tone(150, 0.02, 0.16, 0.045, 'square');
  }
  function playWin() {
    [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, i) {
      tone(freq, i * 0.12, 0.3, 0.06, 'triangle');
    });
  }

  /* ---------- 顶栏 / 生命值 / 进度 ---------- */
  function initHearts() {
    el.hearts.innerHTML = '';
    state.heartEls = [];
    for (var i = 0; i < TOTAL_HEARTS; i++) {
      var heart = document.createElement('span');
      heart.className = 'dkq-heart';
      heart.setAttribute('aria-hidden', 'true');
      heart.textContent = '❤️';
      el.hearts.appendChild(heart);
      state.heartEls.push(heart);
    }
    syncHearts();
  }

  function syncHearts() {
    el.hearts.setAttribute('aria-label', '剩余生命值 ' + state.hearts + ' / ' + TOTAL_HEARTS);
    for (var i = 0; i < state.heartEls.length; i++) {
      var lost = i >= state.hearts;
      if (lost) {
        state.heartEls[i].classList.add('is-lost');
      } else {
        state.heartEls[i].classList.remove('is-lost');
      }
    }
  }

  function loseHeart() {
    state.hearts = Math.max(0, state.hearts - 1);
    var lostIndex = state.hearts;
    syncHearts();
    var heart = state.heartEls[lostIndex];
    if (heart) {
      heart.classList.remove('is-lost');
      void heart.offsetWidth;
      heart.classList.add('is-lost');
    }
  }

  function syncSound() {
    el.sound.textContent = state.sound ? '🔊' : '🔇';
    el.sound.setAttribute('aria-pressed', String(state.sound));
    el.sound.setAttribute('aria-label', state.sound ? '关闭音效' : '开启音效');
  }

  function setProgress(ratio) {
    var value = Math.max(0, Math.min(1, ratio));
    el.progressBar.style.width = (value * 100).toFixed(1) + '%';
    el.progress.setAttribute('aria-valuenow', String(Math.round(value * 100)));
  }

  function shakeShell() {
    el.shell.classList.remove('is-shaking');
    void el.shell.offsetWidth;
    el.shell.classList.add('is-shaking');
    if (state.shakeTimer) { window.clearTimeout(state.shakeTimer); }
    state.shakeTimer = window.setTimeout(function () {
      el.shell.classList.remove('is-shaking');
    }, 560);
  }

  /* ---------- 视图切换 ---------- */
  function renderBest() {
    if (state.best > 0) {
      el.best.textContent = '最佳纪录：' + state.best + ' / ' + TOTAL + ' · 已挑战 ' + state.plays + ' 次';
    } else {
      el.best.textContent = '还没有纪录 · 今天来一次满分？';
    }
  }

  function hideFooter() {
    el.footer.classList.remove('is-on', 'is-good', 'is-bad');
  }

  function showIntro() {
    el.intro.hidden = false;
    el.quizView.hidden = true;
    el.result.classList.remove('is-open');
    el.result.setAttribute('aria-hidden', 'true');
    el.quizView.inert = false;
    el.quizView.removeAttribute('aria-hidden');
    setProgress(0);
    state.hearts = TOTAL_HEARTS;
    syncHearts();
    hideFooter();
    renderBest();
  }

  function closeResult() {
    el.result.classList.remove('is-open');
    el.result.setAttribute('aria-hidden', 'true');
    el.quizView.inert = false;
    el.quizView.removeAttribute('aria-hidden');
    el.confetti.innerHTML = '';
  }

  function resetRun() {
    state.started = false;
    state.finished = false;
    state.index = 0;
    state.hearts = TOTAL_HEARTS;
    state.correctCount = 0;
    state.wrongCount = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.answers = [];
    state.selected = -1;
    state.locked = true;
    state.runStart = 0;
    el.options.innerHTML = '';
    el.question.textContent = '';
    el.visual.innerHTML = '';
    el.streak.hidden = true;
    el.streakNum.textContent = '0';
    el.count.textContent = '第 1 题 / ' + TOTAL;
    hideFooter();
    setProgress(0);
    syncHearts();
  }

  function startQuiz() {
    ensureAudio();
    playTap();
    closeResult();
    resetRun();
    state.started = true;
    state.runStart = Date.now();
    el.intro.hidden = true;
    el.quizView.hidden = false;
    renderQuestion(0);
    setProgress(0);
  }

  function renderQuestion(i) {
    var q = QUESTIONS[i];
    if (!q) { finishRun(true); return; }
    state.index = i;
    state.selected = -1;
    state.locked = false;
    state.finished = false;
    el.intro.hidden = true;
    el.quizView.hidden = false;
    el.count.textContent = '第 ' + (i + 1) + ' 题 / ' + TOTAL;
    el.tag.textContent = q.tag;
    el.question.textContent = q.q;
    el.streak.hidden = state.streak < 2;
    el.streakNum.textContent = String(state.streak);
    renderVisual(q);
    renderOptions(q);
    hideFooter();
    el.footer.classList.remove('is-good', 'is-bad');
    el.next.disabled = true;
    el.next.textContent = '继续';
    setProgress(i / TOTAL);
    el.main.scrollTop = 0;
    window.setTimeout(function () {
      var first = el.options.querySelector('.dkq-option');
      if (first) {
        try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); }
      }
    }, 70);
  }

  function renderVisual(q) {
    el.visual.innerHTML = '';
    if (q.kind === 'sign' && q.sign === 'diamond') {
      var wrap = document.createElement('div');
      wrap.className = 'dkq-sign-wrap';
      var sign = document.createElement('div');
      sign.className = 'dkq-sign dkq-sign--diamond';
      var inner = document.createElement('div');
      inner.className = 'dkq-sign-inner';
      var glyph = document.createElement('span');
      glyph.className = 'dkq-sign-emoji';
      glyph.setAttribute('aria-hidden', 'true');
      glyph.textContent = q.glyph || '⚠️';
      var label = document.createElement('span');
      label.className = 'dkq-sign-label';
      label.textContent = q.signLabel || '急弯';
      inner.appendChild(glyph);
      inner.appendChild(label);
      sign.appendChild(inner);
      var cap = document.createElement('span');
      cap.className = 'dkq-sign-cap';
      cap.textContent = q.signCaption || '';
      wrap.appendChild(sign);
      wrap.appendChild(cap);
      el.visual.appendChild(wrap);
      el.visual.setAttribute('role', 'img');
      el.visual.setAttribute('aria-label', '交通标志：黄色菱形、黑色边框，内有警告符号和「急弯」字样');
      el.visual.removeAttribute('aria-hidden');
      return;
    }
    if (q.kind === 'sign' && q.sign === 'limit') {
      var limitWrap = document.createElement('div');
      limitWrap.className = 'dkq-sign-wrap';
      var circle = document.createElement('div');
      circle.className = 'dkq-sign dkq-sign--limit';
      var value = document.createElement('span');
      value.className = 'dkq-sign-value';
      value.textContent = q.signValue || '110';
      var unit = document.createElement('span');
      unit.className = 'dkq-sign-unit';
      unit.textContent = q.signUnit || 'km/j';
      circle.appendChild(value);
      circle.appendChild(unit);
      var limitCap = document.createElement('span');
      limitCap.className = 'dkq-sign-cap';
      limitCap.textContent = q.signCaption || '';
      limitWrap.appendChild(circle);
      limitWrap.appendChild(limitCap);
      el.visual.appendChild(limitWrap);
      el.visual.setAttribute('role', 'img');
      el.visual.setAttribute('aria-label', '交通标志：红圈白底，内有数字 110，单位 km/j');
      el.visual.removeAttribute('aria-hidden');
      return;
    }
    var scene = document.createElement('div');
    scene.className = 'dkq-scene';
    scene.setAttribute('aria-hidden', 'true');
    scene.textContent = q.scene || '🚗';
    el.visual.appendChild(scene);
    el.visual.removeAttribute('role');
    el.visual.removeAttribute('aria-label');
    el.visual.setAttribute('aria-hidden', 'true');
  }

  function renderOptions(q) {
    el.options.innerHTML = '';
    q.options.forEach(function (text, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dkq-option';
      btn.setAttribute('data-index', String(i));
      btn.setAttribute('aria-label', LETTERS[i] + '. ' + text);
      var letter = document.createElement('span');
      letter.className = 'dkq-option-letter';
      letter.setAttribute('aria-hidden', 'true');
      letter.textContent = LETTERS[i];
      var label = document.createElement('span');
      label.className = 'dkq-option-text';
      label.textContent = text;
      btn.appendChild(letter);
      btn.appendChild(label);
      btn.addEventListener('click', function () { choose(i); });
      el.options.appendChild(btn);
    });
  }

  function answerLine(q) {
    return '正确答案：' + LETTERS[q.answer] + '. ' + q.options[q.answer];
  }

  function updateNextLabel() {
    el.next.textContent = (state.hearts <= 0 || state.index + 1 >= TOTAL) ? '查看结果' : '继续';
  }

  function showFeedback(good, title, q) {
    hideFooter();
    el.footer.classList.add('is-on', good ? 'is-good' : 'is-bad');
    el.feedbackIcon.textContent = good ? '✓' : '✕';
    el.feedbackTitle.textContent = title;
    el.feedbackText.textContent = q.explain;
    el.feedbackAnswer.textContent = good ? '' : answerLine(q);
    el.feedbackAnswer.hidden = good;
    updateNextLabel();
    el.next.disabled = false;
    window.setTimeout(function () {
      try { el.next.focus({ preventScroll: true }); } catch (err) { el.next.focus(); }
    }, 80);
  }

  /* ---------- 答题判定 ---------- */
  function choose(index) {
    if (!state.open || !state.started || state.finished || state.locked) { return; }
    var q = QUESTIONS[state.index];
    if (!q || typeof index !== 'number' || index < 0 || index >= q.options.length) { return; }

    state.locked = true;
    state.selected = index;
    var correct = index === q.answer;
    var buttons = el.options.querySelectorAll('.dkq-option');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].disabled = true;
      if (i !== index && i !== q.answer) { buttons[i].classList.add('is-muted'); }
    }

    state.answers.push({ index: state.index, chosen: index, correct: correct });

    if (correct) {
      state.correctCount += 1;
      state.streak += 1;
      if (state.streak > state.bestStreak) { state.bestStreak = state.streak; }
      buttons[index].classList.add('is-correct');
      playDing();
      showFeedback(true, '答对了！', q);
    } else {
      state.wrongCount += 1;
      state.streak = 0;
      buttons[q.answer].classList.add('is-correct');
      buttons[index].classList.add('is-wrong');
      loseHeart();
      playBuzz();
      shakeShell();
      showFeedback(false, state.hearts > 0 ? '答错了，扣 1 颗心' : '答错了，生命值耗尽', q);
    }

    el.streak.hidden = state.streak < 2;
    el.streakNum.textContent = String(state.streak);
    setProgress((state.index + 1) / TOTAL);
  }

  function nextStep() {
    if (!state.open || !state.started || state.finished || !state.locked) { return; }
    playTap();
    if (state.hearts <= 0) { finishRun(false); return; }
    if (state.index + 1 >= TOTAL) { finishRun(true); return; }
    renderQuestion(state.index + 1);
  }

  /* ---------- 结算 ---------- */
  function stat(value, label) {
    return '<div class="dkq-stat"><b>' + value + '</b><small>' + label + '</small></div>';
  }

  function spawnConfetti() {
    var colors = ['#58cc02', '#ffc800', '#1cb0f6', '#ff4b4b', '#ce82ff', '#ff9600'];
    for (var i = 0; i < 26; i++) {
      var piece = document.createElement('span');
      piece.style.left = (Math.random() * 100).toFixed(2) + '%';
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = (Math.random() * 0.5).toFixed(2) + 's';
      piece.style.animationDuration = (1.8 + Math.random() * 1.2).toFixed(2) + 's';
      el.confetti.appendChild(piece);
    }
  }

  function finishRun(completed) {
    state.finished = true;
    state.started = false;
    state.locked = true;
    var score = state.correctCount;
    var answered = state.answers.length;

    if (completed && score > state.best) { state.best = score; }
    state.plays += 1;
    saveStats();

    hideFooter();
    setProgress(completed ? 1 : answered / TOTAL);

    el.resultEmoji.textContent = completed ? (score === TOTAL ? '🏆' : score >= 7 ? '🎉' : '💪') : '💔';
    el.resultKicker.textContent = completed ? 'LESSON COMPLETE' : 'GAME OVER';
    el.resultTitle.textContent = completed ? (score === TOTAL ? '满分通关！' : '闯关完成！') : '生命值耗尽';
    el.resultDesc.textContent = completed
      ? (score === TOTAL ? '太强了！10 道题全对，你就是 KPP 路考小达人。' : '你已经完成全部 10 道题，看看解析，下次挑战满分。')
      : '别灰心！3 颗心用完了，回顾一下解析，再来一次一定行。';

    var minutes = 0;
    var seconds = 0;
    if (state.runStart) {
      var elapsed = Math.max(0, Math.round((Date.now() - state.runStart) / 1000));
      minutes = Math.floor(elapsed / 60);
      seconds = elapsed % 60;
    }
    var timeText = minutes > 0 ? minutes + '分' + seconds + '秒' : seconds + '秒';

    el.resultStats.innerHTML =
      stat(score + ' / ' + TOTAL, '答对题数') +
      stat(completed ? timeText : answered + ' / ' + TOTAL, completed ? '本局用时' : '已答题数') +
      stat(state.best + ' / ' + TOTAL, '最佳纪录');

    el.result.classList.add('is-open');
    el.result.setAttribute('aria-hidden', 'false');
    el.quizView.setAttribute('aria-hidden', 'true');
    el.quizView.inert = true;
    el.confetti.innerHTML = '';
    if (completed && score >= 7) { spawnConfetti(); }
    syncHearts();
    if (completed) { playWin(); }

    window.setTimeout(function () {
      try { el.restart.focus({ preventScroll: true }); } catch (err) { el.restart.focus(); }
    }, 80);
  }

  /* ---------- 打开 / 关闭 ---------- */
  function openQuiz() {
    if (state.open) { return; }
    ensureAudio();
    state.open = true;
    resetRun();
    renderBest();
    showIntro();
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('dkq-open');
    window.setTimeout(function () {
      try { el.start.focus({ preventScroll: true }); } catch (err) { el.start.focus(); }
    }, 80);
  }

  function closeQuiz() {
    if (!state.open) { return; }
    state.open = false;
    state.started = false;
    state.finished = true;
    state.locked = true;
    root.classList.remove('is-open');
    root.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('dkq-open');
    el.result.classList.remove('is-open');
    el.result.setAttribute('aria-hidden', 'true');
    el.quizView.inert = false;
    el.quizView.removeAttribute('aria-hidden');
    el.confetti.innerHTML = '';
    hideFooter();
    if (state.shakeTimer) {
      window.clearTimeout(state.shakeTimer);
      state.shakeTimer = 0;
    }
    el.shell.classList.remove('is-shaking');
    var entry = document.getElementById('dbKppEntryDesktop');
    if (entry) {
      try { entry.focus({ preventScroll: true }); } catch (err) { entry.focus(); }
    }
  }

  function toggleSound() {
    state.sound = !state.sound;
    saveSound();
    syncSound();
    if (state.sound) {
      ensureAudio();
      playTap();
    }
  }

  function openGuide() {
    closeQuiz();
    window.setTimeout(function () {
      if (typeof window.openPdf === 'function') {
        window.openPdf('PDF_BOOKS/Buku-KPP-Gabungan-Motokar-Dan-Motosikal.pdf', 'KPP 驾考官方指南 (2025)');
      }
    }, 140);
  }

  /* ---------- 键盘操作 ---------- */
  function onKeydown(e) {
    if (!state.open || e.defaultPrevented) { return; }
    if (e.ctrlKey || e.metaKey || e.altKey) { return; }
    var tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    var key = String(e.key || '');

    if (key === 'Escape') {
      e.preventDefault();
      closeQuiz();
      return;
    }
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) { return; }

    if (state.started && !state.finished && !state.locked) {
      var idx = -1;
      if (key === '1' || key.toLowerCase() === 'a') { idx = 0; }
      else if (key === '2' || key.toLowerCase() === 'b') { idx = 1; }
      else if (key === '3' || key.toLowerCase() === 'c') { idx = 2; }
      if (idx >= 0) {
        var q = QUESTIONS[state.index];
        if (q && idx < q.options.length) {
          e.preventDefault();
          choose(idx);
        }
      }
      return;
    }

    if (state.started && state.locked && (key === 'Enter' || key === ' ' || key === 'Spacebar')) {
      e.preventDefault();
      nextStep();
    }
  }

  /* ---------- 主站入口注入（只新增节点，不改原代码） ---------- */
  function injectDesktopEntry() {
    if (document.getElementById('dbKppEntryDesktop')) { return true; }
    var links = document.querySelector('#homeTab .home-card--work .home-links');
    if (!links) { return false; }

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'dbKppEntryDesktop';
    btn.className = 'home-link dkq-entry-link';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-label', '打开 KPP 驾考闯关，Duolingo 风格驾考答题游戏');

    var emoji = document.createElement('span');
    emoji.className = 'home-link-emoji dkq-entry-emoji';
    emoji.setAttribute('aria-hidden', 'true');
    emoji.textContent = '🛣️';

    var text = document.createElement('span');
    text.className = 'dkq-entry-text';

    var title = document.createElement('strong');
    title.appendChild(document.createTextNode('KPP 驾考闯关 '));
    var badge = document.createElement('span');
    badge.className = 'dkq-entry-new';
    badge.textContent = 'NEW';
    title.appendChild(badge);

    var sub = document.createElement('small');
    sub.textContent = '10 道题 · 3 条命';

    text.appendChild(title);
    text.appendChild(sub);

    var arrow = document.createElement('span');
    arrow.className = 'home-link-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';

    btn.appendChild(emoji);
    btn.appendChild(text);
    btn.appendChild(arrow);
    btn.addEventListener('click', openQuiz);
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

    for (var j = 0; j < work.cards.length; j++) {
      var card = work.cards[j];
      if (card && (card.val === 'openDuoBangKppQuiz' || card.title === 'KPP 驾考闯关')) {
        return true;
      }
    }

    work.cards.push({
      emoji: '🛣️',
      title: 'KPP 驾考闯关',
      desc: 'Duolingo 风格 · 10 道 KPP 路考闯关',
      act: 'action',
      val: 'openDuoBangKppQuiz'
    });
    if (typeof api.refresh === 'function') { api.refresh(); }
    return true;
  }

  function bootEntries() {
    injectDesktopEntry();
    injectMobileEntry();
    var tries = 0;
    var timer = window.setInterval(function () {
      tries += 1;
      var desktopOk = injectDesktopEntry();
      var mobileOk = injectMobileEntry();
      if ((desktopOk && mobileOk) || tries >= 20) {
        window.clearInterval(timer);
      }
    }, 250);
  }

  /* ---------- 对外 API ---------- */
  window.openDuoBangKppQuiz = openQuiz;
  window.closeDuoBangKppQuiz = closeQuiz;
  window.DuoBangKppQuiz = {
    mounted: true,
    version: '1.0.0',
    open: openQuiz,
    close: closeQuiz,
    start: startQuiz,
    getState: function () {
      return {
        open: state.open,
        started: state.started,
        finished: state.finished,
        index: state.index,
        hearts: state.hearts,
        correctCount: state.correctCount,
        wrongCount: state.wrongCount,
        answered: state.answers.length,
        streak: state.streak,
        best: state.best,
        plays: state.plays,
        sound: state.sound,
        resultOpen: el.result.classList.contains('is-open')
      };
    },
    getQuestions: function () {
      return QUESTIONS.map(function (q) {
        return {
          id: q.id,
          q: q.q,
          options: q.options.slice(),
          answer: q.answer,
          explain: q.explain,
          tag: q.tag,
          kind: q.kind,
          sign: q.sign || ''
        };
      });
    },
    questions: QUESTIONS,
    constants: { TOTAL: TOTAL, HEARTS: TOTAL_HEARTS }
  };

  /* ---------- 初始化 ---------- */
  el.close.addEventListener('click', closeQuiz);
  el.sound.addEventListener('click', toggleSound);
  el.start.addEventListener('click', startQuiz);
  el.guide.addEventListener('click', openGuide);
  el.next.addEventListener('click', nextStep);
  el.restart.addEventListener('click', function () {
    closeResult();
    startQuiz();
  });
  el.exit.addEventListener('click', closeQuiz);
  root.addEventListener('click', function (e) {
    if (e.target === root) { closeQuiz(); }
  });
  document.addEventListener('keydown', onKeydown);

  initHearts();
  syncSound();
  renderBest();
  showIntro();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootEntries);
  } else {
    bootEntries();
  }

})();
