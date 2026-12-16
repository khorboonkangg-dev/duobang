/* ============================================================
   DuoBang · 街机训练营 / 100M DASH
   单机版 2D 侧视 100 米短跑 · Canvas 2D
   独立模块：不修改 3D 渲染核心，成绩写入 window.DuoBangTrack
   ============================================================ */
(function () {
  'use strict';

  var VERSION = '1.0.0';
  var initialized = false;
  var overlay = null;
  var stage = null;
  var canvas = null;
  var ctx = null;
  var rafId = 0;
  var lastFrame = 0;
  var resizeObserver = null;
  var audioCtx = null;
  var timers = [];
  var lastPointerAt = 0;
  var els = {};
  var view = { w: 0, h: 0, dpr: 1, ground: 0, trackTop: 0, scale: 44, runnerX: 0 };

  var state = {
    phase: 'idle',
    distance: 0,
    velocity: 0,
    stamina: 100,
    steps: 0,
    misfires: 0,
    lastFoot: null,
    lastStepAt: 0,
    raceStartedAt: 0,
    elapsed: 0,
    reaction: null,
    topSpeed: 0,
    animPhase: 0,
    stepFlash: 0,
    rhythmLabel: '待命',
    rhythmClass: '',
    dust: [],
    confetti: [],
    saved: null,
    final: null,
    pbNew: false,
    returnFocus: null
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function round2(value) {
    return Math.round(Number(value) * 100) / 100;
  }

  function formatSeconds(value) {
    var number = Number(value);
    if (!isFinite(number)) return '—';
    return number.toFixed(2);
  }

  function nowMs() {
    return window.performance && typeof window.performance.now === 'function'
      ? window.performance.now()
      : Date.now();
  }

  function setText(element, text) {
    if (!element) return;
    var next = String(text);
    if (element.textContent !== next) element.textContent = next;
  }

  function getTrack() {
    return window.DuoBangTrack || null;
  }

  function athleteName() {
    try {
      var raw = window.localStorage ? window.localStorage.getItem('duobang_track_profile') : '';
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.name === 'string' && parsed.name.trim()) {
          return parsed.name.trim();
        }
      }
    } catch (error) {
      /* 忽略读取失败 */
    }
    return '我';
  }

  function getBest100() {
    var track = getTrack();
    if (!track || typeof track.getPBs !== 'function') return null;
    var list = null;
    try {
      list = track.getPBs(athleteName());
    } catch (error) {
      return null;
    }
    if (!list || !list.length) return null;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (item && item.event && item.event.id === '100m' && item.record) {
        return item.record;
      }
    }
    return null;
  }

  function todayKey() {
    var date = new Date();
    function pad(value) {
      return value < 10 ? '0' + value : String(value);
    }
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function refreshPb() {
    var best = getBest100();
    if (els.pb) {
      setText(els.pb, best ? formatSeconds(best.value) + 's' : '—');
    }
    var meta = byId('ahMetaArcade');
    if (meta) {
      setText(meta, best ? 'PB ' + formatSeconds(best.value) + ' 秒' : '100米 · 单机挑战');
    }
    return best;
  }

  /* ---------- 轻量音效（用户点击后才创建 AudioContext） ---------- */

  function ensureAudio() {
    try {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      if (!audioCtx) audioCtx = new Ctor();
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume();
      }
      return audioCtx;
    } catch (error) {
      return null;
    }
  }

  function tone(frequency, duration, type, volume, delay, slideTo) {
    var audio = ensureAudio();
    if (!audio) return;
    try {
      var start = audio.currentTime + (delay || 0);
      var oscillator = audio.createOscillator();
      var gain = audio.createGain();
      oscillator.type = type || 'square';
      oscillator.frequency.setValueAtTime(frequency, start);
      if (slideTo) {
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), start + duration);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume || 0.04), start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch (error2) {
      /* 静音环境不阻塞游戏 */
    }
  }

  function playStartBlip() {
    tone(520, 0.08, 'square', 0.035);
  }

  function playReadyBlip() {
    tone(620, 0.09, 'square', 0.04);
    tone(620, 0.09, 'square', 0.025, 0.14);
  }

  function playGun() {
    tone(180, 0.12, 'sawtooth', 0.09, 0, 70);
    tone(1040, 0.16, 'square', 0.045, 0.01, 520);
  }

  function playFalseStart() {
    tone(160, 0.28, 'sawtooth', 0.07, 0, 80);
  }

  function playFinish() {
    var notes = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++) {
      tone(notes[i], 0.22, 'triangle', 0.045, i * 0.085);
    }
  }

  /* ---------- DOM ---------- */

  function cacheDom() {
    overlay = byId('arcadeOverlay');
    stage = byId('arcadeStage');
    canvas = byId('arcadeCanvas');
    els.shell = byId('arcadeShell');
    els.call = byId('arcadeCall');
    els.subcall = byId('arcadeSubcall');
    els.lights = byId('arcadeLights');
    els.intro = byId('arcadeIntro');
    els.result = byId('arcadeResult');
    els.falsePanel = byId('arcadeFalse');
    els.pb = byId('arcadePb');
    els.distance = byId('arcadeDistance');
    els.progress = byId('arcadeProgress');
    els.time = byId('arcadeTime');
    els.speed = byId('arcadeSpeed');
    els.stamina = byId('arcadeStamina');
    els.staminaWrap = document.querySelector('.arcade-stamina');
    els.staminaText = byId('arcadeStaminaText');
    els.rhythm = byId('arcadeRhythm');
    els.steps = byId('arcadeSteps');
    els.start = byId('arcadeStart');
    els.again = byId('arcadeAgain');
    els.exit = byId('arcadeExit');
    els.close = byId('arcadeClose');
    els.falseRetry = byId('arcadeFalseRetry');
    els.footL = byId('arcadeFootL');
    els.footR = byId('arcadeFootR');
    els.resultKicker = byId('arcadeResultKicker');
    els.medal = byId('arcadeMedal');
    els.resultTime = byId('arcadeResultTime');
    els.resultPb = byId('arcadeResultPb');
    els.resultStats = byId('arcadeResultStats');
  }

  function bindEvents() {
    if (els.close) els.close.addEventListener('click', close);
    if (els.start) els.start.addEventListener('click', beginRace);
    if (els.again) els.again.addEventListener('click', beginRace);
    if (els.exit) els.exit.addEventListener('click', close);
    if (els.falseRetry) els.falseRetry.addEventListener('click', beginRace);

    bindFootButton(els.footL, 'L');
    bindFootButton(els.footR, 'R');

    document.addEventListener('keydown', onKeyDown, false);
    window.addEventListener('resize', resizeCanvas, false);
    document.addEventListener('visibilitychange', function () {
      lastFrame = 0;
    }, false);

    if (window.ResizeObserver && stage) {
      resizeObserver = new ResizeObserver(function () {
        resizeCanvas();
      });
      resizeObserver.observe(stage);
    }
  }

  function bindFootButton(button, foot) {
    if (!button) return;
    button.addEventListener('pointerdown', function (event) {
      if (typeof event.button === 'number' && event.button !== 0) return;
      event.preventDefault();
      lastPointerAt = nowMs();
      step(foot);
    }, false);
    button.addEventListener('click', function () {
      /* 键盘触发 button 的 click（detail=0）时补充；鼠标/触摸已由 pointerdown 处理 */
      if (nowMs() - lastPointerAt < 650) return;
      step(foot);
    }, false);
  }

  function onKeyDown(event) {
    if (!overlay || overlay.hidden) return;
    var key = (event.key || '').toLowerCase();
    var code = event.code || '';

    if (key === 'escape' || code === 'Escape') {
      event.preventDefault();
      close();
      return;
    }

    if (event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (key === 'a' || code === 'KeyA') {
      event.preventDefault();
      step('L');
    } else if (key === 'd' || code === 'KeyD') {
      event.preventDefault();
      step('R');
    }
  }

  /* ---------- 视图尺寸 / Canvas ---------- */

  function resizeCanvas() {
    if (!canvas || !stage || !ctx) return;
    var rect = stage.getBoundingClientRect();
    if (!rect || rect.width < 2 || rect.height < 2) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var width = Math.round(rect.width);
    var height = Math.round(rect.height);
    var pixelWidth = Math.round(width * dpr);
    var pixelHeight = Math.round(height * dpr);

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    view.w = width;
    view.h = height;
    view.dpr = dpr;
    view.ground = Math.round(height * 0.80);
    view.trackTop = Math.round(height * 0.51);
    view.scale = clamp(width / 15, 32, 76);
    view.runnerX = Math.round(width * 0.30);
    draw(nowMs());
  }

  function clearTimers() {
    for (var i = 0; i < timers.length; i++) {
      window.clearTimeout(timers[i]);
    }
    timers.length = 0;
  }

  function later(fn, delay) {
    timers.push(window.setTimeout(fn, delay));
  }

  /* ---------- 状态机 ---------- */

  function setLights(mode) {
    if (!els.lights) return;
    var cls = 'arcade-lights';
    if (mode === 'off' || mode === 'red' || mode === 'green') cls += ' is-on';
    if (mode === 'red') cls += ' is-red';
    if (mode === 'green') cls += ' is-green';
    els.lights.className = cls;
  }

  function setCall(text, sub, on, go) {
    if (els.call) {
      setText(els.call, text || '');
      els.call.classList.toggle('is-on', !!on);
      els.call.classList.toggle('is-go', !!go);
    }
    if (els.subcall) {
      setText(els.subcall, sub || '');
      els.subcall.classList.toggle('is-on', !!on && !!sub);
    }
  }

  function setRhythm(label, cls) {
    state.rhythmLabel = label || '—';
    state.rhythmClass = cls || '';
    if (els.rhythm) {
      els.rhythm.className = 'arcade-rhythm ' + (cls || '');
      setText(els.rhythm, state.rhythmLabel);
    }
  }

  function setControlsEnabled(enabled) {
    if (els.footL) els.footL.disabled = !enabled;
    if (els.footR) els.footR.disabled = !enabled;
  }

  function resetRun() {
    clearTimers();
    state.phase = 'idle';
    state.distance = 0;
    state.velocity = 0;
    state.stamina = 100;
    state.steps = 0;
    state.misfires = 0;
    state.lastFoot = null;
    state.lastStepAt = 0;
    state.raceStartedAt = 0;
    state.elapsed = 0;
    state.reaction = null;
    state.topSpeed = 0;
    state.animPhase = 0;
    state.stepFlash = 0;
    state.dust = [];
    state.confetti = [];
    state.saved = null;
    state.final = null;
    state.pbNew = false;
    setCall('', '', false, false);
    setLights('none');
    setControlsEnabled(false);
    setRhythm('待命', '');
    updateHud();
    draw(nowMs());
  }

  function showIntro() {
    if (els.intro) els.intro.hidden = false;
    if (els.result) els.result.hidden = true;
    if (els.falsePanel) els.falsePanel.hidden = true;
    if (stage) stage.classList.remove('is-shaking');
    updateHud();
  }

  function open(trigger) {
    if (!initialized) init();
    if (!overlay) return;
    if (!overlay.hidden) return;
    state.returnFocus = trigger || document.activeElement;
    overlay.hidden = false;
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('arcade-lock');
    resetRun();
    showIntro();
    refreshPb();
    resizeCanvas();
    later(function () { resizeCanvas(); }, 50);
    later(function () {
      if (els.start) {
        try { els.start.focus({ preventScroll: true }); } catch (error) { try { els.start.focus(); } catch (error2) { /* 忽略 */ } }
      }
    }, 90);
    if (!rafId) {
      lastFrame = 0;
      rafId = window.requestAnimationFrame(frame);
    }
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    clearTimers();
    state.phase = 'idle';
    state.velocity = 0;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('arcade-lock');
    if (state.returnFocus && typeof state.returnFocus.focus === 'function') {
      try { state.returnFocus.focus({ preventScroll: true }); } catch (error) { /* 忽略 */ }
    }
    state.returnFocus = null;
  }

  function beginRace() {
    if (!overlay || overlay.hidden) return;
    ensureAudio();
    playStartBlip();
    clearTimers();
    resetRun();
    if (els.intro) els.intro.hidden = true;
    if (els.result) els.result.hidden = true;
    if (els.falsePanel) els.falsePanel.hidden = true;
    if (stage) stage.classList.remove('is-shaking');
    state.phase = 'set';
    setControlsEnabled(true);
    setLights('off');
    setCall('各就各位', '双脚就位 · 听发令枪', true, false);
    updateHud();

    later(function () {
      if (state.phase !== 'set') return;
      state.phase = 'ready';
      setLights('red');
      setCall('预备', '红灯亮起 · 不要抢跑', true, false);
      playReadyBlip();
      later(function () {
        if (state.phase !== 'ready') return;
        state.phase = 'running';
        state.raceStartedAt = nowMs();
        state.lastStepAt = state.raceStartedAt;
        state.elapsed = 0;
        setLights('green');
        setCall('砰！', '全力冲刺！', true, true);
        playGun();
        later(function () {
          if (state.phase === 'running') setCall('', '', false, false);
        }, 850);
      }, 1000 + Math.random() * 1100);
    }, 850);
  }

  function falseStart() {
    if (state.phase !== 'set' && state.phase !== 'ready') return;
    clearTimers();
    state.phase = 'false';
    setControlsEnabled(false);
    setLights('red');
    setCall('', '', false, false);
    setRhythm('抢跑', 'is-spam');
    playFalseStart();
    if (els.falsePanel) els.falsePanel.hidden = false;
    if (stage) {
      stage.classList.remove('is-shaking');
      void stage.offsetWidth;
      stage.classList.add('is-shaking');
      later(function () { if (stage) stage.classList.remove('is-shaking'); }, 380);
    }
  }

  function evaluateRhythm(interval) {
    if (interval < 100) {
      return { label: '乱按！', cls: 'is-spam', factor: 0.72, cost: 4.4, recover: 0 };
    }
    if (interval < 145) {
      return { label: '太快', cls: 'is-spam', factor: 0.86, cost: 2.9, recover: 0 };
    }
    if (interval < 178) {
      return { label: '良好', cls: 'is-good', factor: 1.0, cost: 1.5, recover: 0.08 };
    }
    if (interval <= 330) {
      return { label: '完美节奏', cls: 'is-perfect', factor: 1.16, cost: 0.35, recover: 0.95 };
    }
    if (interval <= 520) {
      return { label: '偏慢', cls: 'is-slow', factor: 0.92, cost: 0.2, recover: 0.7 };
    }
    return { label: '太慢', cls: 'is-slow', factor: 0.8, cost: 0.1, recover: 0.9 };
  }

  function step(foot) {
    if (!overlay || overlay.hidden) return;

    if (state.phase === 'set' || state.phase === 'ready') {
      falseStart();
      return;
    }
    if (state.phase !== 'running') return;

    var now = nowMs();
    var firstStep = state.steps === 0;

    if (state.lastFoot === foot) {
      state.misfires += 1;
      state.stamina = clamp(state.stamina - 1.4, 0, 100);
      state.velocity *= 0.95;
      state.stepFlash = 1;
      setRhythm('换脚！', 'is-spam');
      flashFoot(foot, true);
      state.lastStepAt = now;
      updateHud();
      return;
    }

    var interval = state.lastStepAt ? now - state.lastStepAt : 220;
    state.lastStepAt = now;
    state.lastFoot = foot;
    state.steps += 1;
    state.stepFlash = 1;
    state.animPhase += 1.25;

    if (firstStep) {
      state.reaction = clamp((now - state.raceStartedAt) / 1000, 0, 3);
      state.velocity += 1.4;
      setRhythm('起跑', 'is-start');
    } else {
      var rhythm = evaluateRhythm(interval);
      state.stamina = clamp(state.stamina + rhythm.recover - rhythm.cost, 0, 100);
      var staminaFactor = 0.55 + 0.45 * (state.stamina / 100);
      state.velocity += 1.9 * staminaFactor * rhythm.factor;
      setRhythm(rhythm.label, rhythm.cls);
    }

    var cap = 4.4 + 7.0 * (state.stamina / 100);
    if (state.velocity > cap) state.velocity = cap;

    spawnDust();
    flashFoot(foot, false);
    updateHud();
  }

  function flashFoot(foot, miss) {
    var button = foot === 'L' ? els.footL : els.footR;
    if (!button) return;
    button.classList.remove('is-hit', 'is-miss');
    void button.offsetWidth;
    button.classList.add(miss ? 'is-miss' : 'is-hit');
    window.setTimeout(function () {
      button.classList.remove('is-hit', 'is-miss');
    }, 145);
  }

  function spawnDust() {
    if (!view.w) return;
    for (var i = 0; i < 4; i++) {
      state.dust.push({
        x: view.runnerX - 10 + Math.random() * 18,
        y: view.ground - 2 + Math.random() * 4,
        vx: -34 - Math.random() * 70,
        vy: -12 - Math.random() * 34,
        size: 1.6 + Math.random() * 3,
        life: 0.36 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }
    if (state.dust.length > 70) state.dust.splice(0, state.dust.length - 70);
  }

  function updateDust(dt) {
    for (var i = state.dust.length - 1; i >= 0; i--) {
      var particle = state.dust[i];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 90 * dt;
      particle.life -= dt;
      if (particle.life <= 0) state.dust.splice(i, 1);
    }
  }

  function startConfetti() {
    if (!view.w || !view.h) return;
    var colors = ['#ffd700', '#fff3a8', '#ff7a45', '#ffffff', '#5dff9c'];
    for (var i = 0; i < 170; i++) {
      state.confetti.push({
        x: Math.random() * view.w,
        y: -20 - Math.random() * view.h * 0.45,
        vx: (Math.random() - 0.5) * 150,
        vy: 80 + Math.random() * 190,
        size: 4 + Math.random() * 7,
        color: colors[i % colors.length],
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 9,
        life: 2.6 + Math.random() * 2.4,
        shape: i % 4 === 0 ? 'circle' : 'rect'
      });
    }
  }

  function updateConfetti(dt) {
    for (var i = state.confetti.length - 1; i >= 0; i--) {
      var particle = state.confetti[i];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 180 * dt;
      particle.vx *= 0.995;
      particle.angle += particle.spin * dt;
      particle.life -= dt;
      if (particle.y > view.h + 50 || particle.life <= 0) state.confetti.splice(i, 1);
    }
  }

  function finishRace() {
    if (state.phase !== 'running') return;
    state.phase = 'finished';
    state.distance = 100;
    clearTimers();
    setControlsEnabled(false);
    setLights('none');
    setCall('', '', false, false);

    var rawTime = Math.max(0.1, state.elapsed);
    var value = round2(rawTime);
    var bestBefore = getBest100();
    var saved = null;
    var track = getTrack();

    if (track && typeof track.saveRecord === 'function') {
      try {
        saved = track.saveRecord({
          eventId: '100m',
          athlete: athleteName(),
          value: value,
          date: todayKey(),
          note: '街机训练营 · 100米'
        });
      } catch (error) {
        saved = null;
      }
    }

    state.saved = saved;
    state.pbNew = !!(saved && (saved.isPB || saved.first));
    state.final = {
      value: value,
      saved: saved,
      bestBefore: bestBefore,
      reaction: state.reaction,
      topSpeed: state.topSpeed,
      stamina: state.stamina,
      steps: state.steps
    };

    showResult(state.final);
    if (state.pbNew) startConfetti();
    refreshPb();
    playFinish();

    if (saved && window.DuoBangAthleteHub && typeof window.DuoBangAthleteHub.refresh === 'function') {
      try { window.DuoBangAthleteHub.refresh(); } catch (error) { /* 忽略 */ }
    }
  }

  function showResult(final) {
    var saved = final.saved;
    var isNew = !!(saved && (saved.isPB || saved.first));
    if (els.resultKicker) {
      setText(els.resultKicker, isNew ? 'NEW PERSONAL BEST' : 'RACE COMPLETE');
    }
    if (els.medal) {
      setText(els.medal, isNew ? '🏆' : (final.value < 11 ? '🥇' : (final.value < 12 ? '🥈' : '🏁')));
    }
    if (els.resultTime) setText(els.resultTime, formatSeconds(final.value));

    var line = '';
    if (!saved) {
      line = '⚠ 成绩保存失败，可再跑一次重试';
    } else if (saved.first) {
      line = '🎉 首个 100 米成绩，已写入田径记录';
    } else if (saved.isPB) {
      var gain = round2((saved.previousBest ? saved.previousBest.value : final.value) - final.value);
      line = '🎉 新 PB！比上次快 ' + formatSeconds(gain) + ' 秒';
    } else {
      var gap = round2(final.value - (saved.previousBest ? saved.previousBest.value : final.value));
      line = '已写入田径记录 · 距离 PB 还差 ' + formatSeconds(gap) + ' 秒';
    }
    if (saved && final.steps) line += ' · ' + final.steps + ' 步';
    if (els.resultPb) setText(els.resultPb, line);

    if (els.resultStats) {
      var reaction = final.reaction === null ? '—' : formatSeconds(final.reaction) + 's';
      var topSpeed = isFinite(final.topSpeed) ? final.topSpeed.toFixed(1) + ' m/s' : '—';
      var stamina = Math.round(clamp(final.stamina, 0, 100)) + '%';
      els.resultStats.innerHTML =
        '<div class="arcade-result-stat"><span>起跑反应</span><strong>' + reaction + '</strong></div>' +
        '<div class="arcade-result-stat"><span>最高速度</span><strong>' + topSpeed + '</strong></div>' +
        '<div class="arcade-result-stat"><span>剩余体力</span><strong>' + stamina + '</strong></div>';
    }

    if (els.result) els.result.hidden = false;
    if (els.intro) els.intro.hidden = true;
    if (els.falsePanel) els.falsePanel.hidden = true;
  }

  /* ---------- 逐帧更新 ---------- */

  function update(dt) {
    if (!overlay || overlay.hidden) return;

    if (state.phase === 'running') {
      state.elapsed += dt;
      var since = state.lastStepAt ? (nowMs() - state.lastStepAt) / 1000 : 99;
      if (since > 0.7) {
        state.stamina = clamp(state.stamina + 6 * dt, 0, 100);
      }
      state.stamina = clamp(state.stamina, 0, 100);
      var cap = 4.4 + 7.0 * (state.stamina / 100);
      state.velocity *= Math.exp(-0.92 * dt);
      if (state.velocity > cap) {
        state.velocity = Math.max(cap, state.velocity - 16 * dt);
      }
      if (state.velocity < 0) state.velocity = 0;
      state.distance += state.velocity * dt;
      state.topSpeed = Math.max(state.topSpeed, state.velocity);
      state.animPhase += (2.0 + state.velocity * 0.58) * dt;
      if (state.distance >= 100) {
        state.distance = 100;
        finishRace();
      }
    } else if (state.phase === 'finished') {
      state.velocity *= Math.exp(-2.4 * dt);
      state.distance = clamp(state.distance + state.velocity * dt, 0, 100);
      state.animPhase += (1.3 + state.velocity * 0.32) * dt;
    } else {
      state.animPhase += dt * 1.2;
    }

    state.stepFlash = Math.max(0, state.stepFlash - dt * 5.5);
    if (state.dust.length) updateDust(dt);
    if (state.confetti.length) updateConfetti(dt);
    updateHud();
  }

  function updateHud() {
    if (!els.distance) return;
    setText(els.distance, state.distance.toFixed(1));
    setText(els.time, (state.phase === 'running' || state.phase === 'finished' ? state.elapsed : 0).toFixed(2));
    setText(els.speed, state.velocity.toFixed(1));
    var stamina = Math.round(clamp(state.stamina, 0, 100));
    setText(els.staminaText, stamina + '%');
    if (els.stamina) els.stamina.style.width = stamina + '%';
    if (els.staminaWrap) els.staminaWrap.classList.toggle('is-low', stamina <= 28);
    if (els.progress) els.progress.style.width = clamp(state.distance, 0, 100) + '%';
    setText(els.steps, state.steps);
    if (els.rhythm && state.rhythmLabel) {
      var expectedClass = 'arcade-rhythm ' + (state.rhythmClass || '');
      if (els.rhythm.className !== expectedClass) els.rhythm.className = expectedClass;
      setText(els.rhythm, state.rhythmLabel);
    }
  }

  /* ---------- 绘制 ---------- */

  function draw(timestamp) {
    if (!ctx || !view.w || !view.h) return;
    var w = view.w;
    var h = view.h;
    ctx.clearRect(0, 0, w, h);
    drawStadium(w, h);
    drawTrack(w, h);
    drawDust();
    drawRunner(w, h);
    drawConfetti();
    drawVignette(w, h);
  }

  function drawStadium(w, h) {
    var ground = view.ground;
    var trackTop = view.trackTop;
    var sky = ctx.createLinearGradient(0, 0, 0, trackTop);
    sky.addColorStop(0, '#03070e');
    sky.addColorStop(0.6, '#07141b');
    sky.addColorStop(1, '#12211f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, trackTop);

    /* 星点 */
    ctx.fillStyle = 'rgba(220, 235, 225, 0.5)';
    for (var i = 0; i < 34; i++) {
      var sx = ((i * 173 + 29) % Math.max(1, w));
      var sy = ((i * 67 + 17) % Math.max(1, Math.round(trackTop * 0.54)));
      var star = (i % 5 === 0) ? 2 : 1;
      ctx.globalAlpha = 0.18 + ((i * 7) % 50) / 100;
      ctx.fillRect(sx, sy, star, star);
    }
    ctx.globalAlpha = 1;

    /* 远处场馆顶棚 */
    ctx.fillStyle = '#081112';
    ctx.beginPath();
    ctx.moveTo(0, trackTop - 58);
    ctx.lineTo(w, trackTop - 72);
    ctx.lineTo(w, trackTop - 30);
    ctx.lineTo(0, trackTop - 22);
    ctx.closePath();
    ctx.fill();

    /* 看台暗带 */
    var standGradient = ctx.createLinearGradient(0, trackTop - 84, 0, trackTop);
    standGradient.addColorStop(0, '#071012');
    standGradient.addColorStop(1, '#0c1717');
    ctx.fillStyle = standGradient;
    ctx.fillRect(0, trackTop - 84, w, 84);

    /* 看台观众：轻微视差 */
    var crowdOffset = (state.distance * view.scale * 0.08) % 44;
    for (var c = 0; c < 90; c++) {
      var cx = ((c * 39 + 14 - crowdOffset) % (w + 80)) - 40;
      var row = c % 4;
      var cy = trackTop - 26 - row * 11 + ((c * 13) % 5);
      var radius = c % 7 === 0 ? 5 : 3;
      ctx.globalAlpha = 0.16 + row * 0.045;
      ctx.fillStyle = c % 11 === 0 ? '#9d8a42' : '#93a6a0';
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      if (c % 3 === 0) {
        ctx.fillRect(cx - radius * 0.7, cy + radius, radius * 1.4, 8);
      }
    }
    ctx.globalAlpha = 1;

    /* 泛光灯 */
    drawFloodlight(w * 0.11, trackTop - 26, 86, w, trackTop);
    drawFloodlight(w * 0.88, trackTop - 20, 102, w, trackTop);

    /* 地平线 */
    ctx.fillStyle = 'rgba(143, 190, 170, 0.18)';
    ctx.fillRect(0, trackTop - 2, w, 2);
  }

  function drawFloodlight(x, baseY, height, w, trackTop) {
    var top = baseY - height;
    ctx.strokeStyle = 'rgba(120, 140, 135, 0.32)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, top);
    ctx.stroke();

    var glow = ctx.createRadialGradient(x, top, 0, x, top, 84);
    glow.addColorStop(0, 'rgba(205, 235, 206, 0.22)');
    glow.addColorStop(0.3, 'rgba(170, 220, 188, 0.08)');
    glow.addColorStop(1, 'rgba(170, 220, 188, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, top, 84, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(213, 232, 214, 0.72)';
    ctx.fillRect(x - 22, top - 3, 44, 5);
    ctx.fillStyle = 'rgba(230, 247, 228, 0.3)';
    ctx.fillRect(x - 18, top + 2, 36, 9);
  }

  function drawTrack(w, h) {
    var trackTop = view.trackTop;
    var ground = view.ground;
    var scale = view.scale;
    var runnerX = view.runnerX;
    var distance = state.distance;

    var trackGradient = ctx.createLinearGradient(0, trackTop, 0, ground + 8);
    trackGradient.addColorStop(0, '#a4432b');
    trackGradient.addColorStop(0.36, '#7d2e20');
    trackGradient.addColorStop(1, '#3f1612');
    ctx.fillStyle = trackGradient;
    ctx.fillRect(0, trackTop, w, Math.max(1, ground - trackTop + 2));

    /* 跑道边缘 */
    ctx.fillStyle = 'rgba(255, 236, 205, 0.16)';
    ctx.fillRect(0, trackTop, w, 3);
    ctx.fillStyle = 'rgba(255, 210, 160, 0.08)';
    ctx.fillRect(0, ground - 1, w, 2);

    /* 舞台前侧挡板 */
    var front = ctx.createLinearGradient(0, ground, 0, h);
    front.addColorStop(0, '#120d0b');
    front.addColorStop(1, '#050505');
    ctx.fillStyle = front;
    ctx.fillRect(0, ground, w, h - ground);

    var startMeter = Math.floor(distance - (runnerX / scale) - 3);
    var endMeter = Math.ceil(distance + (w - runnerX) / scale + 3);

    /* 米刻度 / 跑道纹理 */
    for (var meter = startMeter; meter <= endMeter; meter++) {
      if (meter < -4 || meter > 104) continue;
      var x = runnerX + (meter - distance) * scale;
      if (x < -20 || x > w + 20) continue;
      var alpha = meter % 10 === 0 ? 0.27 : (meter % 5 === 0 ? 0.16 : 0.07);
      ctx.strokeStyle = 'rgba(255, 238, 214, ' + alpha + ')';
      ctx.lineWidth = meter % 10 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, trackTop + 8);
      ctx.lineTo(x, ground - 5);
      ctx.stroke();
    }

    /* 跑道横向细纹 */
    for (var line = 0; line < 3; line++) {
      var ly = trackTop + 18 + line * ((ground - trackTop) / 3.4);
      ctx.strokeStyle = 'rgba(255, 238, 214, ' + (0.055 + line * 0.018) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(w, ly);
      ctx.stroke();
    }

    /* 10 米数字 */
    ctx.fillStyle = 'rgba(255, 242, 219, 0.52)';
    ctx.font = '900 ' + Math.round(clamp(view.h * 0.018, 9, 13)) + 'px "Arial Narrow", "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    for (var labelMeter = Math.max(0, Math.ceil(startMeter / 10) * 10); labelMeter <= Math.min(100, endMeter); labelMeter += 10) {
      var lx = runnerX + (labelMeter - distance) * scale;
      if (lx < -20 || lx > w + 20) continue;
      ctx.fillText(labelMeter + 'm', lx + 4, trackTop + 19);
    }

    /* 起点 */
    var startX = runnerX + (0 - distance) * scale;
    if (startX > -50 && startX < w + 50) {
      ctx.strokeStyle = 'rgba(255, 248, 226, 0.88)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(startX, trackTop + 8);
      ctx.lineTo(startX, ground - 6);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 248, 226, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX + 8, trackTop + 8);
      ctx.lineTo(startX + 8, ground - 6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 248, 226, 0.5)';
      ctx.font = '800 9px "PingFang SC", sans-serif';
      ctx.fillText('START', startX + 12, ground - 12);
      drawStartingBlocks(startX, ground);
    }

    /* 终点 */
    var finishX = runnerX + (100 - distance) * scale;
    if (finishX > -120 && finishX < w + 120) {
      drawFinishGate(finishX, trackTop, ground);
    }

    /* 跑道编号水印 */
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#fff7dd';
    ctx.font = '900 ' + Math.round(clamp(view.h * 0.16, 52, 120)) + 'px "Arial Black", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('100M', w * 0.53, trackTop + (ground - trackTop) * 0.6);
    ctx.restore();
  }

  function drawStartingBlocks(x, ground) {
    ctx.save();
    ctx.translate(x, ground);
    ctx.fillStyle = 'rgba(24, 22, 20, 0.92)';
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.44)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-27, -2);
    ctx.lineTo(-9, -2);
    ctx.lineTo(-3, -28);
    ctx.lineTo(-18, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 215, 0, 0.24)';
    ctx.fillRect(-22, -8, 10, 4);
    ctx.restore();
  }

  function drawFinishGate(x, trackTop, ground) {
    var gateTop = trackTop - 88;
    var bannerHeight = 48;
    var bannerWidth = 74;

    ctx.save();
    ctx.translate(x, 0);

    /* 门柱 */
    ctx.strokeStyle = 'rgba(220, 230, 220, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-42, ground);
    ctx.lineTo(-42, gateTop);
    ctx.moveTo(42, ground);
    ctx.lineTo(42, gateTop);
    ctx.stroke();

    /* 方格终点线 */
    var cell = 5;
    for (var row = 0; row < 12; row++) {
      for (var col = 0; col < 4; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#fff8e5' : '#181512';
        ctx.fillRect(-10 + col * cell, trackTop + 9 + row * cell, cell, cell);
      }
    }

    /* 终点横幅 */
    ctx.fillStyle = '#151510';
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.78)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-bannerWidth / 2, gateTop, bannerWidth, bannerHeight, 8) : ctx.rect(-bannerWidth / 2, gateTop, bannerWidth, bannerHeight);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd700';
    ctx.font = '900 13px "Arial Black", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINISH', 0, gateTop + 20);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.font = '800 7px "PingFang SC", sans-serif';
    ctx.fillText('100 METERS', 0, gateTop + 34);

    ctx.restore();
  }

  function drawDust() {
    if (!state.dust.length) return;
    for (var i = 0; i < state.dust.length; i++) {
      var particle = state.dust[i];
      var alpha = clamp(particle.life / particle.maxLife, 0, 1) * 0.55;
      ctx.fillStyle = 'rgba(255, 208, 142, ' + alpha + ')';
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRunner(w, h) {
    var x = view.runnerX;
    var ground = view.ground;
    var scale = clamp(h / 560, 0.72, 1.16);
    var speed = state.velocity;
    var phase = state.phase;
    var crouch = phase === 'set' || phase === 'ready' || phase === 'false';
    var finished = phase === 'finished';
    var stride = Math.sin(state.animPhase);
    var opposite = Math.sin(state.animPhase + Math.PI);
    if (crouch) {
      stride = 0.12;
      opposite = -0.12;
    }
    if (finished) {
      stride = 0;
      opposite = 0;
    }

    /* 速度线 */
    if (phase === 'running' && speed > 2.6) {
      var strength = clamp((speed - 2.6) / 8, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 147, ' + (0.12 + strength * 0.28) + ')';
      ctx.lineWidth = 1.3;
      for (var s = 0; s < 8; s++) {
        var sy = ground - 20 - s * 9;
        var len = 26 + s * 9 + strength * 28;
        ctx.beginPath();
        ctx.moveTo(x - 20 - s * 3, sy);
        ctx.lineTo(x - 20 - s * 3 - len, sy);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* 影子 */
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(x, ground + 2, 27 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x, ground);
    ctx.scale(scale, scale);

    var squash = 1 - state.stepFlash * 0.025;
    ctx.scale(1, squash);

    var hipY = crouch ? -42 : -56;
    var shoulderY = crouch ? -78 : -104;
    var headY = shoulderY - (crouch ? 13 : 17);
    var bodyLean = finished ? 0 : (crouch ? 0.05 : 0.13);
    var skin = '#c18452';
    var skinDark = '#9c633a';
    var jersey = '#ffd700';
    var jerseyDark = '#b8860b';
    var shorts = '#171612';
    var shoe = '#f8f1d5';

    /* 背侧腿 */
    drawLeg(-4, hipY, opposite, true, skinDark, shoe, shorts);
    /* 背侧手臂 */
    drawArm(-1, shoulderY + 5, opposite, true, skinDark);

    /* 躯干 */
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(bodyLean);
    ctx.translate(0, -hipY);
    ctx.fillStyle = shorts;
    ctx.beginPath();
    ctx.moveTo(-12, hipY + 1);
    ctx.lineTo(12, hipY + 1);
    ctx.lineTo(9, hipY + 20);
    ctx.lineTo(-9, hipY + 20);
    ctx.closePath();
    ctx.fill();

    var torsoGradient = ctx.createLinearGradient(-10, shoulderY, 12, hipY);
    torsoGradient.addColorStop(0, '#fff29a');
    torsoGradient.addColorStop(0.38, jersey);
    torsoGradient.addColorStop(1, jerseyDark);
    ctx.fillStyle = torsoGradient;
    ctx.beginPath();
    ctx.moveTo(-11, hipY + 2);
    ctx.lineTo(11, hipY + 2);
    ctx.lineTo(13, shoulderY + 15);
    ctx.lineTo(5, shoulderY - 2);
    ctx.lineTo(-8, shoulderY + 2);
    ctx.closePath();
    ctx.fill();

    /* 背心号码 */
    ctx.save();
    ctx.translate(1, shoulderY + 23);
    ctx.rotate(0.1);
    ctx.fillStyle = 'rgba(20, 17, 8, 0.8)';
    ctx.font = '900 10px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('09', 0, 0);
    ctx.restore();
    ctx.restore();

    /* 前侧腿 */
    drawLeg(4, hipY, stride, false, skin, shoe, shorts);
    /* 前侧手臂 */
    drawArm(2, shoulderY + 4, stride, false, skin);

    /* 颈 + 头 */
    ctx.strokeStyle = skin;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(3, shoulderY + 1);
    ctx.lineTo(6, headY + 9);
    ctx.stroke();

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(8, headY, 9.5, 0, Math.PI * 2);
    ctx.fill();
    /* 头发 */
    ctx.fillStyle = '#16120e';
    ctx.beginPath();
    ctx.arc(7, headY - 2.4, 9.4, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineTo(16, headY - 1);
    ctx.lineTo(8, headY - 3);
    ctx.closePath();
    ctx.fill();
    /* 眼睛 */
    ctx.fillStyle = '#14110e';
    ctx.beginPath();
    ctx.arc(12.4, headY - 1.3, 1.35, 0, Math.PI * 2);
    ctx.fill();

    if (finished) {
      /* 终点庆祝：小奖牌光点 */
      ctx.fillStyle = 'rgba(255, 215, 0, 0.85)';
      ctx.beginPath();
      ctx.arc(-13, headY - 19, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawLeg(hipX, hipY, swing, back, skin, shoe, shorts) {
    var kneeX = hipX + swing * 17 + (back ? -5 : 4);
    var kneeY = hipY + 28;
    var ankleX = hipX + swing * 31 + (back ? -10 : 8);
    var ankleY = -7;
    var width = back ? 8 : 9;

    ctx.strokeStyle = back ? '#7d4d2c' : skin;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY + 14);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(ankleX, ankleY);
    ctx.stroke();

    /* 短裤边 */
    ctx.strokeStyle = shorts;
    ctx.lineWidth = width + 3;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY + 14);
    ctx.lineTo(kneeX, hipY + 22);
    ctx.stroke();

    /* 鞋 */
    ctx.save();
    ctx.translate(ankleX, ankleY);
    ctx.rotate(swing * 0.22);
    ctx.fillStyle = shoe;
    ctx.beginPath();
    ctx.ellipse(4, 0, 8, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 215, 0, 0.95)';
    ctx.fillRect(-2, -3.6, 4, 2);
    ctx.restore();
  }

  function drawArm(x, y, swing, back, skin) {
    var elbowX = x + swing * 15 + (back ? -4 : 5);
    var elbowY = y + 19;
    var handX = x + swing * 26 + (back ? -7 : 11);
    var handY = y + 37;

    ctx.strokeStyle = back ? '#7d4d2c' : skin;
    ctx.lineWidth = back ? 6 : 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(handX, handY);
    ctx.stroke();
  }

  function drawConfetti() {
    if (!state.confetti.length) return;
    for (var i = 0; i < state.confetti.length; i++) {
      var particle = state.confetti[i];
      ctx.save();
      ctx.globalAlpha = 0.9 * clamp(particle.life, 0, 1);
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.angle);
      ctx.fillStyle = particle.color;
      if (particle.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, particle.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-particle.size * 0.5, -particle.size * 0.28, particle.size, particle.size * 0.56);
      }
      ctx.restore();
    }
  }

  function drawVignette(w, h) {
    var vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  /* ---------- 帧循环 ---------- */

  function frame(timestamp) {
    rafId = 0;
    if (!overlay || overlay.hidden) return;
    if (!lastFrame) lastFrame = timestamp;
    var dt = Math.min(0.05, Math.max(0, (timestamp - lastFrame) / 1000));
    lastFrame = timestamp;
    update(dt);
    draw(timestamp);
    rafId = window.requestAnimationFrame(frame);
  }

  /* ---------- 初始化 / 公开 API ---------- */

  function getState() {
    return {
      version: VERSION,
      phase: state.phase,
      distance: state.distance,
      velocity: state.velocity,
      stamina: state.stamina,
      steps: state.steps,
      misfires: state.misfires,
      elapsed: state.elapsed,
      reaction: state.reaction,
      topSpeed: state.topSpeed,
      saved: state.saved ? {
        value: state.saved.record ? state.saved.record.value : state.saved.value,
        isPB: state.saved.isPB,
        first: state.saved.first
      } : null
    };
  }

  function init() {
    if (initialized) return;
    cacheDom();
    if (!overlay || !stage || !canvas) return;
    ctx = canvas.getContext('2d');
    if (!ctx) return;
    bindEvents();
    refreshPb();
    initialized = true;
    window.DuoBangArcade = {
      version: VERSION,
      open: open,
      close: close,
      getState: getState,
      refreshPb: refreshPb
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, false);
  } else {
    init();
  }
})();
