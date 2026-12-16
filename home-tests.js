/* Duobang M4: training tools — click reaction test + simplified single-device Beep Test
 * API: window.DuoBangTests = {version, openReaction, openBeep, close, isOpen, getState}
 */
(function () {
  'use strict';
  var doc = document;
  var win = window;
  var RN_KEY = 'duobang_home_reaction_v1';
  var BP_KEY = 'duobang_home_beep_v1';
  var overlay = null;
  var bound = false;
  var audioCtx = null;
  var wakeLock = null;

  var DICT = {
    zh: {
      'close': '关闭',
      'eyebrow': '训练工具',
      'r.title': '反应测试',
      'r.sub': '点击屏幕版：看到信号立刻点，测你的起跑反应。',
      'r.clickMode': '点击屏幕版',
      'r.motionSoon': '起跑器震动感应版 · 待开发',
      'r.step1': '点“开始测试”后保持专注，随机 1.4–3.2 秒后会出现信号。',
      'r.step2': '看到橙色「跑！」立刻点击屏幕（键盘空格 / 回车也可以）。',
      'r.step3': '信号出现前点击算抢跑，不会记录成绩。',
      'r.best': '最佳 {ms} ms',
      'r.noBest': '还没有记录',
      'r.start': '开始测试',
      'r.retry': '再测一次',
      'r.ready': '准备…',
      'r.readySub': '等信号出现再点',
      'r.go': '跑！',
      'r.goSub': '现在点击屏幕！',
      'r.hitHint': '看到「跑！」立刻点击',
      'r.falseTitle': '抢跑了！',
      'r.falseSub': '信号还没出现，先别动',
      'r.falseCount': '抢跑 {n} 次',
      'r.time': '反应时间',
      'r.bestLabel': '最佳',
      'r.tries': '次数',
      'r.ratingFast': '闪电反应 ⚡',
      'r.ratingGood': '很快',
      'r.ratingOk': '不错',
      'r.ratingSlow': '再集中一点',
      'r.history': '最近记录',
      'r.noHistory': '还没有记录，先来一次吧。',
      'r.spaceHint': '键盘空格 / 回车也可以',
      'b.title': 'Beep Test',
      'b.sub': '渐进折返跑测试：跟着哔声节奏跑，记录你能坚持到的等级。',
      'b.badge': '简化单机版 · 外放哔声',
      'b.desc': '手机外放加速哔声，按节奏折返跑；跟不上时点击“结束测试并保存”，会记录当前等级、趟数与用时。',
      'b.distance': '折返距离（米）',
      'b.speed': '初始速度（km/h）',
      'b.inc': '每级递增（km/h）',
      'b.start': '开始测试',
      'b.best': '最佳',
      'b.noBest': '还没有记录',
      'b.pbBest': '第 {level} 级 · {shuttles} 趟',
      'b.level': '等级',
      'b.shuttle': '趟数',
      'b.nextBeep': '下一次哔声',
      'b.elapsed': '已用时',
      'b.stop': '结束测试并保存',
      'b.stopHint': '跟不上时点击结束，会记录当前等级与趟数。',
      'b.resultLevel': '等级',
      'b.resultShuttle': '趟数',
      'b.resultTime': '用时',
      'b.resultSub': '测试已记录，继续加油。',
      'b.retry': '再测一次',
      'b.history': '最近记录',
      'b.noHistory': '还没有记录。',
      'b.settingsNote': '哔声会自动循环；请先把手机音量调高。'
    },
    en: {
      'close': 'Close',
      'eyebrow': 'Training tools',
      'r.title': 'Reaction test',
      'r.sub': 'Click-screen mode: tap the moment you see the signal and measure your start reaction.',
      'r.clickMode': 'Click-screen mode',
      'r.motionSoon': 'Starter/ground motion mode · coming soon',
      'r.step1': 'Press Start, then stay focused — the signal appears after a random 1.4–3.2 s.',
      'r.step2': 'When the orange “GO!” appears, tap the screen at once (Space / Enter works too).',
      'r.step3': 'Tapping before the signal is a false start and is not recorded.',
      'r.best': 'Best {ms} ms',
      'r.noBest': 'No record yet',
      'r.start': 'Start test',
      'r.retry': 'Try again',
      'r.ready': 'Get ready…',
      'r.readySub': 'Wait for the signal before tapping',
      'r.go': 'GO!',
      'r.goSub': 'Tap now!',
      'r.hitHint': 'Tap the moment you see GO!',
      'r.falseTitle': 'False start!',
      'r.falseSub': 'The signal had not appeared yet — wait for it',
      'r.falseCount': '{n} false start(s)',
      'r.time': 'Reaction time',
      'r.bestLabel': 'Best',
      'r.tries': 'Tries',
      'r.ratingFast': 'Lightning reaction ⚡',
      'r.ratingGood': 'Very fast',
      'r.ratingOk': 'Nice',
      'r.ratingSlow': 'Focus a little more',
      'r.history': 'Recent results',
      'r.noHistory': 'No results yet — give it a go.',
      'r.spaceHint': 'Space / Enter also works on keyboard',
      'b.title': 'Beep Test',
      'b.sub': 'Progressive shuttle run test: follow the beeps and record the level you reach.',
      'b.badge': 'Simplified single-device · speaker beeps',
      'b.desc': 'Play progressive beeps from your phone and run the shuttles to the beat. When you cannot keep up, tap “End test & save” to record your level, shuttles and time.',
      'b.distance': 'Shuttle distance (m)',
      'b.speed': 'Starting speed (km/h)',
      'b.inc': 'Increment per level (km/h)',
      'b.start': 'Start test',
      'b.best': 'Best',
      'b.noBest': 'No record yet',
      'b.pbBest': 'Level {level} · {shuttles} shuttles',
      'b.level': 'Level',
      'b.shuttle': 'Shuttles',
      'b.nextBeep': 'Next beep',
      'b.elapsed': 'Elapsed',
      'b.stop': 'End test & save',
      'b.stopHint': 'Tap End when you fall behind; the current level and shuttles are recorded.',
      'b.resultLevel': 'Level',
      'b.resultShuttle': 'Shuttles',
      'b.resultTime': 'Time',
      'b.resultSub': 'Result recorded — keep going.',
      'b.retry': 'Test again',
      'b.history': 'Recent results',
      'b.noHistory': 'No results yet.',
      'b.settingsNote': 'Beeps loop automatically; turn your phone volume up first.'
    },
    ms: {
      'close': 'Tutup',
      'eyebrow': 'Alat latihan',
      'r.title': 'Ujian reaksi',
      'r.sub': 'Mod ketik skrin: ketik sebaik melihat isyarat dan ukur reaksi permulaan anda.',
      'r.clickMode': 'Mod ketik skrin',
      'r.motionSoon': 'Mod deria gerakan pemula/tanah · akan datang',
      'r.step1': 'Tekan Mula dan fokus — isyarat muncul selepas 1.4–3.2 s rawak.',
      'r.step2': 'Apabila “GO!” oren muncul, ketik skrin serta-merta (Space / Enter juga boleh).',
      'r.step3': 'Ketik sebelum isyarat dikira mula palsu dan tidak direkodkan.',
      'r.best': 'Terbaik {ms} ms',
      'r.noBest': 'Belum ada rekod',
      'r.start': 'Mula ujian',
      'r.retry': 'Cuba lagi',
      'r.ready': 'Bersedia…',
      'r.readySub': 'Tunggu isyarat sebelum mengetik',
      'r.go': 'GO!',
      'r.goSub': 'Ketik sekarang!',
      'r.hitHint': 'Ketik sebaik melihat GO!',
      'r.falseTitle': 'Mula palsu!',
      'r.falseSub': 'Isyarat belum muncul — tunggu dulu',
      'r.falseCount': '{n} mula palsu',
      'r.time': 'Masa reaksi',
      'r.bestLabel': 'Terbaik',
      'r.tries': 'Cubaan',
      'r.ratingFast': 'Reaksi kilat ⚡',
      'r.ratingGood': 'Sangat pantas',
      'r.ratingOk': 'Bagus',
      'r.ratingSlow': 'Fokus sedikit lagi',
      'r.history': 'Rekod terkini',
      'r.noHistory': 'Belum ada rekod — cuba dulu.',
      'r.spaceHint': 'Space / Enter juga berfungsi pada papan kekunci',
      'b.title': 'Beep Test',
      'b.sub': 'Ujian lari ulang-alik berperingkat: ikut bunyi bip dan catat tahap anda.',
      'b.badge': 'Versi ringkas satu peranti · bip pembesar suara',
      'b.desc': 'Mainkan bip berperingkat dari telefon dan berlari mengikut rentak. Apabila tidak mampu, tekan “Tamat & simpan” untuk merekod tahap, ulang-alik dan masa.',
      'b.distance': 'Jarak ulang-alik (m)',
      'b.speed': 'Kelajuan awal (km/j)',
      'b.inc': 'Peningkatan setiap tahap (km/j)',
      'b.start': 'Mula ujian',
      'b.best': 'Terbaik',
      'b.noBest': 'Belum ada rekod',
      'b.pbBest': 'Tahap {level} · {shuttles} ulang-alik',
      'b.level': 'Tahap',
      'b.shuttle': 'Ulang-alik',
      'b.nextBeep': 'Bip seterusnya',
      'b.elapsed': 'Masa berlalu',
      'b.stop': 'Tamat & simpan',
      'b.stopHint': 'Tekan Tamat apabila ketinggalan; tahap dan ulang-alik semasa direkod.',
      'b.resultLevel': 'Tahap',
      'b.resultShuttle': 'Ulang-alik',
      'b.resultTime': 'Masa',
      'b.resultSub': 'Keputusan direkod — teruskan usaha.',
      'b.retry': 'Uji lagi',
      'b.history': 'Rekod terkini',
      'b.noHistory': 'Belum ada rekod.',
      'b.settingsNote': 'Bip berulang automatik; naikkan kelantangan telefon dahulu.'
    }
  };

  function lang() {
    try {
      if (win.DuoBangI18n && typeof win.DuoBangI18n.lang === 'function') return win.DuoBangI18n.lang();
      var raw = win.localStorage.getItem('duobang_lang');
      if (raw === 'en' || raw === 'ms' || raw === 'zh') return raw;
    } catch (e) { /* ignore */ }
    return 'zh';
  }
  function t(key, vars) {
    var l = lang();
    var dict = DICT[l] || DICT.zh;
    var text = dict[key];
    if (text == null) text = DICT.zh[key];
    if (text == null) text = key;
    if (vars) {
      for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) text = text.split('{' + k + '}').join(String(vars[k]));
    }
    return text;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayYMD() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function fmtClock(ms) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return pad2(m) + ':' + pad2(s);
  }
  function readJSON(key, fallback) {
    try {
      var raw = win.localStorage.getItem(key);
      if (!raw) return fallback;
      var data = JSON.parse(raw);
      return data == null ? fallback : data;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { win.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
  function readReaction() {
    var data = readJSON(RN_KEY, null);
    if (!data || data.version !== 1) return { version: 1, best: null, entries: [] };
    if (!Array.isArray(data.entries)) data.entries = [];
    if (data.best != null && typeof data.best !== 'number') data.best = null;
    return data;
  }
  function readBeep() {
    var data = readJSON(BP_KEY, null);
    if (!data || data.version !== 1) return { version: 1, best: null, entries: [] };
    if (!Array.isArray(data.entries)) data.entries = [];
    if (data.best && typeof data.best !== 'object') data.best = null;
    return data;
  }

  function audio() {
    try {
      var C = win.AudioContext || win.webkitAudioContext;
      if (!C) return null;
      if (!audioCtx) audioCtx = new C();
      if (audioCtx.state === 'suspended' && audioCtx.resume) {
        var p = audioCtx.resume();
        if (p && p.catch) p.catch(function () { /* ignore */ });
      }
      return audioCtx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, delay, gain) {
    var ctx = audio();
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq || 1000;
      var peak = gain || 0.22;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.12));
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + (dur || 0.12) + 0.04);
    } catch (e) { /* ignore */ }
  }
  function vibrate(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ }
  }
  function acquireWake() {
    try {
      if (!navigator.wakeLock || wakeLock) return;
      navigator.wakeLock.request('screen').then(function (lock) {
        wakeLock = lock;
        try {
          lock.addEventListener('release', function () { if (wakeLock === lock) wakeLock = null; });
        } catch (e) { /* ignore */ }
      }).catch(function () { /* ignore */ });
    } catch (e) { /* ignore */ }
  }
  function releaseWake() {
    try {
      var lock = wakeLock;
      wakeLock = null;
      if (lock && lock.release) {
        var p = lock.release();
        if (p && p.catch) p.catch(function () { /* ignore */ });
      }
    } catch (e) { /* ignore */ }
  }

  /* ---------- reaction state ---------- */
  var r = { stage: 'intro', best: null, entries: [], tries: 0, falseStarts: 0, ms: null, timer: 0, signalAt: 0 };
  /* ---------- beep state ---------- */
  var b = {
    stage: 'intro', best: null, entries: [], level: 1, shuttles: 0, perLevel: 7,
    distance: 20, speed: 8.5, inc: 0.5, cfg: null, startedAt: 0, nextAt: 0,
    beepTimer: 0, tickTimer: 0, elapsedMs: 0, entry: null
  };

  var state = { open: false, mode: '' };

  function ensureOverlay() {
    if (overlay && overlay.parentNode) return overlay;
    overlay = doc.getElementById('dbTests');
    if (!overlay) {
      overlay = doc.createElement('div');
      overlay.id = 'dbTests';
      overlay.className = 'dbt-overlay';
      overlay.hidden = true;
      doc.body.appendChild(overlay);
    }
    if (!bound) {
      bound = true;
      overlay.addEventListener('click', onClick);
      overlay.addEventListener('input', onInput);
      doc.addEventListener('keydown', onKeyDown);
      win.addEventListener('duobang:lang-changed', function () {
        if (!state.open) return;
        if (state.mode === 'reaction') drawReaction();
        else drawBeep();
      });
      doc.addEventListener('visibilitychange', function () {
        if (!doc.hidden && state.open && state.mode === 'beep' && b.stage === 'running') acquireWake();
      });
    }
    return overlay;
  }

  function show() {
    ensureOverlay();
    overlay.hidden = false;
    doc.body.classList.add('dbt-open');
  }
  function close() {
    if (!state.open && !overlay) return;
    stopReactionTimer();
    stopBeep();
    releaseWake();
    state.open = false;
    state.mode = '';
    if (overlay) {
      overlay.hidden = true;
      overlay.innerHTML = '';
    }
    doc.body.classList.remove('dbt-open');
  }
  function isOpen() { return state.open; }
  function getState() {
    return {
      open: state.open,
      mode: state.mode,
      stage: state.mode === 'reaction' ? r.stage : b.stage,
      reaction: { best: r.best, stage: r.stage, ms: r.ms, falseStarts: r.falseStarts },
      beep: { stage: b.stage, level: b.level, shuttles: b.shuttles, elapsedMs: b.elapsedMs, best: b.best }
    };
  }

  function stopReactionTimer() {
    if (r.timer) { win.clearTimeout(r.timer); r.timer = 0; }
  }
  function stopBeep() {
    if (b.beepTimer) { win.clearTimeout(b.beepTimer); b.beepTimer = 0; }
    if (b.tickTimer) { win.clearInterval(b.tickTimer); b.tickTimer = 0; }
  }

  /* ---------- reaction ---------- */
  function resetReaction() {
    stopReactionTimer();
    var data = readReaction();
    r = { stage: 'intro', best: data.best, entries: data.entries.slice(0, 5), tries: 0, falseStarts: 0, ms: null, timer: 0, signalAt: 0 };
  }
  function startReactionRound() {
    stopReactionTimer();
    r.stage = 'wait';
    r.ms = null;
    r.signalAt = 0;
    drawReaction();
    var delay = 1400 + Math.floor(Math.random() * 1800);
    r.timer = win.setTimeout(function () {
      r.timer = 0;
      if (!state.open || state.mode !== 'reaction' || r.stage !== 'wait') return;
      r.stage = 'go';
      r.signalAt = (win.performance && win.performance.now) ? win.performance.now() : Date.now();
      tone(1040, 0.11);
      vibrate(35);
      drawReaction();
    }, delay);
  }
  function hitReaction() {
    if (!state.open || state.mode !== 'reaction') return;
    if (r.stage === 'wait') {
      stopReactionTimer();
      r.stage = 'false';
      r.falseStarts++;
      vibrate([40, 40, 40]);
      drawReaction();
      return;
    }
    if (r.stage !== 'go') return;
    var now = (win.performance && win.performance.now) ? win.performance.now() : Date.now();
    var ms = Math.max(1, Math.round(now - r.signalAt));
    r.ms = ms;
    var data = readReaction();
    data.entries.unshift({ ms: ms, at: Date.now() });
    if (data.entries.length > 30) data.entries.length = 30;
    if (data.best == null || ms < data.best) data.best = ms;
    writeJSON(RN_KEY, data);
    r.best = data.best;
    r.entries = data.entries.slice(0, 5);
    r.tries++;
    r.stage = 'result';
    vibrate(20);
    drawReaction();
  }
  function reactionRating(ms) {
    if (ms < 180) return t('r.ratingFast');
    if (ms < 230) return t('r.ratingGood');
    if (ms < 300) return t('r.ratingOk');
    return t('r.ratingSlow');
  }
  function reactionHeadHtml() {
    return '<div class="dbt-head"><div><div class="dbt-eyebrow">' + esc(t('eyebrow')) + '</div><h2 class="dbt-title" id="dbtTitle">' + esc(t('r.title')) + '</h2></div>' +
      '<button type="button" class="dbt-close" data-dbt-action="close" aria-label="' + esc(t('close')) + '">✕</button></div>';
  }
  function reactionHistoryHtml() {
    var html = '<div class="dbt-history"><div class="dbt-history-title">' + esc(t('r.history')) + '</div>';
    if (!r.entries.length) return html + '<div class="dbt-history-empty">' + esc(t('r.noHistory')) + '</div></div>';
    html += '<div class="dbt-history-list">';
    for (var i = 0; i < r.entries.length; i++) {
      var e = r.entries[i] || {};
      var d = e.at ? new Date(e.at) : null;
      var when = d ? (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) : '';
      html += '<div class="dbt-history-row"><span>' + esc((e.ms != null ? e.ms : '-') + ' ms') + '</span><span>' + esc(when) + '</span></div>';
    }
    html += '</div></div>';
    return html;
  }
  function drawReaction() {
    if (!overlay) return;
    var body = '';
    if (r.stage === 'intro') {
      body = reactionHeadHtml();
      body += '<div class="dbt-body">';
      body += '<p class="dbt-sub">' + esc(t('r.sub')) + '</p>';
      body += '<div class="dbt-badges"><span class="dbt-badge dbt-badge--on">' + esc(t('r.clickMode')) + '</span><span class="dbt-badge dbt-badge--off">' + esc(t('r.motionSoon')) + '</span></div>';
      body += '<ol class="dbt-steps"><li>' + esc(t('r.step1')) + '</li><li>' + esc(t('r.step2')) + '</li><li>' + esc(t('r.step3')) + '</li></ol>';
      body += '<div class="dbt-pb">' + esc(r.best != null ? t('r.best', { ms: r.best }) : t('r.noBest')) + '</div>';
      body += '<div class="dbt-actions"><button type="button" class="dbt-btn dbt-btn--primary" data-dbt-action="start-reaction">' + esc(t('r.start')) + ' →</button></div>';
      body += '<p class="dbt-hint">' + esc(t('r.spaceHint')) + '</p>';
      body += reactionHistoryHtml();
      body += '</div>';
    } else if (r.stage === 'wait') {
      body = reactionHeadHtml();
      body += '<div class="dbt-body">';
      body += '<button type="button" class="dbt-pad dbt-pad--wait" data-dbt-action="hit"><span class="dbt-pad-big">' + esc(t('r.ready')) + '</span><span class="dbt-pad-sub">' + esc(t('r.readySub')) + '</span></button>';
      body += '<p class="dbt-hint">' + esc(t('r.hitHint')) + '</p>';
      if (r.falseStarts) body += '<div class="dbt-false-count">' + esc(t('r.falseCount', { n: r.falseStarts })) + '</div>';
      body += '</div>';
    } else if (r.stage === 'go') {
      body = reactionHeadHtml();
      body += '<div class="dbt-body">';
      body += '<button type="button" class="dbt-pad dbt-pad--go" data-dbt-action="hit"><span class="dbt-pad-big">' + esc(t('r.go')) + '</span><span class="dbt-pad-sub">' + esc(t('r.goSub')) + '</span></button>';
      body += '</div>';
    } else if (r.stage === 'false') {
      body = reactionHeadHtml();
      body += '<div class="dbt-body">';
      body += '<div class="dbt-pad dbt-pad--false"><span class="dbt-pad-big">' + esc(t('r.falseTitle')) + '</span><span class="dbt-pad-sub">' + esc(t('r.falseSub')) + '</span></div>';
      if (r.falseStarts) body += '<div class="dbt-false-count">' + esc(t('r.falseCount', { n: r.falseStarts })) + '</div>';
      body += '<div class="dbt-actions"><button type="button" class="dbt-btn dbt-btn--primary" data-dbt-action="start-reaction">' + esc(t('r.retry')) + '</button><button type="button" class="dbt-btn dbt-btn--ghost" data-dbt-action="close">' + esc(t('close')) + '</button></div>';
      body += '</div>';
    } else {
      body = reactionHeadHtml();
      body += '<div class="dbt-body">';
      body += '<div class="dbt-result"><div class="dbt-result-num">' + esc(String(r.ms)) + '<small>ms</small></div><div class="dbt-result-label">' + esc(t('r.time')) + '</div><div class="dbt-result-rating">' + esc(reactionRating(r.ms)) + '</div></div>';
      body += '<div class="dbt-rows">';
      body += '<div class="dbt-row"><span>' + esc(t('r.bestLabel')) + '</span><strong>' + esc((r.best != null ? r.best : '-') + ' ms') + '</strong></div>';
      body += '<div class="dbt-row"><span>' + esc(t('r.tries')) + '</span><strong>' + esc(String(r.tries)) + '</strong></div>';
      if (r.falseStarts) body += '<div class="dbt-row"><span>' + esc(t('r.falseCount', { n: r.falseStarts })) + '</span><strong>—</strong></div>';
      body += '</div>';
      body += '<div class="dbt-actions"><button type="button" class="dbt-btn dbt-btn--ghost" data-dbt-action="close">' + esc(t('close')) + '</button><button type="button" class="dbt-btn dbt-btn--primary" data-dbt-action="start-reaction">' + esc(t('r.retry')) + '</button></div>';
      body += reactionHistoryHtml();
      body += '</div>';
    }
    overlay.innerHTML = '<div class="dbt-sheet" role="dialog" aria-modal="true" aria-labelledby="dbtTitle">' + body + '</div>';
  }

  /* ---------- beep ---------- */
  function perLevel(level) { return 7 + Math.floor(level / 2); }
  function speedFor(level) { return b.speed + b.inc * (level - 1); }
  function intervalFor(level) {
    var ms = b.distance / (speedFor(level) / 3.6) * 1000;
    return Math.max(350, ms);
  }
  function resetBeep() {
    stopBeep();
    var data = readBeep();
    b = {
      stage: 'intro', best: data.best, entries: data.entries.slice(0, 5), level: 1, shuttles: 0, perLevel: 7,
      distance: b.cfg ? b.cfg.distance : 20, speed: b.cfg ? b.cfg.speed : 8.5, inc: b.cfg ? b.cfg.inc : 0.5,
      cfg: b.cfg || null, startedAt: 0, nextAt: 0, beepTimer: 0, tickTimer: 0, elapsedMs: 0, entry: null
    };
  }
  function readConfig() {
    function num(id, fallback, lo, hi) {
      var el = doc.getElementById(id);
      var n = el ? Number(el.value) : fallback;
      if (!isFinite(n)) n = fallback;
      if (n < lo) n = lo;
      if (n > hi) n = hi;
      return n;
    }
    return {
      distance: num('dbtBeepDistance', 20, 5, 50),
      speed: num('dbtBeepSpeed', 8.5, 5, 30),
      inc: num('dbtBeepInc', 0.5, 0, 2)
    };
  }
  function startBeep() {
    stopBeep();
    var cfg = readConfig();
    b.cfg = cfg;
    b.distance = cfg.distance;
    b.speed = cfg.speed;
    b.inc = cfg.inc;
    b.level = 1;
    b.shuttles = 1;
    b.perLevel = perLevel(1);
    b.startedAt = Date.now();
    b.elapsedMs = 0;
    b.entry = null;
    b.stage = 'running';
    b.nextAt = b.startedAt + intervalFor(1);
    tone(1040, 0.12);
    vibrate(25);
    acquireWake();
    drawBeep();
    b.tickTimer = win.setInterval(tickBeep, 200);
    b.beepTimer = win.setTimeout(onBeep, intervalFor(1));
  }
  function tickBeep() {
    if (!state.open || state.mode !== 'beep' || b.stage !== 'running') return;
    b.elapsedMs = Math.max(0, Date.now() - b.startedAt);
    var el = doc.getElementById('dbtBeepElapsed');
    if (el) el.textContent = fmtClock(b.elapsedMs);
    var cd = doc.getElementById('dbtBeepCountdown');
    if (cd) cd.textContent = Math.max(0, (b.nextAt - Date.now()) / 1000).toFixed(1) + 's';
  }
  function onBeep() {
    if (!state.open || state.mode !== 'beep' || b.stage !== 'running') return;
    b.shuttles++;
    if (b.shuttles > b.perLevel) {
      b.level++;
      b.shuttles = 1;
      b.perLevel = perLevel(b.level);
    }
    b.elapsedMs = Math.max(0, Date.now() - b.startedAt);
    tone(1040, 0.12);
    vibrate(25);
    drawBeep();
    var iv = intervalFor(b.level);
    b.nextAt = Date.now() + iv;
    b.beepTimer = win.setTimeout(onBeep, iv);
  }
  function endBeep() {
    if (b.stage !== 'running') return;
    var elapsed = Math.max(0, Date.now() - b.startedAt);
    stopBeep();
    releaseWake();
    b.elapsedMs = elapsed;
    var entry = {
      level: b.level,
      shuttles: b.shuttles,
      timeMs: elapsed,
      distance: b.distance,
      speed: b.speed,
      inc: b.inc,
      date: todayYMD(),
      at: Date.now()
    };
    var data = readBeep();
    data.entries.unshift(entry);
    if (data.entries.length > 30) data.entries.length = 30;
    if (!data.best || entry.level > data.best.level || (entry.level === data.best.level && entry.shuttles > data.best.shuttles)) {
      data.best = { level: entry.level, shuttles: entry.shuttles, timeMs: elapsed };
    }
    writeJSON(BP_KEY, data);
    b.best = data.best;
    b.entries = data.entries.slice(0, 5);
    b.entry = entry;
    b.stage = 'result';
    drawBeep();
  }
  function beepHeadHtml() {
    return '<div class="dbt-head"><div><div class="dbt-eyebrow">' + esc(t('eyebrow')) + '</div><h2 class="dbt-title" id="dbtTitle">' + esc(t('b.title')) + '</h2></div>' +
      '<button type="button" class="dbt-close" data-dbt-action="close" aria-label="' + esc(t('close')) + '">✕</button></div>';
  }
  function beepHistoryHtml() {
    var html = '<div class="dbt-history"><div class="dbt-history-title">' + esc(t('b.history')) + '</div>';
    if (!b.entries.length) return html + '<div class="dbt-history-empty">' + esc(t('b.noHistory')) + '</div></div>';
    html += '<div class="dbt-history-list">';
    for (var i = 0; i < b.entries.length; i++) {
      var e = b.entries[i] || {};
      html += '<div class="dbt-history-row"><span>' + esc(t('b.pbBest', { level: e.level, shuttles: e.shuttles })) + '</span><span>' + esc(e.date || '') + '</span></div>';
    }
    html += '</div></div>';
    return html;
  }
  function drawBeep() {
    if (!overlay) return;
    var body = '';
    if (b.stage === 'intro') {
      body = beepHeadHtml();
      body += '<div class="dbt-body">';
      body += '<p class="dbt-sub">' + esc(t('b.sub')) + '</p>';
      body += '<div class="dbt-badges"><span class="dbt-badge dbt-badge--on">' + esc(t('b.badge')) + '</span></div>';
      body += '<p class="dbt-desc">' + esc(t('b.desc')) + '</p>';
      body += '<div class="dbt-grid">';
      body += '<label class="dbt-field"><span>' + esc(t('b.distance')) + '</span><input type="number" id="dbtBeepDistance" inputmode="decimal" min="5" max="50" step="1" value="' + esc(String(b.cfg ? b.cfg.distance : 20)) + '"></label>';
      body += '<label class="dbt-field"><span>' + esc(t('b.speed')) + '</span><input type="number" id="dbtBeepSpeed" inputmode="decimal" min="5" max="30" step="0.5" value="' + esc(String(b.cfg ? b.cfg.speed : 8.5)) + '"></label>';
      body += '<label class="dbt-field"><span>' + esc(t('b.inc')) + '</span><input type="number" id="dbtBeepInc" inputmode="decimal" min="0" max="2" step="0.1" value="' + esc(String(b.cfg ? b.cfg.inc : 0.5)) + '"></label>';
      body += '</div>';
      body += '<p class="dbt-hint">' + esc(t('b.settingsNote')) + '</p>';
      body += '<div class="dbt-pb">' + esc(b.best ? t('b.best') + ' · ' + t('b.pbBest', { level: b.best.level, shuttles: b.best.shuttles }) : t('b.noBest')) + '</div>';
      body += '<div class="dbt-actions"><button type="button" class="dbt-btn dbt-btn--primary" data-dbt-action="start-beep">' + esc(t('b.start')) + ' →</button></div>';
      body += beepHistoryHtml();
      body += '</div>';
    } else if (b.stage === 'running') {
      body = beepHeadHtml();
      body += '<div class="dbt-body">';
      body += '<div class="dbt-beep-grid">';
      body += '<div class="dbt-stat"><span>' + esc(t('b.level')) + '</span><strong id="dbtBeepLevel">' + esc(String(b.level)) + '</strong><em>' + esc('/ ' + b.perLevel) + '</em></div>';
      body += '<div class="dbt-stat"><span>' + esc(t('b.shuttle')) + '</span><strong id="dbtBeepShuttle">' + esc(String(b.shuttles)) + '</strong></div>';
      body += '</div>';
      body += '<div class="dbt-beep-timer"><div><span>' + esc(t('b.nextBeep')) + '</span><strong id="dbtBeepCountdown">' + esc(Math.max(0, (b.nextAt - Date.now()) / 1000).toFixed(1) + 's') + '</strong></div><div><span>' + esc(t('b.elapsed')) + '</span><strong id="dbtBeepElapsed">' + esc(fmtClock(b.elapsedMs)) + '</strong></div></div>';
      body += '<p class="dbt-hint">' + esc(t('b.stopHint')) + '</p>';
      body += '<div class="dbt-actions"><button type="button" class="dbt-btn dbt-btn--primary dbt-btn--stop" id="dbtBeepStop" data-dbt-action="stop-beep">' + esc(t('b.stop')) + '</button></div>';
      body += '</div>';
    } else {
      var e = b.entry || {};
      body = beepHeadHtml();
      body += '<div class="dbt-body">';
      body += '<div class="dbt-result"><div class="dbt-result-num">' + esc(String(e.level != null ? e.level : b.level)) + '<small>' + esc(t('b.level')) + '</small></div><div class="dbt-result-label">' + esc(t('b.resultShuttle') + ' ' + (e.shuttles != null ? e.shuttles : b.shuttles) + ' · ' + t('b.resultTime') + ' ' + fmtClock(e.timeMs != null ? e.timeMs : b.elapsedMs)) + '</div><div class="dbt-result-rating">' + esc(t('b.resultSub')) + '</div></div>';
      body += '<div class="dbt-rows">';
      body += '<div class="dbt-row"><span>' + esc(t('b.best')) + '</span><strong>' + esc(b.best ? t('b.pbBest', { level: b.best.level, shuttles: b.best.shuttles }) : '-') + '</strong></div>';
      body += '</div>';
      body += '<div class="dbt-actions"><button type="button" class="dbt-btn dbt-btn--ghost" data-dbt-action="close">' + esc(t('close')) + '</button><button type="button" class="dbt-btn dbt-btn--primary" data-dbt-action="beep-intro">' + esc(t('b.retry')) + '</button></div>';
      body += beepHistoryHtml();
      body += '</div>';
    }
    overlay.innerHTML = '<div class="dbt-sheet" role="dialog" aria-modal="true" aria-labelledby="dbtTitle">' + body + '</div>';
  }

  /* ---------- events ---------- */
  function onInput() { /* beep config is read on start */ }
  function onKeyDown(event) {
    if (!state.open) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (state.mode === 'reaction' && (event.key === ' ' || event.key === 'Enter' || event.code === 'Space')) {
      if (r.stage === 'wait' || r.stage === 'go') {
        event.preventDefault();
        hitReaction();
      }
    }
  }
  function onClick(event) {
    if (event.target === overlay) { close(); return; }
    var target = event.target && event.target.closest ? event.target.closest('[data-dbt-action]') : null;
    if (!target) return;
    var action = target.getAttribute('data-dbt-action');
    if (action === 'close') { close(); return; }
    if (action === 'start-reaction') { startReactionRound(); return; }
    if (action === 'hit') { hitReaction(); return; }
    if (action === 'start-beep') { startBeep(); return; }
    if (action === 'stop-beep') { endBeep(); return; }
    if (action === 'beep-intro') { b.stage = 'intro'; drawBeep(); return; }
  }

  function openReaction() {
    if (state.open) close();
    state.open = true;
    state.mode = 'reaction';
    resetReaction();
    show();
    drawReaction();
    return true;
  }
  function openBeep() {
    if (state.open) close();
    state.open = true;
    state.mode = 'beep';
    resetBeep();
    show();
    drawBeep();
    return true;
  }

  win.DuoBangTests = {
    version: '1.0.0',
    openReaction: openReaction,
    openBeep: openBeep,
    close: close,
    isOpen: isOpen,
    getState: getState
  };
})();
