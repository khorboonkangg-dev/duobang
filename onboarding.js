/* ============================================================
   DuoBang 多帮 · 新手引导 · 5 分钟基础培训
   源: index.html 第 29359-29839 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ==================== 新手引导 · 5 分钟基础培训 ====================
   仅通过 DOM / localStorage 控制引导层，不触碰 3D 物理与渲染逻辑。
   任务一：点击 3D 引擎火花塞（监听 #engine-explode-hint 文案）
   任务二：点击电瓶正极 + 灯泡接线柱点亮灯泡（监听 #csStatus[data-state="on"]）
   任务三：烟花 + 徽章弹窗，写入 duobang_onboarding_done
================================================================= */
(function () {
  'use strict';

  var DONE_KEY = 'duobang_onboarding_done';
  var XP_PER_TASK = 50;

  var studyTab = document.getElementById('studyTab');
  var root = document.getElementById('dbOnboarding');
  if (!studyTab || !root) { return; }

  var engine = document.getElementById('engine-container');
  var engineCard = engine ? engine.closest('.card') : null;
  var circuit = document.getElementById('circuitSandbox');
  var circuitCard = circuit ? circuit.closest('.card') : null;
  var engineHint = document.getElementById('engine-explode-hint');
  var csStatus = document.getElementById('csStatus');
  var csStage = document.getElementById('csStage');

  var panel = document.getElementById('dbObPanel');
  var stepEl = document.getElementById('dbObStep');
  var titleEl = document.getElementById('dbObTitle');
  var descEl = document.getElementById('dbObDesc');
  var subEl = document.getElementById('dbObSub');
  var tipEl = document.getElementById('dbObTip');
  var xpEl = document.getElementById('dbObXp');
  var barEl = document.getElementById('dbObBar');
  var dots = root.querySelectorAll('.db-ob-dot');
  var skipBtn = document.getElementById('dbObSkip');
  var toastEl = document.getElementById('dbObToast');
  var rewardEl = document.getElementById('dbObReward');
  var confettiEl = document.getElementById('dbObConfetti');
  var enterBtn = document.getElementById('dbObEnter');
  var sparkHintEl = null;

  var state = {
    active: false,
    step: 1,
    xp: 0,
    step1Done: false,
    step2Done: false,
    prepared: false,
    prepAttempts: 0,
    rewardOpen: false,
    advanceTimer: null,
    toastTimer: null,
    prepTimer: null,
    lastStudyActive: studyTab.classList.contains('active')
  };

  function isDone() {
    try { return window.localStorage.getItem(DONE_KEY) === 'true'; } catch (e) { return false; }
  }
  function setDone() {
    try { window.localStorage.setItem(DONE_KEY, 'true'); } catch (e) { /* 隐私模式忽略 */ }
  }

  function openRoot() {
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
  }
  function closeRoot() {
    root.classList.remove('is-open');
    root.setAttribute('aria-hidden', 'true');
  }

  function showToast(text) {
    if (!toastEl) { return; }
    if (state.toastTimer) { clearTimeout(state.toastTimer); }
    toastEl.textContent = text;
    toastEl.classList.remove('show');
    void toastEl.offsetWidth;
    toastEl.classList.add('show');
    state.toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
      state.toastTimer = null;
    }, 1900);
  }

  function renderProgress() {
    var s = state.step;
    if (stepEl) { stepEl.textContent = 'STEP ' + s + ' / 3'; }
    for (var i = 0; i < dots.length; i++) {
      dots[i].className = 'db-ob-dot' + (i < s - 1 ? ' done' : (i === s - 1 ? ' active' : ''));
    }
    if (barEl) { barEl.style.width = (s / 3 * 100) + '%'; }
    if (xpEl) { xpEl.textContent = '⭐ 经验 +' + state.xp; }
  }

  function setTarget(step) {
    if (engineCard) { engineCard.classList.remove('db-ob-target'); }
    if (circuitCard) { circuitCard.classList.remove('db-ob-target'); }
    if (step === 1 && engineCard) { engineCard.classList.add('db-ob-target'); }
    if (step === 2 && circuitCard) { circuitCard.classList.add('db-ob-target'); }
    studyTab.classList.toggle('db-onboarding-circuit', step === 2);
    studyTab.classList.add('db-onboarding-active');
  }

  function scrollToEl(el) {
    if (!el) { return; }
    setTimeout(function () {
      if (!state.active || !studyTab.classList.contains('active')) { return; }
      var rect = el.getBoundingClientRect();
      var reserve = (panel ? panel.offsetHeight : 220) + 60;
      var space = window.innerHeight - reserve;
      var top = window.pageYOffset + rect.top - Math.max(16, (space - rect.height) / 2);
      try {
        window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
      } catch (e) {
        window.scrollTo(0, Math.max(0, top));
      }
    }, 90);
  }

  function removeSparkHint() {
    if (sparkHintEl && sparkHintEl.parentNode) { sparkHintEl.parentNode.removeChild(sparkHintEl); }
    sparkHintEl = null;
    var stray = document.getElementById('dbObSparkHint');
    if (stray && stray.parentNode) { stray.parentNode.removeChild(stray); }
  }

  function addSparkHint() {
    if (!engine || sparkHintEl || state.step1Done) { return; }
    if (engine.getAttribute('data-engine-state') !== 'ready') { return; }
    sparkHintEl = document.createElement('div');
    sparkHintEl.className = 'db-ob-sparkhint';
    sparkHintEl.id = 'dbObSparkHint';
    sparkHintEl.textContent = '👉 找出两侧的【黄色火花塞】点一下';
    engine.appendChild(sparkHintEl);
  }

  function removeTermHint() {
    if (!circuit) { return; }
    var hinted = circuit.querySelectorAll('.db-ob-term-hint');
    for (var i = 0; i < hinted.length; i++) { hinted[i].classList.remove('db-ob-term-hint'); }
  }

  function updateEngineSub() {
    if (!subEl || state.step !== 1) { return; }
    var s = engine ? engine.getAttribute('data-engine-state') : '';
    if (s === 'ready') {
      subEl.textContent = '✅ 引擎已就绪 · 左右拖动可旋转视角，点击两侧黄色火花塞';
      addSparkHint();
    } else if (s === 'error' || s === 'placeholder') {
      subEl.textContent = '⚠️ 3D 引擎暂时加载失败；可点「跳过引导」继续，或刷新页面重试';
    } else {
      subEl.textContent = '⏳ 正在加载 3D 引擎（首次约 71 MB），加载完成后即可点击火花塞…';
    }
  }

  function setStepContent(step) {
    if (!titleEl) { return; }
    if (step === 1) {
      titleEl.textContent = '🔧 第一课 · 3D 引擎拆解';
      descEl.textContent = '👋 欢迎！这是你的第一台 V8 引擎。请点击画面中【黄色的火花塞】，把它拆下来。';
      tipEl.textContent = '提示：火花塞分布在引擎两侧，点中任意一支都算完成；先拖动旋转视角也可以。';
      updateEngineSub();
    } else if (step === 2) {
      titleEl.textContent = '⚡ 第二课 · 点亮第一盏灯';
      descEl.textContent = '⚡ 现在，把【红色】的线连接到电源的正极。';
      tipEl.textContent = '提示：电瓶负极已经接好，只差正极这一步；通电后导线会变红、灯泡亮起。';
      if (state.prepared) {
        subEl.textContent = '✅ 电路已就绪：先点电瓶红色 + 接线柱，再点灯泡上闪动的另一个接线柱';
      } else {
        subEl.textContent = '🧰 正在布置电路：左侧电源 · 右侧灯泡…';
      }
    }
  }

  function showStep(step) {
    state.step = step;
    studyTab.classList.add('db-onboarding-active');
    setStepContent(step);
    renderProgress();
    setTarget(step);
    if (!studyTab.classList.contains('active')) { return; }
    openRoot();
    if (step === 1) {
      addSparkHint();
      updateEngineSub();
      scrollToEl(engineCard);
      removeTermHint();
    } else if (step === 2) {
      removeSparkHint();
      scrollToEl(csStage || circuitCard);
      prepareCircuit();
    } else if (step === 3) {
      openReward();
    }
  }

  function buildConfetti() {
    if (!confettiEl) { return; }
    confettiEl.innerHTML = '';
    var colors = ['#f43f5e', '#fb923c', '#fbbf24', '#34d399', '#38bdf8', '#a78bfa', '#f472b6'];
    for (var i = 0; i < 84; i++) {
      var piece = document.createElement('i');
      piece.style.left = (Math.random() * 100).toFixed(2) + '%';
      piece.style.background = colors[i % colors.length];
      piece.style.width = (5 + Math.random() * 7).toFixed(1) + 'px';
      piece.style.height = (9 + Math.random() * 11).toFixed(1) + 'px';
      piece.style.animationDuration = (2.6 + Math.random() * 2.6).toFixed(2) + 's';
      piece.style.animationDelay = (Math.random() * 2.4).toFixed(2) + 's';
      piece.style.setProperty('--drift', (Math.random() * 240 - 120).toFixed(0) + 'px');
      if (Math.random() > 0.72) { piece.style.borderRadius = '50%'; }
      confettiEl.appendChild(piece);
    }
  }

  function openReward() {
    if (!rewardEl || state.rewardOpen) { return; }
    state.rewardOpen = true;
    closeRoot();
    removeSparkHint();
    buildConfetti();
    rewardEl.classList.add('show');
    rewardEl.setAttribute('aria-hidden', 'false');
    if (enterBtn) {
      try { enterBtn.focus({ preventScroll: true }); } catch (e) { try { enterBtn.focus(); } catch (e2) { /* noop */ } }
    }
  }

  function prepareCircuit() {
    if (state.prepared) { return; }
    if (state.prepTimer) { clearTimeout(state.prepTimer); state.prepTimer = null; }
    if (!state.active || state.step !== 2) { return; }
    var cs = window.__circuitSandbox;
    if (!cs || !csStage || !circuit) { retryPrep(); return; }
    var r = csStage.getBoundingClientRect();
    if (r.width < 120 || r.height < 120) { retryPrep(); return; }
    try {
      cs.clear();
      var w = r.width;
      var h = r.height;
      var bw = 142, bh = 86, lw = 96, lh = 104;
      var bx = 18;
      var by = Math.max(14, Math.round((h - bh) / 2) - 12);
      var lx = Math.round(w - lw - 18);
      var ly = Math.max(14, Math.round((h - lh) / 2) - 6);
      if (lx - (bx + bw) < 18) {
        bx = 12;
        lx = 12;
        by = 14;
        ly = Math.min(h - lh - 10, by + bh + 26);
      }
      var batId = cs.addPart('battery12', bx, by);
      var bulbId = cs.addPart('bulb12', lx, ly);
      if (!batId || !bulbId) { throw new Error('addPart returned null'); }
      cs.connect(batId, 'neg', bulbId, 'neg');
      cs.solve();
      state.prepared = true;
      state.prepAttempts = 0;
      var posTerm = circuit.querySelector('.cs-part[data-part-id="' + batId + '"] .cs-term--pos');
      if (posTerm) {
        posTerm.classList.add('db-ob-term-hint');
        posTerm.setAttribute('aria-label', '电瓶正极接线柱：先点这里，再点灯泡接线柱');
      }
      var bulbPos = circuit.querySelector('.cs-part[data-part-id="' + bulbId + '"] .cs-term--pos');
      if (bulbPos) { bulbPos.classList.add('db-ob-term-hint'); }
      if (state.step === 2 && subEl) {
        subEl.textContent = '✅ 电路已就绪：先点电瓶红色 + 接线柱，再点灯泡上闪动的另一个接线柱';
      }
    } catch (err) {
      if (window.console && console.warn) { console.warn('[onboarding] circuit prepare failed:', err); }
      retryPrep();
    }
  }

  function retryPrep() {
    if (state.prepared || !state.active || state.step !== 2) { return; }
    state.prepAttempts += 1;
    if (state.prepAttempts > 50) { return; }
    state.prepTimer = setTimeout(prepareCircuit, 160);
  }

  function markStep(n) {
    if (n === 1) {
      if (state.step1Done) { return; }
      state.step1Done = true;
      removeSparkHint();
    } else if (n === 2) {
      if (state.step2Done) { return; }
      state.step2Done = true;
      removeTermHint();
    } else {
      return;
    }
    state.xp = Math.min(100, n * XP_PER_TASK);
    renderProgress();
    showToast('✨ 叮！+50 经验');
    if (state.advanceTimer) { clearTimeout(state.advanceTimer); }
    var next = n + 1;
    state.advanceTimer = setTimeout(function () {
      state.advanceTimer = null;
      if (!state.active || isDone()) { return; }
      showStep(next);
    }, 1150);
  }

  function checkStep1() {
    if (!state.active || state.step !== 1 || state.step1Done || !engineHint) { return; }
    var text = engineHint.textContent || '';
    if (text.indexOf('已拆解') >= 0 && (text.indexOf('火花塞') >= 0 || /spark/i.test(text))) { markStep(1); }
  }

  function checkStep2() {
    if (!state.active || state.step !== 2 || state.step2Done) { return; }
    var live = !!(csStatus && csStatus.getAttribute('data-state') === 'on');
    if (!live && window.__circuitSandbox) {
      try {
        var metrics = window.__circuitSandbox.metrics();
        live = !!(metrics && metrics.status === 'on');
      } catch (e) { live = false; }
    }
    if (live) { markStep(2); }
  }

  function tick() {
    if (!state.active || isDone()) { return; }
    checkStep1();
    checkStep2();
  }

  function start() {
    if (state.active || isDone()) { return; }
    if (!studyTab.classList.contains('active')) { return; }
    state.active = true;
    state.step = state.step || 1;
    studyTab.classList.add('db-onboarding-active');
    openRoot();
    showStep(state.step);
  }

  function resume() {
    if (!state.active || isDone()) { return; }
    if (state.rewardOpen) {
      if (rewardEl) {
        rewardEl.classList.add('show');
        rewardEl.setAttribute('aria-hidden', 'false');
      }
      return;
    }
    openRoot();
    if (state.step === 3) { openReward(); return; }
    showStep(state.step);
  }

  function suspend() {
    if (!state.active) { return; }
    closeRoot();
    if (state.rewardOpen && rewardEl) {
      rewardEl.classList.remove('show');
      rewardEl.setAttribute('aria-hidden', 'true');
    }
  }

  function cleanup() {
    if (state.advanceTimer) { clearTimeout(state.advanceTimer); state.advanceTimer = null; }
    if (state.prepTimer) { clearTimeout(state.prepTimer); state.prepTimer = null; }
    state.active = false;
    state.rewardOpen = false;
    studyTab.classList.remove('db-onboarding-active');
    studyTab.classList.remove('db-onboarding-circuit');
    if (engineCard) { engineCard.classList.remove('db-ob-target'); }
    if (circuitCard) { circuitCard.classList.remove('db-ob-target'); }
    removeSparkHint();
    removeTermHint();
    closeRoot();
    if (rewardEl) {
      rewardEl.classList.remove('show');
      rewardEl.setAttribute('aria-hidden', 'true');
    }
    if (confettiEl) { confettiEl.innerHTML = ''; }
    if (toastEl) { toastEl.classList.remove('show'); }
  }

  function finish() {
    setDone();
    cleanup();
    showToast('🎉 已解锁全部功能，开始自由探索吧！');
  }

  function skip() {
    setDone();
    cleanup();
    showToast('已跳过引导，可自由探索学习中心');
  }

  function onStudyActive() {
    if (isDone()) { return; }
    if (state.active) {
      resume();
      return;
    }
    setTimeout(start, 520);
  }

  if (skipBtn) {
    skipBtn.addEventListener('click', function (e) {
      e.preventDefault();
      skip();
    });
  }
  if (enterBtn) {
    enterBtn.addEventListener('click', function (e) {
      e.preventDefault();
      finish();
    });
  }

  /* 任务二期间防止误删元件 / 误连灯泡负极造成短路 */
  function guardCircuitEdits(e) {
    if (!state.active || state.step !== 2) { return; }
    if (circuit && circuit.contains(e.target)) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  document.addEventListener('contextmenu', guardCircuitEdits, true);
  document.addEventListener('dblclick', guardCircuitEdits, true);
  document.addEventListener('click', function (e) {
    if (!state.active || state.step !== 2 || !circuit) { return; }
    var t = e.target;
    if (!t || !t.closest) { return; }
    var negTerm = t.closest('.cs-part[data-kind="bulb12"] .cs-term--neg');
    if (!negTerm) { return; }
    var selected = circuit.querySelector('.cs-term.is-selected');
    if (selected) {
      e.preventDefault();
      e.stopPropagation();
      showToast('👉 请点灯泡上另一个没接线的接线柱');
    }
  }, true);

  window.addEventListener('duobang:tab-changed', function (e) {
    var tab = e && e.detail ? e.detail.tab : '';
    if (tab === 'study') { onStudyActive(); }
    else { suspend(); }
  });

  if (window.MutationObserver) {
    new MutationObserver(function () {
      var activeNow = studyTab.classList.contains('active');
      if (activeNow === state.lastStudyActive) { return; }
      state.lastStudyActive = activeNow;
      if (activeNow) { onStudyActive(); }
      else { suspend(); }
    }).observe(studyTab, { attributes: true, attributeFilter: ['class'] });
  }

  if (window.MutationObserver && engine) {
    new MutationObserver(function () {
      if (state.step === 1) { updateEngineSub(); }
      if (engine.getAttribute('data-engine-state') === 'ready') { addSparkHint(); }
    }).observe(engine, { attributes: true, attributeFilter: ['data-engine-state'] });
  }

  if (window.MutationObserver && engineHint) {
    new MutationObserver(checkStep1).observe(engineHint, { childList: true, characterData: true, subtree: true });
  }

  if (window.MutationObserver && csStatus) {
    new MutationObserver(checkStep2).observe(csStatus, { attributes: true, attributeFilter: ['data-state'] });
  }

  setInterval(tick, 400);

  if (studyTab.classList.contains('active')) {
    setTimeout(start, 700);
  }
  window.addEventListener('load', function () {
    if (studyTab.classList.contains('active')) { setTimeout(start, 700); }
  });
})();
