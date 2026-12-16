/* ============================================================
   DuoBang 多帮 · 2D Track 田径赛道模块
   源: index.html 第 37888-39686 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ============================================================
   DuoBang · 2D Track & Field 2.0
   Scoped module: only touches #trackCard / #dbTrack2Root.
   ============================================================ */
(function () {
  'use strict';

  var root = document.getElementById('dbTrack2Root');
  if (!root) return;

  var G = 9.8;
  var TAU = Math.PI * 2;
  var SPRINT_MAX = 12.6;

  var EVENTS = {
    '100m': {
      id: '100m', family: 'sprint', label: '100米', short: '100M', icon: '🏁',
      type: 'time', better: 'lower', decimals: 2, unit: 's',
      key: 'duobang_pb_100m', length: 100, hurdles: 0,
      hint: '交替按 A / D（或 ← / →）加速，速度由你的按键频率决定。'
    },
    hurdles: {
      id: 'hurdles', family: 'sprint', label: '110米栏', short: '110M H', icon: '🚧',
      type: 'time', better: 'lower', decimals: 2, unit: 's',
      key: 'duobang_pb_hurdles', length: 110, hurdles: 10,
      hint: '交替加速；接近栏架时按空格/点击“跨栏”，撞栏会掉速并加时。'
    },
    longjump: {
      id: 'longjump', family: 'jump', label: '跳远', short: 'LONG JUMP', icon: '🏃',
      type: 'distance', better: 'higher', decimals: 2, unit: 'm',
      key: 'duobang_pb_longjump', board: 30, sandEnd: 40,
      hint: '交替加速助跑，在起跳线前按空格/点击“起跳”，进入抛物线。'
    },
    triplejump: {
      id: 'triplejump', family: 'jump', label: '三级跳', short: 'TRIPLE JUMP', icon: '🦘',
      type: 'distance', better: 'higher', decimals: 2, unit: 'm',
      key: 'duobang_pb_triplejump', board: 30, sandEnd: 40,
      hint: '助跑后在起跳线前起跳；三级跳会连续完成三次腾空。'
    },
    shotput: {
      id: 'shotput', family: 'throw', label: '铅球', short: 'SHOT PUT', icon: '🥎',
      type: 'distance', better: 'higher', decimals: 2, unit: 'm',
      key: 'duobang_pb_shotput', power: 1.0,
      hint: '按住鼠标/手指在投掷圈上快速画圈蓄力，松手沿切线方向掷出。'
    },
    hammer: {
      id: 'hammer', family: 'throw', label: '链球', short: 'HAMMER', icon: '🔗',
      type: 'distance', better: 'higher', decimals: 2, unit: 'm',
      key: 'duobang_pb_hammer', power: 1.1,
      hint: '按住画圈带动链球旋转，松手释放离心力，角度与转速决定距离。'
    }
  };

  var FAMILIES = {
    sprint: { id: 'sprint', label: '径赛跑道', icon: '🏁', events: ['100m', 'hurdles'] },
    jump: { id: 'jump', label: '跳跃沙池', icon: '🏃', events: ['longjump', 'triplejump'] },
    throw: { id: 'throw', label: '投掷圈', icon: '🥎', events: ['shotput', 'hammer'] }
  };

  var HURDLE_XS = [];
  for (var hi = 0; hi < 10; hi++) HURDLE_XS.push(13.72 + hi * 8.5);

  var ZONES = {
    sprint: { x: 0.17, y: 0.66, w: 0.50, h: 0.19, label: '径赛跑道', sub: '100米 / 110米栏' },
    jump: { x: 0.70, y: 0.31, w: 0.19, h: 0.29, label: '跳跃沙池', sub: '跳远 / 三级跳' },
    throw: { x: 0.20, y: 0.35, w: 0.19, h: 0.25, label: '投掷圈', sub: '铅球 / 链球' }
  };

  var mapCanvas = document.getElementById('dbtrkMap');
  var mapTip = document.getElementById('dbtrkMapTip');
  var modal = document.getElementById('dbtrkModal');
  var stageCanvas = document.getElementById('dbtrkStage');
  var titleEl = document.getElementById('dbtrkTitle');
  var closeBtn = document.getElementById('dbtrkClose');
  var chipsEl = document.getElementById('dbtrkVariantChips');
  var pbTopEl = document.getElementById('dbtrkPBTop');
  var speedEl = document.getElementById('dbtrkSpeed');
  var timeEl = document.getElementById('dbtrkTime');
  var distanceEl = document.getElementById('dbtrkDistance');
  var pbEl = document.getElementById('dbtrkPB');
  var statusEl = document.getElementById('dbtrkStatus');
  var hintEl = document.getElementById('dbtrkHint');
  var startBtn = document.getElementById('dbtrkStart');
  var countdownEl = document.getElementById('dbtrkCountdown');
  var recordEl = document.getElementById('dbtrkRecord');
  var recordValueEl = document.getElementById('dbtrkRecordValue');
  var tapL = document.getElementById('dbtrkTapL');
  var tapR = document.getElementById('dbtrkTapR');
  var jumpBtn = document.getElementById('dbtrkJump');
  // Portal the fixed competition layer out of #trackCard. Some ancestors in
  // the study tab establish a containing block for fixed elements, which would
  // otherwise clamp the dialog to the card width and zero out the stage.
  if (modal && modal.parentElement !== document.body) document.body.appendChild(modal);
  var stageWrap = stageCanvas ? stageCanvas.parentElement : null;

  if (!mapCanvas || !modal || !stageCanvas) return;

  var mapCtx = mapCanvas.getContext('2d');
  var stageCtx = stageCanvas.getContext('2d');

  var MAP = { w: 0, h: 0, hover: null, lastPointer: null };
  var S = {
    open: false,
    family: 'sprint',
    ev: EVENTS['100m'],
    mode: 'challenge',
    phase: 'idle',
    countdown: 0,
    elapsed: 0,
    penalty: 0,
    speed: 0,
    x: 0,
    jumpY: 0,
    jumpV: 0,
    vy: 0,
    vx: 0,
    camera: 0,
    lastSide: '',
    lastStepAt: 0,
    cleared: {},
    trail: [],
    result: null,
    newRecord: false,
    statusTone: '',
    spin: null,
    charge: 0,
    replay: null,
    lastTs: 0,
    raf: 0,
    lastFocus: null,
    recordTimer: 0,
    countdownTimer: 0,
    stageW: 0,
    stageH: 0,
    flash: 0,
    lastHurdle: -1
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function normAngle(a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }
  function setText(el, text) {
    if (el && el.textContent !== String(text)) el.textContent = String(text);
  }
  function fmtScore(ev, value) {
    if (value == null || !isFinite(value)) return '暂无 PB';
    return value.toFixed(ev.decimals) + ' ' + ev.unit;
  }
  function fmtPB(ev, value) {
    return value == null ? '暂无 PB' : 'PB ' + value.toFixed(ev.decimals) + ' ' + ev.unit;
  }
  function isBetter(ev, value, prev) {
    if (prev == null) return true;
    return ev.better === 'lower' ? value < prev : value > prev;
  }
  function readPB(ev) {
    try {
      var raw = localStorage.getItem(ev.key);
      if (raw != null && raw !== '') {
        var n = parseFloat(raw);
        if (isFinite(n)) return n;
      }
      var legacy = localStorage.getItem('duobang_track_pb');
      if (legacy) {
        var obj = JSON.parse(legacy);
        var ln = obj && parseFloat(obj[ev.id]);
        if (ln != null && isFinite(ln)) return ln;
      }
    } catch (e) { /* storage unavailable */ }
    return null;
  }
  function writePB(ev, value) {
    try {
      if (typeof safeSetItem === 'function') safeSetItem(ev.key, String(value));
      else localStorage.setItem(ev.key, String(value));
    } catch (e) { /* storage unavailable */ }
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fitCanvas(canvas, ctx) {
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(0, rect.width);
    var h = Math.max(0, rect.height);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.max(1, Math.round(w * dpr));
    var ph = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h, dpr: dpr };
  }
  function metaFor(ev) {
    return FAMILIES[ev.family];
  }
  function currentPB() { return readPB(S.ev); }

  /* ------------------------------------------------------------------
     Map
     ------------------------------------------------------------------ */
  function resizeMap() {
    var fit = fitCanvas(mapCanvas, mapCtx);
    MAP.w = fit.w;
    MAP.h = fit.h;
    drawMap();
  }

  function zoneAt(px, py) {
    if (!MAP.w || !MAP.h) return null;
    var nx = px / MAP.w, ny = py / MAP.h;
    var keys = ['sprint', 'jump', 'throw'];
    for (var i = 0; i < keys.length; i++) {
      var z = ZONES[keys[i]];
      if (nx >= z.x && nx <= z.x + z.w && ny >= z.y && ny <= z.y + z.h) return keys[i];
    }
    return null;
  }

  function mapCoords(evt) {
    var r = mapCanvas.getBoundingClientRect();
    return { x: evt.clientX - r.left, y: evt.clientY - r.top };
  }

  function drawMap() {
    var w = MAP.w, h = MAP.h;
    if (w < 80 || h < 40) return;
    var ctx = mapCtx;
    ctx.clearRect(0, 0, w, h);

    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b2b24');
    bg.addColorStop(1, '#061410');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // soft floodlight glows
    var glow = ctx.createRadialGradient(w * 0.18, h * 0.05, 0, w * 0.18, h * 0.05, h * 0.8);
    glow.addColorStop(0, 'rgba(110,231,183,.16)');
    glow.addColorStop(1, 'rgba(110,231,183,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    var padX = w * 0.04;
    var x = padX, y = h * 0.10, rw = w - padX * 2, rh = h * 0.80;

    // stadium shadow + red track
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = Math.max(12, h * 0.055);
    ctx.shadowOffsetY = h * 0.035;
    rr(ctx, x, y, rw, rh, rh / 2);
    var red = ctx.createLinearGradient(x, y, x + rw, y + rh);
    red.addColorStop(0, '#b23c3b');
    red.addColorStop(.5, '#8f2d2c');
    red.addColorStop(1, '#6e2323');
    ctx.fillStyle = red;
    ctx.fill();
    ctx.restore();

    // lane lines
    ctx.strokeStyle = 'rgba(245, 240, 225, .25)';
    ctx.lineWidth = Math.max(1, h * 0.004);
    for (var l = 1; l < 9; l++) {
      var inset = (rh * 0.043) * l;
      var iw = rw - inset * 2;
      var ih = rh - inset * 2;
      if (iw <= 0 || ih <= 0) break;
      rr(ctx, x + inset, y + inset, iw, ih, ih / 2);
      ctx.stroke();
    }

    // green infield
    var inX = x + rw * 0.145, inY = y + rh * 0.30, inW = rw * 0.71, inH = rh * 0.40;
    var green = ctx.createLinearGradient(inX, inY, inX + inW, inY + inH);
    green.addColorStop(0, '#0f7a50');
    green.addColorStop(.55, '#0e6845');
    green.addColorStop(1, '#0b5238');
    rr(ctx, inX, inY, inW, inH, inH / 2);
    ctx.fillStyle = green;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.13)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // infield mowing + center circle
    ctx.save();
    ctx.beginPath();
    rr(ctx, inX, inY, inW, inH, inH / 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.028)';
    for (var s = 0; s < 6; s++) {
      ctx.fillRect(inX, inY + (inH / 6) * s, inW, inH / 12);
    }
    ctx.beginPath();
    ctx.arc(inX + inW * 0.5, inY + inH * 0.5, inH * 0.16, 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(inX + inW * 0.5, inY + inH * 0.5, inH * 0.03, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,.20)';
    ctx.fill();
    ctx.restore();

    // 100m straight at bottom
    var straightX = x + rw * 0.20, straightY = y + rh * 0.78, straightW = rw * 0.56, laneH = rh * 0.023;
    ctx.strokeStyle = 'rgba(255,255,255,.32)';
    ctx.lineWidth = Math.max(1, h * 0.003);
    for (var lane = 0; lane <= 5; lane++) {
      ctx.beginPath();
      ctx.moveTo(straightX, straightY + lane * laneH);
      ctx.lineTo(straightX + straightW, straightY + lane * laneH);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(straightX, straightY - laneH * 0.4);
    ctx.lineTo(straightX, straightY + laneH * 5.4);
    ctx.strokeStyle = 'rgba(255,255,255,.72)';
    ctx.lineWidth = Math.max(1.5, h * 0.006);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(straightX + straightW, straightY - laneH * 0.4);
    ctx.lineTo(straightX + straightW, straightY + laneH * 5.4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    for (var sq = 0; sq < 3; sq++) {
      for (var sq2 = 0; sq2 < 3; sq2++) {
        if ((sq + sq2) % 2 === 0) ctx.fillRect(straightX + straightW - h * 0.014 + sq * h * 0.014, straightY + laneH * 0.2 + sq2 * h * 0.014, h * 0.014, h * 0.014);
      }
    }

    // sand pit / long jump runway on right infield
    var runX = inX + inW * 0.73, runY = inY + inH * 0.26, runW = inW * 0.25, runH = inH * 0.48;
    ctx.fillStyle = 'rgba(120, 82, 47, .42)';
    rr(ctx, runX, runY + runH * 0.40, runW * 0.72, runH * 0.20, h * 0.008);
    ctx.fill();
    var sand = ctx.createLinearGradient(runX, runY, runX + runW, runY + runH);
    sand.addColorStop(0, '#e8c988');
    sand.addColorStop(1, '#c79c55');
    rr(ctx, runX + runW * 0.52, runY + runH * 0.35, runW * 0.48, runH * 0.30, h * 0.012);
    ctx.fillStyle = sand;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.50)';
    ctx.lineWidth = Math.max(1.2, h * 0.005);
    ctx.beginPath();
    ctx.moveTo(runX + runW * 0.50, runY + runH * 0.25);
    ctx.lineTo(runX + runW * 0.50, runY + runH * 0.75);
    ctx.stroke();
    drawTag(ctx, runX + runW * 0.50, runY + runH * 0.12, '跳远 / 三级跳', '#f5cf88', h);

    // throwing circle + sector on left infield
    var cx = inX + inW * 0.22, cy = inY + inH * 0.49, cr = Math.max(7, Math.min(inW, inH) * 0.055);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, inH * 0.34, -0.52, 0.52);
    ctx.closePath();
    ctx.fillStyle = 'rgba(245, 207, 136, .12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 207, 136, .45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, TAU);
    ctx.fillStyle = '#9b9587';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.40)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, cr * 0.66, 0, TAU);
    ctx.strokeStyle = 'rgba(0,0,0,.22)';
    ctx.stroke();
    ctx.restore();
    drawTag(ctx, cx, cy + cr + h * 0.075, '铅球 / 链球', '#8ce6bd', h);

    // 100m label
    drawTag(ctx, straightX + straightW * 0.5, straightY - h * 0.045, '100M 直道', '#ffb3ae', h);

    // zone highlights / halos
    var hover = MAP.hover;
    Object.keys(ZONES).forEach(function (key) {
      var z = ZONES[key];
      var zx = z.x * w, zy = z.y * h, zw = z.w * w, zh = z.h * h;
      if (hover === key) {
        ctx.save();
        ctx.shadowColor = 'rgba(110,231,183,.65)';
        ctx.shadowBlur = 22;
        rr(ctx, zx, zy, zw, zh, Math.min(18, zh * 0.3));
        ctx.fillStyle = 'rgba(110,231,183,.16)';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(160,255,220,.88)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(5,20,15,.78)';
        ctx.beginPath();
        ctx.arc(zx + zw * 0.5, zy + zh * 0.5, Math.min(zw, zh) * 0.14, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#d7fff1';
        ctx.font = '800 ' + Math.max(10, Math.round(h * 0.025)) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', zx + zw * 0.5, zy + zh * 0.5 + 1);
        ctx.restore();
      }
    });

    // PB badges near each zone
    var pbSprint = readPB(EVENTS['100m']);
    var pbJump = readPB(EVENTS.longjump);
    var pbThrow = readPB(EVENTS.shotput);
    drawTag(ctx, w * 0.20, h * 0.88, pbSprint == null ? '100M · 暂无 PB' : '100M · ' + pbSprint.toFixed(2) + 's', '#ffb3ae', h, 10);
    drawTag(ctx, w * 0.76, h * 0.27, pbJump == null ? '跳远 · 暂无 PB' : '跳远 · ' + pbJump.toFixed(2) + 'm', '#f5cf88', h, 10);
    drawTag(ctx, w * 0.225, h * 0.315, pbThrow == null ? '铅球 · 暂无 PB' : '铅球 · ' + pbThrow.toFixed(2) + 'm', '#8ce6bd', h, 10);

    // dotted outer glow border
    ctx.strokeStyle = 'rgba(255,255,255,.10)';
    ctx.lineWidth = 1;
    rr(ctx, x + 0.5, y + 0.5, rw - 1, rh - 1, rh / 2);
    ctx.stroke();
  }

  function drawTag(ctx, x, y, text, color, h, size) {
    var fs = size || Math.max(10, Math.round(h * 0.025));
    ctx.save();
    ctx.font = '800 ' + fs + 'px system-ui, sans-serif';
    var tw = ctx.measureText(text).width;
    var pad = fs * 0.65;
    var bw = tw + pad * 2, bh = fs * 1.85;
    ctx.fillStyle = 'rgba(3, 12, 9, .72)';
    ctx.strokeStyle = 'rgba(255,255,255,.11)';
    ctx.lineWidth = 1;
    rr(ctx, x - bw / 2, y - bh / 2, bw, bh, bh / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  /* ------------------------------------------------------------------
     Modal / state
     ------------------------------------------------------------------ */
  function setStatus(text, tone) {
    setText(statusEl, text || '');
    S.statusTone = tone || '';
    if (statusEl) {
      statusEl.classList.toggle('is-warn', tone === 'warn');
      statusEl.classList.toggle('is-bad', tone === 'bad');
    }
  }

  function buildChips() {
    if (!chipsEl) return;
    chipsEl.innerHTML = '';
    FAMILIES[S.family].events.forEach(function (id) {
      var ev = EVENTS[id];
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'dbtrk-chip' + (S.ev.id === id ? ' is-active' : '');
      b.setAttribute('data-dbtrk-event', id);
      b.textContent = ev.icon + ' ' + ev.label;
      b.addEventListener('click', function () {
        if (S.ev.id === id) return;
        S.ev = ev;
        resetRound();
        buildChips();
        applyEventMeta();
        drawScene();
      });
      chipsEl.appendChild(b);
    });
  }

  function syncModeTabs() {
    if (!modal) return;
    modal.setAttribute('data-mode', S.mode);
    var tabs = modal.querySelectorAll('[data-dbtrk-mode]');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('is-active', tabs[i].getAttribute('data-dbtrk-mode') === S.mode);
    }
  }

  function applyEventMeta() {
    if (!modal) return;
    modal.setAttribute('data-family', S.family);
    syncModeTabs();
    setText(titleEl, S.ev.icon + ' ' + metaFor(S.ev).label + ' · ' + S.ev.label);
    setText(pbTopEl, fmtPB(S.ev, currentPB()));
    setText(pbEl, fmtScore(S.ev, currentPB()));
    if (hintEl) hintEl.textContent = S.ev.hint;
    if (jumpBtn) jumpBtn.textContent = S.ev.hurdles ? '跨栏' : '起跳';
  }

  function resetRound() {
    S.phase = 'idle';
    S.countdown = 0;
    S.elapsed = 0;
    S.penalty = 0;
    S.speed = 0;
    S.x = 0;
    S.jumpY = 0;
    S.jumpV = 0;
    S.vy = 0;
    S.vx = 0;
    S.camera = 0;
    S.lastSide = '';
    S.lastStepAt = 0;
    S.cleared = {};
    S.trail = [];
    S.result = null;
    S.newRecord = false;
    S.spin = null;
    S.charge = 0;
    S.replay = null;
    S.flash = 0;
    S.lastHurdle = -1;
    S.lastTs = 0;
    if (S.recordTimer) { clearTimeout(S.recordTimer); S.recordTimer = 0; }
    if (recordEl) recordEl.classList.remove('is-visible');
    if (countdownEl) { countdownEl.classList.remove('is-visible', 'is-go'); }
    if (tapL) tapL.style.pointerEvents = '';
    if (tapR) tapR.style.pointerEvents = '';
    setStatus(S.mode === 'replay' ? '选择“播放回放”查看你的最好成绩。' : '准备好后点击开始。挑战成绩会自动更新 PB。', '');
    if (startBtn) startBtn.textContent = S.mode === 'replay' ? '播放回放' : '开始挑战';
    updateHud();
    drawScene();
  }

  function openFamily(family, eventId) {
    if (!FAMILIES[family]) return;
    S.family = family;
    S.mode = 'challenge';
    S.ev = EVENTS[eventId] && EVENTS[eventId].family === family ? EVENTS[eventId] : EVENTS[FAMILIES[family].events[0]];
    S.open = true;
    S.lastFocus = document.activeElement;
    if (modal) {
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
    }
    document.body.classList.add('dbtrk-modal-open');
    buildChips();
    applyEventMeta();
    resetRound();
    startLoop();
    requestAnimationFrame(function () {
      resizeStage();
      drawScene();
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    });
    if (mapTip) mapTip.classList.remove('is-visible');
  }

  function closeModal() {
    if (!S.open) return;
    S.open = false;
    S.phase = 'idle';
    if (modal) {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('dbtrk-modal-open');
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
    if (S.recordTimer) { clearTimeout(S.recordTimer); S.recordTimer = 0; }
    if (recordEl) recordEl.classList.remove('is-visible');
    if (countdownEl) countdownEl.classList.remove('is-visible', 'is-go');
    S.spin = null;
    if (tapL) tapL.style.pointerEvents = '';
    if (tapR) tapR.style.pointerEvents = '';
    if (S.lastFocus && S.lastFocus.focus) {
      try { S.lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    drawMap();
  }

  function setMode(mode) {
    if (mode !== 'challenge' && mode !== 'replay') return;
    S.mode = mode;
    if (modal) modal.setAttribute('data-mode', mode);
    var tabs = modal ? modal.querySelectorAll('[data-dbtrk-mode]') : [];
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('is-active', tabs[i].getAttribute('data-dbtrk-mode') === mode);
    resetRound();
    if (mode === 'replay') {
      if (currentPB() == null) {
        setStatus('暂无 PB 记录。先在挑战模式完成一次，纪录回放就会生成。', 'warn');
        if (startBtn) startBtn.textContent = '暂无 PB';
        return;
      }
      startReplay();
    }
  }

  function startChallenge() {
    if (!S.open) return;
    if (S.mode === 'replay') { startReplay(); return; }
    resetRound();
    S.mode = 'challenge';
    if (modal) modal.setAttribute('data-mode', 'challenge');
    var tabs = modal.querySelectorAll('[data-dbtrk-mode]');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('is-active', tabs[i].getAttribute('data-dbtrk-mode') === 'challenge');
    S.phase = 'countdown';
    S.countdown = 3.15;
    S.elapsed = 0;
    S.penalty = 0;
    S.speed = 0;
    S.x = 0;
    S.jumpY = 0;
    S.jumpV = 0;
    S.cleared = {};
    S.trail = [];
    S.result = null;
    S.newRecord = false;
    S.spin = null;
    S.charge = 0;
    S.replay = null;
    S.lastHurdle = -1;
    S.lastTs = 0;
    if (S.countdownTimer) { clearTimeout(S.countdownTimer); S.countdownTimer = 0; }
    setStatus('预备…… 听到 GO 后开始。', '');
    if (startBtn) startBtn.textContent = '重新开始';
    if (countdownEl) {
      countdownEl.classList.add('is-visible');
      countdownEl.classList.remove('is-go');
      countdownEl.textContent = '3';
    }
    drawScene();
  }

  function startReplay() {
    if (!S.open) return;
    var pb = currentPB();
    if (pb == null) {
      setStatus('暂无 PB 记录。先完成一次挑战。', 'warn');
      return;
    }
    resetRound();
    S.mode = 'replay';
    if (modal) modal.setAttribute('data-mode', 'replay');
    var tabs = modal.querySelectorAll('[data-dbtrk-mode]');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('is-active', tabs[i].getAttribute('data-dbtrk-mode') === 'replay');
    S.replay = { pb: pb, progress: 0, charge: 0 };
    S.phase = S.ev.family === 'throw' ? 'replayCharge' : 'replayRun';
    S.x = 0;
    S.speed = 0;
    S.elapsed = 0;
    S.lastTs = 0;
    setStatus('记录回放 · ' + fmtPB(S.ev, pb) + '。观看一次完美发挥。', '');
    if (startBtn) startBtn.textContent = '重新播放';
    if (countdownEl) countdownEl.classList.remove('is-visible', 'is-go');
    drawScene();
  }

  /* ------------------------------------------------------------------
     Input / physics
     ------------------------------------------------------------------ */
  function step(side) {
    if (!S.open || S.phase !== 'run') return;
    if (S.lastSide === side) {
      S.flash = Math.max(S.flash, 0.08);
      return;
    }
    S.lastSide = side;
    S.speed = Math.min(SPRINT_MAX, S.speed + 0.48);
    S.lastStepAt = S.elapsed;
    S.flash = 0.16;
  }

  function jumpAction() {
    if (!S.open) return;
    if (S.phase === 'run') {
      if (S.ev.family === 'sprint') {
        if (S.jumpY <= 0.02 && S.jumpV <= 0) {
          S.jumpV = 3.45;
          S.jumpY = 0.01;
          setStatus(S.ev.hurdles ? '跳跃！保持节奏。' : '小跳步。', '');
        }
        return;
      }
      if (S.ev.family === 'jump') {
        var d = S.x - S.ev.board;
        if (d >= -2.4 && d <= 0.8 && S.jumpY <= 0.01) {
          takeoffJump();
        } else if (d < -2.4) {
          setStatus('还早！再靠近起跳线一点，在板前 2 米内起跳。', 'warn');
        } else if (d > 0.8) {
          foulJump();
        }
      }
    } else if (S.phase === 'throw' && S.ev.family === 'throw') {
      setStatus('投掷项目不需要起跳：按住鼠标/手指在圈上画圈，松手投掷。', 'warn');
    }
  }

  function takeoffJump() {
    S.phase = 'flight';
    S.x = S.ev.board;
    S.flightStart = S.ev.board;
    S.takeoffSpeed = S.speed;
    S.vx = Math.max(3.6, S.speed * 0.72);
    S.vy = 4.2 + Math.min(0.85, S.speed * 0.04);
    S.jumpY = 0.02;
    S.trail = [];
    S.replayJump = false;
    S.triplePhase = 0;
    setStatus('起跳成功！水平速度 ' + S.vx.toFixed(1) + ' m/s，腾空时间由重力决定。', '');
    S.lastStepAt = -10;
  }

  function foulJump() {
    if (S.phase !== 'run') return;
    S.phase = 'finished';
    S.result = { value: 0, foul: true };
    S.speed = 0;
    setStatus('起跳超时，脚已越过起跳板 —— 本次犯规，无有效成绩。', 'bad');
    updateHud();
    drawScene();
  }

  function finishTime() {
    if (S.phase === 'finished') return;
    S.phase = 'finished';
    var value = Math.max(0, S.elapsed + S.penalty);
    S.result = { value: value };
    S.speed = 0;
    handleResult(value);
  }

  function finishJump() {
    if (S.phase === 'finished') return;
    var value = Math.max(0, S.x - S.ev.board);
    S.phase = 'finished';
    S.result = { value: value };
    S.speed = 0;
    handleResult(value);
  }

  function finishThrow() {
    if (S.phase === 'finished') return;
    if (S.mode === 'replay' && S.replay && S.replay.pb != null) S.x = S.replay.pb;
    var value = Math.max(0, S.x);
    S.phase = 'finished';
    S.result = { value: value };
    S.speed = 0;
    handleResult(value);
  }

  function handleResult(value) {
    var prev = currentPB();
    var better = isBetter(S.ev, value, prev);
    if (S.mode === 'challenge' && better) {
      writePB(S.ev, value);
      S.newRecord = true;
      showRecord(value);
    }
    S.pbAfter = currentPB();
    setText(pbTopEl, fmtPB(S.ev, S.pbAfter));
    setText(pbEl, fmtScore(S.ev, S.pbAfter));
    updateZoneLabels();
    drawMap();
    if (S.mode === 'replay') {
      setStatus('回放完成 · ' + fmtScore(S.ev, S.replay ? S.replay.pb : value) + '（不写入 PB）', '');
    } else if (better) {
      setStatus('🎉 新纪录！' + fmtScore(S.ev, value) + ' 已保存到本机。', '');
    } else {
      setStatus('本次 ' + fmtScore(S.ev, value) + ' · 距离 PB ' + fmtScore(S.ev, prev) + ' 还差一点点。', 'warn');
    }
    updateHud();
    drawScene();
  }

  function showRecord(value) {
    if (!recordEl) return;
    setText(recordValueEl, fmtScore(S.ev, value));
    recordEl.classList.add('is-visible');
    S.recordTimer = setTimeout(function () {
      recordEl.classList.remove('is-visible');
      S.recordTimer = 0;
    }, 2800);
  }

  function updateHud() {
    if (!S.open) return;
    var speed = S.speed;
    var time = S.elapsed + S.penalty;
    var dist = S.x;
    if (S.family === 'jump') dist = Math.max(0, S.x - S.ev.board);
    if (S.mode === 'replay' && S.replay && S.replay.pb != null) {
      time = S.replay.pb * clamp(S.ev.type === 'time' ? S.x / S.ev.length : (S.replay.progress || 0), 0, 1);
    }
    setText(speedEl, speed.toFixed(1));
    setText(timeEl, time.toFixed(2));
    setText(distanceEl, dist.toFixed(2));
    var pb = currentPB();
    setText(pbEl, fmtScore(S.ev, pb));
    setText(pbTopEl, fmtPB(S.ev, pb));
    if (S.mode === 'replay') {
      if (startBtn) startBtn.textContent = S.phase === 'idle' ? '播放回放' : '重新播放';
    } else {
      if (startBtn) startBtn.textContent = (S.phase === 'idle') ? '开始挑战' : '重新开始';
    }
    if (S.phase === 'countdown') {
      var n = Math.max(1, Math.ceil(S.countdown));
      setText(countdownEl, String(n));
    }
    if (S.phase === 'finished' && S.mode === 'replay' && S.replay) {
      setText(timeEl, S.ev.type === 'time' ? S.replay.pb.toFixed(2) : S.elapsed.toFixed(2));
    }
  }

  function startLoop() {
    if (S.raf) return;
    S.lastTs = 0;
    S.raf = requestAnimationFrame(tick);
  }

  function tick(ts) {
    if (!S.open) { S.raf = 0; return; }
    var dt = S.lastTs ? Math.min(0.05, Math.max(0.001, (ts - S.lastTs) / 1000)) : 0;
    S.lastTs = ts;
    update(dt);
    drawScene();
    updateHud();
    S.raf = requestAnimationFrame(tick);
  }

  function update(dt) {
    if (S.phase === 'countdown') {
      S.countdown -= dt;
      if (S.countdown <= 0) {
        S.countdown = 0;
        S.phase = S.family === 'throw' ? 'throw' : 'run';
        S.elapsed = 0;
        S.lastStepAt = -1;
        if (countdownEl) {
          countdownEl.classList.add('is-go');
          countdownEl.textContent = 'GO';
          countdownEl.classList.add('is-visible');
          clearTimeout(S.countdownTimer);
          S.countdownTimer = setTimeout(function () {
            if (countdownEl) countdownEl.classList.remove('is-visible', 'is-go');
          }, 420);
        }
        setStatus(S.family === 'throw' ? '按住鼠标/手指画圈蓄力，松手投掷。' : '开始！交替按键加速。', '');
      }
      return;
    }

    if (S.phase === 'run') {
      S.elapsed += dt;
      if (S.elapsed - S.lastStepAt > 0.12) {
        S.speed = Math.max(0, S.speed - 2.15 * dt);
      } else {
        S.speed = Math.min(SPRINT_MAX, S.speed + 0.55 * dt);
      }
      S.speed = Math.max(0, S.speed - 0.32 * dt);
      S.x += S.speed * dt;
      S.flash = Math.max(0, S.flash - dt * 2.2);

      if (S.jumpY > 0 || S.jumpV > 0) {
        S.jumpY += S.jumpV * dt;
        S.jumpV -= G * dt;
        if (S.jumpY <= 0 && S.jumpV < 0) {
          S.jumpY = 0;
          S.jumpV = 0;
        }
      }

      if (S.ev.hurdles && S.ev.hurdles > 0) {
        for (var i = 0; i < HURDLE_XS.length; i++) {
          var hx = HURDLE_XS[i];
          if (!S.cleared[i] && S.x >= hx) {
            if (S.jumpY > 0.22) {
              S.cleared[i] = 'clean';
            } else {
              S.cleared[i] = 'hit';
              S.penalty += 1.15;
              S.speed *= 0.55;
              S.flash = 0.35;
              S.lastHurdle = i;
              setStatus('撞栏！速度下降，加时 1.15 秒。下次提前起跳。', 'bad');
            }
          }
        }
      }

      if (S.ev.family === 'sprint') {
        if (S.x >= S.ev.length) {
          S.x = S.ev.length;
          finishTime();
        }
      } else if (S.ev.family === 'jump') {
        if (S.x >= S.ev.board + 0.9) {
          foulJump();
        }
      }
      return;
    }

    if (S.phase === 'flight') {
      S.elapsed += dt;
      if (S.ev.family === 'jump') {
        S.x += S.vx * dt;
        S.jumpY += S.vy * dt;
        S.vy -= G * dt;
        if (S.trail.length === 0 || Math.abs(S.trail[S.trail.length - 1].x - S.x) > 0.03) {
          S.trail.push({ x: S.x, y: S.jumpY });
          if (S.trail.length > 160) S.trail.shift();
        }
        if (S.jumpY <= 0 && S.vy < 0) {
          S.jumpY = 0;
          if (S.ev.id === 'triplejump' && S.triplePhase < 2) {
            S.triplePhase++;
            S.x = Math.max(S.x, S.ev.board);
            if (S.mode !== 'replay') S.vx *= 0.86;
            S.vy = 3.7;
            S.jumpY = 0.02;
            S.trail = [];
            setStatus('第 ' + (S.triplePhase + 1) + ' 跳！保持水平速度。', '');
          } else {
            // Record replay is an authored animation: land exactly on the saved
            // PB instead of inheriting Euler-integration drift from a slow frame.
            if (S.mode === 'replay' && S.replay && S.replay.pb != null) {
              S.x = S.ev.board + S.replay.pb;
            }
            finishJump();
          }
        }
      } else if (S.ev.family === 'throw') {
        S.x += S.vx * dt;
        S.y = (S.y || 0) + S.vy * dt;
        S.vy -= G * dt;
        if (S.trail.length === 0 || Math.abs(S.trail[S.trail.length - 1].x - S.x) > 0.05) {
          S.trail.push({ x: S.x, y: S.y });
          if (S.trail.length > 180) S.trail.shift();
        }
        if (S.y <= 0 && S.vy < 0) {
          S.y = 0;
          finishThrow();
        }
      }
      return;
    }

    if (S.phase === 'throw') {
      S.elapsed += dt;
      if (S.spin && S.spin.active) {
        S.spin.omega *= 0.985;
      }
      return;
    }

    if (S.phase === 'replayRun') {
      if (S.ev.family === 'sprint') {
        var target = S.replay && S.replay.pb ? S.replay.pb : 12;
        var vmax = Math.max(4, S.ev.length / Math.max(1, target) * 1.16);
        S.speed += 6.2 * dt * Math.max(0, 1 - S.speed / vmax);
        S.speed = Math.max(0.1, S.speed);
        S.x += S.speed * dt;
        S.elapsed += dt;
        if (S.replay) S.replay.progress = clamp(S.x / S.ev.length, 0, 1);
        if (S.ev.hurdles) {
          for (var j = 0; j < HURDLE_XS.length; j++) {
            if (!S.cleared[j] && S.x >= HURDLE_XS[j] - 1.1) {
              S.cleared[j] = 'replay';
              S.jumpV = 3.1;
              S.jumpY = 0.01;
            }
          }
          if (S.jumpY > 0 || S.jumpV > 0) {
            S.jumpY += S.jumpV * dt;
            S.jumpV -= G * dt;
            if (S.jumpY < 0) { S.jumpY = 0; S.jumpV = 0; }
          }
        }
        if (S.x >= S.ev.length) {
          S.x = S.ev.length;
          S.phase = 'finished';
          S.result = { value: S.replay ? S.replay.pb : target };
          S.speed = 0;
          setStatus('回放完成 · ' + fmtScore(S.ev, S.result.value) + '（不写入 PB）', '');
          updateHud();
        }
      } else if (S.ev.family === 'jump') {
        var targetDistance = S.replay && S.replay.pb != null ? S.replay.pb : 0;
        var runTarget = clamp(targetDistance / 0.72 / 0.9, 5, 11);
        S.speed += 6.8 * dt * Math.max(0, 1 - S.speed / runTarget);
        S.speed = Math.max(0.1, S.speed);
        S.x += S.speed * dt;
        S.elapsed += dt;
        if (S.x >= S.ev.board - 0.15) {
          S.phase = 'flight';
          S.x = S.ev.board;
          S.flightStart = S.ev.board;
          S.triplePhase = 0;
          var vy = S.ev.id === 'triplejump' ? 3.7 : 4.2;
          var flightT = 2 * vy / G;
          var perPhase = S.ev.id === 'triplejump' ? 3 : 1;
          S.vx = targetDistance / (flightT * perPhase);
          S.vy = vy;
          S.jumpY = 0.02;
          S.trail = [];
          S.replayJump = true;
          setStatus('回放 · 起跳，目标 ' + fmtScore(S.ev, targetDistance) + '。', '');
        }
      }
      return;
    }

    if (S.phase === 'replayCharge') {
      S.elapsed += dt;
      if (S.replay) S.replay.charge = (S.replay.charge || 0) + dt;
      if (S.replay && S.replay.charge >= 1.1) {
        var angle = 0.68;
        var v0 = Math.sqrt(Math.max(1, S.replay.pb) * G / Math.sin(2 * angle));
        S.vx = v0 * Math.cos(angle);
        S.vy = v0 * Math.sin(angle);
        S.x = 0;
        S.y = 1.8;
        S.trail = [];
        S.phase = 'flight';
      }
      return;
    }
  }

  /* ------------------------------------------------------------------
     Throw pointer
     ------------------------------------------------------------------ */
  function stagePoint(evt) {
    var r = stageCanvas.getBoundingClientRect();
    return { x: evt.clientX - r.left, y: evt.clientY - r.top };
  }

  function throwCenter() {
    var w = S.stageW || 1, h = S.stageH || 1;
    return { x: w * 0.28, y: h * 0.62 };
  }

  function onThrowDown(evt) {
    if (!S.open || S.family !== 'throw' || S.phase !== 'throw' || S.mode !== 'challenge') return;
    evt.preventDefault();
    var p = stagePoint(evt);
    var c = throwCenter();
    var ang = Math.atan2(c.y - p.y, p.x - c.x);
    S.spin = {
      active: true,
      lastAngle: ang,
      total: 0,
      omega: 0,
      lastT: performance.now(),
      startX: p.x,
      startY: p.y,
      trail: []
    };
    S.charge = 0;
    S.speed = 5;
    try { stageCanvas.setPointerCapture(evt.pointerId); } catch (e) { /* ignore */ }
    setStatus('保持画圈…… 速度越快，出手速度越高。', '');
  }

  function onThrowMove(evt) {
    if (!S.spin || !S.spin.active) return;
    evt.preventDefault();
    var p = stagePoint(evt);
    var c = throwCenter();
    var ang = Math.atan2(c.y - p.y, p.x - c.x);
    var delta = normAngle(ang - S.spin.lastAngle);
    var now = performance.now();
    var dt = Math.max(0.008, (now - S.spin.lastT) / 1000);
    S.spin.lastT = now;
    S.spin.lastAngle = ang;
    S.spin.total += Math.abs(delta);
    S.spin.omega = S.spin.omega * 0.82 + Math.abs(delta / dt) * 0.18;
    S.spin.trail.push({ x: p.x, y: p.y });
    if (S.spin.trail.length > 40) S.spin.trail.shift();
    S.charge = clamp(S.spin.total / (Math.PI * 6), 0, 1);
    S.speed = clamp(4.8 + S.spin.omega * 0.62 + S.spin.total * 0.55, 4.8, 24) * (S.ev.power || 1);
    setStatus('蓄力 ' + Math.round(S.charge * 100) + '% · 角速度 ' + S.spin.omega.toFixed(1) + ' rad/s', '');
  }

  function onThrowUp(evt) {
    if (!S.spin || !S.spin.active) return;
    evt.preventDefault();
    var spin = S.spin;
    spin.active = false;
    var v0 = clamp(4.8 + spin.omega * 0.62 + spin.total * 0.55, 4.8, 24) * (S.ev.power || 1);
    var dir = spin.lastAngle + (spin.omega >= 0 ? Math.PI / 2 : -Math.PI / 2);
    // keep the tangent pointing forward (right) and upward
    if (Math.cos(dir) < 0.08) dir = Math.PI - dir;
    if (Math.sin(dir) < 0.12) dir = Math.abs(dir);
    dir = clamp(dir, 0.18, 1.22);
    S.vx = v0 * Math.cos(dir);
    S.vy = v0 * Math.sin(dir);
    S.y = 1.8;
    S.x = 0;
    S.speed = v0;
    S.trail = [];
    S.phase = 'flight';
    S.spin = null;
    setStatus('出手！初速度 ' + v0.toFixed(1) + ' m/s，角度 ' + (dir * 180 / Math.PI).toFixed(0) + '°。', '');
    try { stageCanvas.releasePointerCapture(evt.pointerId); } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------
     Drawing: stage
     ------------------------------------------------------------------ */
  function resizeStage() {
    if (!stageCanvas) return;
    var fit = fitCanvas(stageCanvas, stageCtx);
    S.stageW = fit.w;
    S.stageH = fit.h;
  }

  function drawScene() {
    if (!S.open) return;
    var fit = fitCanvas(stageCanvas, stageCtx);
    if (fit.w < 40 || fit.h < 30) return;
    S.stageW = fit.w;
    S.stageH = fit.h;
    var ctx = fit.ctx, w = fit.w, h = fit.h;
    ctx.clearRect(0, 0, w, h);
    drawStageBackground(ctx, w, h);
    if (S.family === 'sprint') drawSprint(ctx, w, h);
    else if (S.family === 'jump') drawJump(ctx, w, h);
    else drawThrow(ctx, w, h);
    drawStageOverlay(ctx, w, h);
  }

  function drawStageBackground(ctx, w, h) {
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0c2a27');
    sky.addColorStop(.48, '#081714');
    sky.addColorStop(1, '#040b09');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // floodlights
    for (var i = 0; i < 3; i++) {
      var lx = w * (0.18 + i * 0.32);
      var g = ctx.createRadialGradient(lx, h * 0.04, 0, lx, h * 0.04, h * 0.55);
      g.addColorStop(0, 'rgba(170,255,220,.10)');
      g.addColorStop(1, 'rgba(170,255,220,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lx - h * 0.5, 0, h, h * 0.7);
      ctx.fillStyle = 'rgba(230,255,247,.75)';
      ctx.fillRect(lx - 1, 0, 2, h * 0.09);
      ctx.fillStyle = 'rgba(230,255,247,.9)';
      ctx.beginPath();
      ctx.arc(lx, h * 0.09, 2.2, 0, TAU);
      ctx.fill();
    }

    // stands
    ctx.fillStyle = 'rgba(255,255,255,.035)';
    ctx.fillRect(0, h * 0.10, w, h * 0.14);
    for (var row = 0; row < 4; row++) {
      for (var col = 0; col < Math.ceil(w / 26); col++) {
        var alpha = 0.08 + ((row * 7 + col * 3) % 5) * 0.018;
        ctx.fillStyle = 'rgba(180, 230, 215, ' + alpha + ')';
        ctx.fillRect(col * 26 + (row % 2) * 10, h * 0.115 + row * 12, 3, 3);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,.20)';
    ctx.fillRect(0, h * 0.235, w, h * 0.025);

    // ground
    var groundY = h * 0.78;
    var ground = ctx.createLinearGradient(0, groundY - h * 0.2, 0, h);
    ground.addColorStop(0, '#163c2e');
    ground.addColorStop(1, '#06120d');
    ctx.fillStyle = ground;
    ctx.fillRect(0, groundY - h * 0.2, w, h - groundY + h * 0.2);

    // scoreboard-like dots
    ctx.fillStyle = 'rgba(110,231,183,.35)';
    ctx.fillRect(w - 56, h * 0.045, 40, 3);
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    ctx.fillRect(w - 56, h * 0.065, 28, 2);
  }

  function drawStageOverlay(ctx, w, h) {
    if (S.flash > 0) {
      ctx.fillStyle = 'rgba(255, 107, 120, ' + clamp(S.flash * 0.5, 0, 0.22) + ')';
      ctx.fillRect(0, 0, w, h);
    }
    // scanline texture
    ctx.fillStyle = 'rgba(255,255,255,.018)';
    for (var y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  }

  function drawSprint(ctx, w, h) {
    var ev = S.ev;
    var ground = h * 0.78;
    var scale = w / 14;
    var camera = clamp(S.x - 4, 0, Math.max(0, ev.length - 10));
    var sx = function (x) { return (x - camera) * scale + w * 0.16; };
    var laneTop = ground - h * 0.28;

    // track surface
    var track = ctx.createLinearGradient(0, laneTop, 0, h);
    track.addColorStop(0, '#7a2b2d');
    track.addColorStop(1, '#4b1b1d');
    ctx.fillStyle = track;
    ctx.fillRect(0, laneTop, w, h - laneTop);
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    ctx.fillRect(0, laneTop, w, 2);

    // lanes
    ctx.strokeStyle = 'rgba(255, 235, 225, .24)';
    ctx.lineWidth = 1;
    for (var lane = 0; lane <= 7; lane++) {
      var y = laneTop + (h - laneTop) * (lane / 7);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // distance markers
    var startM = Math.floor(camera / 10) * 10;
    for (var m = startM; m <= camera + 16; m += 10) {
      if (m < 0 || m > ev.length) continue;
      var mx = sx(m);
      ctx.strokeStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath();
      ctx.moveTo(mx, laneTop);
      ctx.lineTo(mx, h);
      ctx.stroke();
      ctx.fillStyle = 'rgba(230,255,246,.55)';
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(m + 'm', mx + 4, laneTop + 13);
    }

    // start
    var startX = sx(0);
    if (startX > -10 && startX < w + 10) {
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, laneTop);
      ctx.lineTo(startX, h);
      ctx.stroke();
    }

    // finish
    var finishX = sx(ev.length);
    if (finishX > -30 && finishX < w + 30) {
      ctx.save();
      for (var cy = 0; cy < 6; cy++) {
        for (var cx = 0; cx < 4; cx++) {
          if ((cx + cy) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,255,255,.88)';
            ctx.fillRect(finishX - 8 + cx * 4, laneTop + cy * (h - laneTop) / 6, 4, (h - laneTop) / 6);
          }
        }
      }
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH', finishX, laneTop - 7);
      ctx.restore();
    }

    // hurdles
    if (ev.hurdles) {
      for (var i = 0; i < HURDLE_XS.length; i++) {
        var hx = HURDLE_XS[i];
        var px = sx(hx);
        if (px < -30 || px > w + 30) continue;
        var hit = S.cleared[i] === 'hit';
        ctx.fillStyle = hit ? '#ff6b78' : '#f5cf88';
        ctx.fillRect(px - 2, laneTop + (h - laneTop) * 0.22, 4, (h - laneTop) * 0.40);
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.fillRect(px - 8, laneTop + (h - laneTop) * 0.22, 16, 3);
      }
    }

    // runner
    var runnerY = ground - h * 0.06 - S.jumpY * h * 0.16;
    drawRunner(ctx, sx(S.x), runnerY, 1.0, S.speed, S.jumpY > 0.02);

    // speed lines
    if (S.speed > 7.5) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.16)';
      ctx.lineWidth = 1;
      var lines = Math.floor((S.speed - 7.5) * 2);
      for (var sl = 0; sl < lines; sl++) {
        var lx = sx(S.x) - 22 - sl * 13;
        var ly = laneTop + (h - laneTop) * (0.4 + (sl % 4) * 0.1);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx - 12, ly);
        ctx.stroke();
      }
      ctx.restore();
    }

    // labels
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ev.hurdles ? '110M HURDLES' : '100M SPRINT', 16, laneTop - 10);
    if (S.mode === 'replay') {
      ctx.fillStyle = 'rgba(243,201,105,.85)';
      ctx.fillText('REPLAY · PB', w - 105, laneTop - 10);
    }
  }

  function drawJump(ctx, w, h) {
    var ev = S.ev;
    var ground = h * 0.79;
    var scale = w / 13;
    var camera = clamp(S.x - 5.5, 0, Math.max(0, ev.board + 10 - 9));
    var sx = function (x) { return (x - camera) * scale + w * 0.18; };
    var laneTop = ground - h * 0.24;

    // runway
    ctx.fillStyle = '#5e2124';
    ctx.fillRect(0, laneTop, w, h - laneTop);
    ctx.strokeStyle = 'rgba(255,235,225,.22)';
    for (var lane = 1; lane < 4; lane++) {
      var y = laneTop + (h - laneTop) * lane / 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // green infield to the right / sand
    var sandStart = sx(ev.board);
    var sandEnd = sx(ev.sandEnd);
    ctx.fillStyle = '#0d5c40';
    ctx.fillRect(sandStart, laneTop, Math.max(0, w - sandStart), h - laneTop);
    var sand = ctx.createLinearGradient(sandStart, 0, sandEnd, 0);
    sand.addColorStop(0, '#e8c988');
    sand.addColorStop(1, '#bd9148');
    ctx.fillStyle = sand;
    ctx.fillRect(sandStart, laneTop + (h - laneTop) * 0.12, Math.max(0, sandEnd - sandStart), (h - laneTop) * 0.88);

    // takeoff board
    ctx.fillStyle = '#f8f0dd';
    ctx.fillRect(sandStart - 5, laneTop + (h - laneTop) * 0.06, 6, (h - laneTop) * 0.88);
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.font = '800 9px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TAKEOFF', sandStart + 3, laneTop + 12);

    // distance markers from board
    for (var d = 1; d <= 10; d++) {
      var dx = sx(ev.board + d);
      if (dx < 0 || dx > w) continue;
      ctx.strokeStyle = 'rgba(60,40,20,.25)';
      ctx.beginPath();
      ctx.moveTo(dx, laneTop + (h - laneTop) * 0.12);
      ctx.lineTo(dx, h);
      ctx.stroke();
      ctx.fillStyle = 'rgba(50,35,15,.65)';
      ctx.font = '700 8px system-ui, sans-serif';
      ctx.fillText(d + 'm', dx + 2, laneTop + (h - laneTop) * 0.22);
    }

    // run-up markers
    for (var m = Math.max(0, Math.floor(camera / 5) * 5); m < camera + 14; m += 5) {
      if (m >= ev.board) continue;
      var mx = sx(m);
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.fillRect(mx, laneTop, 1, h - laneTop);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.fillText(m + 'm', mx + 3, laneTop + 12);
    }

    // trail
    if (S.trail && S.trail.length > 1) {
      ctx.strokeStyle = 'rgba(243,201,105,.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (var t = 0; t < S.trail.length; t++) {
        var tx = sx(S.trail[t].x);
        var ty = ground - h * 0.06 - (S.trail[t].y || 0) * h * 0.17;
        if (t === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
      }
      ctx.stroke();
    }

    var runnerY = ground - h * 0.06 - S.jumpY * h * 0.17;
    drawRunner(ctx, sx(S.x), runnerY, 1.0, S.speed, S.jumpY > 0.02);

    ctx.fillStyle = 'rgba(255,255,255,.74)';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ev.label.toUpperCase(), 16, laneTop - 10);
    if (S.mode === 'replay') {
      ctx.fillStyle = 'rgba(243,201,105,.85)';
      ctx.fillText('REPLAY · PB', w - 105, laneTop - 10);
    }
  }

  function drawThrow(ctx, w, h) {
    var ground = h * 0.79;
    var scale = w / 26;
    var sx = function (x) { return x * scale + w * 0.20; };
    var laneTop = ground - h * 0.24;
    var c = throwCenter();

    // infield
    var g = ctx.createLinearGradient(0, laneTop, 0, h);
    g.addColorStop(0, '#0b5a3d');
    g.addColorStop(1, '#073323');
    ctx.fillStyle = g;
    ctx.fillRect(0, laneTop, w, h - laneTop);

    // sector lines
    ctx.strokeStyle = 'rgba(245,207,136,.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(w * 1.05, h * 0.62);
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(w * 1.05, h * 0.84);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.x, c.y, w * 0.83, -0.10, 0.58);
    ctx.strokeStyle = 'rgba(245,207,136,.20)';
    ctx.stroke();

    // distance markers
    for (var d = 5; d <= 25; d += 5) {
      var dx = sx(d);
      if (dx > w) break;
      ctx.strokeStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath();
      ctx.moveTo(dx, laneTop);
      ctx.lineTo(dx, h);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.fillText(d + 'm', dx + 3, laneTop + 12);
    }

    // throwing circle
    ctx.fillStyle = '#9b9587';
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(14, h * 0.055), 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.24)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(9, h * 0.034), 0, TAU);
    ctx.stroke();

    // trail
    if (S.trail && S.trail.length > 1) {
      ctx.strokeStyle = 'rgba(243,201,105,.82)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      for (var t = 0; t < S.trail.length; t++) {
        var tx = sx(S.trail[t].x);
        var ty = ground - h * 0.04 - (S.trail[t].y || 0) * h * 0.11;
        if (t === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // thrower / ball
    if (S.phase === 'throw' || S.phase === 'replayCharge') {
      var spinAng = S.spin ? S.spin.lastAngle : performance.now() / 240;
      var r = Math.max(22, h * 0.085);
      var bx = c.x + Math.cos(spinAng) * r;
      var by = c.y - Math.sin(spinAng) * r;
      ctx.strokeStyle = 'rgba(230,255,247,.45)';
      ctx.lineWidth = 1;
      if (S.ev.id === 'hammer') {
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.fillStyle = S.ev.id === 'hammer' ? '#d7e4e0' : '#c9c4b8';
      ctx.beginPath();
      ctx.arc(bx, by, S.ev.id === 'hammer' ? 7 : 9, 0, TAU);
      ctx.fill();
      drawThrower(ctx, c.x, c.y, 1);
      // power ring
      if (S.spin && S.spin.active) {
        var p = clamp(S.spin.total / (Math.PI * 6), 0, 1);
        ctx.strokeStyle = 'rgba(110,231,183,.8)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(c.x, c.y, Math.max(26, h * 0.1), -Math.PI / 2, -Math.PI / 2 + TAU * p);
        ctx.stroke();
      }
    } else {
      drawThrower(ctx, c.x, c.y, 1);
    }

    if (S.phase === 'flight' && S.y > 0) {
      var bx2 = sx(S.x);
      var by2 = ground - h * 0.04 - S.y * h * 0.11;
      var ballG = ctx.createRadialGradient(bx2 - 2, by2 - 2, 1, bx2, by2, 10);
      ballG.addColorStop(0, '#fff8e8');
      ballG.addColorStop(1, S.ev.id === 'hammer' ? '#b7c5c0' : '#a8a295');
      ctx.fillStyle = ballG;
      ctx.beginPath();
      ctx.arc(bx2, by2, S.ev.id === 'hammer' ? 7 : 9, 0, TAU);
      ctx.fill();
    }

    // landing marker
    if (S.phase === 'finished' && S.result && S.result.value > 0) {
      var lx = sx(S.result.value);
      ctx.strokeStyle = 'rgba(243,201,105,.7)';
      ctx.beginPath();
      ctx.moveTo(lx, laneTop + (h - laneTop) * 0.3);
      ctx.lineTo(lx, h);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255,255,255,.74)';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText((S.ev.label + ' · 投掷圈').toUpperCase(), 16, laneTop - 10);
    if (S.mode === 'replay') {
      ctx.fillStyle = 'rgba(243,201,105,.85)';
      ctx.fillText('REPLAY · PB', w - 105, laneTop - 10);
    }
  }

  function drawRunner(ctx, x, groundY, scale, speed, airborne) {
    var t = S.open ? (S.phase === 'run' ? S.elapsed : performance.now() / 1000) : 0;
    var stride = Math.sin(t * (7 + speed * 0.8)) * (0.5 + Math.min(1, speed / 11) * 0.5);
    var bob = Math.abs(Math.cos(t * (7 + speed * 0.8))) * 2.5 * Math.min(1, speed / 8);
    var bodyH = 34 * scale;
    var color = '#e4fff5';
    var accent = '#6ee7b7';
    ctx.save();
    ctx.translate(x, groundY - bob);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.36)';
    ctx.beginPath();
    ctx.ellipse(0, 3 + (airborne ? 5 : 0), 15 * scale, 4.5 * scale, 0, 0, TAU);
    ctx.fill();

    // legs
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -14 * scale);
    ctx.lineTo(-9 * scale + stride * 6 * scale, 1);
    ctx.moveTo(2, -14 * scale);
    ctx.lineTo(9 * scale - stride * 6 * scale, 1);
    ctx.stroke();

    // body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, -24 * scale, 6.5 * scale, 11 * scale, 0.12, 0, TAU);
    ctx.fill();
    // shirt stripe
    ctx.fillStyle = accent;
    ctx.fillRect(-5 * scale, -28 * scale, 10 * scale, 3 * scale);

    // arms
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.7 * scale;
    ctx.beginPath();
    ctx.moveTo(-4 * scale, -27 * scale);
    ctx.lineTo(-11 * scale - stride * 5 * scale, -19 * scale);
    ctx.moveTo(4 * scale, -27 * scale);
    ctx.lineTo(11 * scale + stride * 5 * scale, -19 * scale);
    ctx.stroke();

    // head
    ctx.fillStyle = '#f3c969';
    ctx.beginPath();
    ctx.arc(0, -40 * scale, 5.2 * scale, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.beginPath();
    ctx.arc(1.5 * scale, -41 * scale, 1.2 * scale, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawThrower(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,.30)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 16, 5, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#e4fff5';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(-6, 0);
    ctx.moveTo(0, -18);
    ctx.lineTo(7, -2);
    ctx.stroke();
    ctx.fillStyle = '#e4fff5';
    ctx.beginPath();
    ctx.ellipse(0, -26, 6, 10, 0.05, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f3c969';
    ctx.beginPath();
    ctx.arc(0, -39, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ------------------------------------------------------------------
     wiring
     ------------------------------------------------------------------ */
  function wire() {
    var zoneButtons = root.querySelectorAll('[data-dbtrk-zone]');
    for (var i = 0; i < zoneButtons.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          openFamily(btn.getAttribute('data-dbtrk-zone'));
        });
      })(zoneButtons[i]);
    }

    mapCanvas.addEventListener('pointermove', function (e) {
      var p = mapCoords(e);
      var z = zoneAt(p.x, p.y);
      if (z !== MAP.hover) {
        MAP.hover = z;
        mapCanvas.style.cursor = z ? 'pointer' : 'default';
        if (mapTip) {
          if (z) {
            var meta = ZONES[z];
            var pb = z === 'sprint' ? readPB(EVENTS['100m']) : z === 'jump' ? readPB(EVENTS.longjump) : readPB(EVENTS.shotput);
            mapTip.innerHTML = '<strong>' + meta.label + '</strong><small>' + meta.sub + (pb == null ? ' · 暂无 PB' : ' · 最佳 ' + pb.toFixed(2) + (z === 'sprint' ? 's' : 'm')) + '</small>';
            mapTip.style.left = p.x + 'px';
            mapTip.style.top = p.y + 'px';
            mapTip.classList.add('is-visible');
          } else {
            mapTip.classList.remove('is-visible');
          }
        }
        drawMap();
      } else if (z && mapTip) {
        mapTip.style.left = p.x + 'px';
        mapTip.style.top = p.y + 'px';
      }
    });
    mapCanvas.addEventListener('pointerleave', function () {
      MAP.hover = null;
      mapCanvas.style.cursor = 'default';
      if (mapTip) mapTip.classList.remove('is-visible');
      drawMap();
    });
    mapCanvas.addEventListener('click', function (e) {
      var p = mapCoords(e);
      var z = zoneAt(p.x, p.y);
      if (z) openFamily(z);
    });
    mapCanvas.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var z = MAP.hover || 'sprint';
      e.preventDefault();
      openFamily(z);
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    modal.addEventListener('pointerdown', function (e) {
      if (e.target === modal) closeModal();
    });
    var tabs = modal.querySelectorAll('[data-dbtrk-mode]');
    for (var t = 0; t < tabs.length; t++) {
      (function (tab) {
        tab.addEventListener('click', function () { setMode(tab.getAttribute('data-dbtrk-mode')); });
      })(tabs[t]);
    }
    if (startBtn) startBtn.addEventListener('click', startChallenge);

    if (tapL) tapL.addEventListener('pointerdown', function (e) { e.preventDefault(); step('L'); });
    if (tapR) tapR.addEventListener('pointerdown', function (e) { e.preventDefault(); step('R'); });
    if (jumpBtn) jumpBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      jumpAction();
    });

    stageCanvas.addEventListener('pointerdown', onThrowDown);
    stageCanvas.addEventListener('pointermove', onThrowMove);
    stageCanvas.addEventListener('pointerup', onThrowUp);
    stageCanvas.addEventListener('pointercancel', onThrowUp);

    document.addEventListener('keydown', function (e) {
      if (!S.open) return;
      if (e.key === 'Escape') {
        if (document.body.classList.contains('auth-locked')) return;
        closeModal();
        return;
      }
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      var k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        step('L');
      } else if (k === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        step('R');
      } else if (k === ' ' || e.key === 'Spacebar' || e.key === 'ArrowUp') {
        e.preventDefault();
        jumpAction();
      }
    });

    document.addEventListener('pointerup', function (e) {
      if (S.spin && S.spin.active) onThrowUp(e);
    });

    window.addEventListener('duobang:tab-changed', function () {
      if (S.open && S.activeTab() !== 'study') closeModal();
      setTimeout(resizeMap, 80);
    });

    window.addEventListener('resize', function () {
      resizeMap();
      if (S.open) resizeStage();
    });
    if (typeof ResizeObserver !== 'undefined') {
      try {
        var ro = new ResizeObserver(function () {
          resizeMap();
          if (S.open) resizeStage();
        });
        ro.observe(root);
        if (stageWrap) ro.observe(stageWrap);
      } catch (e) { /* ignore */ }
    }
  }

  S.activeTab = function () {
    var active = document.querySelector('.tab.active');
    return active ? active.id.replace(/Tab$/, '') : '';
  };

  function updateZoneLabels() {
    var sprint = readPB(EVENTS['100m']);
    var jump = readPB(EVENTS.longjump);
    var throwPB = readPB(EVENTS.shotput);
    setText(document.getElementById('dbtrkZonePB-sprint'), sprint == null ? '暂无 PB' : sprint.toFixed(2) + ' s');
    setText(document.getElementById('dbtrkZonePB-jump'), jump == null ? '暂无 PB' : jump.toFixed(2) + ' m');
    setText(document.getElementById('dbtrkZonePB-throw'), throwPB == null ? '暂无 PB' : throwPB.toFixed(2) + ' m');
  }

  function boot() {
    wire();
    updateZoneLabels();
    resizeMap();
    setTimeout(resizeMap, 350);
    setTimeout(resizeMap, 1200);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(resizeMap).catch(function () {});
    window.DuoBangTrack2 = {
      open: openFamily,
      close: closeModal,
      setMode: setMode,
      getState: function () {
        return {
          open: S.open, family: S.family, event: S.ev.id, mode: S.mode, phase: S.phase,
          speed: S.speed, elapsed: S.elapsed, distance: S.ev.family === 'jump' ? Math.max(0, S.x - S.ev.board) : S.x,
          pb: currentPB(), result: S.result
        };
      },
      events: EVENTS
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* ============================================================
   DuoBang 多帮 · 世界田联 40+ 项目工作台（学员 / 教练）
   ------------------------------------------------------------
   - 独立 IIFE：只负责 window.DuoBangTrack 数据层与工作台 DOM；
   - 不依赖 #dbTrack2Root，不读写旧 2D 游戏的 PB 存储键；
   - 记录键：duobang_track_records；个人资料键：duobang_track_profile；
   - UI 首次 openFeature 时才创建，全部 id 使用 dbtrk 前缀。
   ============================================================ */
(function () {
  'use strict';

  var win = typeof window !== 'undefined' ? window : null;
  if (!win) return;
  var doc = typeof document !== 'undefined' ? document : null;

  var API_VERSION = '2.2.0';
  var STORAGE_KEY = 'duobang_track_records';
  var PROFILE_KEY = 'duobang_track_profile';
  var GYM_KEY = 'duobang_gym_records';
  var GOALS_KEY = 'duobang_track_goals';
  var VIEW_KEYS = ['home', 'quest', 'publish', 'entry', 'pb', 'compare', 'filter', 'gym', 'goals'];

  var CATEGORIES = [
    { key: 'track', label: '径赛', icon: '🏃', desc: '短跑 · 中长跑 · 跨栏 · 接力' },
    { key: 'jump', label: '跳跃', icon: '🦘', desc: '跳高 · 撑杆跳 · 跳远 · 三级跳' },
    { key: 'throw', label: '投掷', icon: '🥏', desc: '铅球 · 铁饼 · 链球 · 标枪' },
    { key: 'other', label: '其他', icon: '🏅', desc: '全能 · 竞走 · 长距离' }
  ];

  /* 健身房三大项：Epley 公式 1RM = 重量 × (1 + 次数 / 30) */
  var GYM_LIFTS = [
    { id: 'bench', name: '卧推', en: 'Bench Press', icon: '🏋️', bar: '🛏️' },
    { id: 'squat', name: '深蹲', en: 'Squat', icon: '🦵', bar: '🦵' },
    { id: 'deadlift', name: '硬拉', en: 'Deadlift', icon: '💪', bar: '💪' }
  ];

  /* 完整项目：23 径赛 + 4 跳跃 + 4 投掷 + 10 其他 = 41（世界杯田联项目口径） */
  var EVENTS = [
    /* 径赛 · 用户指定 13 项 */
    { id: '100m', name: '100米', en: '100 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🏁', gender: 'mixed' },
    { id: '200m', name: '200米', en: '200 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🌀', gender: 'mixed' },
    { id: '400m', name: '400米', en: '400 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🏃', gender: 'mixed' },
    { id: '800m', name: '800米', en: '800 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🫁', gender: 'mixed' },
    { id: '1500m', name: '1500米', en: '1500 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '⏱️', gender: 'mixed' },
    { id: '5000m', name: '5000米', en: '5000 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🛣️', gender: 'mixed' },
    { id: '10000m', name: '10000米', en: '10,000 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🧭', gender: 'mixed' },
    { id: '3000m_steeplechase', name: '3000米障碍赛', en: '3000 Metres Steeplechase', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🚧', gender: 'mixed' },
    { id: '100m_hurdles', name: '100米栏', en: '100 Metres Hurdles', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🚺', gender: 'female' },
    { id: '110m_hurdles', name: '110米栏', en: '110 Metres Hurdles', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🚧', gender: 'male' },
    { id: '400m_hurdles', name: '400米栏', en: '400 Metres Hurdles', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🏁', gender: 'mixed' },
    { id: '4x100m_relay', name: '4×100米接力', en: '4×100 Metres Relay', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🤝', gender: 'mixed' },
    { id: '4x400m_relay', name: '4×400米接力', en: '4×400 Metres Relay', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🤝', gender: 'mixed' },
    /* 径赛 · 扩展 10 项 */
    { id: '60m', name: '60米', en: '60 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '⚡', gender: 'mixed' },
    { id: '300m', name: '300米', en: '300 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '💨', gender: 'mixed' },
    { id: '600m', name: '600米', en: '600 Metres', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '💨', gender: 'mixed' },
    { id: '60m_hurdles', name: '60米栏', en: '60 Metres Hurdles', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🚧', gender: 'mixed' },
    { id: '300m_hurdles', name: '300米栏', en: '300 Metres Hurdles', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🚧', gender: 'mixed' },
    { id: '2000m_steeplechase', name: '2000米障碍赛', en: '2000 Metres Steeplechase', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🚧', gender: 'mixed' },
    { id: 'one_mile', name: '1英里', en: 'One Mile', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🥇', gender: 'mixed' },
    { id: '4x200m_relay', name: '4×200米接力', en: '4×200 Metres Relay', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🤝', gender: 'mixed' },
    { id: '4x800m_relay', name: '4×800米接力', en: '4×800 Metres Relay', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🤝', gender: 'mixed' },
    { id: '4x1500m_relay', name: '4×1500米接力', en: '4×1500 Metres Relay', category: 'track', unit: 's', better: 'lower', decimals: 2, icon: '🤝', gender: 'mixed' },
    /* 跳跃 · 4 项 */
    { id: 'high_jump', name: '跳高', en: 'High Jump', category: 'jump', unit: 'm', better: 'higher', decimals: 2, icon: '🧗', gender: 'mixed' },
    { id: 'pole_vault', name: '撑杆跳高', en: 'Pole Vault', category: 'jump', unit: 'm', better: 'higher', decimals: 2, icon: '🎣', gender: 'mixed' },
    { id: 'long_jump', name: '跳远', en: 'Long Jump', category: 'jump', unit: 'm', better: 'higher', decimals: 2, icon: '🏖️', gender: 'mixed' },
    { id: 'triple_jump', name: '三级跳远', en: 'Triple Jump', category: 'jump', unit: 'm', better: 'higher', decimals: 2, icon: '🦘', gender: 'mixed' },
    /* 投掷 · 4 项 */
    { id: 'shot_put', name: '铅球', en: 'Shot Put', category: 'throw', unit: 'm', better: 'higher', decimals: 2, icon: '⚫', gender: 'mixed' },
    { id: 'discus', name: '铁饼', en: 'Discus Throw', category: 'throw', unit: 'm', better: 'higher', decimals: 2, icon: '🥏', gender: 'mixed' },
    { id: 'hammer', name: '链球', en: 'Hammer Throw', category: 'throw', unit: 'm', better: 'higher', decimals: 2, icon: '🔨', gender: 'mixed' },
    { id: 'javelin', name: '标枪', en: 'Javelin Throw', category: 'throw', unit: 'm', better: 'higher', decimals: 2, icon: '🏹', gender: 'mixed' },
    /* 其他 · 全能与竞走 10 项（含用户指定的 3 项） */
    { id: 'women_heptathlon', name: '女子七项全能', en: "Women's Heptathlon", category: 'other', unit: 'pts', better: 'higher', decimals: 0, icon: '🏅', gender: 'female' },
    { id: 'men_decathlon', name: '男子十项全能', en: "Men's Decathlon", category: 'other', unit: 'pts', better: 'higher', decimals: 0, icon: '🏆', gender: 'male' },
    { id: '20km_walk', name: '20公里竞走', en: '20 Kilometres Race Walk', category: 'other', unit: 's', better: 'lower', decimals: 2, icon: '🚶', gender: 'mixed' },
    { id: 'women_pentathlon_indoor', name: '女子五项全能(室内)', en: "Women's Pentathlon (Indoor)", category: 'other', unit: 'pts', better: 'higher', decimals: 0, icon: '🏅', gender: 'female' },
    { id: 'men_heptathlon_indoor', name: '男子七项全能(室内)', en: "Men's Heptathlon (Indoor)", category: 'other', unit: 'pts', better: 'higher', decimals: 0, icon: '🏆', gender: 'male' },
    { id: '3000m_walk', name: '3000米竞走', en: '3000 Metres Race Walk', category: 'other', unit: 's', better: 'lower', decimals: 2, icon: '🚶', gender: 'mixed' },
    { id: '5000m_walk', name: '5000米竞走', en: '5000 Metres Race Walk', category: 'other', unit: 's', better: 'lower', decimals: 2, icon: '🚶', gender: 'mixed' },
    { id: '10km_walk', name: '10公里竞走', en: '10 Kilometres Race Walk', category: 'other', unit: 's', better: 'lower', decimals: 2, icon: '🚶', gender: 'mixed' },
    { id: '35km_walk', name: '35公里竞走', en: '35 Kilometres Race Walk', category: 'other', unit: 's', better: 'lower', decimals: 2, icon: '🚶', gender: 'mixed' },
    { id: '50km_walk', name: '50公里竞走', en: '50 Kilometres Race Walk', category: 'other', unit: 's', better: 'lower', decimals: 2, icon: '🚶', gender: 'mixed' }
  ];

  var EVENT_INDEX = {};
  var idCounter = 0;
  for (var eventIndex = 0; eventIndex < EVENTS.length; eventIndex++) {
    EVENT_INDEX[EVENTS[eventIndex].id] = EVENTS[eventIndex];
  }

  function getEventById(id) {
    if (!id || typeof id !== 'string') return null;
    return Object.prototype.hasOwnProperty.call(EVENT_INDEX, id) ? EVENT_INDEX[id] : null;
  }

  function getCategory(key) {
    for (var ci = 0; ci < CATEGORIES.length; ci++) {
      if (CATEGORIES[ci].key === key) return CATEGORIES[ci];
    }
    return null;
  }

  function eventsInCategory(key) {
    var out = [];
    for (var ei = 0; ei < EVENTS.length; ei++) {
      if (EVENTS[ei].category === key) out.push(EVENTS[ei]);
    }
    return out;
  }

  function unitLabel(unit) {
    if (unit === 's') return '秒';
    if (unit === 'm') return '米';
    if (unit === 'pts') return '分';
    return '';
  }

  function pad2(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function round3(value) {
    return Math.round(value * 1000) / 1000;
  }

  function cleanName(input) {
    var text = input === null || input === undefined ? '' : String(input);
    text = text.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return text.slice(0, 24);
  }

  function cleanNote(input) {
    var text = input === null || input === undefined ? '' : String(input);
    text = text.replace(/[\u0000-\u001f\u007f]/g, ' ');
    text = text.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return text.slice(0, 60);
  }

  function todayStr() {
    var now = new Date();
    return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
  }

  function normalizeDate(value) {
    var text = value === null || value === undefined ? '' : String(value).replace(/^\s+|\s+$/g, '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return todayStr();
    var parts = text.split('-');
    var year = parseInt(parts[0], 10);
    var month = parseInt(parts[1], 10);
    var day = parseInt(parts[2], 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) return todayStr();
    var probe = new Date(year, month - 1, day);
    if (probe.getFullYear() !== year || probe.getMonth() !== month - 1 || probe.getDate() !== day) {
      return todayStr();
    }
    return text;
  }

  function nextRecordId() {
    idCounter++;
    return 'trk_' + Date.now().toString(36) + '_' + idCounter.toString(36) + '_' +
      Math.random().toString(36).slice(2, 6);
  }

  function getStorage() {
    try {
      if (win.localStorage) return win.localStorage;
    } catch (error) {
      /* 隐私模式或禁用存储：忽略 */
    }
    return null;
  }

  function readProfile() {
    var store = getStorage();
    if (!store) return { name: '' };
    var raw = null;
    try {
      raw = store.getItem(PROFILE_KEY);
    } catch (error) {
      return { name: '' };
    }
    if (!raw) return { name: '' };
    var parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (error2) {
      return { name: '' };
    }
    var name = parsed && typeof parsed.name === 'string' ? cleanName(parsed.name) : '';
    return { name: name };
  }

  function writeProfile(name) {
    var store = getStorage();
    if (!store) return false;
    try {
      store.setItem(PROFILE_KEY, JSON.stringify({ name: cleanName(name) || '我' }));
      return true;
    } catch (error) {
      return false;
    }
  }

  /* 支持 12.34 / 1:23.45 / 1:02:03.5 / 12分34秒 / 8.15m / 8.15 米 / 6500分 */
  function parsePerformance(input, eventOrUnit) {
    var unit = '';
    if (eventOrUnit && typeof eventOrUnit === 'object') unit = eventOrUnit.unit || '';
    else if (typeof eventOrUnit === 'string') unit = eventOrUnit;

    if (input === null || input === undefined) return null;
    if (typeof input === 'number') {
      return isFinite(input) && input >= 0 ? round3(input) : null;
    }

    var raw = String(input);
    if (!raw) return null;
    raw = raw.replace(/[\uFF10-\uFF19]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    });
    raw = raw.replace(/：/g, ':').replace(/．/g, '.');
    raw = raw.replace(/[，,\s]+/g, ' ').replace(/^\s+|\s+$/g, '');
    if (!raw) return null;

    /* 1) 冒号计时：
       两段式 1:23.45 = 1 分 23.45 秒（第二段允许小数）；
       三段式 1:02:03.5 = 1 时 02 分 03.5 秒（第二段必须是整数分钟）。 */
    var colon = raw.match(/^(\d{1,4}):(\d{1,2}(?:\.\d+)?)(?::(\d{1,2}(?:\.\d+)?))?$/);
    if (colon) {
      var first = parseFloat(colon[1]);
      var second = parseFloat(colon[2]);
      if (colon[3] !== undefined) {
        if (colon[2].indexOf('.') >= 0) return null;
        var third = parseFloat(colon[3]);
        if (!(second < 60) || !(third < 60)) return null;
        return round3(first * 3600 + second * 60 + third);
      }
      if (!(second < 60)) return null;
      return round3(first * 60 + second);
    }

    /* 2) 中文计时：12分34秒 */
    var cnMinSec = raw.match(/^(\d+(?:\.\d+)?)\s*分(?:钟)?\s*(\d+(?:\.\d+)?)\s*秒$/);
    if (cnMinSec) {
      return round3(parseFloat(cnMinSec[1]) * 60 + parseFloat(cnMinSec[2]));
    }

    /* 3) 中文计时：1小时2分3秒 */
    var cnHour = raw.match(/^(\d+(?:\.\d+)?)\s*(?:小时|时)\s*(?:(\d+(?:\.\d+)?)\s*分(?:钟)?\s*)?(?:(\d+(?:\.\d+)?)\s*秒)?$/);
    if (cnHour) {
      var hours = parseFloat(cnHour[1]);
      var minutes = cnHour[2] !== undefined ? parseFloat(cnHour[2]) : 0;
      var seconds = cnHour[3] !== undefined ? parseFloat(cnHour[3]) : 0;
      if (!(minutes < 60) || !(seconds < 60)) return null;
      return round3(hours * 3600 + minutes * 60 + seconds);
    }

    /* 4) 单独的中文单位：12分 / 34秒。
       有明确径赛上下文才把「分」当分钟；否则 6500分 按积分理解。 */
    var cnMin = raw.match(/^(\d+(?:\.\d+)?)\s*分(?:钟)?$/);
    if (cnMin) {
      var minValue = parseFloat(cnMin[1]);
      return unit === 's' ? round3(minValue * 60) : round3(minValue);
    }

    var cnSec = raw.match(/^(\d+(?:\.\d+)?)\s*秒$/);
    if (cnSec) return round3(parseFloat(cnSec[1]));

    /* 5) 英文单位后缀 */
    var secSuffix = raw.match(/^(\d+(?:\.\d+)?)\s*[sS]$/);
    if (secSuffix) return round3(parseFloat(secSuffix[1]));

    var distSuffix = raw.match(/^(\d+(?:\.\d+)?)\s*(?:m|M|米|公尺)$/);
    if (distSuffix) return round3(parseFloat(distSuffix[1]));

    var ptsSuffix = raw.match(/^(\d+(?:\.\d+)?)\s*(?:pts|points|p)$/i);
    if (ptsSuffix) return round3(parseFloat(ptsSuffix[1]));

    /* 6) 纯数字 */
    var plain = raw.match(/^\+?(\d+(?:\.\d+)?)$/);
    if (plain) return round3(parseFloat(plain[1]));

    return null;
  }

  function formatValue(value, event) {
    var meta = event || {};
    var decimals = typeof meta.decimals === 'number' ? meta.decimals : 2;
    var numeric = Number(value);
    if (!isFinite(numeric)) return '—';
    if (meta.unit === 's') {
      if (numeric >= 3600) {
        var hour = Math.floor(numeric / 3600);
        var minute = Math.floor((numeric - hour * 3600) / 60);
        var sec = numeric - hour * 3600 - minute * 60;
        return hour + ':' + pad2(minute) + ':' + (sec < 10 ? '0' : '') + sec.toFixed(1);
      }
      if (numeric >= 60) {
        var midMinute = Math.floor(numeric / 60);
        var midSec = numeric - midMinute * 60;
        return midMinute + ':' + (midSec < 10 ? '0' : '') + midSec.toFixed(decimals);
      }
      return numeric.toFixed(decimals);
    }
    if (meta.unit === 'pts') return String(Math.round(numeric));
    return numeric.toFixed(decimals);
  }

  function formatValueWithUnit(value, event) {
    var text = formatValue(value, event);
    var label = unitLabel(event && event.unit);
    return label ? text + ' ' + label : text;
  }

  /* 差距文案去掉无意义的尾随 0：1.20 秒 → 1.2 秒 */
  function formatGapWithUnit(value, event) {
    var text = formatValue(value, event);
    if (!event || event.unit !== 'pts') {
      if (text.indexOf(':') === -1) text = text.replace(/\.?0+$/, '');
      if (!text || text === '-0') text = '0';
    }
    var label = unitLabel(event && event.unit);
    return label ? text + ' ' + label : text;
  }

  /* ---------- 记录存储层 ---------- */

  /* 返回负数表示 a 更好（lower / higher 都适用） */
  function comparePerformance(a, b, better) {
    if (a === b) return 0;
    if (better === 'higher') return a > b ? -1 : 1;
    return a < b ? -1 : 1;
  }

  function normalizeRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var event = getEventById(raw.eventId);
    if (!event) return null;
    var athlete = cleanName(raw.athlete);
    if (!athlete) return null;
    var value = typeof raw.value === 'number' ? raw.value : parsePerformance(raw.value, event);
    if (value === null || !isFinite(value) || value <= 0) return null;
    var date = normalizeDate(raw.date);
    var createdAt = typeof raw.createdAt === 'number' && isFinite(raw.createdAt)
      ? raw.createdAt
      : (Date.parse(date) || 0);
    var record = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : nextRecordId(),
      eventId: event.id,
      athlete: athlete,
      value: round3(value),
      unit: event.unit,
      date: date,
      note: cleanNote(raw.note),
      createdAt: createdAt
    };
    if (raw.demo === true) record.demo = true;
    return record;
  }

  function readStore() {
    var empty = { version: 2, updatedAt: 0, records: [] };
    var store = getStorage();
    if (!store) return empty;
    var raw = null;
    try {
      raw = store.getItem(STORAGE_KEY);
    } catch (error) {
      return empty;
    }
    if (!raw) return empty;
    var parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (error2) {
      return empty;
    }
    var list = null;
    if (Object.prototype.toString.call(parsed) === '[object Array]') {
      list = parsed; /* 兼容旧版纯数组 */
    } else if (parsed && Object.prototype.toString.call(parsed.records) === '[object Array]') {
      list = parsed.records;
    }
    if (!list) return empty;
    var records = [];
    for (var ri = 0; ri < list.length; ri++) {
      var record = normalizeRecord(list[ri]);
      if (record) records.push(record);
    }
    var updatedAt = parsed && typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0;
    return { version: 2, updatedAt: updatedAt, records: records };
  }

  function writeStore(records) {
    var store = getStorage();
    if (!store) return false;
    try {
      store.setItem(STORAGE_KEY, JSON.stringify({
        version: 2,
        updatedAt: Date.now(),
        records: records
      }));
      return true;
    } catch (error) {
      return false;
    }
  }

  function bestRecord(records, eventId, athlete) {
    if (!records || !records.length) return null;
    var event = getEventById(eventId);
    if (!event) return null;
    var target = athlete === undefined || athlete === null ? '' : cleanName(athlete);
    var best = null;
    for (var bi = 0; bi < records.length; bi++) {
      var record = records[bi];
      if (!record || record.eventId !== eventId) continue;
      if (target && record.athlete !== target) continue;
      if (!best) {
        best = record;
        continue;
      }
      var compared = comparePerformance(record.value, best.value, event.better);
      if (compared < 0 || (compared === 0 && record.createdAt >= best.createdAt)) {
        best = record;
      }
    }
    return best;
  }

  function getRecords(filter) {
    var options = filter || {};
    var all = readStore().records;
    if (options.includeDemo) all = all.concat(DEMO_RECORDS);
    var out = [];
    var athleteFilter = options.athlete ? cleanName(options.athlete) : '';
    for (var gi = 0; gi < all.length; gi++) {
      var record = all[gi];
      if (record.demo && !options.includeDemo) continue;
      if (options.eventId && record.eventId !== options.eventId) continue;
      if (athleteFilter && record.athlete !== athleteFilter) continue;
      out.push(record);
    }
    out.sort(function (a, b) {
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
    return out;
  }

  function getPBs(athlete) {
    var name = cleanName(athlete) || readProfile().name || (state.studentName || '我');
    var records = getRecords({ athlete: name });
    var list = [];
    for (var ci = 0; ci < CATEGORIES.length; ci++) {
      var category = CATEGORIES[ci];
      for (var ei = 0; ei < EVENTS.length; ei++) {
        var event = EVENTS[ei];
        if (event.category !== category.key) continue;
        var best = bestRecord(records, event.id, name);
        if (best) list.push({ event: event, record: best });
      }
    }
    return list;
  }

  function saveRecord(input) {
    var payload = input || {};
    var event = getEventById(payload.eventId);
    if (!event) return null;
    var athlete = cleanName(payload.athlete);
    if (!athlete) return null;
    var value = typeof payload.value === 'number' ? payload.value : parsePerformance(payload.value, event);
    if (value === null || !isFinite(value) || value <= 0) return null;
    var date = normalizeDate(payload.date);
    var stored = readStore().records;
    var previousBest = bestRecord(stored, event.id, athlete);
    var record = {
      id: nextRecordId(),
      eventId: event.id,
      athlete: athlete,
      value: round3(value),
      unit: event.unit,
      date: date,
      note: cleanNote(payload.note),
      createdAt: Date.now()
    };
    var isPB = !previousBest || comparePerformance(record.value, previousBest.value, event.better) < 0;
    var first = !previousBest;
    stored.push(record);
    if (!writeStore(stored)) return null;
    return {
      record: record,
      isPB: isPB,
      first: first,
      previousBest: previousBest
    };
  }

  /* ---------- 🏋️ 健身房 · 三大项 1RM 记录 ---------- */

  function readGymStore() {
    var empty = { version: 1, updatedAt: 0, records: [] };
    var store = getStorage();
    if (!store) return empty;
    var raw = null;
    try { raw = store.getItem(GYM_KEY); } catch (error) { return empty; }
    if (!raw) return empty;
    var parsed = null;
    try { parsed = JSON.parse(raw); } catch (error2) { return empty; }
    if (!parsed || Object.prototype.toString.call(parsed.records) !== '[object Array]') return empty;
    var records = [];
    for (var gi = 0; gi < parsed.records.length; gi++) {
      var item = parsed.records[gi];
      if (!item || !item.liftId) continue;
      var weight = Number(item.weight);
      var reps = Number(item.reps);
      var oneRM = Number(item.oneRM);
      if (!isFinite(weight) || weight <= 0 || !isFinite(reps) || reps < 1) continue;
      if (!isFinite(oneRM) || oneRM <= 0) oneRM = weight * (1 + reps / 30);
      records.push({
        id: typeof item.id === 'string' && item.id ? item.id : ('gym_' + Date.now() + '_' + gi),
        liftId: String(item.liftId),
        weight: round3(weight),
        reps: Math.round(reps),
        oneRM: round3(oneRM),
        date: normalizeDate(item.date),
        createdAt: typeof item.createdAt === 'number' && isFinite(item.createdAt) ? item.createdAt : (Date.parse(item.date) || 0)
      });
    }
    return { version: 1, updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0, records: records };
  }

  function writeGymStore(records) {
    var store = getStorage();
    if (!store) return false;
    try {
      store.setItem(GYM_KEY, JSON.stringify({ version: 1, updatedAt: Date.now(), records: records }));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getGymRecords(liftId) {
    var all = readGymStore().records;
    var out = [];
    for (var i = 0; i < all.length; i++) {
      if (!liftId || all[i].liftId === liftId) out.push(all[i]);
    }
    out.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    return out;
  }

  function gymPB(liftId) {
    var list = getGymRecords(liftId);
    var best = null;
    for (var i = 0; i < list.length; i++) {
      if (!best || list[i].oneRM > best.oneRM) best = list[i];
    }
    return best;
  }

  function saveGymRecord(liftId, weight, reps) {
    var lift = null;
    for (var li = 0; li < GYM_LIFTS.length; li++) {
      if (GYM_LIFTS[li].id === liftId) lift = GYM_LIFTS[li];
    }
    if (!lift) return null;
    var w = Number(weight);
    var r = Math.round(Number(reps));
    if (!isFinite(w) || w <= 0 || w > 1000) return null;
    if (!isFinite(r) || r < 1 || r > 100) return null;
    var previous = gymPB(liftId);
    var oneRM = round3(w * (1 + r / 30));
    var record = {
      id: 'gym_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      liftId: liftId,
      weight: round3(w),
      reps: r,
      oneRM: oneRM,
      date: todayStr(),
      createdAt: Date.now()
    };
    var records = readGymStore().records;
    records.push(record);
    if (!writeGymStore(records)) return null;
    return {
      record: record,
      isPB: !previous || oneRM > previous.oneRM,
      previousBest: previous,
      lift: lift
    };
  }

  /* ---------- 🎯 目标系统 ---------- */

  function readGoalStore() {
    var empty = { version: 1, updatedAt: 0, goals: {} };
    var store = getStorage();
    if (!store) return empty;
    var raw = null;
    try { raw = store.getItem(GOALS_KEY); } catch (error) { return empty; }
    if (!raw) return empty;
    var parsed = null;
    try { parsed = JSON.parse(raw); } catch (error2) { return empty; }
    if (!parsed || !parsed.goals || typeof parsed.goals !== 'object') return empty;
    return { version: 1, updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0, goals: parsed.goals };
  }

  function writeGoalStore(goals) {
    var store = getStorage();
    if (!store) return false;
    try {
      store.setItem(GOALS_KEY, JSON.stringify({ version: 1, updatedAt: Date.now(), goals: goals }));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getGoal(athlete, eventId) {
    var name = cleanName(athlete) || '我';
    var store = readGoalStore();
    var bucket = store.goals[name];
    if (!bucket || !bucket[eventId]) return null;
    var goal = bucket[eventId];
    var target = Number(goal.target);
    if (!isFinite(target) || target <= 0) return null;
    return { target: round3(target), updatedAt: goal.updatedAt || 0, eventId: eventId, athlete: name };
  }

  function setGoal(athlete, eventId, target) {
    var name = cleanName(athlete) || '我';
    var event = getEventById(eventId);
    var value = Number(target);
    if (!event || !isFinite(value) || value <= 0) return null;
    var store = readGoalStore();
    if (!store.goals[name]) store.goals[name] = {};
    store.goals[name][eventId] = { target: round3(value), updatedAt: Date.now() };
    if (!writeGoalStore(store.goals)) return null;
    return getGoal(name, eventId);
  }

  function clearGoal(athlete, eventId) {
    var name = cleanName(athlete) || '我';
    var store = readGoalStore();
    if (!store.goals[name] || !store.goals[name][eventId]) return false;
    delete store.goals[name][eventId];
    if (!Object.keys(store.goals[name]).length) delete store.goals[name];
    return writeGoalStore(store.goals);
  }

  function goalProgress(goal, event, pbValue) {
    var target = goal ? Number(goal.target) : 0;
    var pb = Number(pbValue);
    if (!target || !isFinite(target) || target <= 0) {
      return { percent: 0, achieved: false, remaining: 0 };
    }
    if (!isFinite(pb) || pb <= 0) {
      return { percent: 0, achieved: false, remaining: target };
    }
    var achieved = event && event.better === 'higher' ? pb >= target : pb <= target;
    var percent = 0;
    if (achieved) {
      percent = 100;
    } else if (event && event.better === 'higher') {
      percent = Math.round((pb / target) * 100);
    } else {
      percent = Math.round((target / pb) * 100);
    }
    if (!achieved && percent > 99) percent = 99;
    if (percent < 2) percent = 2;
    return {
      percent: Math.max(0, Math.min(100, percent)),
      achieved: achieved,
      remaining: round3(Math.abs(pb - target))
    };
  }

  /* 今日成绩 vs 目标：所有项目统一按“数值越小越好”计算差距 */
  function goalGapProgress(target, todayValue) {
    var goal = Number(target);
    var today = Number(todayValue);
    if (!isFinite(goal) || goal <= 0 || !isFinite(today) || today <= 0) return null;
    var gap = round3(today - goal);
    var achieved = gap <= 0;
    var percent = achieved ? 100 : Math.round((goal / today) * 100);
    if (!achieved && percent > 99) percent = 99;
    if (percent < 2) percent = 2;
    return {
      target: round3(goal),
      today: round3(today),
      gap: gap,
      achieved: achieved,
      percent: Math.max(0, Math.min(100, percent)),
      remaining: round3(Math.abs(gap))
    };
  }

  function getGoalsFor(athlete) {
    var name = cleanName(athlete) || '我';
    var store = readGoalStore();
    var bucket = store.goals[name] || {};
    var list = [];
    for (var eventId in bucket) {
      if (!Object.prototype.hasOwnProperty.call(bucket, eventId)) continue;
      var event = getEventById(eventId);
      if (!event) continue;
      var goal = getGoal(name, eventId);
      if (!goal) continue;
      list.push({ event: event, goal: goal });
    }
    return list;
  }

  /* ---------- 演示数据（虚拟，不写入 localStorage） ---------- */

  function buildDemoRecord(athlete, eventId, performance, date, seq) {
    var event = getEventById(eventId);
    if (!event) return null;
    var value = parsePerformance(performance, event);
    if (value === null || !(value > 0)) return null;
    return {
      id: 'demo_' + seq,
      eventId: event.id,
      athlete: athlete,
      value: round3(value),
      unit: event.unit,
      date: date,
      note: '',
      createdAt: (Date.parse(date + 'T09:00:00') || 0) + seq,
      demo: true
    };
  }

  var DEMO_RECORDS = (function () {
    var rows = [
      ['林小满', '100m', '12.42', '2026-04-12'],
      ['林小满', '200m', '25.86', '2026-04-12'],
      ['林小满', '400m', '58.40', '2026-03-28'],
      ['林小满', '800m', '2:21.30', '2026-04-19'],
      ['林小满', '1500m', '5:08.60', '2026-04-19'],
      ['林小满', '100m_hurdles', '15.12', '2026-05-10'],
      ['林小满', '400m_hurdles', '1:06.40', '2026-05-10'],
      ['林小满', 'long_jump', '5.48', '2026-04-12'],
      ['林小满', 'high_jump', '1.55', '2026-03-28'],
      ['林小满', 'pole_vault', '3.20', '2026-05-24'],
      ['林小满', 'shot_put', '9.20', '2026-05-24'],
      ['林小满', 'javelin', '21.60', '2026-06-07'],
      ['陈子豪', '100m', '11.28', '2026-04-12'],
      ['陈子豪', '200m', '23.10', '2026-04-12'],
      ['陈子豪', '400m', '51.20', '2026-03-28'],
      ['陈子豪', '800m', '2:08.40', '2026-04-19'],
      ['陈子豪', '110m_hurdles', '14.86', '2026-05-10'],
      ['陈子豪', '400m_hurdles', '58.90', '2026-05-10'],
      ['陈子豪', 'long_jump', '6.72', '2026-04-12'],
      ['陈子豪', 'triple_jump', '13.42', '2026-05-24'],
      ['陈子豪', 'high_jump', '1.76', '2026-03-28'],
      ['陈子豪', 'shot_put', '12.80', '2026-05-24'],
      ['陈子豪', 'discus', '32.60', '2026-06-07'],
      ['陈子豪', 'javelin', '39.40', '2026-06-07'],
      ['周雨桐', '100m', '12.11', '2026-04-12'],
      ['周雨桐', '200m', '25.20', '2026-04-12'],
      ['周雨桐', '400m', '57.60', '2026-03-28'],
      ['周雨桐', '800m', '2:18.60', '2026-04-19'],
      ['周雨桐', '100m_hurdles', '14.90', '2026-05-10'],
      ['周雨桐', 'long_jump', '6.05', '2026-04-12'],
      ['周雨桐', 'high_jump', '1.62', '2026-03-28'],
      ['周雨桐', 'triple_jump', '11.80', '2026-05-24'],
      ['周雨桐', 'shot_put', '10.60', '2026-05-24'],
      ['周雨桐', 'discus', '28.40', '2026-06-07'],
      ['周雨桐', 'javelin', '28.40', '2026-06-07'],
      ['周雨桐', 'hammer', '30.20', '2026-06-07'],
      ['赵一鸣', '100m', '11.62', '2026-04-12'],
      ['赵一鸣', '400m', '52.30', '2026-03-28'],
      ['赵一鸣', '800m', '2:12.80', '2026-04-19'],
      ['赵一鸣', '1500m', '4:22.80', '2026-04-19'],
      ['赵一鸣', '5000m', '16:48.20', '2026-05-24'],
      ['赵一鸣', '3000m_steeplechase', '10:12.40', '2026-05-24'],
      ['赵一鸣', '110m_hurdles', '15.40', '2026-05-10'],
      ['赵一鸣', 'long_jump', '6.15', '2026-04-12'],
      ['赵一鸣', 'triple_jump', '12.80', '2026-05-24'],
      ['赵一鸣', 'shot_put', '12.90', '2026-06-07'],
      ['赵一鸣', 'discus', '34.10', '2026-06-07'],
      ['赵一鸣', 'javelin', '35.20', '2026-06-07']
    ];
    var out = [];
    for (var di = 0; di < rows.length; di++) {
      var record = buildDemoRecord(rows[di][0], rows[di][1], rows[di][2], rows[di][3], di + 1);
      if (record) out.push(record);
    }
    return out;
  })();

  function uniqueAthletes(records) {
    var seen = {};
    var list = [];
    for (var ui = 0; ui < records.length; ui++) {
      var name = records[ui].athlete;
      if (!name || seen[name]) continue;
      seen[name] = true;
      list.push(name);
    }
    list.sort(cmpName);
    return list;
  }

  function countRecordedEvents(records) {
    var seen = {};
    var count = 0;
    for (var ci = 0; ci < records.length; ci++) {
      if (seen[records[ci].eventId]) continue;
      seen[records[ci].eventId] = true;
      count++;
    }
    return count;
  }

  function cmpName(a, b) {
    var left = String(a || '');
    var right = String(b || '');
    try {
      return left.localeCompare(right, 'zh-Hans-CN');
    } catch (error) {
      return left < right ? -1 : left > right ? 1 : 0;
    }
  }

  /* ---------- 工作台状态与 DOM ---------- */

  var state = {
    open: false,
    role: 'student',
    view: 'home',
    category: 'track',
    eventId: '100m',
    studentName: readProfile().name || '我',
    coachCategory: 'track',
    coachSearch: '',
    demoExplicit: null,
    gymLift: 'bench',
    gymWeight: 60,
    gymReps: 5,
    goalEventId: '100m',
    goalCategory: 'track',
    returnRole: '',
    lastGap: null,
    questProject: 'strength',
    questTitle: ''
  };

  var rootEl = null;
  var refs = { back: null, kicker: null, title: null, sub: null, body: null, views: {}, toast: null };
  var toastTimer = null;
  var escHandler = null;
  var firstHintShown = false;
  var hintTimer = null;
  var activeSheet = null;
  var entryRefs = { pb: {}, recentWrap: null, event: null, nameInput: null };
  var filterListHost = null;
  var npBuffer = '';
  var npResult = null;
  var npPickerOpen = false;
  var npPickerCategory = 'track';
  var npResultEl = null;
  var npShakeTimer = null;

  function el(tag, className, text) {
    var node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function button(className, text, onClick) {
    var node = doc.createElement('button');
    node.type = 'button';
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    if (typeof onClick === 'function') node.addEventListener('click', onClick);
    return node;
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  /* 第一次打开全屏工作台：巨大的手指 / 下拉箭头，自动消失，不挡操作 */
  function showFirstHint() {
    /* 数字键盘页自带引导文案；闯关路径图 / 布置训练页也不需要旧版巨大手指 */
    if (state.view === 'home' || state.view === 'entry' || state.view === 'quest' || state.view === 'publish') return;
    if (firstHintShown || !rootEl || !doc) return;
    firstHintShown = true;
    var hint = el('div', 'dbtrk-first-hint');
    hint.setAttribute('aria-hidden', 'true');
    hint.innerHTML = '<span class="dbtrk-first-hand">👆</span><span class="dbtrk-first-arrow">👇</span><span class="dbtrk-first-ring"></span>';
    rootEl.appendChild(hint);
    var remove = function () {
      if (hintTimer) {
        win.clearTimeout(hintTimer);
        hintTimer = null;
      }
      if (doc) doc.removeEventListener('pointerdown', onPointerDown, true);
      hint.classList.add('is-out');
      win.setTimeout(function () {
        if (hint.parentNode) hint.parentNode.removeChild(hint);
      }, 420);
    };
    var onPointerDown = function () { remove(); };
    hint.addEventListener('click', remove);
    if (doc) doc.addEventListener('pointerdown', onPointerDown, true);
    hintTimer = win.setTimeout(remove, 1800);
  }

  var COPY = {
    entry: {
      kicker: 'DUOBANG · 成绩录入 / ENTRY',
      title: '📝 录入成绩',
      sub: '👆 选项目 · 填成绩 · 自动 PB'
    },
    pb: {
      kicker: 'DUOBANG · 个人最好成绩 / PERSONAL BESTS',
      title: '🏆 我的记录',
      sub: '🏅 PB · 🎯 目标 · 📈 进度'
    }
  };

  var META = {
    student: {
      home: {
        kicker: 'DUOBANG · 学员闯关 / QUEST DESK',
        title: '🔥 今日闯关',
        sub: '🔥 连胜 · 🗺️ 关卡路径 · 🏆 排行榜'
      },
      quest: {
        kicker: 'DUOBANG · 闯关路径 / QUEST PATH',
        title: '🔥 今日闯关',
        sub: '点当前节点打卡 · 全部通关点燃连胜'
      },
      entry: COPY.entry,
      pb: COPY.pb,
      compare: { kicker: 'DUOBANG · 学员', title: '🏃 我的训练台', sub: '📊' },
      filter: { kicker: 'DUOBANG · 学员', title: '🏃 我的训练台', sub: '🔎' },
      gym: {
        kicker: 'DUOBANG · 健身房 / GYM',
        title: '🏋️ 健身房',
        sub: '🏋️ 卧推 · 🦵 深蹲 · 💪 硬拉'
      },
      goals: {
        kicker: 'DUOBANG · 目标设定 / GOALS',
        title: '🎯 目标设定',
        sub: '选项目 · 设目标 · 看进度'
      }
    },
    coach: {
      home: {
        kicker: 'DUOBANG · 教练工作台 / COACH DESK',
        title: '🧑‍🏫 教练工作台',
        sub: '📝 布置训练 · 📊 对比 · 🔎 筛选 · 🏅 榜首'
      },
      publish: {
        kicker: 'DUOBANG · 教练 · 布置训练 / PUBLISH',
        title: '📝 布置今日训练',
        sub: '发布关卡链 · 学员按路径闯关'
      },
      entry: COPY.entry,
      pb: COPY.pb,
      compare: {
        kicker: 'DUOBANG · 教练 · 全队对比',
        title: '📊 全队成绩对比',
        sub: '🏅 每项榜首 · 金色高亮'
      },
      filter: {
        kicker: 'DUOBANG · 教练 · 成绩筛选',
        title: '📋 成绩筛选',
        sub: '🔎 分类 · 姓名 · 榜首'
      },
      gym: {
        kicker: 'DUOBANG · 健身房 / GYM',
        title: '🏋️ 健身房',
        sub: '🏋️ 卧推 · 🦵 深蹲 · 💪 硬拉'
      },
      goals: {
        kicker: 'DUOBANG · 目标设定 / GOALS',
        title: '🎯 目标设定',
        sub: '选项目 · 设目标 · 看进度'
      }
    }
  };

  function ensureRoot() {
    if (rootEl || !doc) return rootEl;
    var root = doc.createElement('div');
    root.id = 'dbtrkDesk';
    root.className = 'dbtrk-desk';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'dbtrkDeskTitle');
    root.style.display = 'none';

    var head = doc.createElement('div');
    head.className = 'dbtrk-desk-head';
    var back = doc.createElement('button');
    back.type = 'button';
    back.className = 'dbtrk-desk-back';
    back.textContent = '←';
    back.setAttribute('aria-label', '返回悬浮岛');
    back.addEventListener('click', handleBack);
    head.appendChild(back);

    var copy = doc.createElement('div');
    copy.className = 'dbtrk-desk-copy';
    var kicker = doc.createElement('p');
    kicker.className = 'dbtrk-desk-kicker';
    kicker.id = 'dbtrkDeskKicker';
    var title = doc.createElement('h2');
    title.className = 'dbtrk-desk-title';
    title.id = 'dbtrkDeskTitle';
    var sub = doc.createElement('p');
    sub.className = 'dbtrk-desk-sub';
    sub.id = 'dbtrkDeskSub';
    copy.appendChild(kicker);
    copy.appendChild(title);
    copy.appendChild(sub);
    head.appendChild(copy);
    root.appendChild(head);

    var body = doc.createElement('div');
    body.className = 'dbtrk-desk-body';
    var views = {};
    for (var vi = 0; vi < VIEW_KEYS.length; vi++) {
      var section = doc.createElement('section');
      section.className = 'dbtrk-desk-view';
      section.setAttribute('data-view', VIEW_KEYS[vi]);
      section.hidden = true;
      body.appendChild(section);
      views[VIEW_KEYS[vi]] = section;
    }
    root.appendChild(body);

    var toast = doc.createElement('div');
    toast.className = 'dbtrk-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.hidden = true;
    root.appendChild(toast);

    if (doc.body) doc.body.appendChild(root);
    rootEl = root;
    refs = {
      back: back,
      kicker: kicker,
      title: title,
      sub: sub,
      body: body,
      views: views,
      toast: toast
    };
    return root;
  }

  var hubToast = null;

  /* 工作台未打开时（例如在 2027 冠军主场里直接闯关），toast 挂到 body 上 */
  function toastNode() {
    if (state.open && refs.toast) return refs.toast;
    if (!hubToast) {
      if (!doc || !doc.body) return null;
      hubToast = el('div', 'dbtrk-toast is-standalone');
      hubToast.hidden = true;
      doc.body.appendChild(hubToast);
    }
    return hubToast;
  }

  function showToast(text, modifier, duration) {
    var node = toastNode();
    if (!node) return;
    node.className = 'dbtrk-toast' + (node === hubToast ? ' is-standalone' : '') + (modifier ? ' ' + modifier : '');
    node.textContent = String(text);
    node.hidden = false;
    if (toastTimer) {
      win.clearTimeout(toastTimer);
      toastTimer = null;
    }
    toastTimer = win.setTimeout(function () {
      node.hidden = true;
      toastTimer = null;
    }, duration || 2600);
  }

  function hideToast() {
    if (toastTimer) {
      win.clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (refs.toast) refs.toast.hidden = true;
    if (hubToast) hubToast.hidden = true;
  }

  function bindEsc() {
    if (!doc || escHandler) return;
    escHandler = function (event) {
      if (event.key === 'Escape' || event.key === 'Esc') {
        event.preventDefault();
        event.stopPropagation();
        if (npResultEl) {
          npResult = null;
          renderActiveView();
          return;
        }
        if (activeSheet) {
          closeSheet();
          return;
        }
        closeDesk();
        return;
      }
      if (state.open && state.view === 'entry' && !npResultEl && !activeSheet) {
        var target = event.target || {};
        var tagName = (target.tagName || '').toUpperCase();
        if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;
        if (event.key === 'Backspace') {
          event.preventDefault();
          npBack();
          return;
        }
        if (event.key === 'Enter') {
          if (tagName === 'BUTTON') return;
          event.preventDefault();
          npSubmit();
          return;
        }
        if (event.key === '.' || event.key === ':') {
          event.preventDefault();
          npPush(event.key);
          return;
        }
        if (/^[0-9]$/.test(event.key)) {
          event.preventDefault();
          npPush(event.key);
        }
      }
    };
    doc.addEventListener('keydown', escHandler, true);
  }

  function unbindEsc() {
    if (!doc || !escHandler) return;
    doc.removeEventListener('keydown', escHandler, true);
    escHandler = null;
  }

  function setHead() {
    if (!refs.title) return;
    var roleMeta = META[state.role] || META.student;
    var meta = roleMeta[state.view] || roleMeta.home;
    refs.kicker.textContent = meta.kicker;
    refs.title.textContent = meta.title;
    refs.sub.textContent = meta.sub;
  }

  function updateVisibility() {
    if (!refs.views) return;
    for (var vi = 0; vi < VIEW_KEYS.length; vi++) {
      var section = refs.views[VIEW_KEYS[vi]];
      if (section) section.hidden = VIEW_KEYS[vi] !== state.view;
    }
  }

  function syncProfile() {
    var profile = readProfile();
    if (profile.name) state.studentName = profile.name;
    else if (!state.studentName) state.studentName = '我';
  }

  function inferRole(view, options) {
    var opts = options || {};
    if (opts.role === 'coach' || opts.role === 'student') return opts.role;
    if (view === 'compare' || view === 'filter' || view === 'publish') return 'coach';
    if (view === 'entry' || view === 'pb' || view === 'gym' || view === 'goals' || view === 'quest') return 'student';
    return state.open ? state.role : 'student';
  }

  function renderActiveView() {
    if (!rootEl) return;
    if (npResultEl && npResultEl.parentNode) npResultEl.parentNode.removeChild(npResultEl);
    npResultEl = null;
    rootEl.setAttribute('data-view', state.view);
    setHead();
    updateVisibility();
    var section = refs.views[state.view];
    if (!section) return;
    clearNode(section);
    entryRefs = { pb: {}, recentWrap: null, event: null, nameInput: null };
    filterListHost = null;
    if (state.view === 'home') renderHome(section);
    else if (state.view === 'quest') renderQuest(section);
    else if (state.view === 'publish') renderPublish(section);
    else if (state.view === 'entry') renderEntry(section);
    else if (state.view === 'pb') renderPb(section);
    else if (state.view === 'compare') renderCompare(section);
    else if (state.view === 'filter') renderFilter(section);
    else if (state.view === 'gym') renderGym(section);
    else if (state.view === 'goals') renderGoals(section);
  }

  function openFeature(name, options) {
    if (!doc) return;
    var view = VIEW_KEYS.indexOf(name) >= 0 ? name : 'home';
    var opts = options || {};
    ensureRoot();
    if (!rootEl) return;
    var role = inferRole(view, opts);
    var wasOpen = state.open;
    var prevView = state.view;
    if (view === 'entry' && (!wasOpen || prevView !== 'entry')) {
      npBuffer = '';
      npResult = null;
      npPickerOpen = false;
      npPickerCategory = 'track';
      if (npShakeTimer) {
        win.clearTimeout(npShakeTimer);
        npShakeTimer = null;
      }
    }
    state.open = true;
    state.role = role;
    state.view = view;
    state.returnRole = opts.returnRole || opts.role || '';
    state.lastGap = null;
    syncProfile();
    if (!wasOpen && doc.body) doc.body.classList.add('dbtrk-lock');
    rootEl.setAttribute('data-role', role);
    rootEl.style.display = '';
    bindEsc();
    renderActiveView();
    showFirstHint();
    if (view === 'entry') {
      win.setTimeout(function () {
        if (!state.open || state.view !== 'entry') return;
        var display = doc.getElementById('dbtrkNpDisplay');
        if (display && typeof display.focus === 'function') display.focus();
      }, 80);
    } else if (refs.back && typeof refs.back.focus === 'function') {
      win.setTimeout(function () {
        if (state.open && refs.back) refs.back.focus();
      }, 40);
    }
  }

  function closeDesk() {
    if (rootEl) rootEl.style.display = 'none';
    state.open = false;
    if (doc && doc.body) doc.body.classList.remove('dbtrk-lock');
    unbindEsc();
    hideToast();
    /* 让 2027 冠军主场里的闯关面板同步最新进度 */
    if (win.CustomEvent) {
      try {
        win.dispatchEvent(new CustomEvent('duobang:quest-updated'));
      } catch (error) {
        /* 忽略 */
      }
    }
  }

  function handleBack() {
    var returnRole = state.returnRole;
    closeDesk();
    state.returnRole = '';
    var identity = win.DuoBangIdentity;
    if (returnRole && identity && typeof identity.openRole === 'function') {
      try {
        identity.openRole(returnRole);
        return;
      } catch (error) {
        /* 身份系统异常时继续走悬浮岛回退 */
      }
    }
    if (identity && typeof identity.backToIsland === 'function') {
      try {
        identity.backToIsland();
      } catch (error2) {
        /* 身份系统异常时不阻塞返回 */
      }
    }
  }

  function goTrackField() {
    handleBack();
  }

  function dispatchSaved(result) {
    if (typeof win.CustomEvent !== 'function' || typeof win.dispatchEvent !== 'function') return;
    try {
      win.dispatchEvent(new win.CustomEvent('duobang:track-saved', {
        detail: { record: result.record, isPB: result.isPB }
      }));
    } catch (error) {
      /* 自定义事件失败不影响保存 */
    }
  }

  function summaryItem(label, value) {
    var item = el('div', null);
    item.appendChild(el('span', null, label + ' '));
    item.appendChild(el('strong', null, value));
    return item;
  }

  function homeCard(icon, title, desc, view, extraClass) {
    var card = button('dbtrk-desk-card' + (extraClass ? ' ' + extraClass : ''), null, function () {
      state.view = view;
      if (view === 'entry' || view === 'pb' || view === 'gym' || view === 'goals') state.role = 'student';
      renderActiveView();
    });
    card.setAttribute('aria-label', title);
    card.appendChild(el('span', 'dbtrk-desk-card-ico', icon));
    var main = el('span', 'dbtrk-desk-card-main');
    main.appendChild(el('span', 'dbtrk-desk-card-title', title));
    main.appendChild(el('span', 'dbtrk-desk-card-desc', desc));
    card.appendChild(main);
    card.appendChild(el('span', 'dbtrk-desk-card-arrow', '→'));
    return card;
  }

  function renderHome(section) {
    var isCoach = state.role === 'coach';
    var name = state.studentName || '我';
    if (!isCoach) {
      /* 学员面板：不再显示普通列表，直接渲染 Duolingo 式闯关路径图 */
      renderQuest(section);
      return;
    }
    /* 教练面板：巨大「布置今日训练」卡片 + 原有入口 */
    section.appendChild(questCoachCard());
    var cards = el('div', 'dbtrk-desk-cards');
    cards.appendChild(homeCard('🏆', '田径记录', '🏅 📊', 'compare'));
    cards.appendChild(homeCard('🏋️', '健身房', '🏋️ 🦵 💪', 'gym'));
    section.appendChild(cards);

    var records = getRecords({});
    var pbs = getPBs(name);
    var goals = getGoalsFor(name);
    var gymCount = getGymRecords().length;
    var summary = el('div', 'dbtrk-summary dbtrk-summary--icons');
    summary.appendChild(summaryItem('🗂', records.length + ''));
    summary.appendChild(summaryItem('🏟', countRecordedEvents(records) + '/' + EVENTS.length));
    summary.appendChild(summaryItem('🏋️', gymCount + ''));
    summary.appendChild(summaryItem('🎯', goals.length + ''));
    summary.appendChild(summaryItem('🏅', pbs.length + ''));
    section.appendChild(summary);
    section.appendChild(el('p', 'dbtrk-desk-note dbtrk-desk-note--icons', isCoach ? '🧪 👁' : '💾 🔒 🏠'));
  }

  /* ---------- 🏃 学员 · 巨大数字键盘 + 超大目标进度条 ---------- */

  function npEvent() {
    var event = getEventById(state.eventId);
    if (event) return event;
    event = getEventById('100m');
    return event || EVENTS[0];
  }

  function npPlaceholder(event) {
    return event && event.unit === 'pts' ? '0' : '0.00';
  }

  function npSync() {
    var display = doc.getElementById('dbtrkNpValue');
    if (!display) return;
    var event = npEvent();
    var preview = doc.getElementById('dbtrkNpPreview');
    var ok = doc.getElementById('dbtrkNpOk');
    display.textContent = npBuffer || npPlaceholder(event);
    if (npBuffer) display.classList.add('is-filled');
    else display.classList.remove('is-filled');
    var parsed = npBuffer ? parsePerformance(npBuffer, event) : null;
    var valid = parsed !== null && isFinite(parsed) && parsed > 0;
    if (preview) {
      if (!npBuffer) preview.textContent = '轻触下方数字键，例如 12.34 或 1:23.45';
      else if (valid) preview.textContent = '= ' + formatValueWithUnit(parsed, event);
      else preview.textContent = '成绩需为大于 0 的数字';
    }
    if (ok) {
      ok.classList.toggle('is-ready', valid);
      ok.setAttribute('aria-disabled', valid ? 'false' : 'true');
    }
  }

  function npShake() {
    var display = doc.getElementById('dbtrkNpDisplay');
    if (!display) return;
    display.classList.remove('is-bad');
    void display.offsetWidth;
    display.classList.add('is-bad');
    if (npShakeTimer) win.clearTimeout(npShakeTimer);
    npShakeTimer = win.setTimeout(function () {
      display.classList.remove('is-bad');
      npShakeTimer = null;
    }, 520);
  }

  function npPush(ch) {
    if (!state.open || state.view !== 'entry' || npResultEl) return;
    var buf = npBuffer || '';
    if (buf.length >= 9) return;
    if (ch === '.') {
      if (buf.indexOf('.') >= 0) return;
      if (!buf) buf = '0';
    } else if (ch === ':') {
      if (buf.indexOf(':') >= 0 || buf.indexOf('.') >= 0) return;
      if (!buf) buf = '0';
    }
    npBuffer = buf + ch;
    npSync();
  }

  function npBack() {
    if (!state.open || state.view !== 'entry' || npResultEl) return;
    npBuffer = (npBuffer || '').slice(0, -1);
    npSync();
  }

  function npClear() {
    if (!state.open || state.view !== 'entry' || npResultEl) return;
    npBuffer = '';
    npSync();
  }

  function npSubmit() {
    if (!state.open || state.view !== 'entry' || npResultEl) return;
    var event = npEvent();
    var name = cleanName(state.studentName) || '我';
    var value = npBuffer ? parsePerformance(npBuffer, event) : null;
    if (value === null || !isFinite(value) || value <= 0) {
      npShake();
      showToast('请输入有效成绩，例如 12.34 或 1:23.45', '', 2600);
      return;
    }
    var saved = saveRecord({
      eventId: event.id,
      athlete: name,
      value: value,
      date: todayStr(),
      note: ''
    });
    if (!saved) {
      showToast('保存失败，请检查浏览器存储权限或空间', '', 3200);
      return;
    }
    state.studentName = name;
    writeProfile(name);

    var goal = getGoal(name, event.id);
    var target = null;
    if (goal && isFinite(Number(goal.target)) && Number(goal.target) > 0) {
      target = Number(goal.target);
    }

    var achieved = false;
    var percent = 0;
    var remaining = 0;
    if (target !== null) {
      achieved = event.better === 'higher' ? value >= target : value <= target;
      if (achieved) {
        percent = 100;
      } else {
        percent = event.better === 'higher' ? (value / target) * 100 : (target / value) * 100;
        percent = Math.max(2, Math.min(99, Math.round(percent)));
      }
      remaining = Math.abs(value - target);
    }

    npResult = {
      eventId: event.id,
      event: event,
      athlete: name,
      value: value,
      target: target,
      achieved: achieved,
      percent: percent,
      remaining: remaining,
      isPB: !!saved.isPB,
      first: !!saved.first,
      previousBest: saved.previousBest || null,
      date: todayStr()
    };
    state.lastGap = target === null ? null : {
      eventId: event.id,
      target: target,
      today: value,
      gap: remaining,
      achieved: achieved,
      percent: percent,
      remaining: remaining
    };
    npBuffer = '';
    dispatchSaved(saved);
    renderActiveView();
  }

  function npConfetti() {
    var wrap = el('div', 'dbtrknp-confetti');
    wrap.setAttribute('aria-hidden', 'true');
    var colors = ['#fbbf24', '#f59e0b', '#fde68a', '#fb7185', '#34d399', '#60a5fa', '#f472b6', '#a78bfa'];
    for (var i = 0; i < 54; i++) {
      var piece = el('span', 'dbtrknp-confetti-piece');
      piece.style.left = ((i * 37) % 100) + '%';
      piece.style.setProperty('--np-x', (((i * 53) % 100) - 50) + 'px');
      piece.style.setProperty('--np-delay', ((i % 12) * 0.07) + 's');
      piece.style.setProperty('--np-dur', (2.4 + (i % 7) * 0.22) + 's');
      piece.style.setProperty('--np-rot', (360 + (i % 9) * 90) + 'deg');
      piece.style.background = colors[i % colors.length];
      piece.style.width = (6 + (i % 4) * 3) + 'px';
      piece.style.height = (10 + (i % 5) * 4) + 'px';
      wrap.appendChild(piece);
    }
    return wrap;
  }

  function npBuildResult(result) {
    var event = result.event;
    var hasTarget = result.target !== null && result.target !== undefined;
    var celebrate = result.achieved || result.isPB;
    var overlay = el('div', 'dbtrknp-result' + (celebrate ? ' is-achieved' : (hasTarget ? ' is-missed' : ' is-neutral')));
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'dbtrkNpResultTitle');
    if (celebrate) overlay.appendChild(npConfetti());

    var inner = el('div', 'dbtrknp-result-inner');
    inner.appendChild(el('p', 'dbtrknp-result-kicker', celebrate ? 'DUOBANG · GOAL CLEARED' : 'DUOBANG · RESULT'));
    inner.appendChild(el('p', 'dbtrknp-result-event', (event.icon || '🏃') + ' ' + event.name));

    var score = el('p', 'dbtrknp-result-score');
    score.appendChild(el('span', 'dbtrknp-result-num', formatValue(result.value, event)));
    score.appendChild(el('span', 'dbtrknp-result-unit', unitLabel(event.unit)));
    inner.appendChild(score);

    var compare = el('p', 'dbtrknp-result-compare');
    compare.textContent = '今日 ' + formatValueWithUnit(result.value, event) +
      ' · ' + (hasTarget ? '目标 ' + formatValueWithUnit(result.target, event) : '还没有目标成绩');
    if (result.isPB) compare.textContent += ' · 🏅 刷新 PB';
    inner.appendChild(compare);

    var bar = el('div', 'dbtrknp-bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(celebrate ? 100 : result.percent));
    var runner = el('span', 'dbtrknp-runner', '🏃');
    runner.setAttribute('aria-hidden', 'true');
    runner.style.left = Math.min(97, celebrate ? 100 : result.percent) + '%';
    bar.appendChild(runner);
    var track = el('div', 'dbtrknp-bar-track');
    var fill = el('div', 'dbtrknp-bar-fill');
    fill.style.width = '0%';
    fill.appendChild(el('span', 'dbtrknp-bar-shine'));
    track.appendChild(fill);
    bar.appendChild(track);
    bar.appendChild(el('span', 'dbtrknp-bar-pct', celebrate ? '100%' : (hasTarget ? result.percent + '%' : '—')));
    inner.appendChild(bar);

    var headline;
    if (celebrate) headline = '🏆 破目标啦！你是最棒的！';
    else if (hasTarget) headline = '😡 距离目标还差 ' + formatGapWithUnit(result.remaining, event) + '，继续加油！';
    else headline = '✅ 成绩已保存';
    var message = el('h2', 'dbtrknp-result-msg', headline);
    message.id = 'dbtrkNpResultTitle';
    inner.appendChild(message);

    var subText;
    if (celebrate && hasTarget) {
      subText = result.achieved ? '目标达成 · 今日成绩已保存' : '刷新个人最好成绩 · 离目标只差一点点';
    } else if (celebrate) {
      subText = '第一次留下成绩，先去设一个目标，下次冲刺更有劲！';
    } else if (hasTarget) {
      subText = '慢慢来，目标就在前方，下一次一定行！';
    } else {
      subText = '还没有目标成绩，先设一个目标，下次就能看到进度条啦。';
    }
    inner.appendChild(el('p', 'dbtrknp-result-sub', subText));

    var actions = el('div', 'dbtrknp-result-actions');
    var again = button('dbtrknp-action dbtrknp-action--primary', '🔁 再录一次', function () {
      npResult = null;
      npBuffer = '';
      renderActiveView();
      win.setTimeout(function () {
        var display = doc.getElementById('dbtrkNpDisplay');
        if (display) display.focus();
      }, 40);
    });
    actions.appendChild(again);
    if (!hasTarget) {
      actions.appendChild(button('dbtrknp-action dbtrknp-action--primary', '🎯 设定目标', function () {
        npResult = null;
        npBuffer = '';
        state.goalEventId = event.id;
        state.goalCategory = event.category;
        state.view = 'goals';
        renderActiveView();
      }));
    }
    actions.appendChild(button('dbtrknp-action', '⬅️ 返回列表', function () {
      handleBack();
    }));
    inner.appendChild(actions);
    inner.appendChild(el('p', 'dbtrknp-result-note', '成绩保存在本机 · 可随时回来再录'));

    overlay.appendChild(inner);
    rootEl.appendChild(overlay);
    npResultEl = overlay;

    win.requestAnimationFrame(function () {
      win.requestAnimationFrame(function () {
        fill.style.width = (celebrate ? 100 : (hasTarget ? result.percent : 0)) + '%';
      });
    });
    win.setTimeout(function () {
      if (npResultEl === overlay && typeof again.focus === 'function') again.focus();
    }, 320);
  }

  function renderEntry(section) {
    var event = npEvent();
    if (!getEventById(state.eventId)) {
      state.eventId = event.id;
      state.category = event.category;
    }
    var name = cleanName(state.studentName) || '我';
    var mine = getRecords({ athlete: name });
    var best = bestRecord(mine, event.id);
    var goal = getGoal(name, event.id);
    var target = goal && isFinite(Number(goal.target)) && Number(goal.target) > 0 ? Number(goal.target) : null;

    var wrap = el('div', 'dbtrknp');
    var inner = el('div', 'dbtrknp-inner');

    var top = el('div', 'dbtrknp-top');
    var back = button('dbtrknp-back', '←', function () { handleBack(); });
    back.setAttribute('aria-label', '返回列表');
    top.appendChild(back);
    var topCopy = el('div', 'dbtrknp-top-copy');
    topCopy.appendChild(el('p', 'dbtrknp-kicker', 'DUOBANG · TRACK'));
    topCopy.appendChild(el('h2', 'dbtrknp-title', '录入今日成绩'));
    top.appendChild(topCopy);
    var switchBtn = button('dbtrknp-switch', '🔄 换项目', function () {
      npPickerCategory = state.category;
      npPickerOpen = !npPickerOpen;
      renderActiveView();
    });
    switchBtn.setAttribute('aria-expanded', npPickerOpen ? 'true' : 'false');
    top.appendChild(switchBtn);
    inner.appendChild(top);

    var hero = el('div', 'dbtrknp-hero');
    hero.appendChild(el('span', 'dbtrknp-hero-icon', event.icon || '🏃'));
    var heroCopy = el('div', 'dbtrknp-hero-copy');
    heroCopy.appendChild(el('h3', 'dbtrknp-event-name', event.name));
    var chips = el('div', 'dbtrknp-chips');
    chips.appendChild(el('span', 'dbtrknp-chip dbtrknp-chip--pb', best ? '🏅 PB ' + formatValueWithUnit(best.value, event) : '🏅 还没有 PB'));
    chips.appendChild(el('span', 'dbtrknp-chip' + (target !== null ? ' dbtrknp-chip--goal' : ''), target !== null ? '🎯 目标 ' + formatValueWithUnit(target, event) : '🎯 还没设目标'));
    heroCopy.appendChild(chips);
    hero.appendChild(heroCopy);
    inner.appendChild(hero);

    var picker = el('div', 'dbtrknp-picker');
    picker.hidden = !npPickerOpen;
    var catRow = el('div', 'dbtrknp-cats');
    CATEGORIES.forEach(function (category) {
      var active = npPickerCategory === category.key;
      var chip = button('dbtrknp-cat' + (active ? ' is-active' : ''), category.icon + ' ' + category.label, function () {
        npPickerCategory = category.key;
        renderActiveView();
      });
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      catRow.appendChild(chip);
    });
    picker.appendChild(catRow);
    var evGrid = el('div', 'dbtrknp-events');
    eventsInCategory(npPickerCategory).forEach(function (item) {
      var selected = item.id === state.eventId;
      var evBtn = button('dbtrknp-event' + (selected ? ' is-selected' : ''), item.icon + ' ' + item.name, function () {
        state.eventId = item.id;
        state.category = item.category;
        npPickerCategory = item.category;
        npPickerOpen = false;
        npBuffer = '';
        npResult = null;
        renderActiveView();
      });
      evBtn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      evGrid.appendChild(evBtn);
    });
    picker.appendChild(evGrid);
    inner.appendChild(picker);

    var display = el('div', 'dbtrknp-display');
    display.id = 'dbtrkNpDisplay';
    display.tabIndex = 0;
    display.setAttribute('role', 'group');
    display.setAttribute('aria-live', 'polite');
    display.setAttribute('aria-label', event.name + ' 今日成绩输入预览');
    display.appendChild(el('span', 'dbtrknp-display-label', '今日成绩'));
    var valueRow = el('div', 'dbtrknp-value-row');
    var valueText = el('span', 'dbtrknp-value' + (npBuffer ? ' is-filled' : ''), npBuffer || npPlaceholder(event));
    valueText.id = 'dbtrkNpValue';
    valueRow.appendChild(valueText);
    valueRow.appendChild(el('span', 'dbtrknp-unit', unitLabel(event.unit)));
    display.appendChild(valueRow);
    var preview = el('p', 'dbtrknp-preview', '');
    preview.id = 'dbtrkNpPreview';
    display.appendChild(preview);
    inner.appendChild(display);

    var pad = el('div', 'dbtrknp-pad');
    var digitRow = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', ':'];
    var keyIndex = 0;
    for (var row = 0; row < 4; row++) {
      for (var col = 0; col < 3; col++) {
        (function (ch) {
          var key = button('dbtrknp-key' + (ch === '.' || ch === ':' ? ' dbtrknp-key--sep' : ''), ch, function () {
            npPush(ch);
          });
          key.setAttribute('aria-label', ch === '.' ? '小数点' : (ch === ':' ? '分秒分隔符' : '数字 ' + ch));
          pad.appendChild(key);
        })(digitRow[keyIndex++]);
      }
      if (row === 0) {
        var backKey = button('dbtrknp-key dbtrknp-key--fn', '⌫', npBack);
        backKey.setAttribute('aria-label', '退格');
        pad.appendChild(backKey);
      } else if (row === 1) {
        pad.appendChild(button('dbtrknp-key dbtrknp-key--fn', '清空', npClear));
      } else if (row === 2) {
        var okKey = button('dbtrknp-key dbtrknp-key--ok', null, npSubmit);
        okKey.id = 'dbtrkNpOk';
        okKey.setAttribute('aria-label', '确认并保存成绩');
        okKey.appendChild(el('span', 'dbtrknp-ok-main', '确认'));
        okKey.appendChild(el('span', 'dbtrknp-ok-sub', '保存'));
        pad.appendChild(okKey);
      }
    }
    inner.appendChild(pad);
    inner.appendChild(el('p', 'dbtrknp-hint', '支持 12.34 或 1:23.45 · 点「确认」保存并查看目标进度'));

    wrap.appendChild(inner);
    section.appendChild(wrap);
    npSync();

    if (npResult) npBuildResult(npResult);
  }

  function renderRecentList(wrap, event) {
    clearNode(wrap);
    var group = el('div', 'dbtrk-pb-group');
    group.appendChild(el('h4', null, '🕘 ' + event.name));
    var records = getRecords({ eventId: event.id, athlete: state.studentName }).slice(0, 5);
    if (!records.length) {
      group.appendChild(el('div', 'dbtrk-empty', '还没有这个项目的记录，保存一条试试。'));
    } else {
      records.forEach(function (record) {
        var row = el('div', 'dbtrk-pb-row');
        row.appendChild(el('span', 'dbtrk-pb-name', event.name + (record.note ? ' · ' + record.note : '')));
        row.appendChild(el('span', 'dbtrk-pb-value', formatValueWithUnit(record.value, event)));
        row.appendChild(el('span', 'dbtrk-pb-date', record.date));
        group.appendChild(row);
      });
    }
    wrap.appendChild(group);
  }

  function commitAthleteName(raw) {
    var name = cleanName(raw) || '我';
    var changed = name !== state.studentName;
    state.studentName = name;
    writeProfile(name);
    if (entryRefs.nameInput && entryRefs.nameInput.value !== name) entryRefs.nameInput.value = name;
    if (changed) refreshEntryPerson();
  }

  function refreshEntryPerson() {
    var records = getRecords({ athlete: state.studentName });
    Object.keys(entryRefs.pb).forEach(function (eventId) {
      var span = entryRefs.pb[eventId];
      var event = getEventById(eventId);
      if (!span || !event) return;
      var best = bestRecord(records, eventId);
      span.textContent = best ? 'PB ' + formatValueWithUnit(best.value, event) : '暂无 PB';
    });
    if (entryRefs.recentWrap && entryRefs.event) {
      renderRecentList(entryRefs.recentWrap, entryRefs.event);
    }
  }

  /* ---------- 通用极简抽屉 ---------- */

  function closeSheet() {
    if (!activeSheet) return;
    var node = activeSheet;
    activeSheet = null;
    questSheetRef = null;
    node.classList.add('is-out');
    win.setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 240);
  }

  function openSheet(className, icon, title, sub, build, host) {
    var mount = host || rootEl;
    if (!mount) return null;
    closeSheet();
    var scrim = el('div', 'dbtrk-sheet-scrim');
    if (host && host !== rootEl) scrim.classList.add('is-standalone');
    var panel = el('div', 'dbtrk-sheet' + (className ? ' ' + className : ''));
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    var head = el('div', 'dbtrk-sheet-head');
    head.appendChild(el('span', 'dbtrk-sheet-ico', icon));
    var copy = el('div', 'dbtrk-sheet-copy');
    copy.appendChild(el('strong', 'dbtrk-sheet-title', title));
    if (sub) copy.appendChild(el('span', 'dbtrk-sheet-sub', sub));
    head.appendChild(copy);
    var close = button('dbtrk-sheet-close', '✕', closeSheet);
    close.setAttribute('aria-label', trText('common.close'));
    head.appendChild(close);
    panel.appendChild(head);
    var body = el('div', 'dbtrk-sheet-body');
    panel.appendChild(body);
    scrim.appendChild(panel);
    scrim.addEventListener('click', function (event) {
      if (event.target === scrim) closeSheet();
    });
    mount.appendChild(scrim);
    activeSheet = scrim;
    if (typeof build === 'function') build(body);
    win.setTimeout(function () { panel.classList.add('is-in'); }, 16);
    return panel;
  }

  function kgText(value) {
    var n = Number(value);
    if (!isFinite(n)) return '—';
    return (Math.round(n * 10) / 10).toFixed(1);
  }

  function liftById(liftId) {
    for (var i = 0; i < GYM_LIFTS.length; i++) {
      if (GYM_LIFTS[i].id === liftId) return GYM_LIFTS[i];
    }
    return GYM_LIFTS[0];
  }

  /* ---------- 🏋️ 健身房 ---------- */

  function renderGym(section) {
    var best = null;
    GYM_LIFTS.forEach(function (lift) {
      var pb = gymPB(lift.id);
      if (pb && (!best || pb.oneRM > best.oneRM)) best = pb;
    });
    var hero = el('div', 'dbtrk-gym-hero');
    hero.appendChild(el('span', 'dbtrk-gym-hero-ico', '🏋️'));
    var heroCopy = el('div', 'dbtrk-gym-hero-copy');
    heroCopy.appendChild(el('strong', null, best ? kgText(best.oneRM) + ' kg' : '1RM'));
    heroCopy.appendChild(el('span', null, best ? '🏆 最佳 1RM' : '卧推 · 深蹲 · 硬拉'));
    hero.appendChild(heroCopy);
    section.appendChild(hero);

    var grid = el('div', 'dbtrk-gym-grid');
    GYM_LIFTS.forEach(function (lift) {
      var pb = gymPB(lift.id);
      var card = button('dbtrk-gym-card', null, function () {
        state.gymLift = lift.id;
        openGymSheet(lift.id);
      });
      card.setAttribute('aria-label', lift.name + '，记录重量与次数');
      card.appendChild(el('span', 'dbtrk-gym-card-ico', lift.icon));
      card.appendChild(el('span', 'dbtrk-gym-card-name', lift.name));
      card.appendChild(el('span', 'dbtrk-gym-card-en', lift.en));
      var pbBox = el('span', 'dbtrk-gym-card-pb');
      pbBox.appendChild(el('span', 'dbtrk-gym-card-pb-value', pb ? kgText(pb.oneRM) + ' kg' : '—'));
      pbBox.appendChild(el('span', 'dbtrk-gym-card-pb-label', '🏅 1RM PB'));
      card.appendChild(pbBox);
      grid.appendChild(card);
    });
    section.appendChild(grid);

    var recent = getGymRecords().slice(0, 6);
    var list = el('div', 'dbtrk-gym-recent');
    list.appendChild(el('h3', null, '🕘'));
    if (!recent.length) {
      list.appendChild(el('div', 'dbtrk-empty dbtrk-empty--icon', '🏋️ 👆'));
    } else {
      recent.forEach(function (record) {
        var lift = liftById(record.liftId);
        var row = el('div', 'dbtrk-gym-row');
        row.appendChild(el('span', 'dbtrk-gym-row-ico', lift.icon));
        row.appendChild(el('span', 'dbtrk-gym-row-main', record.weight + ' kg × ' + record.reps));
        row.appendChild(el('span', 'dbtrk-gym-row-1rm', '1RM ' + kgText(record.oneRM)));
        row.appendChild(el('span', 'dbtrk-gym-row-date', record.date));
        list.appendChild(row);
      });
    }
    section.appendChild(list);
  }

  function openGymSheet(liftId) {
    var lift = liftById(liftId);
    var pb = gymPB(liftId);
    var recent = getGymRecords(liftId).slice(0, 3);
    var weight = Number(state.gymWeight) || 60;
    var reps = Number(state.gymReps) || 5;

    openSheet('dbtrk-sheet--gym', lift.icon, lift.name, lift.en, function (body) {
      var pbLine = el('div', 'dbtrk-sheet-pb');
      pbLine.appendChild(el('span', null, '🏅 PB'));
      pbLine.appendChild(el('strong', null, pb ? kgText(pb.oneRM) + ' kg' : '—'));
      body.appendChild(pbLine);

      var one = el('div', 'dbtrk-1rm');
      one.appendChild(el('span', 'dbtrk-1rm-label', '1RM'));
      var oneValue = el('strong', 'dbtrk-1rm-value', kgText(weight * (1 + reps / 30)));
      one.appendChild(oneValue);
      one.appendChild(el('span', 'dbtrk-1rm-unit', 'kg'));
      body.appendChild(one);

      var weightBlock = el('div', 'dbtrk-gym-control');
      var weightTop = el('div', 'dbtrk-gym-control-top');
      weightTop.appendChild(el('span', null, '⚖️'));
      var weightOut = el('output', 'dbtrk-gym-output', kgText(weight) + ' kg');
      weightTop.appendChild(weightOut);
      weightBlock.appendChild(weightTop);
      var weightRange = el('input', 'dbtrk-range');
      weightRange.type = 'range';
      weightRange.min = '20';
      weightRange.max = '300';
      weightRange.step = '2.5';
      weightRange.value = String(weight);
      weightBlock.appendChild(weightRange);
      var weightNum = el('input', 'dbtrk-gym-num');
      weightNum.type = 'number';
      weightNum.min = '20';
      weightNum.max = '300';
      weightNum.step = '2.5';
      weightNum.inputMode = 'decimal';
      weightNum.value = String(weight);
      weightNum.setAttribute('aria-label', '重量 kg');
      weightBlock.appendChild(weightNum);
      body.appendChild(weightBlock);

      var repsBlock = el('div', 'dbtrk-gym-control');
      var repsTop = el('div', 'dbtrk-gym-control-top');
      repsTop.appendChild(el('span', null, '🔁'));
      var repsOut = el('output', 'dbtrk-gym-output', reps + ' 次');
      repsTop.appendChild(repsOut);
      repsBlock.appendChild(repsTop);
      var repsRange = el('input', 'dbtrk-range');
      repsRange.type = 'range';
      repsRange.min = '1';
      repsRange.max = '12';
      repsRange.step = '1';
      repsRange.value = String(reps);
      repsBlock.appendChild(repsRange);
      var repsNum = el('input', 'dbtrk-gym-num');
      repsNum.type = 'number';
      repsNum.min = '1';
      repsNum.max = '12';
      repsNum.step = '1';
      repsNum.inputMode = 'numeric';
      repsNum.value = String(reps);
      repsNum.setAttribute('aria-label', '次数');
      repsBlock.appendChild(repsNum);
      body.appendChild(repsBlock);

      function refreshOne() {
        var w = Number(weightNum.value);
        var r = Number(repsNum.value);
        if (!isFinite(w) || w <= 0) w = 0;
        if (!isFinite(r) || r <= 0) r = 0;
        oneValue.textContent = w && r ? kgText(w * (1 + r / 30)) : '—';
      }

      function syncWeight(source) {
        var value = Number(source === 'range' ? weightRange.value : weightNum.value);
        if (!isFinite(value)) return;
        weight = value;
        weightRange.value = String(value);
        weightNum.value = String(value);
        weightOut.textContent = kgText(value) + ' kg';
        refreshOne();
      }

      function syncReps(source) {
        var value = Math.round(Number(source === 'range' ? repsRange.value : repsNum.value));
        if (!isFinite(value)) return;
        reps = value;
        repsRange.value = String(value);
        repsNum.value = String(value);
        repsOut.textContent = value + ' 次';
        refreshOne();
      }

      weightRange.addEventListener('input', function () { syncWeight('range'); });
      weightNum.addEventListener('input', function () { syncWeight('num'); });
      weightNum.addEventListener('blur', function () { syncWeight('num'); });
      repsRange.addEventListener('input', function () { syncReps('range'); });
      repsNum.addEventListener('input', function () { syncReps('num'); });
      repsNum.addEventListener('blur', function () { syncReps('num'); });

      var save = button('dbtrk-sheet-save', '✅', function () {
        var w = Number(weightNum.value);
        var r = Math.round(Number(repsNum.value));
        var result = saveGymRecord(lift.id, w, r);
        if (!result) {
          showToast('⚠️ 重量或次数无效', '', 2400);
          return;
        }
        state.gymLift = lift.id;
        state.gymWeight = result.record.weight;
        state.gymReps = result.record.reps;
        closeSheet();
        if (result.isPB) {
          showToast('🏋️ ' + lift.name + ' 新 PB · 1RM ' + kgText(result.record.oneRM) + ' kg', 'is-pb', 3800);
          if (win.DuoBangSound && typeof win.DuoBangSound.chime === 'function') {
            try { win.DuoBangSound.chime(); } catch (e) {}
          }
        } else {
          showToast('✅ ' + lift.name + ' ' + result.record.weight + ' kg × ' + result.record.reps, 'is-ok', 2400);
        }
        renderActiveView();
      });
      save.setAttribute('aria-label', '保存记录');
      body.appendChild(save);

      if (recent.length) {
        var recentList = el('div', 'dbtrk-gym-recent dbtrk-gym-recent--sheet');
        recent.forEach(function (record) {
          var row = el('div', 'dbtrk-gym-row');
          row.appendChild(el('span', 'dbtrk-gym-row-ico', lift.icon));
          row.appendChild(el('span', 'dbtrk-gym-row-main', record.weight + ' kg × ' + record.reps));
          row.appendChild(el('span', 'dbtrk-gym-row-1rm', kgText(record.oneRM)));
          recentList.appendChild(row);
        });
        body.appendChild(recentList);
      }
    });
  }

  /* ---------- 🎯 目标设定 ---------- */

  function goldFlash() {
    if (!doc) return;
    var layer = el('div', 'dbgold-flash');
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = '<span class="dbgold-flash-rays"></span><span class="dbgold-flash-ico">🏆</span><span class="dbgold-flash-word">🏆 达成目标！</span>';
    var host = rootEl || doc.body;
    if (!host) return;
    host.appendChild(layer);
    if (win.DuoBangSound && typeof win.DuoBangSound.chime === 'function') {
      try { win.DuoBangSound.chime(); } catch (error) { /* 忽略 */ }
    }
    win.setTimeout(function () {
      if (layer.parentNode) layer.parentNode.removeChild(layer);
    }, 2400);
  }

  function goalSuggestedValue(event, pbValue) {
    var base = Number(pbValue);
    if (isFinite(base) && base > 0) {
      return round3(event.better === 'higher' ? base * 1.02 : base * 0.98);
    }
    if (event.unit === 's') return 13;
    if (event.unit === 'm') return 5;
    return 100;
  }

  function defaultGoalCategory() {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (eventsInCategory(CATEGORIES[i].key).length) return CATEGORIES[i].key;
    }
    return 'track';
  }

  function goalBarSpan(percent, achieved) {
    var bar = el('span', 'dbgoal-bar' + (achieved ? ' is-done' : ''));
    var fill = el('span', 'dbgoal-fill');
    fill.style.width = percent + '%';
    bar.appendChild(fill);
    bar.appendChild(el('span', 'dbgoal-pct', achieved ? '🎉 100%' : percent + '%'));
    return bar;
  }

  function gapPanelNode(event, data) {
    var panel = el('div', 'dbtrk-gap-panel' + (data.achieved ? ' is-done' : ''));
    var head = el('div', 'dbtrk-gap-head');
    head.appendChild(el('span', 'dbtrk-gap-ico', data.achieved ? '🏆' : '🎯'));
    head.appendChild(el('strong', 'dbtrk-gap-title', data.achieved ? '达成目标！' : '目标进度'));
    head.appendChild(el('span', 'dbtrk-gap-pct', data.achieved ? '100%' : data.percent + '%'));
    panel.appendChild(head);

    var bar = el('div', 'dbtrk-gap-bar');
    var fill = el('span', 'dbtrk-gap-fill');
    fill.style.width = data.percent + '%';
    bar.appendChild(fill);
    panel.appendChild(bar);

    var text = data.achieved
      ? '🏆 达成目标！'
      : '距离目标还差 ' + formatGapWithUnit(data.remaining, event) + '！';
    panel.appendChild(el('div', 'dbtrk-gap-text', text));

    var meta = el('div', 'dbtrk-gap-meta');
    meta.appendChild(el('span', null, '🎯 ' + formatValueWithUnit(data.target, event)));
    meta.appendChild(el('span', null, '📝 ' + formatValueWithUnit(data.today, event)));
    panel.appendChild(meta);
    return panel;
  }

  function openEventSheet(event) {
    var name = state.studentName || '我';
    var records = getRecords({ athlete: name });
    var pb = bestRecord(records, event.id, name);
    var current = getGoal(name, event.id);
    var unit = unitLabel(event.unit);

    openSheet('dbtrk-sheet--event', event.icon, event.name, '🎯 目标 · 今日成绩', function (body) {
      var pbLine = el('div', 'dbtrk-sheet-pb');
      pbLine.appendChild(el('span', null, '🏅 PB'));
      pbLine.appendChild(el('strong', null, pb ? formatValueWithUnit(pb.value, event) : '—'));
      body.appendChild(pbLine);

      var targetBox = el('label', 'dbtrk-target-box');
      targetBox.appendChild(el('span', 'dbtrk-target-label', '🎯 我的目标成绩'));
      var targetInput = el('input', 'dbtrk-target-input');
      targetInput.type = 'number';
      targetInput.step = event.unit === 'pts' ? '1' : '0.01';
      targetInput.min = '0';
      targetInput.inputMode = 'decimal';
      targetInput.value = formatValue(current ? current.target : goalSuggestedValue(event, pb ? pb.value : null), event);
      targetInput.setAttribute('aria-label', event.name + ' 我的目标成绩');
      targetBox.appendChild(targetInput);
      if (unit) targetBox.appendChild(el('span', 'dbtrk-target-unit', unit));
      body.appendChild(targetBox);

      var resultBox = el('label', 'dbtrk-target-box');
      resultBox.appendChild(el('span', 'dbtrk-target-label', '📝 今日成绩'));
      var resultInput = el('input', 'dbtrk-target-input');
      resultInput.type = 'number';
      resultInput.step = event.unit === 'pts' ? '1' : '0.01';
      resultInput.min = '0';
      resultInput.inputMode = 'decimal';
      resultInput.setAttribute('aria-label', event.name + ' 今日成绩');
      resultBox.appendChild(resultInput);
      if (unit) resultBox.appendChild(el('span', 'dbtrk-target-unit', unit));
      body.appendChild(resultBox);

      var dateInput = el('input', 'dbtrk-event-date');
      dateInput.type = 'date';
      dateInput.value = todayStr();
      dateInput.setAttribute('aria-label', '日期');
      body.appendChild(dateInput);

      var save = button('dbtrk-sheet-save', '✅', function () {
        var target = Number(targetInput.value);
        if (!isFinite(target) || target <= 0) {
          showToast('⚠️ 请输入有效目标成绩', '', 2400);
          targetInput.focus();
          return;
        }
        var value = parsePerformance(resultInput.value, event);
        if (value === null || !isFinite(value) || value <= 0) {
          showToast('⚠️ 请输入今日成绩', '', 2400);
          resultInput.focus();
          return;
        }
        var goal = setGoal(name, event.id, target);
        if (!goal) {
          showToast('⚠️ 目标保存失败', '', 2400);
          return;
        }
        var result = saveRecord({
          eventId: event.id,
          athlete: name,
          value: value,
          date: dateInput.value,
          note: ''
        });
        if (!result) {
          showToast('⚠️ 成绩保存失败，请检查浏览器存储', '', 2800);
          return;
        }
        var gap = goalGapProgress(target, result.record.value);
        if (!gap) return;
        state.lastGap = {
          eventId: event.id,
          target: gap.target,
          today: gap.today,
          gap: gap.gap,
          achieved: gap.achieved,
          percent: gap.percent,
          remaining: gap.remaining
        };
        dispatchSaved(result);
        refreshEntryPerson();
        clearNode(body);
        body.appendChild(gapPanelNode(event, state.lastGap));
        var back = button('dbtrk-sheet-save dbtrk-sheet-back-entry', '⬅️ 返回', function () {
          closeSheet();
          renderActiveView();
        });
        back.setAttribute('aria-label', '返回田径记录');
        body.appendChild(back);
        if (gap.achieved) {
          goldFlash();
          showToast('🏆 达成目标！' + event.name + ' ' + formatGapWithUnit(gap.today, event), 'is-pb', 4200);
        } else {
          showToast('🎯 ' + event.name + ' 目标 ' + formatValueWithUnit(gap.target, event) + ' · 还差 ' + formatGapWithUnit(gap.remaining, event), 'is-ok', 3600);
        }
        if (win.DuoBangSound && typeof win.DuoBangSound.ding === 'function') {
          try { win.DuoBangSound.ding(); } catch (error) { /* 忽略 */ }
        }
        renderActiveView();
      });
      save.setAttribute('aria-label', '保存目标与今日成绩');
      body.appendChild(save);

      body.appendChild(el('p', 'dbtrk-entry-hint', '🎯 ' + (unit ? unit : '') + ' · 📝 ' + (unit ? unit : '')));
    });
  }

  function openGoalSheet(event) {
    var name = state.studentName || '我';
    var records = getRecords({ athlete: name });
    var pb = bestRecord(records, event.id, name);
    var pbValue = pb ? pb.value : null;
    var current = getGoal(name, event.id);
    var unit = unitLabel(event.unit);

    openSheet('dbtrk-sheet--goal', event.icon, event.name, '🎯', function (body) {
      var pbLine = el('div', 'dbtrk-sheet-pb');
      pbLine.appendChild(el('span', null, '🏅 PB'));
      pbLine.appendChild(el('strong', null, pb ? formatValueWithUnit(pb.value, event) : '—'));
      body.appendChild(pbLine);

      var targetRow = el('div', 'dbtrk-goal-target');
      targetRow.appendChild(el('span', 'dbtrk-goal-target-label', '🎯'));
      var input = el('input', 'dbtrk-goal-input');
      input.type = 'number';
      input.step = event.unit === 'pts' ? '1' : '0.01';
      input.min = '0';
      input.inputMode = 'decimal';
      input.value = formatValue(current ? current.target : goalSuggestedValue(event, pbValue), event);
      input.setAttribute('aria-label', event.name + ' 目标成绩');
      targetRow.appendChild(input);
      if (unit) targetRow.appendChild(el('span', 'dbtrk-goal-unit', unit));
      body.appendChild(targetRow);

      var preview = el('div', 'dbtrk-goal-preview');
      var previewLabel = el('span', 'dbtrk-goal-preview-label', '🎯');
      preview.appendChild(previewLabel);
      var previewBar = el('span', 'dbgoal-bar');
      var previewFill = el('span', 'dbgoal-fill');
      previewBar.appendChild(previewFill);
      var previewPct = el('span', 'dbgoal-pct', '0%');
      previewBar.appendChild(previewPct);
      preview.appendChild(previewBar);
      body.appendChild(preview);

      var chips = el('div', 'dbtrk-goal-quick');
      var base = isFinite(pbValue) ? pbValue : null;
      var factors = event.better === 'higher' ? [1.01, 1.02, 1.04] : [0.99, 0.98, 0.96];
      factors.forEach(function (factor) {
        if (!base) return;
        var value = round3(base * factor);
        var chip = button('dbtrk-goal-chip', formatValue(value, event), function () {
          input.value = formatValue(value, event);
          refresh();
        });
        chips.appendChild(chip);
      });
      if (chips.childNodes.length) body.appendChild(chips);

      function refresh() {
        var target = Number(input.value);
        var p = goalProgress({ target: target }, event, pbValue);
        previewFill.style.width = (isFinite(target) && target > 0 ? p.percent : 0) + '%';
        previewPct.textContent = isFinite(target) && target > 0 ? (p.achieved ? '🎉 100%' : p.percent + '%') : '0%';
        previewBar.classList.toggle('is-done', !!(isFinite(target) && target > 0 && p.achieved));
      }
      input.addEventListener('input', refresh);
      refresh();

      var actions = el('div', 'dbtrk-sheet-actions');
      var save = button('dbtrk-sheet-save', '✅', function () {
        var target = Number(input.value);
        if (!isFinite(target) || target <= 0) {
          showToast('⚠️ 请输入有效目标', '', 2200);
          input.focus();
          return;
        }
        var goal = setGoal(name, event.id, target);
        if (!goal) {
          showToast('⚠️ 目标保存失败', '', 2400);
          return;
        }
        state.goalEventId = event.id;
        state.goalCategory = event.category;
        closeSheet();
        var p = goalProgress(goal, event, pbValue);
        if (p.achieved) {
          goldFlash();
          showToast('🎯 目标达成！', 'is-pb', 3200);
        } else {
          showToast('🎯 ' + event.name + ' 目标 ' + formatValueWithUnit(goal.target, event), 'is-ok', 2600);
          if (win.DuoBangSound && typeof win.DuoBangSound.ding === 'function') {
            try { win.DuoBangSound.ding(); } catch (e) {}
          }
        }
        renderActiveView();
      });
      save.setAttribute('aria-label', '保存目标');
      actions.appendChild(save);
      if (current) {
        actions.appendChild(button('dbtrk-sheet-clear', '🗑️', function () {
          clearGoal(name, event.id);
          closeSheet();
          showToast('🗑️ 已清除目标', '', 2000);
          renderActiveView();
        }));
      }
      body.appendChild(actions);
    });
  }

  function renderGoals(section) {
    var name = state.studentName || '我';
    var categoryKey = state.goalCategory || defaultGoalCategory();
    var events = eventsInCategory(categoryKey);
    var records = getRecords({ athlete: name });

    var hero = el('div', 'dbtrk-goal-hero');
    hero.appendChild(el('span', 'dbtrk-goal-hero-ico', '🎯'));
    hero.appendChild(el('span', 'dbtrk-goal-hero-text', '🏃 🦘 🥎'));
    section.appendChild(hero);

    var chipbar = el('div', 'dbtrk-chipbar dbtrk-chipbar--icons');
    CATEGORIES.forEach(function (category) {
      var active = category.key === categoryKey;
      var chip = button('dbtrk-chip' + (active ? ' is-active' : ''), category.icon + ' ' + category.label, function () {
        state.goalCategory = category.key;
        renderActiveView();
      });
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      chipbar.appendChild(chip);
    });
    section.appendChild(chipbar);

    if (!events.length) {
      section.appendChild(el('div', 'dbtrk-empty', '—'));
      return;
    }

    var grid = el('div', 'dbtrk-goal-grid');
    events.forEach(function (event) {
      var goal = getGoal(name, event.id);
      var pb = bestRecord(records, event.id, name);
      var pbValue = pb ? pb.value : null;
      var progress = goal ? goalProgress(goal, event, pbValue) : null;
      var card = button('dbtrk-goal-card' + (goal ? ' has-goal' : '') + (progress && progress.achieved ? ' is-done' : ''), null, function () {
        state.goalEventId = event.id;
        state.goalCategory = event.category;
        openGoalSheet(event);
      });
      card.setAttribute('aria-label', event.name + (goal ? '，已完成 ' + progress.percent + '%' : '，设目标'));

      var top = el('span', 'dbtrk-goal-top');
      top.appendChild(el('span', 'dbtrk-goal-ico', event.icon));
      var topCopy = el('span', 'dbtrk-goal-copy');
      topCopy.appendChild(el('span', 'dbtrk-goal-name', event.name));
      if (goal) topCopy.appendChild(el('span', 'dbtrk-goal-sub', '🎯 ' + formatValueWithUnit(goal.target, event)));
      top.appendChild(topCopy);
      card.appendChild(top);

      if (goal) {
        card.appendChild(goalBarSpan(progress.percent, progress.achieved));
        var meta = el('span', 'dbtrk-goal-meta');
        meta.appendChild(el('span', null, 'PB ' + (pb ? formatValueWithUnit(pb.value, event) : '—')));
        meta.appendChild(el('span', null, progress.achieved ? '🎉' : '还差 ' + formatValue(progress.remaining, event)));
        card.appendChild(meta);
      } else {
        var emptyBar = el('span', 'dbgoal-bar dbgoal-bar--empty');
        emptyBar.appendChild(el('span', 'dbgoal-empty', '＋'));
        card.appendChild(emptyBar);
        var meta2 = el('span', 'dbtrk-goal-meta');
        meta2.appendChild(el('span', null, 'PB ' + (pb ? formatValueWithUnit(pb.value, event) : '—')));
        card.appendChild(meta2);
      }
      grid.appendChild(card);
    });
    section.appendChild(grid);
    section.appendChild(el('p', 'dbtrk-desk-note dbtrk-desk-note--icons', '🎯 💾'));
  }

  function checkGoalAfterSave(athlete, event, result) {
    if (!result || !result.isPB) return;
    var goal = getGoal(athlete, event.id);
    if (!goal) return;
    var progress = goalProgress(goal, event, result.record.value);
    if (progress.achieved) goldFlash();
  }

  function renderPb(section) {
    var name = state.studentName || '我';
    var pbs = getPBs(name);
    var goals = getGoalsFor(name);
    if (!pbs.length) {
      var empty = el('div', 'dbtrk-empty dbtrk-empty--icon');
      empty.appendChild(el('span', null, '🏆 👆'));
      section.appendChild(empty);
      var actions = el('div', 'dbtrk-sheet-actions');
      actions.appendChild(button('dbtrk-sheet-save', '🎯', function () {
        state.view = 'goals';
        state.role = 'student';
        renderActiveView();
      }));
      section.appendChild(actions);
      return;
    }
    section.appendChild(el('h3', 'dbtrk-icon-title', '🏆 ' + name));
    CATEGORIES.forEach(function (category) {
      var items = [];
      for (var pi = 0; pi < pbs.length; pi++) {
        if (pbs[pi].event.category === category.key) items.push(pbs[pi]);
      }
      if (!items.length) return;
      var group = el('div', 'dbtrk-pb-group');
      group.appendChild(el('h4', null, category.icon + ' ' + category.label));
      items.forEach(function (item) {
        var goal = getGoal(name, item.event.id);
        var progress = goal ? goalProgress(goal, item.event, item.record.value) : null;
        var card = el('div', 'dbtrk-pb-card' + (progress && progress.achieved ? ' is-done' : ''));
        var row = el('div', 'dbtrk-pb-row');
        row.appendChild(el('span', 'dbtrk-pb-ico', item.event.icon));
        row.appendChild(el('span', 'dbtrk-pb-name', item.event.name));
        row.appendChild(el('span', 'dbtrk-pb-value', formatValueWithUnit(item.record.value, item.event)));
        row.appendChild(el('span', 'dbtrk-pb-date', item.record.date));
        var goalBtn = button('dbtrk-pb-goal-btn', '🎯', function () {
          state.goalEventId = item.event.id;
          state.goalCategory = item.event.category;
          openGoalSheet(item.event);
        });
        goalBtn.setAttribute('aria-label', '给 ' + item.event.name + ' 设目标');
        row.appendChild(goalBtn);
        card.appendChild(row);
        if (goal) {
          card.appendChild(goalBarSpan(progress.percent, progress.achieved));
          var meta = el('div', 'dbtrk-goal-meta');
          meta.appendChild(el('span', null, '🎯 ' + formatValueWithUnit(goal.target, item.event)));
          meta.appendChild(el('span', null, progress.achieved ? '🎉' : '还差 ' + formatValue(progress.remaining, item.event)));
          card.appendChild(meta);
        }
        group.appendChild(card);
      });
      section.appendChild(group);
    });
    section.appendChild(el('p', 'dbtrk-desk-note dbtrk-desk-note--icons', goals.length ? '🎯 ' + goals.length : '🎯 👆'));
  }

  /* ---------- 示例数据开关（虚拟，绝不写入 localStorage） ---------- */

  function usingDemo() {
    if (state.demoExplicit === true) return true;
    if (state.demoExplicit === false) return false;
    return getRecords({}).length === 0;
  }

  function displayRecords() {
    return usingDemo() ? DEMO_RECORDS : getRecords({});
  }

  function appendDemoBlock(section) {
    var demo = usingDemo();
    var actions = el('div', 'dbtrk-demo-actions');
    if (demo) {
      actions.appendChild(el('span', 'dbtrk-demo-badge', '🧪'));
    }
    var toggle = button(null, demo ? '🙈' : '🧪', function () {
      state.demoExplicit = demo ? false : true;
      renderActiveView();
    });
    toggle.setAttribute('aria-label', demo ? '隐藏示例数据' : '载入示例数据');
    actions.appendChild(toggle);
    section.appendChild(actions);
    section.appendChild(el('p', 'dbtrk-desk-note dbtrk-desk-note--icons', demo ? '🧪 ⚠️' : '💾 🔒'));
  }

  function isEventBest(records, event, record) {
    var globalBest = bestRecord(records, event.id);
    if (!globalBest) return false;
    return Math.abs(globalBest.value - record.value) < 1e-9;
  }

  /* ---------- 教练 · 全队成绩对比 ---------- */

  function renderCompare(section) {
    var demo = usingDemo();
    var records = demo ? DEMO_RECORDS : getRecords({});
    appendDemoBlock(section);

    var athletes = uniqueAthletes(records);
    var summary = el('div', 'dbtrk-summary');
    summary.appendChild(summaryItem('👥', athletes.length + ''));
    summary.appendChild(summaryItem('🏟', countRecordedEvents(records) + '/' + EVENTS.length));
    summary.appendChild(summaryItem('🗂', records.length + ''));
    section.appendChild(summary);

    if (!athletes.length) {
      section.appendChild(el('div', 'dbtrk-empty dbtrk-empty--icon', '📊 🧪'));
      return;
    }

    var wrap = el('div', 'dbtrk-table-wrap');
    var table = el('table', 'dbtrk-table');
    var thead = doc.createElement('thead');
    var headRow = doc.createElement('tr');
    var athleteHead = doc.createElement('th');
    athleteHead.setAttribute('scope', 'col');
    athleteHead.textContent = '👤';
    headRow.appendChild(athleteHead);
    EVENTS.forEach(function (event) {
      var category = getCategory(event.category);
      var th = doc.createElement('th');
      th.setAttribute('scope', 'col');
      th.textContent = event.name;
      th.appendChild(el('small', null, event.icon + ' ' + (category ? category.label : '') + ' · ' + unitLabel(event.unit)));
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = doc.createElement('tbody');
    athletes.forEach(function (athlete) {
      var row = doc.createElement('tr');
      var nameCell = doc.createElement('td');
      nameCell.textContent = athlete;
      row.appendChild(nameCell);
      EVENTS.forEach(function (event) {
        var cell = doc.createElement('td');
        var best = bestRecord(records, event.id, athlete);
        if (best) {
          cell.textContent = formatValue(best.value, event);
          if (isEventBest(records, event, best)) cell.className = 'dbtrk-best';
        } else {
          cell.textContent = '—';
        }
        row.appendChild(cell);
      });
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    section.appendChild(wrap);
    section.appendChild(el('p', 'dbtrk-desk-note dbtrk-desk-note--icons', '🏅 🏟'));
  }

  /* ---------- 教练 · 成绩筛选 ---------- */

  function renderFilter(section) {
    var toolbar = el('div', 'dbtrk-desk-toolbar');
    var chipbar = el('div', 'dbtrk-chipbar');
    CATEGORIES.forEach(function (category) {
      var isActive = state.coachCategory === category.key;
      var chip = button('dbtrk-chip' + (isActive ? ' is-active' : ''), category.icon + ' ' + category.label, function () {
        if (state.coachCategory === category.key) return;
        state.coachCategory = category.key;
        renderActiveView();
      });
      chip.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      chipbar.appendChild(chip);
    });
    toolbar.appendChild(chipbar);

    var search = el('input', 'dbtrk-input');
    search.type = 'search';
    search.placeholder = '🔍';
    search.value = state.coachSearch;
    search.setAttribute('aria-label', '按学员姓名搜索');
    search.addEventListener('input', function () {
      state.coachSearch = search.value;
      renderFilterList();
    });
    toolbar.appendChild(search);
    section.appendChild(toolbar);

    appendDemoBlock(section);

    var host = el('div', null);
    section.appendChild(host);
    filterListHost = host;
    renderFilterList();
  }

  function renderFilterList() {
    if (!filterListHost) return;
    var host = filterListHost;
    clearNode(host);
    var category = getCategory(state.coachCategory) || CATEGORIES[0];
    var query = String(state.coachSearch || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '').toLowerCase();
    var all = displayRecords();
    var records = [];
    for (var ri = 0; ri < all.length; ri++) {
      var record = all[ri];
      var recordEvent = getEventById(record.eventId);
      if (!recordEvent || recordEvent.category !== category.key) continue;
      if (query && record.athlete.toLowerCase().indexOf(query) < 0) continue;
      records.push(record);
    }

    if (!records.length) {
      host.appendChild(el('div', 'dbtrk-empty dbtrk-empty--icon', query ? '🔍 🫥' : category.icon + ' 🧪'));
      return;
    }

    var table = el('table', 'dbtrk-table');
    var thead = doc.createElement('thead');
    var headRow = doc.createElement('tr');
    ['👤', '🏁', '📅'].forEach(function (label) {
      var th = doc.createElement('th');
      th.setAttribute('scope', 'col');
      th.textContent = label;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = doc.createElement('tbody');
    var categoryEvents = eventsInCategory(category.key);
    categoryEvents.forEach(function (event) {
      var eventRecords = [];
      for (var ei = 0; ei < records.length; ei++) {
        if (records[ei].eventId === event.id) eventRecords.push(records[ei]);
      }
      if (!eventRecords.length && query) return;

      var headingRow = doc.createElement('tr');
      var headingCell = doc.createElement('td');
      headingCell.colSpan = 3;
      headingCell.appendChild(el('span', 'dbtrk-event-name', event.icon + ' ' + event.name));
      headingCell.appendChild(el('span', 'dbtrk-event-meta', '📏 ' + unitLabel(event.unit) +
        (eventRecords.length ? ' · ' + eventRecords.length : '')));
      headingRow.appendChild(headingCell);
      tbody.appendChild(headingRow);

      if (!eventRecords.length) {
        var emptyRow = doc.createElement('tr');
        var emptyCell = doc.createElement('td');
        emptyCell.colSpan = 3;
        emptyCell.appendChild(el('div', 'dbtrk-empty', '—'));
        emptyRow.appendChild(emptyCell);
        tbody.appendChild(emptyRow);
        return;
      }

      eventRecords.sort(function (a, b) {
        return comparePerformance(a.value, b.value, event.better) || cmpName(a.athlete, b.athlete);
      });
      var globalBest = bestRecord(eventRecords, event.id);
      eventRecords.forEach(function (item) {
        var isBest = globalBest && Math.abs(item.value - globalBest.value) < 1e-9;
        var row = doc.createElement('tr');
        var nameCell = doc.createElement('td');
        nameCell.textContent = item.athlete;
        var valueCell = doc.createElement('td');
        valueCell.textContent = formatValueWithUnit(item.value, event);
        if (isBest) valueCell.className = 'dbtrk-best';
        var dateCell = doc.createElement('td');
        dateCell.textContent = item.date;
        row.appendChild(nameCell);
        row.appendChild(valueCell);
        row.appendChild(dateCell);
        tbody.appendChild(row);
      });
    });
    table.appendChild(tbody);
    host.appendChild(table);
  }

  /* ============================================================
     🐣 Duolingo 式闯关训练系统
     ------------------------------------------------------------
     · 教练发布关卡链        → localStorage duobang_daily_quests
     · 学员按路径逐关打卡    → localStorage duobang_quest_progress
     · 连胜火焰 / 虚拟排行榜  → localStorage duobang_streak_v1
     · 全部通关 → 连胜 +1 → 全屏撒花
     ============================================================ */

  var QUEST_KEY = 'duobang_daily_quests';
  var QUEST_PROGRESS_KEY = 'duobang_quest_progress';
  var STREAK_KEY = 'duobang_streak_v1';

  /* 首页项目分组：fitness = 体能，sprint = 100 米专项；同时允许任意安全分组 id（如 p_200m）。
     旧数据没有 track 字段时按项目推断（100 米 → sprint，其余 → fitness）。 */
  var QUEST_TRACKS = ['fitness', 'sprint'];
  var QUEST_TRACK_DEFAULT = 'fitness';
  var QUEST_TRACK_BY_PROJECT = { event_100m: 'sprint' };
  var QUEST_TRACK_RE = /^[a-z0-9_]{2,32}$/i;

  function questTrackId(value) {
    if (value === null || value === undefined) return '';
    var raw = String(value).replace(/^\s+|\s+$/g, '');
    if (!raw) return '';
    return QUEST_TRACK_RE.test(raw) ? raw : '';
  }

  function questTrackOf(rawTrack, projectId) {
    var explicit = questTrackId(rawTrack);
    if (explicit) return explicit;
    return QUEST_TRACK_BY_PROJECT[projectId] || QUEST_TRACK_DEFAULT;
  }

  /* 任务难度 → 完成奖励金币（简单 10 / 中等 20 / 困难 30） */
  var QUEST_DIFFICULTIES = ['easy', 'medium', 'hard'];
  var QUEST_REWARD_BY_DIFFICULTY = { easy: 10, medium: 20, hard: 30 };

  function questDifficultyId(value) {
    var raw = value == null ? '' : String(value).replace(/^\s+|\s+$/g, '').toLowerCase();
    return QUEST_DIFFICULTIES.indexOf(raw) >= 0 ? raw : '';
  }

  function questRewardForDifficulty(difficulty) {
    var id = questDifficultyId(difficulty) || 'easy';
    return QUEST_REWARD_BY_DIFFICULTY[id] || 10;
  }

  /* 兼容旧数据：没有 reward（或非法）时沿用旧版 +10 行为 */
  function questRewardOf(quest) {
    if (!quest || typeof quest !== 'object') return 10;
    var reward = Number(quest.reward);
    if (isFinite(reward) && reward >= 0) return Math.floor(reward);
    return 10;
  }

  /* ---------- 🌐 文案本地化（zh / en / ms，缺 I18n 时回退中文） ---------- */
  var QTXT = {
    zh: {
      'common.close': '关闭',
      'unit.seconds': '秒',
      'unit.meters': '米',
      'unit.kg': 'kg',
      'unit.reps': '次',
      'unit.sets': '组',
      'project.custom': '自定义',
      'brief.custom': '自定义训练任务',
      'difficulty.easy': '简单',
      'difficulty.medium': '中等',
      'difficulty.hard': '困难',
      'q.part': '第 {index}/{total} 关',
      'q.difficulty': '难度',
      'q.reward': '完成奖励 +{n} 金币',
      'q.bonusTitle': '全部通关奖励',
      'q.sheetNote': '通关后路径图自动前进 · 全部通关点燃连胜火焰 🔥',
      'q.todayDone': '今天已完成',
      'q.todayPending': '今日待完成',
      'q.doneBadge': '✅ 打卡成功',
      'q.unlockHint': '完成后自动解锁下一关',
      'q.briefLabel': '任务说明',
      'q.assignedBy': '🎓 {coach} 布置',
      'q.coachRole': '教练',
      'q.doneTitle': '这一关今天已经通过',
      'q.doneNext': '明天再来继续连胜',
      'q.locked': '🔒 请先完成前一个关卡',
      'q.resultLabel': '今天的成绩',
      'q.saveScore': '✅ 保存成绩 · 通关',
      'q.needScore': '先填一个大于 0 的成绩 ✍️',
      'q.videoMeta': '抖音式教学流 · {count} 条短片',
      'q.videoEnter': '🎬 进入视频教学',
      'q.videoDone': '我已经学过了 · 直接打卡',
      'q.summaryCheck': '✅ 打卡',
      'q.summaryVideo': '🎬 视频学习完成',
      'q.summaryArcade': '🎮 街机训练完成',
      'q.arcadeMeta': '100 米街机 · 成绩自动同步',
      'q.arcadeEnter': '🎮 进入 100 米挑战',
      'q.arcadeDone': '我在别处跑完了 · 手动打卡',
      'q.arcadeNotReady': '🎮 街机还没加载好 · 先手动打卡',
      'q.arcadeFailed': '🎮 街机启动失败 · 先手动打卡',
      'q.toastTrackClear': '✅ {done}/{total} 关已通关 · 另一组继续冲',
      'q.toastTrackProgress': '✅ 完成 {done}/{total} 关 · 继续冲',
      'q.toastAllClear': '🎉 今日全部通关 · 连胜 {days} 天',
      'q.toastAllDone': '🎉 今日已全部通关 · 连胜保持中',
      'q.celebrateTitle': '今日全部通关',
      'q.celebrateSub': '🔥 连胜 {days} 天 · 明天继续',
      'q.mascotCheer': '🎉 干得漂亮！',
      'q.mascotIdle': '就等你啦！',
      'q.studentDefault': '学员',
      'q.meName': '你',
      'q.todayProgress': '今日 {done}/{total} 关',
      'q.noQuestToday': '今天还没关卡',
      'q.days': '天',
      'q.streakPrefix': '连续训练 ',
      'q.streakDaysSuffix': ' 天',
      'q.stageAria': '查看阶段目标',
      'q.stageLabel': '第 {stage} 阶段 · 第 {part} 部分',
      'q.stageSheetSub': '阶段目标 · 今日进度 · 今日排名',
      'q.goalProgress': '今日进度',
      'q.goalTotal': '累计通关',
      'q.goalStreak': '连胜火焰',
      'q.goalNext': '距离下一阶段',
      'q.goalCoins': '今日积分',
      'q.goalNoQuests': '还没有关卡',
      'q.goalDoneCount': '{done} / {total} 关',
      'q.goalTotalCount': '{n} 关',
      'q.goalStreakValue': '{count} 天 · 最佳 {best} 天',
      'q.goalLeft': '{n} 关',
      'q.todayQuests': '今日关卡',
      'q.coachNoQuests': '教练还没布置关卡',
      'q.navAria': '学员快捷导航',
      'q.navHome': '主页',
      'q.navScores': '成绩本',
      'q.navGear': '装备库',
      'q.scoresLater': '成绩本稍后打开',
      'q.gearLater': '装备库稍后打开',
      'q.typeVideo': '视频学习',
      'q.typeStrength': '力量打卡',
      'q.typeArcade': '街机冲刺',
      'q.typeEntry': '录入成绩',
      'q.stopAria': '第 {index} 关 {title} · {status}',
      'q.stopLabel': '{icon} {type} · {status}',
      'q.noQuestTitle': '今天的关卡还没发布',
      'q.noQuestCoach': '教练在「📣 教练布置」里发布关卡后，路径会立刻亮起',
      'q.demoButton': '先用 3 关示例数据体验',
      'q.demoToast': '已生成 3 关示例关卡 · 可让教练随时撤回',
      'q.finishTitle': '今日全部通关',
      'q.finishSub': '🔥 连胜 {days} 天 · 明天继续',
      'q.legacyKicker': 'STREAK · 连胜火焰',
      'q.rankTitle': '🏆 今日排名',
      'q.rankMe': '你 · 第 {rank} 名',
      'q.rankMeNone': '你 · — 名',
      'q.streakEmpty': '教练还没布置关卡 · 先发一条关卡链吧 👀',
      'q.streakAllDone': '今天全部通关 · 连胜 +1 · 明天继续 🎉',
      'q.streakStart': '完成全部 {total} 关，点燃今天的火焰 🔥',
      'q.streakBroken': '⚠️ 已经断了一天 · 今天通关才能保住 {count} 天连胜',
      'q.streakKeep': '再完成 {left} 关，守住 {count} 天连胜 🔒',
      'q.allClear': '全清',
      'q.boardNoQuests': '发布第一关后，虚拟对手会自动上线陪练',
      'q.boardSample': '示例排行榜 · 每天 00:00 刷新',
      'q.boardFirst': '🏅 今天你排第 1 · 虚拟对手正在后面追',
      'q.boardChase': '再完成 {need} 关就能反超 {name}（第 {rank} 名）',
      'q.rivalFallback': '对手',
      'q.mapKicker': 'TODAY PATH · 今日路径',
      'q.mapTitle': '🗺️ 闯关地图',
      'q.mapCount': '{done}/{total} 关',
      'q.mapCountZero': '0 关',
      'q.mapEmptyCoach': '教练在「布置今日训练」发布关卡后，这里会立刻亮起',
      'q.stopIndex': '第 {index} 关',
      'q.inProgress': '进行中',
      'q.statusDone': '已完成',
      'q.statusCurrent': '当前关卡',
      'q.statusLocked': '未解锁',
      'q.quickLabel': '成绩与目标都在这里',
      'q.quickEntry': '📝 录入成绩',
      'q.quickGym': '🏋️ 健身房',
      'q.quickPb': '🏆 我的 PB',
      'q.quickGoals': '🎯 目标设定',
      'q.coachAria': '布置今日训练',
      'q.coachTitle': '布置今日训练',
      'q.coachDesc': '发布关卡链 · 学员按路径图逐关打卡 · 全部通关点燃连胜',
      'q.coachBadge': '{n} 关已发布',
      'q.coachBadgeEmpty': '还没发布',
      'q.pubNew': '新增一条关卡',
      'q.pubNewSub': '一次发布一关 · 连成学员今天的闯关路径',
      'q.pubCount': '{n} 关',
      'q.pubName': '① 任务名称',
      'q.pubNamePlaceholder': '例如：核心力量 / 起跑反应',
      'q.pubProject': '② 关联项目',
      'q.pubPublish': '🚀 发布关卡',
      'q.pubNeedName': '先写一个任务名称 ✍️',
      'q.pubDone': '🚀 已发布「{title}」· 学员路径图已更新',
      'q.pubUndo': '↩️ 撤回最后一关',
      'q.pubUndone': '已撤回「{title}」',
      'q.pubPreview': '学员将看到的关卡链',
      'q.pubEmpty': '还没有关卡 · 发布第一个，学员路径图立刻亮起',
      'q.pubList': '已发布关卡（{n}）',
      'q.pubDelete': '删除',
      'q.pubDeleted': '已删除「{title}」',
      'q.pubNote': '🧪 关卡存在本机 duobang_daily_quests · 学员端同设备即时同步',
      'q.hubCoachTitle': '📋 今日关卡链 · {value}',
      'q.hubCoachEmpty': '先在「布置今日训练」里发布第一关，学员的路径图会立刻亮起。',
      'q.hubCoachQuick': '🧭 教练快捷入口',
      'q.hubCompare': '📊 全队成绩看板',
      'q.hubGoals': '🎯 目标追踪',
      'q.hubGym': '🏋️ 健身房记录',
      'q.hubTip': '关卡存在本机 duobang_daily_quests · 学员端同设备即时同步',
      'q.reelsAria': '视频学习',
      'q.reelsTitle': '🎬 教学短片 · {title}',
      'q.reelsTrainTips': '训练要点',
      'q.reelsCloseAria': '关闭视频教学',
      'q.reelsHint': '上下滑动切换 · 共 {count} 条',
      'q.reelsFinish': '✓ 学完了 · 完成本关',
      'q.reelsWatched': '已看完教学短片',
      'q.reelsScrollTitle': '🎬 {tag} · {title}'
    },
    en: {
      'common.close': 'Close',
      'unit.seconds': 's',
      'unit.meters': 'm',
      'unit.kg': 'kg',
      'unit.reps': 'reps',
      'unit.sets': 'sets',
      'project.custom': 'Custom',
      'brief.custom': 'Custom training task',
      'difficulty.easy': 'Easy',
      'difficulty.medium': 'Medium',
      'difficulty.hard': 'Hard',
      'q.part': 'Level {index}/{total}',
      'q.difficulty': 'Difficulty',
      'q.reward': 'Reward +{n} coins',
      'q.bonusTitle': 'All clear bonus',
      'q.sheetNote': 'Clearing a level advances the trail · clear them all to light the streak flame 🔥',
      'q.todayDone': 'Done today',
      'q.todayPending': 'To do today',
      'q.doneBadge': '✅ Checked in',
      'q.unlockHint': 'Clear this level to unlock the next',
      'q.briefLabel': 'Mission brief',
      'q.assignedBy': '🎓 Assigned by {coach}',
      'q.coachRole': 'Coach',
      'q.doneTitle': 'Level cleared today',
      'q.doneNext': 'Come back tomorrow to keep the streak',
      'q.locked': '🔒 Clear the previous level first',
      'q.resultLabel': "Today's result",
      'q.saveScore': '✅ Save result · Clear level',
      'q.needScore': 'Enter a result greater than 0 ✍️',
      'q.videoMeta': 'Reels-style lessons · {count} clips',
      'q.videoEnter': '🎬 Start video lesson',
      'q.videoDone': 'I have learned it · Check in',
      'q.summaryCheck': '✅ Checked in',
      'q.summaryVideo': '🎬 Video lesson completed',
      'q.summaryArcade': '🎮 Arcade training completed',
      'q.arcadeMeta': '100m arcade · Results sync automatically',
      'q.arcadeEnter': '🎮 Enter 100m challenge',
      'q.arcadeDone': 'I ran elsewhere · Check in manually',
      'q.arcadeNotReady': '🎮 Arcade is not ready · Check in manually first',
      'q.arcadeFailed': '🎮 Arcade failed to start · Check in manually first',
      'q.toastTrackClear': '✅ {done}/{total} levels cleared · Keep pushing the other group',
      'q.toastTrackProgress': '✅ {done}/{total} levels done · Keep going',
      'q.toastAllClear': '🎉 All cleared today · {days}-day streak',
      'q.toastAllDone': '🎉 Already cleared today · Streak kept',
      'q.celebrateTitle': 'All cleared today',
      'q.celebrateSub': '🔥 {days}-day streak · Back tomorrow',
      'q.mascotCheer': '🎉 Great job!',
      'q.mascotIdle': 'Waiting for you!',
      'q.studentDefault': 'Student',
      'q.meName': 'You',
      'q.todayProgress': 'Today {done}/{total}',
      'q.noQuestToday': 'No levels yet today',
      'q.days': 'd',
      'q.streakPrefix': 'Training streak ',
      'q.streakDaysSuffix': ' days',
      'q.stageAria': 'View stage goals',
      'q.stageLabel': 'Stage {stage} · Part {part}',
      'q.stageSheetSub': "Stage goals · Today's progress · Today's ranking",
      'q.goalProgress': "Today's progress",
      'q.goalTotal': 'Total cleared',
      'q.goalStreak': 'Streak flame',
      'q.goalNext': 'To next stage',
      'q.goalCoins': "Today's coins",
      'q.goalNoQuests': 'No levels yet',
      'q.goalDoneCount': '{done} / {total} levels',
      'q.goalTotalCount': '{n} levels',
      'q.goalStreakValue': '{count} days · Best {best} days',
      'q.goalLeft': '{n} levels',
      'q.todayQuests': "Today's levels",
      'q.coachNoQuests': 'The coach has not posted any level yet',
      'q.navAria': 'Student quick navigation',
      'q.navHome': 'Home',
      'q.navScores': 'Scorebook',
      'q.navGear': 'Gear',
      'q.scoresLater': 'Scorebook will open soon',
      'q.gearLater': 'Gear will open soon',
      'q.typeVideo': 'Video lesson',
      'q.typeStrength': 'Strength check-in',
      'q.typeArcade': 'Arcade sprint',
      'q.typeEntry': 'Log result',
      'q.stopAria': 'Level {index} {title} · {status}',
      'q.stopLabel': '{icon} {type} · {status}',
      'q.noQuestTitle': "Today's levels are not published yet",
      'q.noQuestCoach': 'Once the coach publishes levels in "📣 Coach Setup", the trail lights up right away',
      'q.demoButton': 'Try 3 sample levels first',
      'q.demoToast': '3 sample levels created · the coach can remove them anytime',
      'q.finishTitle': 'All cleared today',
      'q.finishSub': '🔥 {days}-day streak · Back tomorrow',
      'q.legacyKicker': 'STREAK · FLAME',
      'q.rankTitle': "🏆 Today's ranking",
      'q.rankMe': 'You · #{rank}',
      'q.rankMeNone': 'You · —',
      'q.streakEmpty': 'No levels from the coach yet · Publish a chain first 👀',
      'q.streakAllDone': 'All cleared today · Streak +1 · Back tomorrow 🎉',
      'q.streakStart': "Clear all {total} levels to light today's flame 🔥",
      'q.streakBroken': '⚠️ Missed a day · Clear today to keep the {count}-day streak',
      'q.streakKeep': 'Clear {left} more to protect the {count}-day streak 🔒',
      'q.allClear': 'All clear',
      'q.boardNoQuests': 'Virtual rivals join automatically after the first level is published',
      'q.boardSample': 'Sample leaderboard · refreshes daily at 00:00',
      'q.boardFirst': '🏅 You are #1 today · virtual rivals are chasing',
      'q.boardChase': 'Clear {need} more to overtake {name} (#{rank})',
      'q.rivalFallback': 'Rival',
      'q.mapKicker': 'TODAY PATH · DAILY MAP',
      'q.mapTitle': '🗺️ Quest map',
      'q.mapCount': '{done}/{total} levels',
      'q.mapCountZero': '0 levels',
      'q.mapEmptyCoach': 'Once the coach publishes levels in "Set today\'s training", they light up here right away',
      'q.stopIndex': 'Level {index}',
      'q.inProgress': 'In progress',
      'q.statusDone': 'Done',
      'q.statusCurrent': 'Current level',
      'q.statusLocked': 'Locked',
      'q.quickLabel': 'Scores and goals are all here',
      'q.quickEntry': '📝 Log result',
      'q.quickGym': '🏋️ Gym',
      'q.quickPb': '🏆 My PBs',
      'q.quickGoals': '🎯 Goals',
      'q.coachAria': "Set today's training",
      'q.coachTitle': "Set today's training",
      'q.coachDesc': 'Publish a level chain · students check in level by level · all clear lights the streak',
      'q.coachBadge': '{n} levels published',
      'q.coachBadgeEmpty': 'Not published yet',
      'q.pubNew': 'Add a level',
      'q.pubNewSub': "Publish one level at a time · build the student's trail for today",
      'q.pubCount': '{n} levels',
      'q.pubName': '① Level name',
      'q.pubNamePlaceholder': 'e.g. Core strength / Sprint start',
      'q.pubProject': '② Linked project',
      'q.pubPublish': '🚀 Publish level',
      'q.pubNeedName': 'Write a level name first ✍️',
      'q.pubDone': '🚀 Published "{title}" · Student trail updated',
      'q.pubUndo': '↩️ Undo last level',
      'q.pubUndone': 'Removed "{title}"',
      'q.pubPreview': 'Trail the student will see',
      'q.pubEmpty': 'No levels yet · Publish the first one and the student trail lights up',
      'q.pubList': 'Published levels ({n})',
      'q.pubDelete': 'Delete',
      'q.pubDeleted': 'Deleted "{title}"',
      'q.pubNote': '🧪 Levels are stored locally in duobang_daily_quests · synced instantly on the same device',
      'q.hubCoachTitle': "📋 Today's level chain · {value}",
      'q.hubCoachEmpty': 'Publish the first level in "Set today\'s training" and the student trail lights up right away.',
      'q.hubCoachQuick': '🧭 Coach shortcuts',
      'q.hubCompare': '📊 Team scoreboard',
      'q.hubGoals': '🎯 Goal tracking',
      'q.hubGym': '🏋️ Gym log',
      'q.hubTip': 'Levels are stored locally in duobang_daily_quests · synced instantly on the same device',
      'q.reelsAria': 'Video lesson',
      'q.reelsTitle': '🎬 Lesson clips · {title}',
      'q.reelsTrainTips': 'Training tips',
      'q.reelsCloseAria': 'Close video lesson',
      'q.reelsHint': 'Swipe up/down to switch · {count} clips',
      'q.reelsFinish': '✓ Learned · Clear this level',
      'q.reelsWatched': 'Lesson clips finished',
      'q.reelsScrollTitle': '🎬 {tag} · {title}',
      'rival.rival_a': 'Virtual Rival A',
      'rival.rival_b': 'Xiao Lin',
      'rival.rival_c': 'A Zhe',
      'rival.rival_d': 'Captain Chen',
      'reel.0.tag': 'Sprint start · first 15m',
      'reel.0.title': 'Stay low, keep your head down',
      'reel.0.l0': 'Keep a low center of gravity for the first 3 steps after pushing off the blocks',
      'reel.0.l1': 'Grip the ground with the ball of your foot, toes pointing forward',
      'reel.0.l2': 'Start rising gradually around step 5',
      'reel.0.tip': 'Sample lesson card · text tips only, no real video',
      'reel.1.tag': 'Strength · Squat 3×5',
      'reel.1.title': 'Knees track over toes',
      'reel.1.l0': 'Squat down until thighs are parallel to the floor',
      'reel.1.l1': 'Brace your core and keep your back neutral',
      'reel.1.l2': 'Exhale on the way up, do not hold your breath',
      'reel.1.tip': 'Sample lesson card · text tips only, no real video',
      'reel.2.tag': 'Recovery · 10 minutes',
      'reel.2.title': 'Stretching matters more than extra reps',
      'reel.2.l0': 'Dynamic stretch 6 sets, 20 seconds each',
      'reel.2.l1': 'Foam roll calves and posterior chain',
      'reel.2.l2': 'Legs up for 10 minutes before bed to aid recovery',
      'reel.2.tip': 'Sample lesson card · text tips only, no real video'
    },
    ms: {
      'common.close': 'Tutup',
      'unit.seconds': 'saat',
      'unit.meters': 'm',
      'unit.kg': 'kg',
      'unit.reps': 'reps',
      'unit.sets': 'set',
      'project.custom': 'Tersuai',
      'brief.custom': 'Tugasan latihan tersuai',
      'difficulty.easy': 'Mudah',
      'difficulty.medium': 'Sederhana',
      'difficulty.hard': 'Susah',
      'q.part': 'Aras {index}/{total}',
      'q.difficulty': 'Kesukaran',
      'q.reward': 'Ganjaran +{n} syiling',
      'q.bonusTitle': 'Ganjaran semua lulus',
      'q.sheetNote': 'Selepas lulus, laluan bergerak ke hadapan · lulus semua untuk menyalakan api rentetan 🔥',
      'q.todayDone': 'Selesai hari ini',
      'q.todayPending': 'Belum selesai hari ini',
      'q.doneBadge': '✅ Daftar masuk berjaya',
      'q.unlockHint': 'Selesaikan untuk membuka aras seterusnya secara automatik',
      'q.briefLabel': 'Penerangan tugasan',
      'q.assignedBy': '🎓 Ditugaskan oleh {coach}',
      'q.coachRole': 'Jurulatih',
      'q.doneTitle': 'Aras ini sudah lulus hari ini',
      'q.doneNext': 'Datang semula esok untuk meneruskan rentetan',
      'q.locked': '🔒 Sila selesaikan aras sebelumnya dahulu',
      'q.resultLabel': 'Keputusan hari ini',
      'q.saveScore': '✅ Simpan keputusan · Lulus aras',
      'q.needScore': 'Isi keputusan lebih daripada 0 ✍️',
      'q.videoMeta': 'Aliran pengajaran gaya Douyin · {count} klip pendek',
      'q.videoEnter': '🎬 Masuk pengajaran video',
      'q.videoDone': 'Saya sudah belajar · Terus daftar masuk',
      'q.summaryCheck': '✅ Daftar masuk',
      'q.summaryVideo': '🎬 Pengajaran video selesai',
      'q.summaryArcade': '🎮 Latihan arked selesai',
      'q.arcadeMeta': 'Arked 100m · Keputusan disegerakkan automatik',
      'q.arcadeEnter': '🎮 Masuk cabaran 100m',
      'q.arcadeDone': 'Saya habis berlari di tempat lain · Daftar masuk manual',
      'q.arcadeNotReady': '🎮 Arked belum siap · Daftar masuk manual dahulu',
      'q.arcadeFailed': '🎮 Arked gagal dimulakan · Daftar masuk manual dahulu',
      'q.toastTrackClear': '✅ {done}/{total} aras lulus · Teruskan kumpulan lagi satu',
      'q.toastTrackProgress': '✅ Selesai {done}/{total} aras · Teruskan',
      'q.toastAllClear': '🎉 Semua lulus hari ini · Rentetan {days} hari',
      'q.toastAllDone': '🎉 Semua sudah lulus hari ini · Rentetan dikekalkan',
      'q.celebrateTitle': 'Semua lulus hari ini',
      'q.celebrateSub': '🔥 Rentetan {days} hari · Sambung esok',
      'q.mascotCheer': '🎉 Bagus sekali!',
      'q.mascotIdle': 'Menunggu awak!',
      'q.studentDefault': 'Pelajar',
      'q.meName': 'Anda',
      'q.todayProgress': 'Hari ini {done}/{total}',
      'q.noQuestToday': 'Belum ada aras hari ini',
      'q.days': 'h',
      'q.streakPrefix': 'Rentetan latihan ',
      'q.streakDaysSuffix': ' hari',
      'q.stageAria': 'Lihat sasaran peringkat',
      'q.stageLabel': 'Peringkat {stage} · Bahagian {part}',
      'q.stageSheetSub': 'Sasaran peringkat · Kemajuan hari ini · Kedudukan hari ini',
      'q.goalProgress': 'Kemajuan hari ini',
      'q.goalTotal': 'Jumlah lulus',
      'q.goalStreak': 'Api rentetan',
      'q.goalNext': 'Ke peringkat seterusnya',
      'q.goalCoins': 'Syiling hari ini',
      'q.goalNoQuests': 'Belum ada aras',
      'q.goalDoneCount': '{done} / {total} aras',
      'q.goalTotalCount': '{n} aras',
      'q.goalStreakValue': '{count} hari · Terbaik {best} hari',
      'q.goalLeft': '{n} aras',
      'q.todayQuests': 'Aras hari ini',
      'q.coachNoQuests': 'Jurulatih belum menetapkan aras',
      'q.navAria': 'Navigasi pantas pelajar',
      'q.navHome': 'Utama',
      'q.navScores': 'Buku skor',
      'q.navGear': 'Gear',
      'q.scoresLater': 'Buku skor akan dibuka kemudian',
      'q.gearLater': 'Gear akan dibuka kemudian',
      'q.typeVideo': 'Pembelajaran video',
      'q.typeStrength': 'Daftar masuk kekuatan',
      'q.typeArcade': 'Pecut arked',
      'q.typeEntry': 'Rekod keputusan',
      'q.stopAria': 'Aras {index} {title} · {status}',
      'q.stopLabel': '{icon} {type} · {status}',
      'q.noQuestTitle': 'Aras hari ini belum diterbitkan',
      'q.noQuestCoach': 'Selepas jurulatih menerbitkan aras dalam "📣 Tetapan Jurulatih", laluan akan menyala serta-merta',
      'q.demoButton': 'Cuba 3 aras contoh dahulu',
      'q.demoToast': '3 aras contoh dijana · Jurulatih boleh tarik balik bila-bila masa',
      'q.finishTitle': 'Semua lulus hari ini',
      'q.finishSub': '🔥 Rentetan {days} hari · Sambung esok',
      'q.legacyKicker': 'STREAK · API RENTETAN',
      'q.rankTitle': '🏆 Kedudukan hari ini',
      'q.rankMe': 'Anda · Ke-{rank}',
      'q.rankMeNone': 'Anda · —',
      'q.streakEmpty': 'Jurulatih belum tetapkan aras · Terbitkan rantaian aras dahulu 👀',
      'q.streakAllDone': 'Semua lulus hari ini · Rentetan +1 · Sambung esok 🎉',
      'q.streakStart': 'Selesaikan semua {total} aras, nyalakan api hari ini 🔥',
      'q.streakBroken': '⚠️ Sudah terputus sehari · Lulus hari ini untuk mengekalkan rentetan {count} hari',
      'q.streakKeep': 'Selesaikan {left} aras lagi, pertahankan rentetan {count} hari 🔒',
      'q.allClear': 'Semua siap',
      'q.boardNoQuests': 'Selepas aras pertama diterbitkan, lawan maya akan menyertai secara automatik',
      'q.boardSample': 'Papan pendahulu contoh · Dikemas kini setiap hari 00:00',
      'q.boardFirst': '🏅 Hari ini anda ke-1 · Lawan maya sedang mengejar',
      'q.boardChase': 'Selesaikan {need} aras lagi untuk memintas {name} (Ke-{rank})',
      'q.rivalFallback': 'Lawan',
      'q.mapKicker': 'TODAY PATH · LALUAN HARI INI',
      'q.mapTitle': '🗺️ Peta aras',
      'q.mapCount': '{done}/{total} aras',
      'q.mapCountZero': '0 aras',
      'q.mapEmptyCoach': 'Selepas jurulatih menerbitkan aras dalam "Tetapkan latihan hari ini", ia akan menyala di sini serta-merta',
      'q.stopIndex': 'Aras {index}',
      'q.inProgress': 'Sedang berjalan',
      'q.statusDone': 'Selesai',
      'q.statusCurrent': 'Aras semasa',
      'q.statusLocked': 'Belum dibuka',
      'q.quickLabel': 'Skor dan sasaran semuanya di sini',
      'q.quickEntry': '📝 Rekod keputusan',
      'q.quickGym': '🏋️ Gim',
      'q.quickPb': '🏆 PB saya',
      'q.quickGoals': '🎯 Sasaran',
      'q.coachAria': 'Tetapkan latihan hari ini',
      'q.coachTitle': 'Tetapkan latihan hari ini',
      'q.coachDesc': 'Terbitkan rantaian aras · Pelajar daftar masuk aras demi aras · Semua lulus menyalakan rentetan',
      'q.coachBadge': '{n} aras diterbitkan',
      'q.coachBadgeEmpty': 'Belum diterbitkan',
      'q.pubNew': 'Tambah satu aras',
      'q.pubNewSub': 'Terbitkan satu aras sekali · Bina laluan pelajar hari ini',
      'q.pubCount': '{n} aras',
      'q.pubName': '① Nama tugasan',
      'q.pubNamePlaceholder': 'Contoh: Kekuatan teras / Mula pecut',
      'q.pubProject': '② Projek berkaitan',
      'q.pubPublish': '🚀 Terbitkan aras',
      'q.pubNeedName': 'Tulis nama tugasan dahulu ✍️',
      'q.pubDone': '🚀 Diterbitkan "{title}" · Laluan pelajar dikemas kini',
      'q.pubUndo': '↩️ Tarik balik aras terakhir',
      'q.pubUndone': 'Ditarik balik "{title}"',
      'q.pubPreview': 'Rantaian aras yang akan dilihat pelajar',
      'q.pubEmpty': 'Belum ada aras · Terbitkan yang pertama, laluan pelajar menyala serta-merta',
      'q.pubList': 'Aras diterbitkan ({n})',
      'q.pubDelete': 'Padam',
      'q.pubDeleted': 'Dipadam "{title}"',
      'q.pubNote': '🧪 Aras disimpan pada peranti ini duobang_daily_quests · Disegerakkan serta-merta pada peranti yang sama',
      'q.hubCoachTitle': '📋 Rantaian aras hari ini · {value}',
      'q.hubCoachEmpty': 'Terbitkan aras pertama dalam "Tetapkan latihan hari ini", laluan pelajar akan menyala serta-merta.',
      'q.hubCoachQuick': '🧭 Pintasan jurulatih',
      'q.hubCompare': '📊 Papan skor pasukan',
      'q.hubGoals': '🎯 Pemantauan sasaran',
      'q.hubGym': '🏋️ Rekod gim',
      'q.hubTip': 'Aras disimpan pada peranti ini duobang_daily_quests · Disegerakkan serta-merta pada peranti yang sama',
      'q.reelsAria': 'Pembelajaran video',
      'q.reelsTitle': '🎬 Klip pengajaran · {title}',
      'q.reelsTrainTips': 'Inti latihan',
      'q.reelsCloseAria': 'Tutup pengajaran video',
      'q.reelsHint': 'Leret atas/bawah untuk tukar · {count} klip',
      'q.reelsFinish': '✓ Sudah belajar · Selesaikan aras ini',
      'q.reelsWatched': 'Sudah menonton klip pengajaran',
      'q.reelsScrollTitle': '🎬 {tag} · {title}',
      'rival.rival_a': 'Pesaing Maya A',
      'rival.rival_b': 'Xiao Lin',
      'rival.rival_c': 'A Zhe',
      'rival.rival_d': 'Kapten Chen',
      'reel.0.tag': 'Mula pecut · 15m pertama',
      'reel.0.title': 'Rendahkan pusat graviti, jangan angkat kepala dulu',
      'reel.0.l0': 'Kekalkan pusat graviti rendah untuk 3 langkah pertama selepas tolakan blok',
      'reel.0.l1': 'Cengkam tanah dengan bebola kaki, hujung kaki menghadap depan',
      'reel.0.l2': 'Mula tegakkan badan secara beransur pada langkah ke-5',
      'reel.0.tip': 'Kad pengajaran contoh · Teks sahaja, tiada video sebenar',
      'reel.1.tag': 'Kekuatan · Squat 3×5',
      'reel.1.title': 'Lutut searah dengan hujung kaki',
      'reel.1.l0': 'Turun hingga peha selari dengan lantai',
      'reel.1.l1': 'Kencangkan teras, belakang kekal neutral',
      'reel.1.l2': 'Hembus nafas semasa bangun, jangan tahan nafas',
      'reel.1.tip': 'Kad pengajaran contoh · Teks sahaja, tiada video sebenar',
      'reel.2.tag': 'Pemulihan · 10 minit',
      'reel.2.title': 'Regangan lebih penting daripada latihan tambahan',
      'reel.2.l0': 'Regangan dinamik 6 set, 20 saat setiap satu',
      'reel.2.l1': 'Gulung buih pada betis dan rantaian belakang',
      'reel.2.l2': 'Angkat kaki 10 minit sebelum tidur untuk bantu pemulihan',
      'reel.2.tip': 'Kad pengajaran contoh · Teks sahaja, tiada video sebenar'
    }
  };

  function trLib() {
    try {
      return win && win.DuoBangI18n ? win.DuoBangI18n : null;
    } catch (error) {
      return null;
    }
  }

  function trLang() {
    var lib = trLib();
    if (lib && typeof lib.lang === 'function') {
      try {
        var code = lib.lang();
        if (code === 'zh' || code === 'en' || code === 'ms') return code;
      } catch (error) {
        /* 回退本地语言表 */
      }
    }
    try {
      var raw = win && win.localStorage ? win.localStorage.getItem('duobang_lang') : '';
      if (raw === 'en' || raw === 'ms' || raw === 'zh') return raw;
    } catch (error2) {
      /* 回退默认中文 */
    }
    return 'zh';
  }

  function trText(key, vars) {
    var lib = trLib();
    if (lib && typeof lib.tr === 'function') {
      try {
        return lib.tr(QTXT, key, vars);
      } catch (error) {
        /* 回退本地语言表 */
      }
    }
    var dict = QTXT[trLang()] || QTXT.zh;
    var text = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : (QTXT.zh[key] || key);
    if (vars && typeof text === 'string') {
      text = text.replace(/\{(\w+)\}/g, function (match, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match;
      });
    }
    return text;
  }

  /* 数据里默认教练名是中文「教练」；显示时按当前语言映射，自定义教练名保持原样 */
  function trRoleName(name) {
    var raw = String(name == null ? '' : name).trim();
    if (raw === '教练') return trText('q.coachRole');
    return raw;
  }

  function trProjectLabel(project) {
    var id = project ? project.id : '';
    var lib = trLib();
    if (lib && typeof lib.projectLabel === 'function') {
      try {
        var value = lib.projectLabel(id);
        if (value && value !== id) return value;
      } catch (error) {
        /* 回退项目自带标签 */
      }
    }
    if (id === 'custom') return trText('project.custom');
    return project && project.label ? project.label : id;
  }

  function trProjectBrief(project) {
    var id = project ? project.id : '';
    var lib = trLib();
    if (lib && typeof lib.projectBrief === 'function') {
      try {
        var value = lib.projectBrief(id);
        if (value) return value;
      } catch (error) {
        /* 回退项目自带说明 */
      }
    }
    if (id === 'custom') return trText('brief.custom');
    return project && project.brief ? project.brief : '';
  }

  /* 单位本地化：lib 只认 秒 / 米 / kg；自定义任务还会出现 次 / 组 等 */
  var TR_UNIT_KEYS = {
    '次': 'unit.reps',
    '组': 'unit.sets',
    '秒': 'unit.seconds',
    '米': 'unit.meters',
    'kg': 'unit.kg',
    'KG': 'unit.kg'
  };

  function trUnit(unit) {
    var raw = unit == null ? '' : String(unit).trim();
    if (!raw) return '';
    var lib = trLib();
    if (lib && typeof lib.unitLabel === 'function') {
      try {
        var value = lib.unitLabel(raw);
        if (value && value !== raw) return value;
      } catch (error) {
        /* 回退本地单位表 */
      }
    }
    if (Object.prototype.hasOwnProperty.call(TR_UNIT_KEYS, raw)) return trText(TR_UNIT_KEYS[raw]);
    return raw;
  }

  function trTitle(title) {
    var raw = title == null ? '' : String(title);
    var lib = trLib();
    if (lib && typeof lib.questTitle === 'function') {
      try {
        return lib.questTitle(raw);
      } catch (error) {
        /* 回退原始标题（自定义标题保持不变） */
      }
    }
    return raw;
  }

  function trRivalName(rival) {
    if (!rival) return '';
    var key = 'rival.' + rival.id;
    var lib = trLib();
    if (lib && typeof lib.t === 'function') {
      try {
        var value = lib.t(key);
        if (value && value !== key) return value;
      } catch (error) {
        /* 回退本地语言表 */
      }
    }
    var code = trLang();
    if (code !== 'zh' && QTXT[code] && Object.prototype.hasOwnProperty.call(QTXT[code], key)) {
      return QTXT[code][key];
    }
    return rival.name;
  }

  function trBoardName(row) {
    if (!row) return '';
    if (row.me) return trText('q.meName');
    return trRivalName({ id: row.id, name: row.name });
  }

  /* 已存储的默认打卡摘要只在显示时本地化，不改写存储内容 */
  function trStoredSummary(value) {
    var raw = value == null ? '' : String(value);
    if (raw === '✅ 打卡') return trText('q.summaryCheck');
    if (raw === '🎬 视频学习完成') return trText('q.summaryVideo');
    if (raw === '🎮 街机训练完成') return trText('q.summaryArcade');
    return raw;
  }

  function trReel(reel, index) {
    var code = trLang();
    var dict = QTXT[code];
    if (code === 'zh' || !dict) return reel;
    var base = 'reel.' + index + '.';
    function pick(name, fallback) {
      return Object.prototype.hasOwnProperty.call(dict, base + name) ? dict[base + name] : fallback;
    }
    return {
      icon: reel.icon,
      tag: pick('tag', reel.tag),
      title: pick('title', reel.title),
      lines: [pick('l0', reel.lines[0]), pick('l1', reel.lines[1]), pick('l2', reel.lines[2])],
      tip: pick('tip', reel.tip)
    };
  }

  var QUEST_PROJECTS = [
    {
      id: 'strength', label: '力量训练', code: 'STRENGTH', icon: '🏋️',
      type: 'strength', unit: 'kg', placeholder: '60', presets: [40, 60, 80, 100],
      brief: '深蹲 / 卧推 / 硬拉，记录今天的训练重量'
    },
    {
      id: 'pace', label: '配速训练', code: 'PACE', icon: '⏱️',
      type: 'pace', unit: '秒', placeholder: '62.35', presets: [55, 62, 70],
      brief: '400 米 / 800 米间歇，记录单组用时'
    },
    {
      id: 'video', label: '视频学习', code: 'VIDEO', icon: '🎬',
      type: 'video', unit: '', placeholder: '', presets: [],
      brief: '抖音式教学短片，刷完即可打卡'
    },
    {
      id: 'arcade', label: '实战演练', code: 'ARCADE', icon: '🎮',
      type: 'arcade', unit: '秒', placeholder: '12.34', presets: [12.5, 13, 14],
      brief: '跑完一圈，成绩自动写入 PB', eventId: '100m'
    },
    {
      id: 'event_100m', label: '100 米', code: '100M', icon: '🏁',
      type: 'event', unit: '秒', placeholder: '12.34', presets: [12.5, 13, 13.5],
      brief: '计时跑，成绩自动进入 PB', eventId: '100m'
    },
    {
      id: 'event_longjump', label: '跳远', code: 'LONG JUMP', icon: '🦘',
      type: 'event', unit: '米', placeholder: '5.60', presets: [5, 5.6, 6.2],
      brief: '记录今日最好的一跳', eventId: 'long_jump'
    },
    {
      id: 'custom', label: '自定义', code: 'CUSTOM', icon: '✨',
      type: 'custom', unit: '次', placeholder: '1', presets: [1, 2, 3],
      brief: '自定义训练任务'
    }
  ];

  /* 虚拟对手：同一天内结果稳定（按日期 + 关卡数播种），刷新页面不会乱跳 */
  var QUEST_RIVALS = [
    { id: 'rival_a', name: '虚拟对手A', icon: '🤖' },
    { id: 'rival_b', name: '小林', icon: '🦊' },
    { id: 'rival_c', name: '阿哲', icon: '🐯' },
    { id: 'rival_d', name: '陈队', icon: '🐼' }
  ];

  var QUEST_REELS = [
    {
      icon: '🚀',
      tag: '起跑 · 前 15 米',
      title: '压重心，先别抬头',
      lines: ['起跑器蹬离后前 3 步保持低重心', '前脚掌扒地，脚尖始终朝前', '到第 5 步再逐渐把上身立起'],
      tip: '示例教学卡 · 文字要点，不含真实视频素材'
    },
    {
      icon: '🏋️',
      tag: '力量 · 深蹲 3×5',
      title: '膝盖跟脚尖同向',
      lines: ['下蹲到大腿与地面平行', '核心收紧，腰背保持中立', '起身时呼气，不要憋气冲'],
      tip: '示例教学卡 · 文字要点，不含真实视频素材'
    },
    {
      icon: '🫁',
      tag: '恢复 · 10 分钟',
      title: '拉伸比加练更重要',
      lines: ['动态拉伸 6 组，每组 20 秒', '泡沫轴放松小腿与后侧链', '睡前抬腿 10 分钟，帮助恢复'],
      tip: '示例教学卡 · 文字要点，不含真实视频素材'
    }
  ];

  var questFxNode = null;
  var questSyncBound = false;
  var questSaving = false;
  var questReelCleanup = null;
  var questSheetRef = null;
  var questLangBound = false;

  /* ---------- 关卡链 · 数据层 ---------- */

  function questReadStore(key) {
    var store = getStorage();
    if (!store) return null;
    var raw = null;
    try {
      raw = store.getItem(key);
    } catch (error) {
      return null;
    }
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (error2) {
      return null;
    }
  }

  function questWriteStore(key, value) {
    var store = getStorage();
    if (!store) return false;
    try {
      store.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function questProject(projectId) {
    for (var i = 0; i < QUEST_PROJECTS.length; i++) {
      if (QUEST_PROJECTS[i].id === projectId) return QUEST_PROJECTS[i];
    }
    return QUEST_PROJECTS[0];
  }

  function questProjectOf(quest) {
    var project = questProject(quest && quest.project);
    if (!project) project = QUEST_PROJECTS[0];
    if (project.id === 'custom') {
      /* 自定义任务：沿用项目模板，但单位 / 输入提示以任务自身配置为准 */
      var custom = {};
      for (var key in project) {
        if (Object.prototype.hasOwnProperty.call(project, key)) custom[key] = project[key];
      }
      var unit = quest && quest.unit != null ? String(quest.unit).replace(/^\s+|\s+$/g, '') : '';
      custom.unit = unit || '次';
      custom.presets = [];
      custom.placeholder = '1';
      return custom;
    }
    return project;
  }

  function questNewId() {
    return 'q_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  /* 任务说明最长 120 字（cleanNote 只有 60 字，不能复用） */
  function cleanDetail(input) {
    var text = input === null || input === undefined ? '' : String(input);
    text = text.replace(/[\u0000-\u001f\u007f]/g, ' ');
    text = text.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return text.slice(0, 120);
  }

  function cleanUnit(input) {
    var text = input === null || input === undefined ? '' : String(input);
    text = text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return text.slice(0, 8);
  }

  function questSanitize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var title = cleanNote(raw.title);
    if (!title) return null;
    var project = questProject(raw.project);
    var id = raw.id && /^[A-Za-z0-9_]+$/.test(String(raw.id)) ? String(raw.id) : questNewId();
    var difficulty = questDifficultyId(raw.difficulty) || 'easy';
    var reward = Number(raw.reward);
    if (!isFinite(reward) || reward < 0) reward = questRewardForDifficulty(difficulty);
    var createdAt = Number(raw.createdAt) || Date.now();
    return {
      id: id,
      title: title.slice(0, 24),
      project: project.id,
      track: questTrackOf(raw.track, project.id),
      eventId: project.eventId || '',
      coach: cleanNote(raw.coach) || '教练',
      createdAt: createdAt,
      order: Number(raw.order) || 0,
      custom: raw.custom === true || raw.custom === 1 || raw.custom === 'true' || project.id === 'custom',
      detail: cleanDetail(raw.detail),
      difficulty: difficulty,
      reward: Math.floor(reward),
      unit: cleanUnit(raw.unit),
      updatedAt: Number(raw.updatedAt) || createdAt
    };
  }

  function questReadList() {
    var data = questReadStore(QUEST_KEY);
    var raw = null;
    if (data && data.quests && typeof data.quests === 'object' && data.quests.length !== undefined) {
      raw = data.quests;
    } else if (data && data.length !== undefined) {
      raw = data;
    }
    var list = [];
    if (raw) {
      for (var i = 0; i < raw.length; i++) {
        var quest = questSanitize(raw[i]);
        if (quest) list.push(quest);
      }
    }
    return list;
  }

  function questWriteList(list) {
    var safe = [];
    for (var i = 0; i < list.length; i++) {
      var quest = questSanitize(list[i]);
      if (quest) safe.push(quest);
    }
    questWriteStore(QUEST_KEY, { version: 1, updatedAt: todayStr(), quests: safe });
    return safe;
  }

  function questChain() {
    var list = questReadList();
    list.sort(function (a, b) {
      if (a.order !== b.order) return a.order - b.order;
      return a.createdAt - b.createdAt;
    });
    return list;
  }

  function questPublish(title, projectId, options) {
    var project = questProject(projectId);
    var opts = options && typeof options === 'object' ? options : {};
    var list = questReadList();
    var maxOrder = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].order > maxOrder) maxOrder = list[i].order;
    }
    var now = Date.now();
    var difficulty = questDifficultyId(opts.difficulty) || 'easy';
    var reward = Number(opts.reward);
    if (!isFinite(reward) || reward < 0) reward = questRewardForDifficulty(difficulty);
    var quest = {
      id: questNewId(),
      title: cleanNote(title).slice(0, 24) || project.label,
      project: project.id,
      track: questTrackOf(opts.track, project.id),
      eventId: project.eventId || '',
      coach: cleanNote(opts.coach) || '教练',
      createdAt: now,
      order: maxOrder + 1,
      custom: project.id === 'custom' || opts.custom === true || opts.custom === 1 || opts.custom === 'true',
      detail: cleanDetail(opts.detail),
      difficulty: difficulty,
      reward: Math.floor(reward),
      unit: cleanUnit(opts.unit),
      updatedAt: now
    };
    list.push(quest);
    questWriteList(list);
    return quest;
  }

  function questRemove(questId) {
    var list = questReadList();
    var rest = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id !== questId) rest.push(list[i]);
    }
    if (rest.length === list.length) return false;
    questWriteList(rest);
    return true;
  }

  /* 编辑已有任务：标题 / 说明 / 难度 / 单位；难度变化时按难度重算奖励 */
  function updateQuest(questId, patch) {
    if (!questId) return null;
    var list = questReadList();
    var input = patch && typeof patch === 'object' ? patch : {};
    var target = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === String(questId)) {
        target = list[i];
        break;
      }
    }
    if (!target) return null;
    if (input.title !== undefined) {
      var nextTitle = cleanNote(input.title).slice(0, 24);
      if (nextTitle) target.title = nextTitle;
    }
    if (input.detail !== undefined) target.detail = cleanDetail(input.detail);
    if (input.unit !== undefined) target.unit = cleanUnit(input.unit);
    if (input.difficulty !== undefined) {
      var difficulty = questDifficultyId(input.difficulty);
      if (difficulty) {
        target.difficulty = difficulty;
        target.reward = questRewardForDifficulty(difficulty);
      }
    } else if (input.reward !== undefined) {
      var explicit = Number(input.reward);
      if (isFinite(explicit) && explicit >= 0) target.reward = Math.floor(explicit);
    }
    target.updatedAt = Date.now();
    questWriteList(list);
    return target;
  }

  /* 首页两组示例关卡：每组 3 关（难度决定完成奖励：10 / 20 / 30 金币） */
  var QUEST_DEMO_SEEDS = [
    { track: 'fitness', title: '起跑反应 6×20m', project: 'pace', difficulty: 'easy' },
    { track: 'fitness', title: '核心力量 3 组', project: 'strength', difficulty: 'medium' },
    { track: 'fitness', title: '100 米街机挑战', project: 'arcade', difficulty: 'hard' },
    { track: 'sprint', title: '起跑器反应 3×20m', project: 'pace', difficulty: 'easy' },
    { track: 'sprint', title: '加速跑 3×60m', project: 'pace', difficulty: 'medium' },
    { track: 'sprint', title: '100 米全程计时', project: 'event_100m', difficulty: 'hard' }
  ];

  /* 每组最多铺到 3 关：已有 3 关及以上的分组不动，同名任务不重复；
     返回本次实际新增的关卡数。 */
  function questSeedDemo() {
    var list = questReadList();
    var counts = { fitness: 0, sprint: 0 };
    var titles = {};
    for (var i = 0; i < list.length; i++) {
      var track = questTrackOf(list[i].track, list[i].project);
      counts[track] = (counts[track] || 0) + 1;
      titles[track + '|' + list[i].title] = true;
    }
    var added = 0;
    for (var k = 0; k < QUEST_DEMO_SEEDS.length; k++) {
      var seed = QUEST_DEMO_SEEDS[k];
      if ((counts[seed.track] || 0) >= 3) continue;
      if (titles[seed.track + '|' + seed.title]) continue;
      questPublish(seed.title, seed.project, { track: seed.track, difficulty: seed.difficulty });
      counts[seed.track] = (counts[seed.track] || 0) + 1;
      titles[seed.track + '|' + seed.title] = true;
      added++;
    }
    return added;
  }

  /* ---------- 打卡进度（按天归档） ---------- */

  function questReadProgress() {
    var data = questReadStore(QUEST_PROGRESS_KEY);
    var days = data && data.days && typeof data.days === 'object' ? data.days : {};
    return { version: 1, days: days };
  }

  function questWriteProgress(data) {
    questWriteStore(QUEST_PROGRESS_KEY, { version: 1, days: data && data.days ? data.days : {} });
  }

  function questDayMap(date) {
    var data = questReadProgress();
    var key = date || todayStr();
    var map = data.days[key];
    return map && typeof map === 'object' ? map : {};
  }

  function questMarkDone(questId, summary) {
    if (!questId) return null;
    var data = questReadProgress();
    var timeKey = todayStr();
    if (!data.days[timeKey] || typeof data.days[timeKey] !== 'object') data.days[timeKey] = {};
    data.days[timeKey][questId] = {
      at: Date.now(),
      value: cleanNote(summary).slice(0, 40)
    };
    /* 只留最近 60 天，避免 localStorage 无限膨胀 */
    var keys = [];
    for (var day in data.days) {
      if (Object.prototype.hasOwnProperty.call(data.days, day)) keys.push(day);
    }
    if (keys.length > 60) {
      keys.sort();
      for (var i = 0; i < keys.length - 60; i++) delete data.days[keys[i]];
    }
    questWriteProgress(data);
    return data.days[timeKey][questId];
  }

  function questDayValue(text) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(text || ''))) return null;
    var parts = String(text).split('-');
    return Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function questDayDiff(fromDate, toDate) {
    var from = questDayValue(fromDate);
    var to = questDayValue(toDate);
    if (from === null || to === null) return null;
    return Math.round((to - from) / 86400000);
  }

  function questRecentDays(count) {
    var out = [];
    var base = new Date();
    for (var i = count - 1; i >= 0; i--) {
      var day = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
      out.push(day.getFullYear() + '-' + pad2(day.getMonth() + 1) + '-' + pad2(day.getDate()));
    }
    return out;
  }

  /* ---------- 连胜火焰 ---------- */

  function questReadStreak() {
    var data = questReadStore(STREAK_KEY) || {};
    var history = [];
    if (data.history && data.history.length !== undefined) {
      for (var i = 0; i < data.history.length; i++) {
        var day = String(data.history[i] || '');
        if (/^\d{4}-\d{2}-\d{2}$/.test(day)) history.push(day);
      }
    }
    var count = Number(data.count);
    var best = Number(data.best);
    return {
      version: 1,
      count: isFinite(count) && count > 0 ? Math.floor(count) : 0,
      best: isFinite(best) && best > 0 ? Math.floor(best) : 0,
      lastDate: /^\d{4}-\d{2}-\d{2}$/.test(String(data.lastDate || '')) ? String(data.lastDate) : '',
      history: history
    };
  }

  function questWriteStreak(streak) {
    questWriteStore(STREAK_KEY, {
      version: 1,
      count: streak.count || 0,
      best: streak.best || 0,
      lastDate: streak.lastDate || '',
      history: streak.history || []
    });
  }

  /* 读取连胜时顺便判定熄火：连续 2 天没完成 → 清零 */
  function questRefreshStreak() {
    var streak = questReadStreak();
    if (streak.count <= 0) {
      streak.count = 0;
      return streak;
    }
    var gap = streak.lastDate ? questDayDiff(streak.lastDate, todayStr()) : null;
    if (gap === null || gap >= 3) {
      streak.count = 0;
      questWriteStreak(streak);
    }
    return streak;
  }

  function questBumpStreak() {
    var streak = questReadStreak();
    var today = todayStr();
    if (streak.lastDate === today) return streak;
    var gap = streak.lastDate ? questDayDiff(streak.lastDate, today) : null;
    if (gap === null || gap >= 3) streak.count = 0;
    streak.count = streak.count + 1;
    if (streak.count > streak.best) streak.best = streak.count;
    streak.lastDate = today;
    if (streak.history.indexOf(today) < 0) streak.history.push(today);
    if (streak.history.length > 60) streak.history = streak.history.slice(-60);
    questWriteStreak(streak);
    return streak;
  }

  /* ---------- 虚拟排行榜 ---------- */

  function questHash(text) {
    var hash = 2166136261;
    var str = String(text || '');
    for (var i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = (hash * 16777619) >>> 0;
    }
    return hash >>> 0;
  }

  function questSeeded(seed) {
    var state32 = seed >>> 0;
    return function () {
      state32 = (state32 + 0x6d2b79f5) >>> 0;
      var t = state32;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function questBoardRows(total, myDone) {
    var today = todayStr();
    var rows = [{ id: 'me', name: '你', icon: '🏃', me: true, done: myDone }];
    for (var i = 0; i < QUEST_RIVALS.length; i++) {
      var rival = QUEST_RIVALS[i];
      var done = 0;
      if (total > 0) {
        var rand = questSeeded(questHash(today + '|' + rival.id + '|' + total))();
        if (myDone >= total) {
          /* 我已经全清：最多一个对手追平，其余留在身后，避免全员并列 */
          done = rand > 0.74 ? total : Math.max(0, total - 1);
        } else {
          /* 头号对手稳定领先 1 关，制造「再完成 X 关就反超」的追赶感 */
          var lead = i === 0 && myDone + 1 <= total ? 1 : 0;
          var offset = Math.round(rand * 2) - 1 + lead;
          done = Math.max(0, Math.min(total, myDone + offset));
        }
      }
      rows.push({ id: rival.id, name: rival.name, icon: rival.icon, me: false, done: done });
    }
    rows.sort(function (a, b) {
      if (b.done !== a.done) return b.done - a.done;
      if (a.me) return -1;
      if (b.me) return 1;
      return 0;
    });
    for (var r = 0; r < rows.length; r++) rows[r].rank = r + 1;
    return rows;
  }

  /* ---------- 🗺️ 学员路径图（核心 UI） ---------- */

  function questProgressState() {
    var chain = questChain();
    var dayMap = questDayMap();
    var done = 0;
    for (var i = 0; i < chain.length; i++) {
      if (dayMap[chain[i].id]) done++;
    }
    return {
      chain: chain,
      dayMap: dayMap,
      done: done,
      allDone: chain.length > 0 && done >= chain.length
    };
  }

  /* ---------- 首页项目分组（体能 / 100 米 / 任意自定义分组） ---------- */

  /* 按分组计算每关状态：今天已打卡 = done；每组第一条未完成 = current；其后 = locked */
  function questTrackStatus(chain, dayMap) {
    var current = {};
    var statuses = {};
    for (var i = 0; i < chain.length; i++) {
      var quest = chain[i];
      var track = questTrackOf(quest.track, quest.project);
      if (dayMap[quest.id]) {
        statuses[quest.id] = 'done';
      } else if (!current[track]) {
        current[track] = quest.id;
        statuses[quest.id] = 'current';
      } else {
        statuses[quest.id] = 'locked';
      }
    }
    return { statuses: statuses, current: current };
  }

  function questCopy(quest) {
    var out = {};
    for (var key in quest) {
      if (Object.prototype.hasOwnProperty.call(quest, key)) out[key] = quest[key];
    }
    return out;
  }

  /* 首页一次性取数：各分组关卡 + 进度/阶段 + 金币/连胜/累计通关。
     · extraTracks 可传调用方附加的分组 id（如 ['p_200m']）；最终分组 = fitness、sprint、
       extraTracks 与关卡链里出现的全部分组（去重并集），所以任意分组都能拿到空统计。
     · byTrack[track] 的 index 是组内序号（0 起）；chain 里每项的 index 是全局序号。
     · totalDone 是历史累计通关数（与既有 questStageInfo 同源），stage 由它计算。 */
  function questHomeState(extraTracks) {
    var chain = questChain();
    var dayMap = questDayMap();
    var phase = questTrackStatus(chain, dayMap);
    var totalDone = questTotalDone();
    var stage = Math.floor(totalDone / 10) + 1;
    var byTrack = {};
    var stats = {};
    var items = [];

    /* 分组并集：固定两组 + 调用方附加分组 + 关卡链里出现的任意分组，不重复 */
    var trackIds = [];
    var seenTrack = {};
    function addTrack(id) {
      var key = questTrackId(id);
      if (!key || seenTrack[key]) return;
      seenTrack[key] = true;
      trackIds.push(key);
    }
    addTrack('fitness');
    addTrack('sprint');
    if (typeof extraTracks === 'string') {
      addTrack(extraTracks);
    } else if (extraTracks && extraTracks.length !== undefined) {
      for (var x = 0; x < extraTracks.length; x++) addTrack(extraTracks[x]);
    }
    for (var c = 0; c < chain.length; c++) {
      addTrack(questTrackOf(chain[c].track, chain[c].project));
    }

    for (var t = 0; t < trackIds.length; t++) {
      byTrack[trackIds[t]] = [];
      stats[trackIds[t]] = {
        total: 0, done: 0, pct: 0, currentId: '', allDone: false, part: 1, stage: stage
      };
    }
    for (var i = 0; i < chain.length; i++) {
      var quest = chain[i];
      var track = questTrackOf(quest.track, quest.project);
      var status = phase.statuses[quest.id] || 'locked';

      var flat = questCopy(quest);
      flat.track = track;
      flat.status = status;
      flat.index = i;
      items.push(flat);

      var groupItem = questCopy(quest);
      groupItem.track = track;
      groupItem.status = status;
      groupItem.index = byTrack[track].length;
      byTrack[track].push(groupItem);

      var stat = stats[track];
      stat.total++;
      if (status === 'done') stat.done++;
      if (status === 'current') stat.currentId = quest.id;
    }
    for (var s = 0; s < trackIds.length; s++) {
      var st = stats[trackIds[s]];
      st.allDone = st.total > 0 && st.done >= st.total;
      st.pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
      st.part = st.total ? Math.min(st.done + 1, st.total) : 1;
    }
    return {
      today: todayStr(),
      chain: items,
      byTrack: byTrack,
      stats: stats,
      coins: questReadCoins(),
      streak: questRefreshStreak(),
      totalDone: totalDone
    };
  }

  /* 在 2027 冠军主场里直接点关卡时，抽屉要挂到 body 上（工作台没打开） */
  function questSheetHost() {
    return state.open ? null : (doc ? doc.body : null);
  }

  /* 刷新闯关界面：工作台开着就重绘工作台，否则通知主场面板重绘 */
  function questRefreshView() {
    if (state.open) {
      renderActiveView();
      return;
    }
    if (!win.CustomEvent) return;
    try {
      win.dispatchEvent(new CustomEvent('duobang:quest-updated'));
    } catch (error) {
      /* 忽略 */
    }
  }

  function renderQuest(section) {
    var streak = questRefreshStreak();
    var st = questProgressState();
    section.appendChild(questStreakCard(streak, st));
    section.appendChild(questBoardCard(streak, st));
    section.appendChild(questMapCard(st));
    section.appendChild(questQuickLinks(st));
  }

  function questStreakCard(streak, st, rankInfo) {
    var lit = streak.count > 0;
    var card = el('div', 'dbq-streak' + (lit ? ' is-lit' : ' is-out') + (st.allDone ? ' is-today-done' : ''));
    var flame = el('div', 'dbq-flame');
    flame.setAttribute('aria-hidden', 'true');
    flame.appendChild(el('span', 'dbq-flame-halo'));
    flame.appendChild(el('span', 'dbq-flame-emoji', lit ? '🔥' : '🕯️'));
    card.appendChild(flame);

    var copy = el('div', 'dbq-streak-copy');
    copy.appendChild(el('p', 'dbq-streak-kicker', trText('q.legacyKicker')));
    var line = el('p', 'dbq-streak-value');
    line.appendChild(el('span', null, trText('q.streakPrefix')));
    line.appendChild(el('strong', null, String(streak.count)));
    line.appendChild(el('span', null, trText('q.streakDaysSuffix')));
    copy.appendChild(line);
    copy.appendChild(el('p', 'dbq-streak-tip', questStreakTip(streak, st)));
    card.appendChild(copy);

    var dots = el('div', 'dbq-dots');
    var recent = questRecentDays(7);
    var history = streak.history;
    for (var i = 0; i < recent.length; i++) {
      var day = recent[i];
      var on = history.indexOf(day) >= 0;
      if (!on && day === todayStr() && st.allDone) on = true;
      var dot = el('span', 'dbq-dot' + (on ? ' is-on' : '') + (i === recent.length - 1 ? ' is-today' : ''));
      dot.setAttribute('title', day);
      dots.appendChild(dot);
    }
    card.appendChild(dots);

    if (rankInfo) {
      var rank = el('div', 'dbq-streak-rank');
      rank.appendChild(el('span', 'dbq-streak-rank-kicker', trText('q.rankTitle')));
      rank.appendChild(el('strong', 'dbq-streak-rank-pos', rankInfo.pos));
      if (rankInfo.sub) rank.appendChild(el('span', 'dbq-streak-rank-sub', rankInfo.sub));
      card.appendChild(rank);
    }
    return card;
  }

  function questStreakTip(streak, st) {
    if (!st.chain.length) return trText('q.streakEmpty');
    if (st.allDone) return trText('q.streakAllDone');
    var left = st.chain.length - st.done;
    if (streak.count <= 0) return trText('q.streakStart', { total: st.chain.length });
    var gap = streak.lastDate ? questDayDiff(streak.lastDate, todayStr()) : null;
    if (gap === 2) return trText('q.streakBroken', { count: streak.count });
    return trText('q.streakKeep', { left: left, count: streak.count });
  }

  function questBoardCard(streak, st, opts) {
    var options = opts || {};
    var rows = questBoardRows(st.chain.length, st.done);
    var me = null;
    var first = rows[0];
    var shown = rows;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].me) me = rows[i];
    }
    if (options.limit && rows.length > options.limit) {
      shown = rows.slice(0, options.limit);
      if (me && me.rank > options.limit) shown[shown.length - 1] = me;
    }
    var card = el('div', 'dbq-board' + (options.compact ? ' is-compact' : ''));
    var head = el('div', 'dbq-board-head');
    var headCopy = el('div', 'dbq-board-head-copy');
    headCopy.appendChild(el('span', 'dbq-board-title', trText('q.rankTitle')));
    headCopy.appendChild(el('span', 'dbq-board-sub',
      me ? trText('q.rankMe', { rank: me.rank }) : trText('q.rankMeNone')));
    head.appendChild(headCopy);
    if (first) head.appendChild(el('span', 'dbq-board-lead', first.icon + ' ' + trBoardName(first)));
    card.appendChild(head);

    var listEl = el('ul', 'dbq-board-list');
    for (var r = 0; r < shown.length; r++) {
      var row = shown[r];
      var li = el('li', 'dbq-board-row' + (row.me ? ' is-me' : '') + (row.rank === 1 ? ' is-top' : ''));
      li.appendChild(el('span', 'dbq-board-rank', String(row.rank)));
      li.appendChild(el('span', 'dbq-board-ava', row.icon));
      li.appendChild(el('span', 'dbq-board-name', trBoardName(row)));
      li.appendChild(el('span', 'dbq-board-progress',
        st.chain.length ? row.done + '/' + st.chain.length : '—'));
      if (row.done >= st.chain.length && st.chain.length > 0) {
        li.appendChild(el('span', 'dbq-board-flag', trText('q.allClear')));
      }
      listEl.appendChild(li);
    }
    card.appendChild(listEl);
    card.appendChild(el('p', 'dbq-board-foot', questBoardTip(rows, me, st)));
    return card;
  }

  function questBoardTip(rows, me, st) {
    if (!st.chain.length) return trText('q.boardNoQuests');
    if (!me) return trText('q.boardSample');
    if (me.rank === 1) return trText('q.boardFirst');
    var ahead = rows[me.rank - 2];
    var need = ahead ? Math.max(1, ahead.done - st.done) : 1;
    return trText('q.boardChase', {
      need: need,
      name: ahead ? trBoardName(ahead) : trText('q.rivalFallback'),
      rank: me.rank - 1
    });
  }

  function questMapCard(st) {
    var card = el('div', 'dbq-map');
    var head = el('div', 'dbq-map-head');
    var headCopy = el('div', 'dbq-map-copy');
    headCopy.appendChild(el('p', 'dbq-map-kicker', trText('q.mapKicker')));
    headCopy.appendChild(el('strong', 'dbq-map-title', trText('q.mapTitle')));
    head.appendChild(headCopy);
    head.appendChild(el('span', 'dbq-map-count',
      st.chain.length ? trText('q.mapCount', { done: st.done, total: st.chain.length }) : trText('q.mapCountZero')));
    card.appendChild(head);

    if (!st.chain.length) {
      var empty = el('div', 'dbq-map-empty');
      empty.appendChild(el('span', 'dbq-map-empty-ico', '🗺️'));
      empty.appendChild(el('strong', null, trText('q.noQuestTitle')));
      empty.appendChild(el('span', null, trText('q.mapEmptyCoach')));
      var demo = button('dbq-ghost', trText('q.demoButton'), function () {
        questSeedDemo();
        questRefreshView();
        showToast(trText('q.demoToast'), 'is-ok');
      });
      empty.appendChild(demo);
      card.appendChild(empty);
      return card;
    }

    var current = -1;
    for (var c = 0; c < st.chain.length; c++) {
      if (!st.dayMap[st.chain[c].id]) {
        current = c;
        break;
      }
    }

    var trail = el('div', 'dbq-trail');
    for (var i = 0; i < st.chain.length; i++) {
      var quest = st.chain[i];
      var status = st.dayMap[quest.id] ? 'done' : (i === current ? 'current' : 'locked');
      trail.appendChild(questStop(quest, status, i, st.chain.length));
    }
    card.appendChild(trail);
    return card;
  }

  function questStatusText(status) {
    if (status === 'done') return trText('q.statusDone');
    if (status === 'current') return trText('q.statusCurrent');
    return trText('q.statusLocked');
  }

  function questStop(quest, status, index, total) {
    var project = questProjectOf(quest);
    var side = index % 2 === 0 ? 'left' : 'right';
    var stop = el('div', 'dbq-stop dbq-stop--' + side + ' is-' + status);

    var node = button('dbq-node', null, function () {
      questOpen(quest, status, node);
    });
    node.setAttribute('aria-label', trText('q.stopAria', {
      index: index + 1, title: trTitle(quest.title), status: questStatusText(status)
    }));
    node.appendChild(el('span', 'dbq-node-ring'));
    var face = el('span', 'dbq-node-face');
    face.appendChild(el('span', 'dbq-node-face-ico',
      status === 'done' ? '✓' : (status === 'locked' ? '🔒' : project.icon)));
    node.appendChild(face);
    node.appendChild(el('span', 'dbq-node-index', trText('q.stopIndex', { index: index + 1 })));
    if (status === 'current') node.appendChild(el('span', 'dbq-node-flag', trText('q.inProgress')));
    stop.appendChild(node);

    var tag = el('div', 'dbq-stop-tag');
    tag.appendChild(el('strong', null, trTitle(quest.title)));
    tag.appendChild(el('span', null, project.icon + ' ' + trProjectLabel(project) + ' · ' + questStatusText(status)));
    stop.appendChild(tag);

    if (index < total - 1) {
      var nextSide = (index + 1) % 2 === 0 ? 'left' : 'right';
      stop.appendChild(el('span', 'dbq-link dbq-link--' + side + '-' + nextSide + (status === 'done' ? ' is-done' : '')));
    }
    return stop;
  }

  function questQuickLinks(st, nav) {
    var wrap = el('div', 'dbq-links');
    wrap.appendChild(el('p', 'dbq-links-label', trText('q.quickLabel')));
    var row = el('div', 'dbq-links-row');
    function go(view) {
      if (typeof nav === 'function') {
        nav(view, 'student');
        return;
      }
      state.view = view;
      state.role = 'student';
      renderActiveView();
    }
    row.appendChild(button('dbq-link-btn', trText('q.quickEntry'), function () {
      go('entry');
    }));
    row.appendChild(button('dbq-link-btn', trText('q.quickGym'), function () {
      go('gym');
    }));
    row.appendChild(button('dbq-link-btn', trText('q.quickPb'), function () {
      go('pb');
    }));
    row.appendChild(button('dbq-link-btn', trText('q.quickGoals'), function () {
      go('goals');
    }));
    wrap.appendChild(row);
    return wrap;
  }

  /* ---------- 多邻国式学员主页（主场内嵌） ---------- */

  var COINS_KEY = 'duobang_quest_coins';
  var COIN_HISTORY_KEY = 'duobang_coin_history_v1';
  var COIN_HISTORY_LIMIT = 100;
  var questCheerAt = 0;
  var questScrollArmed = true;

  function questReadCoins() {
    var data = questReadStore(COINS_KEY);
    var value = Number(data && data.value);
    return isFinite(value) && value > 0 ? Math.floor(value) : 0;
  }

  function questWriteCoins(value) {
    questWriteStore(COINS_KEY, { version: 1, value: Math.max(0, Math.floor(value || 0)) });
  }

  /* 金币流水：duobang_coin_history_v1 = { version: 1, entries: [...] }，只保留最近 100 条。
     余额仍单独存 duobang_quest_coins；读取时容忍缺失 / 损坏数据（返回空数组，不抛错）。 */
  function questReadCoinHistoryRaw() {
    var data = questReadStore(COIN_HISTORY_KEY);
    var raw = null;
    if (data && data.entries && typeof data.entries === 'object' && typeof data.entries.length === 'number') {
      raw = data.entries;
    } else if (data && typeof data === 'object' && typeof data.length === 'number') {
      raw = data;
    }
    if (!raw || typeof raw.length !== 'number') return [];
    var list = [];
    for (var i = 0; i < raw.length; i++) {
      if (raw[i] && typeof raw[i] === 'object') list.push(raw[i]);
    }
    return list;
  }

  function questWriteCoinHistory(entries) {
    return questWriteStore(COIN_HISTORY_KEY, { version: 1, entries: entries || [] });
  }

  function questCoinTime(at) {
    if (typeof at === 'number' && isFinite(at)) return at;
    var parsed = Date.parse(String(at == null ? '' : at));
    return isFinite(parsed) ? parsed : 0;
  }

  function questAddCoins(delta, meta) {
    var amount = Math.max(0, Math.floor(Number(delta) || 0));
    var next = questReadCoins() + amount;
    questWriteCoins(next);
    var info = meta && typeof meta === 'object' ? meta : {};
    var entries = questReadCoinHistoryRaw();
    entries.push({
      id: 'coin_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      at: new Date().toISOString(),
      amount: amount,
      kind: info.kind ? String(info.kind) : 'manual',
      title: info.title == null ? '' : String(info.title).slice(0, 60),
      track: info.track == null ? '' : String(info.track).slice(0, 32),
      questId: info.questId == null ? '' : String(info.questId).slice(0, 48)
    });
    if (entries.length > COIN_HISTORY_LIMIT) entries = entries.slice(entries.length - COIN_HISTORY_LIMIT);
    questWriteCoinHistory(entries);
    return next;
  }

  /* 金币流水（最新在前）；兼容 at 为 ISO 字符串或毫秒时间戳 */
  function getCoinHistory() {
    var entries = questReadCoinHistoryRaw();
    var rows = [];
    for (var i = 0; i < entries.length; i++) {
      rows.push({ entry: entries[i], index: i, time: questCoinTime(entries[i].at) });
    }
    rows.sort(function (a, b) {
      if (b.time !== a.time) return b.time - a.time;
      return b.index - a.index;
    });
    var out = [];
    for (var r = 0; r < rows.length; r++) {
      var e = rows[r].entry;
      var amount = Number(e.amount);
      out.push({
        id: e.id == null ? '' : String(e.id),
        at: e.at == null ? '' : e.at,
        amount: isFinite(amount) ? amount : 0,
        kind: e.kind == null ? '' : String(e.kind),
        title: e.title == null ? '' : String(e.title),
        track: e.track == null ? '' : String(e.track),
        questId: e.questId == null ? '' : String(e.questId)
      });
    }
    return out;
  }

  function questTotalDone() {
    var data = questReadProgress();
    var total = 0;
    for (var day in data.days) {
      if (!Object.prototype.hasOwnProperty.call(data.days, day)) continue;
      var map = data.days[day];
      for (var id in map) {
        if (Object.prototype.hasOwnProperty.call(map, id)) total++;
      }
    }
    return total;
  }

  function questStageInfo(st) {
    var totalDone = questTotalDone();
    var perStage = 10;
    var stage = Math.floor(totalDone / perStage) + 1;
    var part = st.chain.length ? Math.min(st.done + 1, st.chain.length) : 1;
    var pct = st.chain.length ? Math.round((st.done / st.chain.length) * 100) : 0;
    return {
      stage: stage,
      part: part,
      pct: pct,
      totalDone: totalDone,
      perStage: perStage,
      left: perStage - (totalDone % perStage)
    };
  }

  function questScrollToCurrent() {
    if (!doc) return;
    var node = doc.querySelector('.ah-quest-panel .dbq-duo-stop.is-current')
      || doc.querySelector('.ah-quest-panel .dbq-duo-stop.is-finish');
    if (!node) return;
    try {
      node.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch (error) {
      node.scrollIntoView();
    }
  }

  function questDuoMascot(side) {
    var cheering = Date.now() - questCheerAt < 3200;
    var wrap = el('div', 'dbq-mascot dbq-mascot--' + side + (cheering ? ' is-cheer' : ''));
    wrap.setAttribute('aria-hidden', 'true');
    wrap.appendChild(el('span', 'dbq-mascot-bubble', cheering ? trText('q.mascotCheer') : trText('q.mascotIdle')));
    wrap.appendChild(el('span', 'dbq-mascot-emoji', cheering ? '🙌' : '🏃‍♂️'));
    return wrap;
  }

  function questDuoTopbar(streak, st) {
    var stage = questStageInfo(st);
    var bar = el('header', 'dbq-duo-top');

    var user = el('div', 'dbq-duo-user');
    var name = state.studentName || trText('q.studentDefault');
    user.appendChild(el('div', 'dbq-duo-avatar', '🏃'));
    var userCopy = el('div', 'dbq-duo-user-copy');
    userCopy.appendChild(el('strong', null, name));
    userCopy.appendChild(el('span', null, st.chain.length
      ? trText('q.todayProgress', { done: st.done, total: st.chain.length })
      : trText('q.noQuestToday')));
    user.appendChild(userCopy);
    bar.appendChild(user);

    var badges = el('div', 'dbq-duo-badges');
    var fire = el('div', 'dbq-duo-badge dbq-duo-badge--fire' + (streak.count > 0 ? '' : ' is-out'));
    fire.appendChild(el('span', 'dbq-duo-badge-ico', '🔥'));
    fire.appendChild(el('strong', null, String(streak.count)));
    fire.appendChild(el('span', null, trText('q.days')));
    badges.appendChild(fire);

    var coin = el('div', 'dbq-duo-badge dbq-duo-badge--coin');
    coin.appendChild(el('span', 'dbq-duo-badge-ico', '🪙'));
    coin.appendChild(el('strong', null, String(questReadCoins())));
    badges.appendChild(coin);
    bar.appendChild(badges);

    var stageBtn = button('dbq-duo-stage', null, function () {
      questDuoStageSheet(streak, st);
    });
    stageBtn.setAttribute('aria-label', trText('q.stageAria'));
    var row = el('div', 'dbq-duo-stage-row');
    row.appendChild(el('span', 'dbq-duo-stage-title', trText('q.stageLabel', { stage: stage.stage, part: stage.part })));
    row.appendChild(el('span', 'dbq-duo-stage-pct', stage.pct + '%'));
    stageBtn.appendChild(row);
    var line = el('div', 'dbq-duo-stage-bar');
    var fill = el('i');
    fill.style.width = Math.max(st.done > 0 ? 8 : 4, stage.pct) + '%';
    line.appendChild(fill);
    stageBtn.appendChild(line);
    bar.appendChild(stageBtn);
    return bar;
  }

  function questDuoStageSheet(streak, st) {
    var stage = questStageInfo(st);
    openSheet('dbq-sheet dbq-duo-stage-sheet', '🧭',
      trText('q.stageLabel', { stage: stage.stage, part: stage.part }),
      trText('q.stageSheetSub'), function (body) {
        var goals = el('div', 'dbq-duo-goals');
        var rows = [
          [trText('q.goalProgress'), st.chain.length
            ? trText('q.goalDoneCount', { done: st.done, total: st.chain.length })
            : trText('q.goalNoQuests')],
          [trText('q.goalTotal'), trText('q.goalTotalCount', { n: stage.totalDone })],
          [trText('q.goalStreak'), trText('q.goalStreakValue', { count: streak.count, best: streak.best })],
          [trText('q.goalNext'), trText('q.goalLeft', { n: stage.left })],
          [trText('q.goalCoins'), '🪙 ' + questReadCoins()]
        ];
        for (var i = 0; i < rows.length; i++) {
          var item = el('div', 'dbq-duo-goal');
          item.appendChild(el('span', null, rows[i][0]));
          item.appendChild(el('strong', null, rows[i][1]));
          goals.appendChild(item);
        }
        body.appendChild(goals);

        var list = el('div', 'dbq-duo-goal-list');
        list.appendChild(el('p', 'dbq-duo-goal-hint', st.chain.length ? trText('q.todayQuests') : trText('q.coachNoQuests')));
        for (var j = 0; j < st.chain.length; j++) {
          var quest = st.chain[j];
          var done = !!st.dayMap[quest.id];
          var item2 = el('div', 'dbq-duo-goal-row' + (done ? ' is-done' : ''));
          item2.appendChild(el('span', null, done ? '✅' : '⭕'));
          item2.appendChild(el('span', null, questProjectOf(quest).icon + ' ' + trTitle(quest.title)));
          list.appendChild(item2);
        }
        body.appendChild(list);

        body.appendChild(questBoardCard(streak, st, { limit: 5, compact: true }));
      }, questSheetHost());
  }

  function questDuoNav(st) {
    var nav = el('nav', 'dbq-duo-nav');
    nav.setAttribute('aria-label', trText('q.navAria'));

    function item(icon, text, active, handler) {
      var btn = button('dbq-duo-nav-btn' + (active ? ' is-active' : ''), null, handler);
      btn.appendChild(el('span', 'dbq-duo-nav-ico', icon));
      btn.appendChild(el('span', 'dbq-duo-nav-text', text));
      return btn;
    }

    nav.appendChild(item('🏠', trText('q.navHome'), true, function () {
      questScrollArmed = true;
      questScrollToCurrent();
    }));
    nav.appendChild(item('📊', trText('q.navScores'), false, function () {
      var hub = win.DuoBangAthleteHub;
      if (hub && typeof hub.open === 'function') {
        hub.open('entry');
        return;
      }
      showToast(trText('q.scoresLater'), 'is-ok');
    }));
    nav.appendChild(item('🎒', trText('q.navGear'), false, function () {
      var hub = win.DuoBangAthleteHub;
      if (hub && typeof hub.open === 'function') {
        hub.open('gear');
        return;
      }
      showToast(trText('q.gearLater'), 'is-ok');
    }));
    return nav;
  }

  function questDuoTypeIcon(quest) {
    var project = questProjectOf(quest);
    if (project.type === 'video') return '🎥';
    if (project.type === 'strength') return '🏋️';
    if (project.type === 'arcade') return '🏃';
    return '📝';
  }

  function questDuoTypeText(quest) {
    var project = questProjectOf(quest);
    if (project.type === 'video') return trText('q.typeVideo');
    if (project.type === 'strength') return trText('q.typeStrength');
    if (project.type === 'arcade') return trText('q.typeArcade');
    return trText('q.typeEntry');
  }

  function questDuoStop(quest, status, index, total) {
    var side = index % 2 === 0 ? 'left' : 'right';
    var stop = el('div', 'dbq-duo-stop dbq-duo-stop--' + side + ' is-' + status);

    var node = button('dbq-duo-node', null, function () {
      questOpen(quest, status, node);
    });
    node.setAttribute('aria-label', trText('q.stopAria', {
      index: index + 1, title: trTitle(quest.title), status: questStatusText(status)
    }));
    node.appendChild(el('span', 'dbq-duo-node-glow'));
    node.appendChild(el('span', 'dbq-duo-node-face',
      status === 'done' ? '✅' : (status === 'locked' ? '🔒' : '⭐')));
    node.appendChild(el('span', 'dbq-duo-node-no', String(index + 1)));
    stop.appendChild(node);

    var label = el('div', 'dbq-duo-label');
    label.appendChild(el('strong', null, trTitle(quest.title)));
    label.appendChild(el('span', null, trText('q.stopLabel', {
      icon: questDuoTypeIcon(quest),
      type: questDuoTypeText(quest),
      status: questStatusText(status)
    })));
    stop.appendChild(label);

    if (status === 'current') stop.appendChild(questDuoMascot(side));
    return stop;
  }

  /* 用一条蜿蜒虚线把相邻关卡连起来（几何在布局后算，适配任意屏宽） */
  function questDuoDrawLinks(root) {
    if (!root || !doc) return;
    var trail = root.querySelector('.dbq-duo-trail');
    if (!trail) return;
    var old = trail.querySelector('.dbq-duo-svg');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var stops = trail.querySelectorAll('.dbq-duo-stop');
    if (stops.length < 2) return;

    var box = trail.getBoundingClientRect();
    if (!box.width) return;
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'dbq-duo-svg');
    svg.setAttribute('width', String(Math.round(box.width)));
    svg.setAttribute('height', String(Math.round(box.height)));
    svg.setAttribute('aria-hidden', 'true');

    for (var i = 0; i < stops.length - 1; i++) {
      var nodeA = stops[i].querySelector('.dbq-duo-node') || stops[i].querySelector('.dbq-duo-finish-node');
      var nodeB = stops[i + 1].querySelector('.dbq-duo-node') || stops[i + 1].querySelector('.dbq-duo-finish-node');
      if (!nodeA || !nodeB) continue;
      var ra = nodeA.getBoundingClientRect();
      var rb = nodeB.getBoundingClientRect();
      var x1 = ra.left + ra.width / 2 - box.left;
      var y1 = ra.top + ra.height / 2 - box.top + ra.height / 2 - 4;
      var x2 = rb.left + rb.width / 2 - box.left;
      var y2 = rb.top + rb.height / 2 - box.top - rb.height / 2 + 6;
      if (y2 - y1 < 12) continue;
      var midY = (y1 + y2) / 2;
      var path = doc.createElementNS(svgNS, 'path');
      path.setAttribute('d', 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
        ' C' + x1.toFixed(1) + ' ' + midY.toFixed(1) + ', ' + x2.toFixed(1) + ' ' + midY.toFixed(1) +
        ', ' + x2.toFixed(1) + ' ' + y2.toFixed(1));
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', stops[i].classList.contains('is-done') ? 'rgba(255,200,0,0.5)' : 'rgba(255,255,255,0.22)');
      path.setAttribute('stroke-width', '7');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-dasharray', '2 15');
      svg.appendChild(path);
    }
    trail.appendChild(svg);
  }

  function questDuoTrail(st) {
    var wrap = el('div', 'dbq-duo-trail');

    if (!st.chain.length) {
      var empty = el('div', 'dbq-duo-empty');
      empty.appendChild(el('span', 'dbq-duo-empty-ico', '🗺️'));
      empty.appendChild(el('strong', null, trText('q.noQuestTitle')));
      empty.appendChild(el('span', null, trText('q.noQuestCoach')));
      empty.appendChild(button('dbq-ghost', trText('q.demoButton'), function () {
        questSeedDemo();
        questRefreshView();
        showToast(trText('q.demoToast'), 'is-ok');
      }));
      wrap.appendChild(empty);
      return wrap;
    }

    var current = -1;
    for (var i = 0; i < st.chain.length; i++) {
      if (!st.dayMap[st.chain[i].id]) {
        current = i;
        break;
      }
    }

    for (var k = 0; k < st.chain.length; k++) {
      var quest = st.chain[k];
      var status = st.dayMap[quest.id] ? 'done' : (k === current ? 'current' : 'locked');
      wrap.appendChild(questDuoStop(quest, status, k, st.chain.length));
    }

    if (current < 0) {
      var finish = el('div', 'dbq-duo-stop dbq-duo-stop--left is-finish');
      finish.appendChild(el('div', 'dbq-duo-finish-node', '🏆'));
      var finishLabel = el('div', 'dbq-duo-label');
      finishLabel.appendChild(el('strong', null, trText('q.finishTitle')));
      finishLabel.appendChild(el('span', null, trText('q.finishSub', { days: questRefreshStreak().count })));
      finish.appendChild(finishLabel);
      wrap.appendChild(finish);
    }
    return wrap;
  }

  function questDuoPanel(streak, st) {
    var app = el('div', 'dbq-duo-app' + (st.allDone ? ' is-clear' : ''));
    app.appendChild(questDuoTopbar(streak, st));
    app.appendChild(questDuoTrail(st));
    app.appendChild(questDuoNav(st));

    if (win.requestAnimationFrame) {
      win.requestAnimationFrame(function () {
        questDuoDrawLinks(app);
        if (questScrollArmed) {
          questScrollArmed = false;
          win.setTimeout(questScrollToCurrent, 140);
        }
      });
    } else {
      questDuoDrawLinks(app);
      if (questScrollArmed) {
        questScrollArmed = false;
        win.setTimeout(questScrollToCurrent, 240);
      }
    }
    return app;
  }

  /* ---------- 关卡详情抽屉 ---------- */

  function questOpen(quest, status, node) {
    if (status === 'locked') {
      if (node) {
        node.classList.remove('is-shake');
        void node.offsetWidth;
        node.classList.add('is-shake');
      }
      showToast(trText('q.locked'), 'is-bad');
      return;
    }
    openQuestSheet(quest, status);
  }

  /* 首页项目分组：按关卡 id 打开（复用既有抽屉/打卡流程）。
     未解锁时沿用 questOpen 的提示；node 可选，用于触发锁定抖动。
     返回 true = 已打开详情/练习抽屉，false = 未解锁或找不到。 */
  function openQuest(questId, node) {
    var chain = questChain();
    var dayMap = questDayMap();
    var phase = questTrackStatus(chain, dayMap);
    var quest = null;
    var status = 'locked';
    for (var i = 0; i < chain.length; i++) {
      if (chain[i].id === questId) {
        quest = chain[i];
        status = phase.statuses[questId] || 'locked';
        break;
      }
    }
    if (!quest) return false;
    if (status === 'locked') {
      questOpen(quest, 'locked', node || null);
      return false;
    }
    questOpen(quest, status, null);
    return true;
  }

  function openQuestSheet(quest, status) {
    var project = questProjectOf(quest);
    var chain = questChain();
    /* 首页按「体能 / 100 米专项」分组：抽屉副标题用组内序号与组内总数（如 1/3） */
    var track = questTrackOf(quest.track, quest.project);
    var index = 0;
    var total = 0;
    for (var i = 0; i < chain.length; i++) {
      if (questTrackOf(chain[i].track, chain[i].project) !== track) continue;
      if (chain[i].id === quest.id) index = total;
      total++;
    }
    if (!total) total = 1; /* 兜底：陈旧引用已不在链里时展示 第 1/1 关 */
    var record = questDayMap()[quest.id] || null;
    var sub = project.icon + ' ' + trProjectLabel(project) + ' · ' + trText('q.part', { index: index + 1, total: total });
    openSheet('dbq-sheet', project.icon, trTitle(quest.title), sub, function (body) {
      body.appendChild(questSheetStatus(status, record, quest));
      body.appendChild(questSheetBrief(quest, project));
      if (status === 'current') {
        if (project.type === 'video') body.appendChild(questVideoAction(quest));
        else if (project.type === 'arcade') body.appendChild(questArcadeAction(quest));
        else body.appendChild(questNumberAction(quest, project));
      } else {
        body.appendChild(questSheetDone(record));
      }
      body.appendChild(el('p', 'dbq-sheet-note', trText('q.sheetNote')));
    }, questSheetHost());
    questSheetRef = { quest: quest, status: status };
  }

  function questSheetStatus(status, record, quest) {
    var wrap = el('div', 'dbq-qstatus is-' + status);
    wrap.appendChild(el('span', 'dbq-qstatus-ico', status === 'done' ? '🏅' : '🎯'));
    var copy = el('div', 'dbq-qstatus-copy');
    copy.appendChild(el('strong', null, status === 'done' ? trText('q.todayDone') : trText('q.todayPending')));
    copy.appendChild(el('span', null, status === 'done'
      ? (record && record.value ? trStoredSummary(record.value) : trText('q.doneBadge'))
      : trText('q.unlockHint')));
    wrap.appendChild(copy);
    return wrap;
  }

  function questSheetBrief(quest, project) {
    var wrap = el('div', 'dbq-qbrief');
    wrap.appendChild(el('p', 'dbq-qbrief-label', trText('q.briefLabel')));
    /* 自定义任务：任务说明优先展示用户填写的 detail；未填时回退项目默认说明 */
    var briefText = quest && quest.custom && quest.detail ? quest.detail : trProjectBrief(project);
    wrap.appendChild(el('p', 'dbq-qbrief-text', briefText));
    var meta = el('div', 'dbq-qbrief-meta');
    meta.appendChild(el('span', null, project.icon + ' ' + trProjectLabel(project)));
    if (quest && quest.coach) meta.appendChild(el('span', null, trText('q.assignedBy', { coach: trRoleName(quest.coach) })));
    /* 所有任务都显示难度 + 完成奖励（随语言本地化） */
    var difficulty = questDifficultyId(quest && quest.difficulty) || 'easy';
    meta.appendChild(el('span', null,
      trText('q.difficulty') + ' ' + trText('difficulty.' + difficulty) + ' · ' + trText('q.reward', { n: questRewardOf(quest) })));
    wrap.appendChild(meta);
    return wrap;
  }

  function questSheetDone(record) {
    var wrap = el('div', 'dbq-qdone');
    wrap.appendChild(el('span', 'dbq-qdone-ico', '✅'));
    var copy = el('div', null);
    copy.appendChild(el('strong', null, trText('q.doneTitle')));
    copy.appendChild(el('span', null, record && record.value ? trStoredSummary(record.value) : trText('q.doneNext')));
    wrap.appendChild(copy);
    return wrap;
  }

  function questParseNumber(text) {
    var raw = String(text || '').replace(/,/g, '.').replace(/[^\d.:]/g, '');
    if (!raw) return null;
    if (raw.indexOf(':') >= 0) {
      var parts = raw.split(':');
      if (parts.length !== 2) return null;
      var minutes = parseFloat(parts[0]);
      var seconds = parseFloat(parts[1]);
      if (!isFinite(minutes) || !isFinite(seconds)) return null;
      return minutes * 60 + seconds;
    }
    var value = parseFloat(raw);
    return isFinite(value) ? value : null;
  }

  function questFormatSeconds(value) {
    var total = Number(value);
    if (!isFinite(total)) return '—';
    if (total < 60) return (Math.round(total * 100) / 100).toFixed(2);
    var minutes = Math.floor(total / 60);
    var rest = total - minutes * 60;
    return minutes + ':' + (rest < 10 ? '0' : '') + (Math.round(rest * 100) / 100).toFixed(2);
  }

  function questFormatResult(project, value) {
    if (project.type === 'strength') return kgText(value) + ' ' + trUnit('kg');
    if (project.type === 'custom') {
      var numeric = Number(value);
      var text = isFinite(numeric) ? String(Math.round(numeric * 100) / 100) : String(value == null ? '' : value);
      var unit = String(project.unit == null ? '' : project.unit).replace(/^\s+|\s+$/g, '') || '次';
      return text + ' ' + trUnit(unit);
    }
    if (project.unit === '米') return (Math.round(value * 100) / 100).toFixed(2) + ' ' + trUnit('米');
    return questFormatSeconds(value) + ' ' + trUnit('秒');
  }

  function questNumberAction(quest, project) {
    var box = el('div', 'dbq-entry');
    box.appendChild(el('p', 'dbq-entry-label', trText('q.resultLabel')));
    var field = el('div', 'dbq-entry-field');
    var input = el('input', 'dbq-entry-input');
    input.type = 'text';
    input.setAttribute('inputmode', 'decimal');
    input.setAttribute('autocomplete', 'off');
    /* 自定义任务：单位 / 输入提示来自任务本身（缺省 次 / 1），其余任务沿用项目配置 */
    var isCustom = !!(quest && quest.custom);
    var unitRaw = isCustom
      ? (String(quest.unit == null ? '' : quest.unit).replace(/^\s+|\s+$/g, '') || project.unit || '次')
      : (project.unit || '');
    input.placeholder = isCustom ? '1' : (project.placeholder || '0');
    field.appendChild(input);
    field.appendChild(el('span', 'dbq-entry-unit', trUnit(unitRaw)));
    box.appendChild(field);

    if (project.presets && project.presets.length) {
      var presets = el('div', 'dbq-presets');
      for (var i = 0; i < project.presets.length; i++) {
        (function (value) {
          presets.appendChild(button('dbq-preset', '+' + value, function () {
            input.value = String(value);
            input.classList.add('is-filled');
          }));
        })(project.presets[i]);
      }
      box.appendChild(presets);
    }

    var save = button('dbtrk-sheet-save dbq-entry-save', trText('q.saveScore'), function () {
      var text = (input.value || '').trim();
      var value = questParseNumber(text);
      if (value === null || value <= 0) {
        input.classList.remove('is-bad');
        void input.offsetWidth;
        input.classList.add('is-bad');
        showToast(trText('q.needScore'), 'is-bad');
        if (typeof input.focus === 'function') input.focus();
        return;
      }
      questSavePerformance(quest, project, value);
    });
    box.appendChild(save);
    win.setTimeout(function () {
      if (typeof input.focus === 'function') input.focus();
    }, 240);
    return box;
  }

  function questVideoAction(quest) {
    var box = el('div', 'dbq-entry dbq-entry--launch');
    box.appendChild(el('p', 'dbq-entry-label', trText('q.videoMeta', { count: QUEST_REELS.length })));
    box.appendChild(button('dbq-launch', trText('q.videoEnter'), function () {
      openReels(quest);
    }));
    box.appendChild(button('dbq-ghost', trText('q.videoDone'), function () {
      questComplete(quest, '🎬 视频学习完成');
    }));
    return box;
  }

  function questArcadeAction(quest) {
    var box = el('div', 'dbq-entry dbq-entry--launch');
    box.appendChild(el('p', 'dbq-entry-label', trText('q.arcadeMeta')));
    var launch = button('dbq-launch', trText('q.arcadeEnter'), function () {
      questLaunchArcade(quest, launch);
    });
    box.appendChild(launch);
    box.appendChild(button('dbq-ghost', trText('q.arcadeDone'), function () {
      questComplete(quest, '🎮 街机训练完成');
    }));
    return box;
  }

  function questLaunchArcade(quest, trigger) {
    var arcade = win.DuoBangArcade;
    if (!arcade || typeof arcade.open !== 'function') {
      showToast(trText('q.arcadeNotReady'), 'is-bad');
      return;
    }
    closeSheet();
    win.setTimeout(function () {
      try {
        arcade.open(trigger || null);
      } catch (error) {
        showToast(trText('q.arcadeFailed'), 'is-bad');
      }
    }, 200);
  }

  function questSavePerformance(quest, project, value) {
    var event = project.eventId ? getEventById(project.eventId) : null;
    var summary = questFormatResult(project, value);
    questSaving = true;
    try {
      if (event) {
        var result = saveRecord({
          eventId: event.id,
          athlete: state.studentName || '我',
          value: value,
          date: todayStr(),
          note: '闯关任务 · ' + quest.title
        });
        if (result && result.record) {
          summary = formatValueWithUnit(result.record.value, event) + (result.isPB ? ' · 新 PB 🎉' : '');
          dispatchSaved(result);
        }
      }
    } catch (error) {
      /* 成绩库写入失败不阻塞打卡 */
    } finally {
      questSaving = false;
    }
    questComplete(quest, summary);
  }

  function questComplete(quest, summary, options) {
    var opts = options || {};
    /* fromSync: 自动同步已经写入打卡记录，但奖励仍按本次新通关结算 */
    var wasDone = quest ? (opts.fromSync ? false : !!questDayMap()[quest.id]) : false;
    if (quest && !opts.skipMark) questMarkDone(quest.id, summary || '✅ 打卡');
    var st = questProgressState();
    var track = quest ? questTrackOf(quest.track, quest.project) : '';
    var reward = quest ? questRewardOf(quest) : 0;
    if (quest && !wasDone && !opts.skipReward) {
      questAddCoins(reward, { kind: 'quest', title: quest.title, track: track, questId: quest.id });
      questCheerAt = Date.now();
      questScrollArmed = true;
    }
    if (!opts.keepSheet) closeSheet();
    if (!st.allDone) {
      /* 进度提示按组内完成数（如 1/3）；「全部通关」的连胜/金币仍按全局链结算（见下方 allDone 分支） */
      var doneTrack = track;
      var trackDone = 0;
      var trackTotal = 0;
      for (var ti = 0; ti < st.chain.length; ti++) {
        if (questTrackOf(st.chain[ti].track, st.chain[ti].project) !== doneTrack) continue;
        trackTotal++;
        if (st.dayMap[st.chain[ti].id]) trackDone++;
      }
      if (trackTotal && trackDone >= trackTotal) {
        showToast(trText('q.toastTrackClear', { done: trackDone, total: trackTotal }), 'is-ok');
      } else if (trackTotal) {
        showToast(trText('q.toastTrackProgress', { done: trackDone, total: trackTotal }), 'is-ok');
      } else {
        showToast(trText('q.toastTrackProgress', { done: st.done, total: st.chain.length }), 'is-ok');
      }
    } else {
      var before = questReadStreak();
      var streak = questBumpStreak();
      var isNew = before.lastDate !== todayStr();
      if (quest && !wasDone) {
        questAddCoins(20, { kind: 'bonus', title: trText('q.bonusTitle'), track: track, questId: quest.id });
      }
      if (isNew && streak.count > 0) {
        showToast(trText('q.toastAllClear', { days: streak.count }), 'is-pb');
        questCelebrate(streak.count);
      } else {
        showToast(trText('q.toastAllDone'), 'is-pb');
      }
    }
    /* 完成事件：数据已落盘、抽屉已关闭；监听方（首页 / 奖励动画等）可安全刷新或提示 */
    if (quest) {
      try {
        if (win && typeof win.CustomEvent === 'function') {
          win.dispatchEvent(new win.CustomEvent('duobang:quest-completed', {
            detail: {
              questId: quest.id,
              title: quest.title,
              track: track,
              project: quest.project,
              custom: !!quest.custom,
              difficulty: questDifficultyId(quest.difficulty) || 'easy',
              reward: reward,
              summary: summary == null ? '' : String(summary),
              date: todayStr()
            }
          }));
        }
      } catch (error) {
        /* 事件派发失败不影响通关 */
      }
    }
    questRefreshView();
  }

  /* ---------- 全屏撒花 ---------- */

  function questCelebrate(days) {
    if (!doc || !doc.body) return;
    if (questFxNode && questFxNode.parentNode) questFxNode.parentNode.removeChild(questFxNode);
    var overlay = el('div', 'dbq-fx');
    overlay.setAttribute('aria-hidden', 'true');
    var card = el('div', 'dbq-fx-card');
    card.appendChild(el('span', 'dbq-fx-ico', '🎉'));
    card.appendChild(el('strong', 'dbq-fx-title', trText('q.celebrateTitle')));
    card.appendChild(el('span', 'dbq-fx-sub', trText('q.celebrateSub', { days: days || 1 })));
    overlay.appendChild(card);

    var colors = ['#fbbf24', '#22c55e', '#38bdf8', '#f472b6', '#a78bfa', '#fb7185', '#fde68a'];
    for (var i = 0; i < 68; i++) {
      var piece = el('i', 'dbq-confetti');
      piece.style.left = ((i * 17) % 100) + '%';
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = ((i % 14) * 0.08).toFixed(2) + 's';
      piece.style.animationDuration = (2 + (i % 7) * 0.22).toFixed(2) + 's';
      piece.style.width = (6 + (i % 4) * 3) + 'px';
      piece.style.height = (10 + (i % 5) * 4) + 'px';
      overlay.appendChild(piece);
    }
    doc.body.appendChild(overlay);
    questFxNode = overlay;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([18, 40, 18, 40, 60]);
      }
    } catch (error) {
      /* 震动不可用：忽略 */
    }
    win.setTimeout(function () {
      overlay.classList.add('is-out');
      win.setTimeout(function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (questFxNode === overlay) questFxNode = null;
      }, 520);
    }, 3400);
  }

  /* ---------- 抖音式视频教学流 ---------- */

  function openReels(quest) {
    if (!doc || !doc.body) return;
    if (questReelCleanup) questReelCleanup();
    closeSheet();

    var overlay = el('div', 'dbq-reels');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', trText('q.reelsAria'));

    var track = el('div', 'dbq-reels-track');
    for (var i = 0; i < QUEST_REELS.length; i++) {
      var reel = QUEST_REELS[i];
      var shownReel = trReel(reel, i);
      var slide = el('section', 'dbq-reel');
      slide.appendChild(el('div', 'dbq-reel-art', reel.icon));
      var rail = el('div', 'dbq-reel-rail');
      rail.appendChild(el('span', null, '❤️'));
      rail.appendChild(el('span', null, '💬'));
      rail.appendChild(el('span', null, '↗️'));
      slide.appendChild(rail);
      var copy = el('div', 'dbq-reel-copy');
      copy.appendChild(el('span', 'dbq-reel-tag', shownReel.tag));
      copy.appendChild(el('strong', 'dbq-reel-title', shownReel.title));
      var lines = el('ul', 'dbq-reel-lines');
      for (var l = 0; l < shownReel.lines.length; l++) lines.appendChild(el('li', null, shownReel.lines[l]));
      copy.appendChild(lines);
      copy.appendChild(el('span', 'dbq-reel-tip', shownReel.tip));
      slide.appendChild(copy);
      slide.appendChild(el('div', 'dbq-reel-progress'));
      track.appendChild(slide);
    }
    overlay.appendChild(track);

    var top = el('div', 'dbq-reels-top');
    var titleEl = el('span', 'dbq-reels-title', trText('q.reelsTitle', {
      title: quest ? trTitle(quest.title) : trText('q.reelsTrainTips')
    }));
    top.appendChild(titleEl);
    var counter = el('span', 'dbq-reels-count', '1/' + QUEST_REELS.length);
    top.appendChild(counter);
    overlay.appendChild(top);

    var closeBtn = button('dbq-reels-close', '✕', function () {
      destroy();
    });
    closeBtn.setAttribute('aria-label', trText('q.reelsCloseAria'));
    overlay.appendChild(closeBtn);

    var bar = el('div', 'dbq-reels-bar');
    bar.appendChild(el('span', 'dbq-reels-hint', trText('q.reelsHint', { count: QUEST_REELS.length })));
    bar.appendChild(button('dbq-reels-finish', trText('q.reelsFinish'), function () {
      destroy();
      if (quest) {
        questComplete(quest, '🎬 视频学习完成');
      } else {
        showToast(trText('q.reelsWatched'), 'is-ok');
      }
    }));
    overlay.appendChild(bar);

    doc.body.appendChild(overlay);
    win.setTimeout(function () {
      overlay.classList.add('is-in');
    }, 16);

    var onScroll = function () {
      var size = track.clientHeight || 1;
      var index = Math.round(track.scrollTop / size);
      if (index < 0) index = 0;
      if (index > QUEST_REELS.length - 1) index = QUEST_REELS.length - 1;
      counter.textContent = (index + 1) + '/' + QUEST_REELS.length;
      var reel = QUEST_REELS[index];
      if (reel) {
        var scrollReel = trReel(reel, index);
        titleEl.textContent = trText('q.reelsScrollTitle', {
          tag: scrollReel.tag,
          title: quest ? trTitle(quest.title) : trText('q.reelsTrainTips')
        });
      }
    };
    var onKey = function (event) {
      if (event.key === 'Escape' || event.key === 'Esc') {
        event.preventDefault();
        event.stopPropagation();
        destroy();
      }
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    win.addEventListener('keydown', onKey, true);

    function destroy() {
      win.removeEventListener('keydown', onKey, true);
      track.removeEventListener('scroll', onScroll);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      questReelCleanup = null;
    }

    questReelCleanup = destroy;
    if (typeof closeBtn.focus === 'function') closeBtn.focus();
  }

  /* ---------- 教练端：巨大「布置今日训练」卡片 ---------- */

  function questCoachCard(nav) {
    var chain = questChain();
    var card = button('dbq-coach', null, function () {
      if (typeof nav === 'function') {
        nav('publish', 'coach');
        return;
      }
      state.view = 'publish';
      state.role = 'coach';
      renderActiveView();
    });
    card.setAttribute('aria-label', trText('q.coachAria'));
    card.appendChild(el('span', 'dbq-coach-ico', '📝'));
    var copy = el('div', 'dbq-coach-copy');
    copy.appendChild(el('strong', 'dbq-coach-title', trText('q.coachTitle')));
    copy.appendChild(el('span', 'dbq-coach-desc', trText('q.coachDesc')));
    card.appendChild(copy);
    var meta = el('div', 'dbq-coach-meta');
    meta.appendChild(el('span', 'dbq-coach-badge', chain.length
      ? trText('q.coachBadge', { n: chain.length })
      : trText('q.coachBadgeEmpty')));
    meta.appendChild(el('span', 'dbq-coach-arrow', '→'));
    card.appendChild(meta);
    return card;
  }

  function renderPublish(section) {
    var chain = questChain();
    var project = questProject(state.questProject);

    var hero = el('div', 'dbq-pub-hero');
    hero.appendChild(el('span', 'dbq-pub-hero-ico', '📝'));
    var heroCopy = el('div', 'dbq-pub-hero-copy');
    heroCopy.appendChild(el('strong', null, trText('q.pubNew')));
    heroCopy.appendChild(el('span', null, trText('q.pubNewSub')));
    hero.appendChild(heroCopy);
    hero.appendChild(el('span', 'dbq-pub-hero-count', trText('q.pubCount', { n: chain.length })));
    section.appendChild(hero);

    var form = el('div', 'dbq-pub-form');

    var nameWrap = el('label', 'dbq-pub-field');
    nameWrap.appendChild(el('span', 'dbq-pub-label', trText('q.pubName')));
    var nameInput = el('input', 'dbtrk-input dbq-pub-input');
    nameInput.type = 'text';
    nameInput.maxLength = 24;
    nameInput.placeholder = trText('q.pubNamePlaceholder');
    nameInput.value = state.questTitle || '';
    nameInput.addEventListener('input', function () {
      state.questTitle = nameInput.value;
    });
    nameWrap.appendChild(nameInput);
    form.appendChild(nameWrap);

    var projWrap = el('div', 'dbq-pub-field');
    projWrap.appendChild(el('span', 'dbq-pub-label', trText('q.pubProject')));
    var chips = el('div', 'dbq-chips');
    for (var i = 0; i < QUEST_PROJECTS.length; i++) {
      (function (item) {
        var active = item.id === project.id;
        var chip = button('dbq-chip' + (active ? ' is-active' : ''), item.icon + ' ' + trProjectLabel(item), function () {
          state.questProject = item.id;
          questRefreshView();
        });
        chip.setAttribute('aria-pressed', active ? 'true' : 'false');
        chips.appendChild(chip);
      })(QUEST_PROJECTS[i]);
    }
    projWrap.appendChild(chips);
    projWrap.appendChild(el('p', 'dbq-pub-tip', project.icon + ' ' + trProjectBrief(project)));
    form.appendChild(projWrap);

    var actions = el('div', 'dbq-pub-actions');
    var publishBtn = button('dbq-pub-btn', trText('q.pubPublish'), function () {
      var title = cleanNote(state.questTitle).slice(0, 24);
      if (!title) {
        nameInput.classList.remove('is-bad');
        void nameInput.offsetWidth;
        nameInput.classList.add('is-bad');
        showToast(trText('q.pubNeedName'), 'is-bad');
        if (typeof nameInput.focus === 'function') nameInput.focus();
        return;
      }
      questPublish(title, state.questProject);
      state.questTitle = '';
      questRefreshView();
      showToast(trText('q.pubDone', { title: title }), 'is-ok');
    });
    actions.appendChild(publishBtn);
    if (chain.length) {
      actions.appendChild(button('dbq-ghost', trText('q.pubUndo'), function () {
        var last = chain[chain.length - 1];
        questRemove(last.id);
        questRefreshView();
        showToast(trText('q.pubUndone', { title: trTitle(last.title) }), '');
      }));
    }
    form.appendChild(actions);
    section.appendChild(form);

    var preview = el('div', 'dbq-pub-preview');
    preview.appendChild(el('p', 'dbq-pub-label', trText('q.pubPreview')));
    if (!chain.length) {
      preview.appendChild(el('p', 'dbq-pub-empty', trText('q.pubEmpty')));
    } else {
      var line = el('div', 'dbq-pub-line');
      for (var s = 0; s < chain.length; s++) {
        var step = el('span', 'dbq-pub-step');
        step.appendChild(el('b', null, String(s + 1)));
        step.appendChild(el('span', null, questProjectOf(chain[s]).icon + ' ' + trTitle(chain[s].title)));
        line.appendChild(step);
      }
      preview.appendChild(line);
    }
    section.appendChild(preview);

    if (chain.length) {
      var listCard = el('div', 'dbq-pub-list');
      listCard.appendChild(el('p', 'dbq-pub-label', trText('q.pubList', { n: chain.length })));
      for (var r = 0; r < chain.length; r++) {
        (function (quest, index) {
          var row = el('div', 'dbq-pub-row');
          row.appendChild(el('span', 'dbq-pub-row-index', String(index + 1)));
          var info = el('div', 'dbq-pub-row-info');
          info.appendChild(el('strong', null, trTitle(quest.title)));
          info.appendChild(el('span', null, questProjectOf(quest).icon + ' ' + trProjectLabel(questProjectOf(quest))));
          row.appendChild(info);
          row.appendChild(button('dbq-pub-row-del', trText('q.pubDelete'), function () {
            questRemove(quest.id);
            questRefreshView();
            showToast(trText('q.pubDeleted', { title: trTitle(quest.title) }), '');
          }));
          listCard.appendChild(row);
        })(chain[r], r);
      }
      section.appendChild(listCard);
    }

    section.appendChild(el('p', 'dbtrk-desk-note dbq-pub-note',
      trText('q.pubNote')));
  }

  /* ---------- 与成绩库联动：跑完 100 米 / 录入成绩自动通关 ---------- */

  function questSyncFromRecord(record) {
    if (!record || !record.eventId) return;
    /* 本人正在录入成绩时由 questSavePerformance 收尾，避免同一次录入重复通关 */
    if (questSaving) return;
    var chain = questChain();
    var dayMap = questDayMap();
    var last = null;
    var marked = [];
    for (var i = 0; i < chain.length; i++) {
      var quest = chain[i];
      if (dayMap[quest.id]) continue;
      var project = questProjectOf(quest);
      if (!project.eventId || project.eventId !== record.eventId) continue;
      var event = getEventById(project.eventId);
      questMarkDone(quest.id, formatValueWithUnit(record.value, event) + ' · 自动同步');
      dayMap[quest.id] = true;
      marked.push(quest);
      last = quest;
    }
    if (last) {
      /* 自动同步通关的每个关卡也按难度发金币，全清奖励由 questComplete 统一结算 */
      for (var m = 0; m < marked.length; m++) {
        var autoQuest = marked[m];
        questAddCoins(questRewardOf(autoQuest), {
          kind: 'quest',
          title: autoQuest.title,
          track: questTrackOf(autoQuest.track, autoQuest.project),
          questId: autoQuest.id
        });
      }
      questComplete(last, null, { skipMark: true, fromSync: true, skipReward: true });
    }
  }

  function bindQuestSync() {
    if (questSyncBound || !win || typeof win.addEventListener !== 'function') return;
    questSyncBound = true;
    win.addEventListener('duobang:track-saved', function (event) {
      var record = event && event.detail ? event.detail.record : null;
      questSyncFromRecord(record);
    });
  }

  bindQuestSync();

  function bindQuestLang() {
    if (questLangBound || !win || typeof win.addEventListener !== 'function') return;
    questLangBound = true;
    win.addEventListener('duobang:lang-changed', function () {
      try {
        if (activeSheet && questSheetRef) {
          var ref = questSheetRef;
          openQuestSheet(ref.quest, ref.status);
          return;
        }
        questRefreshView();
      } catch (error) {
        /* 语言切换重绘失败：保留当前视图 */
      }
    });
  }

  bindQuestLang();

  /* ---------- 2027 冠军主场内嵌的闯关面板（学员 / 教练 双面板） ---------- */

  function questHubNav(view, role) {
    openFeature(view, { role: role || 'student', returnRole: role || 'student', isolated: true });
  }

  function questHubCoach() {
    var wrap = el('div', 'dbq-hub-coach');
    wrap.appendChild(questCoachCard(questHubNav));

    var chain = questChain();
    var board = el('div', 'dbq-hub-card');
    board.appendChild(el('p', 'dbq-hub-card-title', trText('q.hubCoachTitle', {
      value: chain.length ? trText('q.pubCount', { n: chain.length }) : trText('q.coachBadgeEmpty')
    })));
    if (!chain.length) {
      board.appendChild(el('p', 'dbq-hub-card-empty', trText('q.hubCoachEmpty')));
    } else {
      var line = el('div', 'dbq-pub-line');
      for (var i = 0; i < chain.length; i++) {
        var step = el('span', 'dbq-pub-step' + (i === 0 ? ' is-first' : ''));
        step.appendChild(el('b', null, String(i + 1)));
        step.appendChild(el('span', null, questProjectOf(chain[i]).icon + ' ' + trTitle(chain[i].title)));
        line.appendChild(step);
      }
      board.appendChild(line);
    }
    wrap.appendChild(board);

    var quick = el('div', 'dbq-hub-card');
    quick.appendChild(el('p', 'dbq-hub-card-title', trText('q.hubCoachQuick')));
    var row = el('div', 'dbq-links-row');
    row.appendChild(button('dbq-link-btn', trText('q.hubCompare'), function () {
      questHubNav('compare', 'coach');
    }));
    row.appendChild(button('dbq-link-btn', trText('q.hubGoals'), function () {
      questHubNav('goals', 'coach');
    }));
    row.appendChild(button('dbq-link-btn', trText('q.hubGym'), function () {
      questHubNav('gym', 'coach');
    }));
    quick.appendChild(row);
    quick.appendChild(el('p', 'dbq-hub-tip', trText('q.hubTip')));
    wrap.appendChild(quick);
    return wrap;
  }

  function renderQuestHub(container, roleKey) {
    if (!container || !doc) return;
    clearNode(container);
    var isCoach = roleKey === 'coach';
    container.classList.toggle('is-coach', isCoach);
    container.classList.toggle('is-student', !isCoach);
    if (isCoach) {
      container.appendChild(questHubCoach());
      return;
    }
    var streak = questRefreshStreak();
    var st = questProgressState();
    container.appendChild(questDuoPanel(streak, st));
  }

  /* ---------- 对外 API ---------- */

  win.DuoBangTrack = {
    version: API_VERSION,
    events: EVENTS,
    categories: CATEGORIES,
    openFeature: openFeature,
    close: closeDesk,
    getRecords: getRecords,
    /* 对外入口：写入后广播事件，街机 / 冠军 Hub 的成绩也能自动打完闯关节点 */
    saveRecord: function (input) {
      var result = saveRecord(input);
      if (result && result.record) dispatchSaved(result);
      return result;
    },
    getPBs: getPBs,
    parsePerformance: parsePerformance,
    getEventById: getEventById,
    formatValue: formatValue,
    bestRecord: bestRecord,
    gymLifts: GYM_LIFTS,
    getGymRecords: getGymRecords,
    gymPB: gymPB,
    saveGymRecord: saveGymRecord,
    getGoals: getGoalsFor,
    getGoal: getGoal,
    setGoal: setGoal,
    clearGoal: clearGoal,
    goalProgress: goalProgress,
    publishQuest: questPublish,
    updateQuest: updateQuest,
    getQuests: questChain,
    removeQuest: questRemove,
    /* 首页项目分组（体能 / 100 米 / 任意自定义分组）：状态 + 打开关卡 + 示例数据 */
    getHomeState: function (extraTracks) { return questHomeState(extraTracks); },
    openQuest: openQuest,
    seedDemo: questSeedDemo,
    completeQuest: function (questId, summary) {
      var chain = questChain();
      for (var qi = 0; qi < chain.length; qi++) {
        if (chain[qi].id === questId) {
          questComplete(chain[qi], summary || '✅ 打卡');
          return true;
        }
      }
      return false;
    },
    getStreak: questRefreshStreak,
    /* 金币流水与难度奖励：余额仍走 duobang_quest_coins */
    getCoinHistory: getCoinHistory,
    addCoins: function (amount, meta) { return questAddCoins(amount, meta); },
    rewardForDifficulty: questRewardForDifficulty,
    /* 2027 冠军主场内嵌面板：把闯关地图直接渲染到主场里 */
    renderQuestHub: renderQuestHub,
    isOpen: function () { return state.open; }
  };
})();
/* ============================================================
   2027 冠军田径 Hub · Athlete Hub 控制器
   ------------------------------------------------------------
   上半屏锁定 3D 田径场，下半屏四大核心功能：
   · 2027 冠军倒计时
   · 训练日历（金色训练点 / 红色目标点）
   · 装备军火库（已有装备 + 目标装备攒钱进度）
   · 八项全能极简成绩录入（大数字键盘 / 自动 PB）
   · 抖音黑金战报（html2canvas / 本地 Canvas 兜底）
   只读写本页 DOM 与 localStorage，不修改 3D 渲染核心。
   ============================================================ */
(function () {
  'use strict';

  var VERSION = '1.0.0';
  var STORE_KEY = 'duobang_athlete_hub_v1';
  var SCENE_KEY = 'duobang_island_scene';
  var TARGET_KEY = '2027-08-01';
  var TARGET_DATE = new Date(2027, 7, 1, 0, 0, 0, 0);
  var TARGET_LABEL = '2027 全国独中田径赛';
  var DAY_MS = 86400000;
  var SCENE_INDEX = 1;
  var WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  var FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC","Helvetica Neue",Arial,sans-serif';

  var FALLBACK_EVENTS = [
    { id: '100m', name: '100 米', short: '100M', unit: 's', decimals: 2, icon: '🏁' },
    { id: 'long_jump', name: '跳远', short: 'LONG JUMP', unit: 'm', decimals: 2, icon: '🏖️' },
    { id: 'shot_put', name: '铅球', short: 'SHOT PUT', unit: 'm', decimals: 2, icon: '⚫' },
    { id: 'high_jump', name: '跳高', short: 'HIGH JUMP', unit: 'm', decimals: 2, icon: '🧗' },
    { id: '110m_hurdles', name: '110 米栏', short: '110M H', unit: 's', decimals: 2, icon: '🚧' },
    { id: 'discus', name: '铁饼', short: 'DISCUS', unit: 'm', decimals: 2, icon: '🥏' },
    { id: 'javelin', name: '标枪', short: 'JAVELIN', unit: 'm', decimals: 2, icon: '🏹' },
    { id: '1500m', name: '1500 米', short: '1500M', unit: 's', decimals: 2, icon: '⏱️' }
  ];

  var OCTATHLON = ['100m', 'long_jump', 'shot_put', 'high_jump', '110m_hurdles', 'discus', 'javelin', '1500m'];

  var SCORE_TABS = [
    { id: 'track', label: '径赛', categories: ['track', 'other'] },
    { id: 'jump', label: '跳跃', categories: ['jump'] },
    { id: 'throw', label: '投掷', categories: ['throw'] }
  ];

  var OWNED_GEAR = [
    { emoji: '👟', name: '跑鞋', desc: '日常训练 / 公路慢跑' },
    { emoji: '💨', name: '打气泵', desc: '训练后恢复与放松' },
    { emoji: '🎥', name: 'DJI Action 4', desc: '记录每一次起跑与突破' }
  ];

  var GEAR_TARGETS = [
    { id: 'spikes', emoji: '👟', name: '顶级碳板钉鞋', desc: '起跑与冲刺的最后一毫秒' },
    { id: 'ointment', emoji: '🧴', name: '药膏', desc: '训练后的恢复装备' },
    { id: 'massager', emoji: '💪', name: '筋膜枪', desc: '放松小腿与后链' }
  ];

  var VIEW_META = {
    calendar: { icon: '📅', title: '训练日历', sub: 'TRAINING CALENDAR' },
    gear: { icon: '👟', title: '装备军火库', sub: 'GEAR ARSENAL' },
    entry: { icon: '🏃', title: '成绩与目标', sub: 'SCORES & GOALS' },
    poster: { icon: '🔥', title: '抖音高燃战报', sub: 'VIRAL POSTER' }
  };

  var state = {
    inited: false,
    store: null,
    calYear: 0,
    calMonth: 0,
    selectedDate: '',
    activeEventId: OCTATHLON[0],
    entryBuffer: '',
    scoreTab: 'track',
    scoreEventId: '',
    scorePage: 'list',
    scoreMode: 'score',
    scoreBuffer: '',
    scoreFlashTimer: null,
    goldFlashTimer: null,
    pbs: {},
    pbsList: [],
    busy: false,
    lastForce: 0,
    lastFocus: null,
    view: '',
    questRole: 'student',
    questPaint: null
  };

  var ui = {};
  var trackApi = null;
  var toastTimer = null;

  /* ---------------- 语言（zh / en / ms，缺省回退中文） ---------------- */

  var HTXT = {
    zh: {
      'hub.title': '2027 冠军主场',
      'hub.foot': '2027 全国独中田径赛 · 目标日 2027.08.01',
      'hub.arcadeMeta': '100米 · 单机挑战',
      'view.calendar': '训练日历',
      'view.gear': '装备军火库',
      'view.entry': '成绩与目标',
      'view.poster': '抖音高燃战报',
      'view.arcade': '街机训练营',
      'row.open.calendar': '打开训练日历',
      'row.open.gear': '打开装备军火库',
      'row.open.entry': '打开成绩与目标',
      'row.open.poster': '生成抖音高燃战报',
      'row.open.arcade': '打开街机训练营',
      'shell.close': '关闭面板',
      'unit.seconds': '秒',
      'unit.meters': '米',
      'unit.kg': 'kg',
      'unit.pts': '分',
      'cal.prev': '上个月',
      'cal.next': '下个月',
      'cal.gridAria': '训练日历',
      'cal.wd.0': '日',
      'cal.wd.1': '一',
      'cal.wd.2': '二',
      'cal.wd.3': '三',
      'cal.wd.4': '四',
      'cal.wd.5': '五',
      'cal.wd.6': '六',
      'cal.legendLog': '有训练记录',
      'cal.legendDeadline': '目标截止日',
      'cal.today': '回到今天',
      'cal.hint': '点击任意日期，记录当天的训练状态或成绩。',
      'cal.logged': '有训练记录',
      'cal.deadlineSuffix': '目标截止日',
      'cal.title': '{year} 年 {month} 月',
      'cal.summary': '本月 {count} 练',
      'day.title': '{year} 年 {month} 月 {day} 日',
      'day.closeAria': '关闭记录面板',
      'day.moodLabel': '今天状态',
      'day.noteLabel': '训练状态 / 感受',
      'day.scoreLabel': '今日成绩（可选）',
      'day.moodHot': '🔥 火热',
      'day.moodOk': '🙂 正常',
      'day.moodTired': '😮‍💨 疲劳',
      'day.moodRecover': '🤕 恢复',
      'day.notePh': '例如：起跑节奏不错，后程有点紧…',
      'day.eventAria': '选择项目',
      'day.valuePh': '成绩',
      'day.valueAria': '今日成绩',
      'day.deadline': '标记为目标截止日（日历红点）',
      'day.deadlineFixed': '2027 全国独中田径赛目标日（固定）',
      'day.delete': '清除当天记录',
      'day.save': '保存记录',
      'day.optionNone': '不记录成绩',
      'day.groupTrack': '径赛',
      'day.groupJump': '跳跃',
      'day.groupThrow': '投掷',
      'day.groupOther': '全能 · 竞走',
      'day.toastNeedValue': '请填写有效成绩，或把项目改为「不记录成绩」',
      'day.toastPickEvent': '请先选择成绩项目',
      'day.toastNoPb': 'PB 系统尚未加载，请稍后重试',
      'day.toastSaveFail': '成绩保存失败，请检查数值',
      'day.toastFirstPb': '🎉 首个 PB 已记录！',
      'day.toastNewPb': '🔥 新 PB 已记录！',
      'day.toastSavedBoth': '✅ 已保存当天训练与成绩',
      'day.toastSavedMood': '✅ 已保存当天训练状态',
      'day.toastSaved': '✅ 已保存当天记录',
      'day.toastCleared': '已清除当天记录',
      'toast.storeFull': '存储空间不足，暂时无法保存',
      'meta.calendar': '累计 {total} 天 · 本月 {month} 练',
      'meta.calendarEmpty': '开始记录第一天',
      'meta.gear': '攒钱 {avg}% · {done}/{total} 达成',
      'meta.entryPb': 'PB {pb}/{total}',
      'meta.goalSuffix': ' · 目标 {goals}',
      'meta.entryEmpty': '{total} 项 · 待录入',
      'meta.latest': '最新 · {name}',
      'meta.posterAction': '一键生成黑金海报',
      'gear.ownedTitle': '已有装备',
      'gear.targetTitle': '目标装备',
      'gear.hint': '每点一次「+10%」记录一笔攒钱进度，满 100% 就入手。',
      'gear.o0.name': '跑鞋',
      'gear.o0.desc': '日常训练 / 公路慢跑',
      'gear.o1.name': '打气泵',
      'gear.o1.desc': '训练后恢复与放松',
      'gear.o2.name': 'DJI Action 4',
      'gear.o2.desc': '记录每一次起跑与突破',
      'gear.t0.name': '顶级碳板钉鞋',
      'gear.t0.desc': '起跑与冲刺的最后一毫秒',
      'gear.t1.name': '药膏',
      'gear.t1.desc': '训练后的恢复装备',
      'gear.t2.name': '筋膜枪',
      'gear.t2.desc': '放松小腿与后链',
      'gear.progressAria': '{name}攒钱进度',
      'gear.done': '🎉 可以入手了！',
      'gear.left': '还差 {pct}%',
      'gear.achieved': '已达成',
      'gear.toastDone': '🎉 {name} 可以入手了！',
      'gear.toastProgress': '{name} 攒钱进度 {pct}%',
      'score.tabs.track': '径赛',
      'score.tabs.jump': '跳跃',
      'score.tabs.throw': '投掷',
      'score.listAria': '田径项目列表',
      'score.otherHead': '全能 · 竞走',
      'score.ariaPb': '，PB {value}',
      'score.ariaNoPb': '，暂无 PB',
      'score.back': '← 全部项目',
      'score.pbLabel': '历史 PB',
      'score.targetLabel': '目标成绩',
      'score.targetStateNone': '未设置',
      'score.targetStateAchieved': '已达标',
      'score.targetStateDoing': '进行中',
      'score.gapNone': '尚未设置目标',
      'score.gapNoRecord': '先录入一次成绩',
      'score.gapAchieved': '已达标 · 超出 {value}',
      'score.gapBehind': '距离目标还差 {value}',
      'score.changeGoal': '🎯 修改目标',
      'score.setGoal': '🎯 设置目标',
      'score.add': '➕ 录入新成绩',
      'score.keyEditGoal': '修改目标',
      'score.keyLog': '录入新成绩',
      'score.hintGoalCurrent': '当前目标 {value}',
      'score.hintNoGoal': '当前未设置目标',
      'score.hintPbCurrent': '当前 PB {value}',
      'score.hintNoPb': '当前 PB --',
      'score.keySaveGoal': '确认目标',
      'score.keySaveScore': '确认成绩',
      'score.keyBack': '← 返回',
      'score.keypadAria': '成绩数字键盘',
      'score.keyClear': '清空',
      'score.keySave': '确认',
      'score.keyBackspace': '退格',
      'score.flashNeedValue': '先输入成绩',
      'score.flashPositive': '成绩必须大于 0',
      'score.flashGoalFail': '目标保存失败，请检查数值',
      'score.flashSaveFail': '保存失败，请稍后重试',
      'score.flashGoalUpdated': '🎯 目标已更新为 {value}',
      'score.flashFirstPb': '🎉 首个 PB！{name} {value}',
      'score.flashNewPb': '🔥 新 PB！{value} · 上次 {prev}',
      'score.flashSaved': '已记录 {value}',
      'poster.panelWaiting': '最新 PB：等待录入',
      'poster.panelLatest': '最新 PB：{list}',
      'poster.fillWaiting': '等待首次录入',
      'poster.generate': '🔥 生成抖音战报',
      'poster.busy': '生成中…',
      'poster.toastTemplateMissing': '海报模板缺失',
      'poster.toastFail': '海报生成失败，请重试',
      'poster.toastFallback': '已用本地绘制生成战报，可直接保存',
      'poster.toastReady': '战报已生成，点「保存图片」发抖音',
      'poster.toastNothing': '还没有可保存的战报',
      'poster.toastDownload': '📥 图片已开始下载',
      'poster.quote': '把每一秒，练成冠军的底色。',
      'poster.quoteInline': '“把每一秒，练成冠军的底色。”',
      'poster.actions': '黑金电竞风 · 自动带上最新 1-2 个 PB · 720×1280 高清图',
      'poster.hint': '生成后可直接保存图片，发抖音 / 小红书 / 朋友圈。',
      'poster.miniPrefix': '距离冠军还有 ',
      'poster.miniSuffix': ' 天',
      'poster.head.l1': '距离冠军',
      'poster.head.l2': '还有 ',
      'poster.head.unit': ' 天',
      'poster.eyebrow': '全国独中田径赛 · 冠军目标',
      'poster.canvas.l1': '距离冠军',
      'poster.canvas.l2': '还有',
      'poster.canvas.unit': '天',
      'poster.canvas.foot': 'TRACK & FIELD · 八项全能',
      'poster.canvas.tags': '#2027冠军 #DuoBang',
      'preview.title': '你的 2027 战报',
      'preview.panelAria': '战报预览',
      'preview.closeAria': '关闭预览',
      'preview.imgAlt': 'DuoBang 2027 冠军战报',
      'preview.save': '📥 保存图片',
      'preview.again': '🔁 重新生成',
      'questHub.aria': '闯关训练',
      'questHub.tabStudent': '学员闯关',
      'questHub.tabCoach': '教练布置',
      'questHub.hint': 'Duolingo 式闯关 · 连胜 · 排行榜',
      'questHub.error': '闯关面板加载失败，刷新页面重试'
    },
    en: {
      'hub.title': '2027 Champion Arena',
      'hub.foot': '2027 National Track & Field Championships · Goal day 2027.08.01',
      'hub.arcadeMeta': '100m · Solo challenge',
      'view.calendar': 'Training Calendar',
      'view.gear': 'Gear Arsenal',
      'view.entry': 'Scores & Goals',
      'view.poster': 'Viral Poster',
      'view.arcade': 'Arcade Camp',
      'row.open.calendar': 'Open training calendar',
      'row.open.gear': 'Open gear arsenal',
      'row.open.entry': 'Open scores & goals',
      'row.open.poster': 'Generate viral poster',
      'row.open.arcade': 'Open arcade camp',
      'shell.close': 'Close panel',
      'unit.seconds': 'sec',
      'unit.meters': 'm',
      'unit.kg': 'kg',
      'unit.pts': 'pts',
      'cal.prev': 'Previous month',
      'cal.next': 'Next month',
      'cal.gridAria': 'Training calendar',
      'cal.wd.0': 'S',
      'cal.wd.1': 'M',
      'cal.wd.2': 'T',
      'cal.wd.3': 'W',
      'cal.wd.4': 'T',
      'cal.wd.5': 'F',
      'cal.wd.6': 'S',
      'cal.legendLog': 'Training logged',
      'cal.legendDeadline': 'Goal deadline',
      'cal.today': 'Back to today',
      'cal.hint': 'Tap any date to log the training or result for that day.',
      'cal.logged': 'training logged',
      'cal.deadlineSuffix': 'goal deadline',
      'cal.title': '{month} {year}',
      'cal.summary': '{count} sessions this month',
      'day.title': '{month} {day}, {year}',
      'day.closeAria': 'Close record panel',
      'day.moodLabel': 'Mood today',
      'day.noteLabel': 'Training mood / notes',
      'day.scoreLabel': 'Today result (optional)',
      'day.moodHot': '🔥 Fired up',
      'day.moodOk': '🙂 Normal',
      'day.moodTired': '😮‍💨 Tired',
      'day.moodRecover': '🤕 Recovering',
      'day.notePh': 'e.g. Great start rhythm, a bit tight at the end…',
      'day.eventAria': 'Select event',
      'day.valuePh': 'Result',
      'day.valueAria': 'Today result',
      'day.deadline': 'Mark as goal deadline (calendar red dot)',
      'day.deadlineFixed': '2027 National Track & Field Championships goal day (fixed)',
      'day.delete': 'Clear this day record',
      'day.save': 'Save record',
      'day.optionNone': 'No result',
      'day.groupTrack': 'Track',
      'day.groupJump': 'Jump',
      'day.groupThrow': 'Throw',
      'day.groupOther': 'Combined · Race walk',
      'day.toastNeedValue': 'Enter a valid result, or set the event to No result',
      'day.toastPickEvent': 'Select an event first',
      'day.toastNoPb': 'PB system is not ready yet, try again shortly',
      'day.toastSaveFail': 'Failed to save the result, check the value',
      'day.toastFirstPb': '🎉 First PB recorded!',
      'day.toastNewPb': '🔥 New PB recorded!',
      'day.toastSavedBoth': '✅ Training and result saved',
      'day.toastSavedMood': '✅ Training status saved',
      'day.toastSaved': '✅ Record saved',
      'day.toastCleared': 'Record for this day cleared',
      'toast.storeFull': 'Not enough storage to save right now',
      'meta.calendar': '{total} days logged · {month} this month',
      'meta.calendarEmpty': 'Log your first day',
      'meta.gear': 'Saving {avg}% · {done}/{total} achieved',
      'meta.entryPb': 'PB {pb}/{total}',
      'meta.goalSuffix': ' · Goals {goals}',
      'meta.entryEmpty': '{total} events · none logged',
      'meta.latest': 'Latest · {name}',
      'meta.posterAction': 'Generate black-gold poster',
      'gear.ownedTitle': 'Already owned',
      'gear.targetTitle': 'Saving goals',
      'gear.hint': 'Tap "+10%" each time you set money aside; at 100% it is yours.',
      'gear.o0.name': 'Running shoes',
      'gear.o0.desc': 'Daily training / road jogging',
      'gear.o1.name': 'Air pump',
      'gear.o1.desc': 'Post-training recovery and relaxation',
      'gear.o2.name': 'DJI Action 4',
      'gear.o2.desc': 'Capture every start and breakthrough',
      'gear.t0.name': 'Top carbon-plate spikes',
      'gear.t0.desc': 'The last millisecond of starts and sprints',
      'gear.t1.name': 'Ointment',
      'gear.t1.desc': 'Recovery gear after training',
      'gear.t2.name': 'Massage gun',
      'gear.t2.desc': 'Relax calves and posterior chain',
      'gear.progressAria': '{name} saving progress',
      'gear.done': '🎉 Ready to buy!',
      'gear.left': '{pct}% to go',
      'gear.achieved': 'Achieved',
      'gear.toastDone': '🎉 {name} is ready to buy!',
      'gear.toastProgress': '{name} saving progress {pct}%',
      'score.tabs.track': 'Track',
      'score.tabs.jump': 'Jump',
      'score.tabs.throw': 'Throw',
      'score.listAria': 'Track & field events',
      'score.otherHead': 'Combined · Race walk',
      'score.ariaPb': ', PB {value}',
      'score.ariaNoPb': ', no PB yet',
      'score.back': '← All events',
      'score.pbLabel': 'Personal best',
      'score.targetLabel': 'Goal',
      'score.targetStateNone': 'Not set',
      'score.targetStateAchieved': 'Achieved',
      'score.targetStateDoing': 'In progress',
      'score.gapNone': 'No goal set yet',
      'score.gapNoRecord': 'Log a result first',
      'score.gapAchieved': 'Achieved · ahead by {value}',
      'score.gapBehind': '{value} to goal',
      'score.changeGoal': '🎯 Edit goal',
      'score.setGoal': '🎯 Set goal',
      'score.add': '➕ Log new result',
      'score.keyEditGoal': 'Edit goal',
      'score.keyLog': 'Log new result',
      'score.hintGoalCurrent': 'Current goal {value}',
      'score.hintNoGoal': 'No goal set',
      'score.hintPbCurrent': 'Current PB {value}',
      'score.hintNoPb': 'Current PB --',
      'score.keySaveGoal': 'Confirm goal',
      'score.keySaveScore': 'Confirm result',
      'score.keyBack': '← Back',
      'score.keypadAria': 'Result keypad',
      'score.keyClear': 'Clear',
      'score.keySave': 'Confirm',
      'score.keyBackspace': 'Backspace',
      'score.flashNeedValue': 'Enter a result first',
      'score.flashPositive': 'Result must be greater than 0',
      'score.flashGoalFail': 'Failed to save goal, check the value',
      'score.flashSaveFail': 'Save failed, try again shortly',
      'score.flashGoalUpdated': '🎯 Goal updated to {value}',
      'score.flashFirstPb': '🎉 First PB! {name} {value}',
      'score.flashNewPb': '🔥 New PB! {value} · previous {prev}',
      'score.flashSaved': 'Logged {value}',
      'poster.panelWaiting': 'Latest PB: waiting for a result',
      'poster.panelLatest': 'Latest PB: {list}',
      'poster.fillWaiting': 'Waiting for first result',
      'poster.generate': '🔥 Generate viral poster',
      'poster.busy': 'Generating…',
      'poster.toastTemplateMissing': 'Poster template missing',
      'poster.toastFail': 'Poster generation failed, please retry',
      'poster.toastFallback': 'Poster drawn locally, ready to save',
      'poster.toastReady': 'Poster ready, tap Save image to post',
      'poster.toastNothing': 'No poster to save yet',
      'poster.toastDownload': '📥 Image download started',
      'poster.quote': 'Every second, forged into a champion.',
      'poster.quoteInline': '“Every second, forged into a champion.”',
      'poster.actions': 'Black-gold esports style · auto latest 1-2 PBs · 720×1280 HD',
      'poster.hint': 'Save the image directly after generating and post it to TikTok / Xiaohongshu / Moments.',
      'poster.miniPrefix': 'Days to championship: ',
      'poster.miniSuffix': '',
      'poster.head.l1': 'DAYS TO',
      'poster.head.l2': 'CHAMPION',
      'poster.head.unit': '',
      'poster.eyebrow': 'NATIONAL TRACK & FIELD · CHAMPION GOAL',
      'poster.canvas.l1': 'DAYS TO',
      'poster.canvas.l2': 'CHAMPION',
      'poster.canvas.unit': 'DAYS',
      'poster.canvas.foot': 'TRACK & FIELD · OCTATHLON',
      'poster.canvas.tags': '#2027Champion #DuoBang',
      'preview.title': 'Your 2027 poster',
      'preview.panelAria': 'Poster preview',
      'preview.closeAria': 'Close preview',
      'preview.imgAlt': 'DuoBang 2027 champion poster',
      'preview.save': '📥 Save image',
      'preview.again': '🔁 Regenerate',
      'questHub.aria': 'Quest training',
      'questHub.tabStudent': 'Student quests',
      'questHub.tabCoach': 'Coach plan',
      'questHub.hint': 'Duolingo-style quests · streaks · leaderboard',
      'questHub.error': 'Quest panel failed to load, refresh the page'
    },
    ms: {
      'hub.title': 'Arena Juara 2027',
      'hub.foot': 'Kejohanan Olahraga Kebangsaan 2027 · Hari sasaran 2027.08.01',
      'hub.arcadeMeta': '100m · Cabaran solo',
      'view.calendar': 'Kalendar Latihan',
      'view.gear': 'Arsenal Peralatan',
      'view.entry': 'Skor & Sasaran',
      'view.poster': 'Poster Viral',
      'view.arcade': 'Kem Arked',
      'row.open.calendar': 'Buka kalendar latihan',
      'row.open.gear': 'Buka arsenal peralatan',
      'row.open.entry': 'Buka skor & sasaran',
      'row.open.poster': 'Jana poster viral',
      'row.open.arcade': 'Buka kem arked',
      'shell.close': 'Tutup panel',
      'unit.seconds': 'saat',
      'unit.meters': 'm',
      'unit.kg': 'kg',
      'unit.pts': 'mata',
      'cal.prev': 'Bulan sebelumnya',
      'cal.next': 'Bulan seterusnya',
      'cal.gridAria': 'Kalendar latihan',
      'cal.wd.0': 'A',
      'cal.wd.1': 'I',
      'cal.wd.2': 'S',
      'cal.wd.3': 'R',
      'cal.wd.4': 'K',
      'cal.wd.5': 'J',
      'cal.wd.6': 'S',
      'cal.legendLog': 'Ada rekod latihan',
      'cal.legendDeadline': 'Tarikh sasaran',
      'cal.today': 'Kembali ke hari ini',
      'cal.hint': 'Ketik mana-mana tarikh untuk merekod latihan atau keputusan hari itu.',
      'cal.logged': 'ada rekod latihan',
      'cal.deadlineSuffix': 'tarikh sasaran',
      'cal.title': '{month} {year}',
      'cal.summary': '{count} sesi bulan ini',
      'day.title': '{day} {month} {year}',
      'day.closeAria': 'Tutup panel rekod',
      'day.moodLabel': 'Keadaan hari ini',
      'day.noteLabel': 'Status latihan / perasaan',
      'day.scoreLabel': 'Keputusan hari ini (pilihan)',
      'day.moodHot': '🔥 Bersemangat',
      'day.moodOk': '🙂 Normal',
      'day.moodTired': '😮‍💨 Penat',
      'day.moodRecover': '🤕 Pemulihan',
      'day.notePh': 'cth. Rentak permulaan bagus, hujung sedikit tegang…',
      'day.eventAria': 'Pilih acara',
      'day.valuePh': 'Keputusan',
      'day.valueAria': 'Keputusan hari ini',
      'day.deadline': 'Tanda sebagai tarikh sasaran (titik merah kalendar)',
      'day.deadlineFixed': 'Hari sasaran Kejohanan Olahraga Kebangsaan 2027 (tetap)',
      'day.delete': 'Padam rekod hari ini',
      'day.save': 'Simpan rekod',
      'day.optionNone': 'Tiada keputusan',
      'day.groupTrack': 'Balapan',
      'day.groupJump': 'Lompatan',
      'day.groupThrow': 'Lontaran',
      'day.groupOther': 'Gabungan · Lumba jalanan',
      'day.toastNeedValue': 'Masukkan keputusan yang sah, atau tukar acara kepada Tiada keputusan',
      'day.toastPickEvent': 'Pilih acara dahulu',
      'day.toastNoPb': 'Sistem PB belum sedia, cuba sebentar lagi',
      'day.toastSaveFail': 'Gagal simpan keputusan, semak nilai',
      'day.toastFirstPb': '🎉 PB pertama direkodkan!',
      'day.toastNewPb': '🔥 PB baharu direkodkan!',
      'day.toastSavedBoth': '✅ Latihan dan keputusan disimpan',
      'day.toastSavedMood': '✅ Status latihan disimpan',
      'day.toastSaved': '✅ Rekod disimpan',
      'day.toastCleared': 'Rekod hari ini dipadam',
      'toast.storeFull': 'Ruang storan tidak cukup untuk menyimpan',
      'meta.calendar': '{total} hari direkod · {month} bulan ini',
      'meta.calendarEmpty': 'Rekod hari pertama anda',
      'meta.gear': 'Simpanan {avg}% · {done}/{total} tercapai',
      'meta.entryPb': 'PB {pb}/{total}',
      'meta.goalSuffix': ' · Sasaran {goals}',
      'meta.entryEmpty': '{total} acara · belum direkod',
      'meta.latest': 'Terkini · {name}',
      'meta.posterAction': 'Jana poster hitam-emas',
      'gear.ownedTitle': 'Sudah dimiliki',
      'gear.targetTitle': 'Sasaran simpanan',
      'gear.hint': 'Tekan "+10%" setiap kali menyimpan; pada 100% ia milik anda.',
      'gear.o0.name': 'Kasut lari',
      'gear.o0.desc': 'Latihan harian / joging jalan raya',
      'gear.o1.name': 'Pam udara',
      'gear.o1.desc': 'Pemulihan dan kelonggaran selepas latihan',
      'gear.o2.name': 'DJI Action 4',
      'gear.o2.desc': 'Rakam setiap permulaan dan kejayaan',
      'gear.t0.name': 'Kasut pancang karbon teratas',
      'gear.t0.desc': 'Milisaat terakhir permulaan dan pecut',
      'gear.t1.name': 'Ubat sapu',
      'gear.t1.desc': 'Peralatan pemulihan selepas latihan',
      'gear.t2.name': 'Pistol urut',
      'gear.t2.desc': 'Longgarkan betis dan rantaian belakang',
      'gear.progressAria': 'Kemajuan simpanan {name}',
      'gear.done': '🎉 Sedia untuk dibeli!',
      'gear.left': '{pct}% lagi',
      'gear.achieved': 'Tercapai',
      'gear.toastDone': '🎉 {name} sedia untuk dibeli!',
      'gear.toastProgress': 'Kemajuan simpanan {name} {pct}%',
      'score.tabs.track': 'Balapan',
      'score.tabs.jump': 'Lompatan',
      'score.tabs.throw': 'Lontaran',
      'score.listAria': 'Senarai acara olahraga',
      'score.otherHead': 'Gabungan · Lumba jalanan',
      'score.ariaPb': ', PB {value}',
      'score.ariaNoPb': ', belum ada PB',
      'score.back': '← Semua acara',
      'score.pbLabel': 'PB peribadi',
      'score.targetLabel': 'Sasaran',
      'score.targetStateNone': 'Belum ditetapkan',
      'score.targetStateAchieved': 'Tercapai',
      'score.targetStateDoing': 'Sedang berjalan',
      'score.gapNone': 'Sasaran belum ditetapkan',
      'score.gapNoRecord': 'Rekod keputusan dahulu',
      'score.gapAchieved': 'Tercapai · melebihi {value}',
      'score.gapBehind': '{value} lagi ke sasaran',
      'score.changeGoal': '🎯 Ubah sasaran',
      'score.setGoal': '🎯 Tetapkan sasaran',
      'score.add': '➕ Rekod keputusan baharu',
      'score.keyEditGoal': 'Ubah sasaran',
      'score.keyLog': 'Rekod keputusan baharu',
      'score.hintGoalCurrent': 'Sasaran semasa {value}',
      'score.hintNoGoal': 'Tiada sasaran',
      'score.hintPbCurrent': 'PB semasa {value}',
      'score.hintNoPb': 'PB semasa --',
      'score.keySaveGoal': 'Sahkan sasaran',
      'score.keySaveScore': 'Sahkan keputusan',
      'score.keyBack': '← Kembali',
      'score.keypadAria': 'Papan kekunci keputusan',
      'score.keyClear': 'Kosongkan',
      'score.keySave': 'Sahkan',
      'score.keyBackspace': 'Backspace',
      'score.flashNeedValue': 'Masukkan keputusan dahulu',
      'score.flashPositive': 'Keputusan mesti lebih daripada 0',
      'score.flashGoalFail': 'Gagal simpan sasaran, semak nilai',
      'score.flashSaveFail': 'Gagal simpan, cuba sebentar lagi',
      'score.flashGoalUpdated': '🎯 Sasaran dikemas kini kepada {value}',
      'score.flashFirstPb': '🎉 PB pertama! {name} {value}',
      'score.flashNewPb': '🔥 PB baharu! {value} · sebelum ini {prev}',
      'score.flashSaved': 'Direkod {value}',
      'poster.panelWaiting': 'PB terkini: menunggu keputusan',
      'poster.panelLatest': 'PB terkini: {list}',
      'poster.fillWaiting': 'Menunggu keputusan pertama',
      'poster.generate': '🔥 Jana poster viral',
      'poster.busy': 'Menjana…',
      'poster.toastTemplateMissing': 'Templat poster tiada',
      'poster.toastFail': 'Gagal jana poster, cuba lagi',
      'poster.toastFallback': 'Poster dilukis secara tempatan, sedia disimpan',
      'poster.toastReady': 'Poster sedia, tekan Simpan imej untuk hantar',
      'poster.toastNothing': 'Tiada poster untuk disimpan',
      'poster.toastDownload': '📥 Muat turun imej bermula',
      'poster.quote': 'Setiap saat, ditempa untuk kejuaraan.',
      'poster.quoteInline': '“Setiap saat, ditempa untuk kejuaraan.”',
      'poster.actions': 'Gaya e-sukan hitam-emas · 1-2 PB terkini automatik · 720×1280 HD',
      'poster.hint': 'Simpan imej terus selepas menjana dan kongsi ke TikTok / Xiaohongshu / Moments.',
      'poster.miniPrefix': 'Hari ke kejohanan: ',
      'poster.miniSuffix': '',
      'poster.head.l1': 'HARI KE',
      'poster.head.l2': 'KEJOHANAN',
      'poster.head.unit': '',
      'poster.eyebrow': 'KEJOHANAN OLAHRAGA KEBANGSAAN · SASARAN JUARA',
      'poster.canvas.l1': 'HARI KE',
      'poster.canvas.l2': 'KEJOHANAN',
      'poster.canvas.unit': 'HARI',
      'poster.canvas.foot': 'TRACK & FIELD · OKTATLON',
      'poster.canvas.tags': '#2027Juara #DuoBang',
      'preview.title': 'Poster 2027 anda',
      'preview.panelAria': 'Pratonton poster',
      'preview.closeAria': 'Tutup pratonton',
      'preview.imgAlt': 'Poster juara DuoBang 2027',
      'preview.save': '📥 Simpan imej',
      'preview.again': '🔁 Jana semula',
      'questHub.aria': 'Latihan misi',
      'questHub.tabStudent': 'Misi pelajar',
      'questHub.tabCoach': 'Rancangan jurulatih',
      'questHub.hint': 'Misi gaya Duolingo · rentetan · papan pendahulu',
      'questHub.error': 'Panel misi gagal dimuat, muat semula halaman'
    }
  };

  var HMONTHS = {
    zh: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    ms: ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember']
  };

  var HWEEK = {
    zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    ms: ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu']
  };

  function hLib() {
    try { return window.DuoBangI18n || null; } catch (error) { return null; }
  }

  function hLang() {
    var lib = hLib();
    if (lib && typeof lib.lang === 'function') {
      try {
        var code = lib.lang();
        if (code === 'zh' || code === 'en' || code === 'ms') return code;
      } catch (error) { /* 回退本地读取 */ }
    }
    try {
      var raw = String(window.localStorage.getItem('duobang_lang') || '').toLowerCase();
      if (raw.indexOf('en') === 0) return 'en';
      if (raw.indexOf('ms') === 0 || raw.indexOf('my') === 0 || raw.indexOf('malay') === 0) return 'ms';
    } catch (error) { /* 忽略 */ }
    return 'zh';
  }

  function hText(key, vars) {
    var lib = hLib();
    if (lib && typeof lib.tr === 'function') {
      try { return lib.tr(HTXT, key, vars); } catch (error) { /* 回退本地语言表 */ }
    }
    var code = hLang();
    var text = (HTXT[code] && HTXT[code][key]) || HTXT.zh[key] || key;
    if (vars && typeof text === 'string') {
      text = text.replace(/\{(\w+)\}/g, function (match, name) {
        return vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : match;
      });
    }
    return text;
  }

  function hKeyOr(key, fallback) {
    if (!Object.prototype.hasOwnProperty.call(HTXT.zh, key)) return fallback;
    return hText(key);
  }

  /* 英文模式优先使用事件数据自带的英文名；马来文暂按需求回退中文 */
  function hEventName(event) {
    if (!event) return '';
    if (hLang() === 'en' && event.en) return event.en;
    return event.name || '';
  }

  function hUnit(raw) {
    if (!raw) return '';
    var key = raw === '秒' ? 'unit.seconds' : raw === '米' ? 'unit.meters' : raw === '分' ? 'unit.pts' : (raw === 'kg' || raw === 'KG') ? 'unit.kg' : '';
    return key ? hText(key) : raw;
  }

  function hWeek(day) {
    var list = HWEEK[hLang()] || HWEEK.zh;
    return list[day] !== undefined ? list[day] : WEEK[day];
  }

  function hMonthName(month) {
    var list = HMONTHS[hLang()] || HMONTHS.zh;
    return list[month] !== undefined ? list[month] : String(month + 1);
  }

  function hViewTitle(name) {
    if (name === 'calendar') return hText('view.calendar');
    if (name === 'gear') return hText('view.gear');
    if (name === 'entry') return hText('view.entry');
    if (name === 'poster') return hText('view.poster');
    return name;
  }

  function setLooseText(node, text) {
    if (!node) return;
    var target = null;
    for (var i = 0; i < node.childNodes.length; i++) {
      if (node.childNodes[i].nodeType === 3) target = node.childNodes[i];
    }
    if (target) { target.nodeValue = text; return; }
    if (document.createTextNode) node.appendChild(document.createTextNode(text));
  }

  function setTextNodes(node, texts) {
    if (!node) return;
    var index = 0;
    for (var i = 0; i < node.childNodes.length; i++) {
      var child = node.childNodes[i];
      if (child.nodeType !== 3) continue;
      if (index < texts.length) child.nodeValue = texts[index];
      index++;
    }
  }

  /* 首页静态文案（index.html）在 JS 侧本地化，不改动 HTML 结构 */
  function applyStaticLabels() {
    if (!ui.hub || !ui.overlay) return;
    setText(ui.hub.querySelector('.ah-hub-title'), hText('hub.title'));
    setLooseText(ui.hub.querySelector('.ah-hub-foot'), hText('hub.foot'));

    var rowTitles = { calendar: 'view.calendar', gear: 'view.gear', entry: 'view.entry', poster: 'view.poster', arcade: 'view.arcade' };
    var rowArias = { calendar: 'row.open.calendar', gear: 'row.open.gear', entry: 'row.open.entry', poster: 'row.open.poster', arcade: 'row.open.arcade' };
    var rows = ui.hub.querySelectorAll('.ah-row[data-ah-view]');
    for (var r = 0; r < rows.length; r++) {
      var rowView = rows[r].getAttribute('data-ah-view');
      if (rowTitles[rowView]) setText(rows[r].querySelector('.ah-row-title'), hText(rowTitles[rowView]));
      if (rowArias[rowView]) rows[r].setAttribute('aria-label', hText(rowArias[rowView]));
    }
    setText(byId('ahMetaArcade'), hText('hub.arcadeMeta'));

    if (ui.overlayClose) ui.overlayClose.setAttribute('aria-label', hText('shell.close'));
    if (ui.calPrev) ui.calPrev.setAttribute('aria-label', hText('cal.prev'));
    if (ui.calNext) ui.calNext.setAttribute('aria-label', hText('cal.next'));
    if (ui.calGrid) ui.calGrid.setAttribute('aria-label', hText('cal.gridAria'));
    if (ui.calToday) ui.calToday.textContent = hText('cal.today');
    var weekSpans = ui.overlay.querySelectorAll('.ah-cal-week span');
    for (var w = 0; w < weekSpans.length && w < 7; w++) setText(weekSpans[w], hText('cal.wd.' + w));
    var legend = ui.overlay.querySelectorAll('.ah-cal-legend > span');
    if (legend[0]) setLooseText(legend[0], hText('cal.legendLog'));
    if (legend[1]) setLooseText(legend[1], hText('cal.legendDeadline'));
    var calHint = ui.overlay.querySelector('.ah-view[data-view="calendar"] .ah-view-hint');
    if (calHint) setText(calHint, hText('cal.hint'));

    var colTitles = ui.overlay.querySelectorAll('.ah-view[data-view="gear"] .ah-col-title span');
    if (colTitles[0]) setText(colTitles[0], hText('gear.ownedTitle'));
    if (colTitles[1]) setText(colTitles[1], hText('gear.targetTitle'));
    var gearHint = ui.overlay.querySelector('.ah-view[data-view="gear"] .ah-view-hint');
    if (gearHint) setText(gearHint, hText('gear.hint'));

    var tabKeys = { track: 'score.tabs.track', jump: 'score.tabs.jump', throw: 'score.tabs.throw' };
    var scoreTabs = ui.overlay.querySelectorAll('.ah-score-tab');
    for (var t = 0; t < scoreTabs.length; t++) {
      var tabId = scoreTabs[t].getAttribute('data-score-tab');
      if (tabKeys[tabId]) setText(scoreTabs[t].querySelector('span'), hText(tabKeys[tabId]));
    }
    if (ui.scoreList) ui.scoreList.setAttribute('aria-label', hText('score.listAria'));
    if (ui.scoreBack) ui.scoreBack.textContent = hText('score.back');
    var scoreLabels = ui.overlay.querySelectorAll('[data-score-page="detail"] .ah-score-label');
    if (scoreLabels[0]) setText(scoreLabels[0], hText('score.pbLabel'));
    if (scoreLabels[1]) setText(scoreLabels[1], hText('score.targetLabel'));
    if (ui.scoreKeyBack) ui.scoreKeyBack.textContent = hText('score.keyBack');
    if (ui.scoreKeypad) ui.scoreKeypad.setAttribute('aria-label', hText('score.keypadAria'));
    if (ui.scoreKeyClear) ui.scoreKeyClear.textContent = hText('score.keyClear');
    if (ui.scoreKeySave) ui.scoreKeySave.textContent = hText('score.keySave');
    var keyBack = ui.overlay.querySelector('.ah-keypad button[data-key="back"]');
    if (keyBack) keyBack.setAttribute('aria-label', hText('score.keyBackspace'));

    setText(ui.overlay.querySelector('.ah-poster-actions p'), hText('poster.actions'));
    setText(ui.overlay.querySelector('.ah-view[data-view="poster"] .ah-view-hint'), hText('poster.hint'));
    setText(ui.overlay.querySelector('.ah-poster-mini-quote'), hText('poster.quoteInline'));
    setTextNodes(ui.overlay.querySelector('.ah-poster-mini h3'), [hText('poster.miniPrefix'), hText('poster.miniSuffix')]);
    if (ui.posterGenerate) ui.posterGenerate.textContent = hText('poster.generate');

    if (ui.poster) {
      setText(ui.poster.querySelector('.ah-poster-eyebrow'), hText('poster.eyebrow'));
      setTextNodes(ui.poster.querySelector('.ah-poster-headline'), [hText('poster.head.l1'), hText('poster.head.l2'), hText('poster.head.unit')]);
      setText(ui.poster.querySelector('.ah-poster-quote p'), hText('poster.quote'));
      var footSpans = ui.poster.querySelectorAll('.ah-poster-foot span');
      if (footSpans[0]) setText(footSpans[0], hText('poster.canvas.foot'));
      if (footSpans[1]) setText(footSpans[1], hText('poster.canvas.tags'));
    }

    if (ui.preview) {
      var previewPanel = ui.preview.querySelector('.ah-preview-panel');
      if (previewPanel) previewPanel.setAttribute('aria-label', hText('preview.panelAria'));
      setText(ui.preview.querySelector('.ah-preview-head strong'), hText('preview.title'));
      if (ui.previewClose) ui.previewClose.setAttribute('aria-label', hText('preview.closeAria'));
      if (ui.previewImg) ui.previewImg.setAttribute('alt', hText('preview.imgAlt'));
      if (ui.posterSave) ui.posterSave.textContent = hText('preview.save');
      if (ui.previewAgain) ui.previewAgain.textContent = hText('preview.again');
    }

    if (ui.dayClose) ui.dayClose.setAttribute('aria-label', hText('day.closeAria'));
    var dayLabels = ui.daySheet ? ui.daySheet.querySelectorAll('.ah-field-label') : [];
    if (dayLabels[0]) setText(dayLabels[0], hText('day.moodLabel'));
    if (dayLabels[1]) setText(dayLabels[1], hText('day.noteLabel'));
    if (dayLabels[2]) setText(dayLabels[2], hText('day.scoreLabel'));
    var moodKeys = { '🔥': 'day.moodHot', '🙂': 'day.moodOk', '😮‍💨': 'day.moodTired', '🤕': 'day.moodRecover' };
    var moodBtns = ui.dayMoods ? ui.dayMoods.querySelectorAll('button[data-mood]') : [];
    for (var m = 0; m < moodBtns.length; m++) {
      var moodKey = moodKeys[moodBtns[m].getAttribute('data-mood')];
      if (moodKey) setText(moodBtns[m], hText(moodKey));
    }
    if (ui.dayNote) ui.dayNote.placeholder = hText('day.notePh');
    if (ui.dayEvent) ui.dayEvent.setAttribute('aria-label', hText('day.eventAria'));
    if (ui.dayValue) {
      ui.dayValue.placeholder = hText('day.valuePh');
      ui.dayValue.setAttribute('aria-label', hText('day.valueAria'));
    }
    if (ui.daySheet) setLooseText(ui.daySheet.querySelector('.ah-check-row'), hText('day.deadline'));
    if (ui.dayDelete) ui.dayDelete.textContent = hText('day.delete');
    if (ui.daySave) ui.daySave.textContent = hText('day.save');
  }

  function paintDayHeader() {
    if (!ui.dayTitle || !state.selectedDate) return;
    var date = parseKey(state.selectedDate);
    if (!date) return;
    setText(ui.dayTitle, hText('day.title', {
      year: date.getFullYear(),
      month: hMonthName(date.getMonth()),
      day: date.getDate()
    }));
    setText(ui.dayWeek, hWeek(date.getDay()) + ' · ' + state.selectedDate);
    if (ui.dayDeadline && ui.dayDeadline.parentNode) {
      ui.dayDeadline.parentNode.title = isTargetKey(state.selectedDate) ? hText('day.deadlineFixed') : hText('day.deadline');
    }
  }

  function rerenderLang() {
    if (!state.inited) return;
    applyStaticLabels();
    var keepEvent = ui.dayEvent ? ui.dayEvent.value : '';
    buildDayEventOptions();
    if (ui.dayEvent) ui.dayEvent.value = keepEvent;
    if (state.selectedDate) {
      paintDayHeader();
      if (ui.dayEvent) updateDayUnit();
    }
    refreshAll();
    if (ui.overlay && !ui.overlay.hidden) {
      if (state.view === 'entry') {
        setText(ui.overlayIcon, '🏃');
        setText(ui.overlayTitle, hText('view.entry'));
        setText(ui.overlaySub, 'SCORES & GOALS');
        if (state.scorePage === 'detail') renderScoreDetail();
        else if (state.scorePage === 'keypad') renderScoreKeypad();
        else renderScoreList();
      } else {
        var viewMeta = VIEW_META[state.view];
        if (viewMeta) {
          setText(ui.overlayIcon, viewMeta.icon);
          setText(ui.overlayTitle, hViewTitle(state.view));
          setText(ui.overlaySub, viewMeta.sub);
        }
        if (state.view === 'gear') {
          renderOwned();
          renderGearTargets();
        } else if (state.view === 'poster') {
          renderPosterPanel();
        }
      }
    }
  }

  /* 让 main.js 的 restoreLastScene 在 DOMContentLoaded 时直接落到田径场 */
  try { window.localStorage.setItem(SCENE_KEY, 'track'); } catch (error) { /* 忽略隐私模式限制 */ }

  /* ---------------- 基础工具 ---------------- */

  function byId(id) { return document.getElementById(id); }

  function setText(node, text) {
    if (node) node.textContent = text === null || text === undefined ? '' : String(text);
  }

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function dateKey(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function todayKey() { return dateKey(new Date()); }

  function parseKey(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key || ''))) return null;
    var parts = String(key).split('-');
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (!isFinite(date.getTime())) return null;
    if (date.getFullYear() !== Number(parts[0]) || date.getMonth() !== Number(parts[1]) - 1 || date.getDate() !== Number(parts[2])) return null;
    return date;
  }

  function cleanText(value, max) {
    var text = value === null || value === undefined ? '' : String(value);
    text = text.replace(/^\s+|\s+$/g, '');
    if (typeof max === 'number' && text.length > max) text = text.slice(0, max);
    return text;
  }

  function toNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    var num = Number(value);
    return isFinite(num) ? num : null;
  }

  function isTargetKey(key) { return key === TARGET_KEY; }

  function tryFocus(node) {
    if (!node || typeof node.focus !== 'function') return;
    try { node.focus({ preventScroll: true }); } catch (error) { try { node.focus(); } catch (error2) { /* ignore */ } }
  }

  function homeActive() {
    var home = byId('homeTab');
    return !!home && home.classList.contains('active');
  }

  /* ---------------- 数据层 ---------------- */

  function defaultStore() {
    return {
      version: 1,
      diary: {},
      deadlines: [],
      gear: { spikes: 0, ointment: 0, massager: 0 }
    };
  }

  function fallbackEvent(id) {
    for (var i = 0; i < FALLBACK_EVENTS.length; i++) {
      if (FALLBACK_EVENTS[i].id === id) return FALLBACK_EVENTS[i];
    }
    return null;
  }

  function getEventMeta(id) {
    if (trackApi && typeof trackApi.getEventById === 'function') {
      try {
        var live = trackApi.getEventById(id);
        if (live) return live;
      } catch (error) { /* ignore */ }
    }
    return fallbackEvent(id);
  }

  function eventUnit(event) {
    if (!event) return '';
    if (event.unit === 's') return hUnit('秒');
    if (event.unit === 'm') return hUnit('米');
    if (event.unit === 'pts') return hUnit('分');
    return '';
  }

  function getAllEvents() {
    if (trackApi && trackApi.events && trackApi.events.length) return trackApi.events.slice();
    return FALLBACK_EVENTS.slice();
  }

  function getScoreTab(tabId) {
    for (var i = 0; i < SCORE_TABS.length; i++) {
      if (SCORE_TABS[i].id === tabId) return SCORE_TABS[i];
    }
    return SCORE_TABS[0];
  }

  function getScoreTabEvents(tabId) {
    var tab = getScoreTab(tabId);
    var all = getAllEvents();
    var out = [];
    for (var i = 0; i < all.length; i++) {
      if (all[i] && tab.categories.indexOf(all[i].category) !== -1) out.push(all[i]);
    }
    return out;
  }

  function getScoreEvent(eventId) {
    return getEventMeta(eventId || state.scoreEventId);
  }

  function getScoreGoal(event) {
    if (!event || !trackApi || typeof trackApi.getGoal !== 'function') return null;
    try { return trackApi.getGoal(athleteName(), event.id); } catch (error) { return null; }
  }

  function scoreGoalProgress(event, record, goal) {
    if (!goal) return { percent: 0, achieved: false, remaining: null };
    if (!record) return { percent: 0, achieved: false, remaining: Number(goal.target) || null };
    if (trackApi && typeof trackApi.goalProgress === 'function') {
      try {
        var result = trackApi.goalProgress(goal, event, record.value);
        if (result && typeof result.percent === 'number') return result;
      } catch (error) { /* ignore */ }
    }
    var target = Number(goal.target);
    var pb = Number(record.value);
    var lower = event && event.better !== 'higher';
    if (!isFinite(target) || target <= 0 || !isFinite(pb) || pb <= 0) {
      return { percent: 0, achieved: false, remaining: null };
    }
    var achieved = lower ? pb <= target : pb >= target;
    var percent = achieved ? 100 : (lower ? Math.round(target / pb * 100) : Math.round(pb / target * 100));
    if (!achieved && percent > 99) percent = 99;
    if (percent < 2) percent = 2;
    return {
      percent: Math.max(0, Math.min(100, percent)),
      achieved: achieved,
      remaining: Math.abs(pb - target)
    };
  }

  function formatNumber(value, event) {
    if (trackApi && typeof trackApi.formatValue === 'function') {
      try { return trackApi.formatValue(value, event); } catch (error) { /* ignore */ }
    }
    var num = toNumber(value);
    if (num === null) return '—';
    var decimals = event && typeof event.decimals === 'number' ? event.decimals : 2;
    return num.toFixed(decimals);
  }

  function formatWithUnit(value, event) {
    var text = formatNumber(value, event);
    var unit = eventUnit(event);
    return unit ? text + ' ' + unit : text;
  }

  function athleteName() {
    try {
      var raw = window.localStorage.getItem('duobang_track_profile');
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.name && String(parsed.name).replace(/^\s+|\s+$/g, '')) {
          return String(parsed.name).replace(/^\s+|\s+$/g, '');
        }
      }
    } catch (error) { /* ignore */ }
    return '我';
  }

  function saveStore() {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(state.store));
      return true;
    } catch (error) {
      toast(hText('toast.storeFull'));
      return false;
    }
  }

  function readStore() {
    var base = defaultStore();
    var raw = null;
    var parsed = null;
    try { raw = window.localStorage.getItem(STORE_KEY); } catch (error) { return base; }
    if (!raw) return base;
    try { parsed = JSON.parse(raw); } catch (error) { return base; }
    if (!parsed || typeof parsed !== 'object') return base;

    var diary = {};
    if (parsed.diary && typeof parsed.diary === 'object') {
      for (var key in parsed.diary) {
        if (!Object.prototype.hasOwnProperty.call(parsed.diary, key)) continue;
        if (!parseKey(key)) continue;
        var source = parsed.diary[key];
        if (!source || typeof source !== 'object') continue;
        var item = {
          note: cleanText(source.note, 120),
          mood: cleanText(source.mood, 8),
          eventId: '',
          value: null,
          pb: !!source.pb,
          updatedAt: toNumber(source.updatedAt) || 0
        };
        if (typeof source.eventId === 'string' && getEventMeta(source.eventId)) item.eventId = source.eventId;
        var value = toNumber(source.value);
        if (value !== null && value > 0) item.value = value;
        if (!item.eventId) item.value = null;
        if (item.note || item.mood || (item.eventId && item.value !== null)) diary[key] = item;
      }
    }

    var deadlines = [];
    var seen = {};
    if (Object.prototype.toString.call(parsed.deadlines) === '[object Array]') {
      for (var di = 0; di < parsed.deadlines.length && deadlines.length < 80; di++) {
        var deadline = parsed.deadlines[di];
        if (!deadline || typeof deadline !== 'object') continue;
        if (!parseKey(deadline.date) || deadline.date === TARGET_KEY || seen[deadline.date]) continue;
        seen[deadline.date] = true;
        deadlines.push({
          date: deadline.date,
          title: cleanText(deadline.title, 40) || '自定义目标日'
        });
      }
    }

    var gear = { spikes: 0, ointment: 0, massager: 0 };
    for (var gi = 0; gi < GEAR_TARGETS.length; gi++) {
      var gearId = GEAR_TARGETS[gi].id;
      var progress = toNumber(parsed.gear && parsed.gear[gearId]);
      gear[gearId] = progress === null ? 0 : Math.max(0, Math.min(100, Math.round(progress)));
    }

    return { version: 1, diary: diary, deadlines: deadlines, gear: gear };
  }

  function diaryCount() {
    var count = 0;
    var diary = state.store ? state.store.diary : {};
    for (var key in diary) {
      if (Object.prototype.hasOwnProperty.call(diary, key)) count++;
    }
    return count;
  }

  function monthLogCount(year, month) {
    var prefix = year + '-' + pad2(month + 1) + '-';
    var count = 0;
    var diary = state.store ? state.store.diary : {};
    for (var key in diary) {
      if (Object.prototype.hasOwnProperty.call(diary, key) && key.indexOf(prefix) === 0) count++;
    }
    return count;
  }

  function customDeadlineIndex(key) {
    var list = state.store ? state.store.deadlines : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].date === key) return i;
    }
    return -1;
  }

  function deadlineMap() {
    var map = {};
    map[TARGET_KEY] = TARGET_LABEL;
    var list = state.store ? state.store.deadlines : [];
    for (var i = 0; i < list.length; i++) map[list[i].date] = list[i].title;
    return map;
  }

  /* ---------------- 倒计时 / PB / 元信息 ---------------- */

  function daysLeft() {
    var now = new Date();
    var midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((TARGET_DATE.getTime() - midnight.getTime()) / DAY_MS);
    return Math.max(0, diff);
  }

  function refreshPbs() {
    state.pbs = {};
    state.pbsList = [];
    if (!trackApi || typeof trackApi.getPBs !== 'function') return;
    var list = [];
    try { list = trackApi.getPBs(athleteName()) || []; } catch (error) { list = []; }
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item || !item.event || !item.record) continue;
      state.pbs[item.event.id] = item.record;
      state.pbsList.push({ event: item.event, record: item.record });
    }
    state.pbsList.sort(function (a, b) {
      var at = Number(a.record.createdAt) || Date.parse(String(a.record.date || '') + 'T00:00:00') || 0;
      var bt = Number(b.record.createdAt) || Date.parse(String(b.record.date || '') + 'T00:00:00') || 0;
      return bt - at;
    });
  }

  function latestPbs(limit) {
    return state.pbsList.slice(0, limit || 2);
  }

  function renderCountdown() {
    var days = String(daysLeft());
    setText(ui.countdownDays, days);
    setText(ui.posterDays, days);
    setText(ui.posterPanelDays, days);
  }

  function renderMeta() {
    var total = diaryCount();
    var now = new Date();
    var month = monthLogCount(now.getFullYear(), now.getMonth());
    setText(ui.metaCalendar, total > 0 ? hText('meta.calendar', { total: total, month: month }) : hText('meta.calendarEmpty'));

    var sum = 0;
    var done = 0;
    for (var i = 0; i < GEAR_TARGETS.length; i++) {
      var progress = state.store.gear[GEAR_TARGETS[i].id] || 0;
      sum += progress;
      if (progress >= 100) done++;
    }
    var average = Math.round(sum / GEAR_TARGETS.length);
    setText(ui.metaGear, hText('meta.gear', { avg: average, done: done, total: GEAR_TARGETS.length }));

    var totalEvents = getAllEvents().length || 41;
    var pbCount = Object.keys(state.pbs).length;
    var goalCount = 0;
    if (trackApi && typeof trackApi.getGoals === 'function') {
      try { goalCount = (trackApi.getGoals(athleteName()) || []).length; } catch (error) { goalCount = 0; }
    }
    setText(ui.metaEntry, pbCount > 0
      ? hText('meta.entryPb', { pb: pbCount, total: totalEvents }) + (goalCount ? hText('meta.goalSuffix', { goals: goalCount }) : '')
      : hText('meta.entryEmpty', { total: totalEvents }));

    var latest = latestPbs(1)[0];
    setText(ui.metaPoster, latest ? hText('meta.latest', { name: hEventName(latest.event) }) : hText('meta.posterAction'));
  }

  /* ---------------- 日历 ---------------- */

  function renderCalendar() {
    if (!ui.calGrid) return;
    var year = state.calYear;
    var month = state.calMonth;
    var firstDay = new Date(year, month, 1).getDay();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var today = todayKey();
    var deadlines = deadlineMap();
    var fragment = document.createDocumentFragment();

    for (var blank = 0; blank < firstDay; blank++) {
      var empty = document.createElement('div');
      empty.className = 'ah-cal-blank';
      empty.setAttribute('aria-hidden', 'true');
      fragment.appendChild(empty);
    }

    for (var day = 1; day <= daysInMonth; day++) {
      var key = year + '-' + pad2(month + 1) + '-' + pad2(day);
      var hasLog = !!state.store.diary[key];
      var hasDeadline = !!deadlines[key];
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'ah-cal-day';
      button.setAttribute('role', 'gridcell');
      button.setAttribute('data-date', key);
      if (key === today) button.classList.add('is-today');
      if (hasLog) button.classList.add('has-log');
      if (hasDeadline) button.classList.add('has-deadline');

      var label = key;
      if (hasLog) label += ' ' + hText('cal.logged');
      if (hasDeadline) label += ' ' + hText('cal.deadlineSuffix');
      button.setAttribute('aria-label', label);

      var number = document.createElement('span');
      number.className = 'ah-cal-num';
      number.textContent = String(day);

      var dots = document.createElement('span');
      dots.className = 'ah-cal-dots';
      dots.setAttribute('aria-hidden', 'true');
      if (hasLog) {
        var goldDot = document.createElement('i');
        goldDot.className = 'ah-dot ah-dot--gold';
        dots.appendChild(goldDot);
      }
      if (hasDeadline) {
        var redDot = document.createElement('i');
        redDot.className = 'ah-dot ah-dot--red';
        dots.appendChild(redDot);
      }

      button.appendChild(number);
      button.appendChild(dots);
      fragment.appendChild(button);
    }

    ui.calGrid.innerHTML = '';
    ui.calGrid.appendChild(fragment);
    setText(ui.calTitle, hText('cal.title', { year: year, month: hMonthName(month) }));
    setText(ui.calSummary, hText('cal.summary', { count: monthLogCount(year, month) }));
  }

  function shiftCalendar(offset) {
    var date = new Date(state.calYear, state.calMonth + offset, 1);
    state.calYear = date.getFullYear();
    state.calMonth = date.getMonth();
    renderCalendar();
  }

  function openDaySheet(key) {
    if (!parseKey(key)) return;
    state.selectedDate = key;
    var record = state.store.diary[key] || null;
    var date = parseKey(key);
    var deadlineIndex = customDeadlineIndex(key);

    paintDayHeader();
    ui.dayNote.value = record ? record.note || '' : '';
    ui.dayEvent.value = record && record.eventId ? record.eventId : '';
    ui.dayValue.value = record && record.value !== null && record.value !== undefined ? String(record.value) : '';
    updateDayUnit();
    setMood(record ? record.mood || '' : '');

    var fixedTarget = isTargetKey(key);
    ui.dayDeadline.disabled = fixedTarget;
    ui.dayDeadline.checked = fixedTarget || deadlineIndex >= 0;
    ui.dayDeadline.parentNode.title = fixedTarget ? hText('day.deadlineFixed') : hText('day.deadline');

    ui.dayDelete.hidden = !record && deadlineIndex < 0;

    ui.daySheet.hidden = false;
    ui.daySheet.setAttribute('aria-hidden', 'false');
    syncBodyLock();
    tryFocus(ui.dayClose);
  }

  function closeDaySheet() {
    if (!ui.daySheet || ui.daySheet.hidden) return;
    ui.daySheet.hidden = true;
    ui.daySheet.setAttribute('aria-hidden', 'true');
    syncBodyLock();
    if (state.selectedDate && !ui.overlay.hidden) {
      var day = ui.calGrid.querySelector('.ah-cal-day[data-date="' + state.selectedDate + '"]');
      tryFocus(day);
    }
  }

  function setMood(mood) {
    if (!ui.dayMoods) return;
    var buttons = ui.dayMoods.querySelectorAll('button[data-mood]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('is-active', buttons[i].getAttribute('data-mood') === mood);
    }
  }

  function activeMood() {
    if (!ui.dayMoods) return '';
    var active = ui.dayMoods.querySelector('button[data-mood].is-active');
    return active ? active.getAttribute('data-mood') : '';
  }

  function updateDayUnit() {
    var event = getEventMeta(ui.dayEvent.value);
    setText(ui.dayUnit, event ? eventUnit(event) : '');
  }

  function saveDay() {
    if (!state.selectedDate) return;
    var key = state.selectedDate;
    var note = cleanText(ui.dayNote.value, 120);
    var mood = activeMood();
    var eventId = ui.dayEvent.value;
    var rawValue = cleanText(ui.dayValue.value, 24);
    var value = rawValue ? toNumber(rawValue) : null;

    if (eventId && (value === null || value <= 0)) {
      toast(hText('day.toastNeedValue'));
      return;
    }
    if (!eventId && rawValue) {
      toast(hText('day.toastPickEvent'));
      return;
    }
    if (eventId && value !== null && value > 0) {
      if (!trackApi || typeof trackApi.saveRecord !== 'function') {
        toast(hText('day.toastNoPb'));
        return;
      }
    }

    var previous = state.store.diary[key];
    var isPb = previous ? !!previous.pb : false;
    var saved = null;
    if (eventId && value !== null && value > 0) {
      var changed = !previous || previous.eventId !== eventId || Number(previous.value) !== value;
      if (changed) {
        try {
          saved = trackApi.saveRecord({
            eventId: eventId,
            athlete: athleteName(),
            value: value,
            date: key,
            note: 'Athlete Hub 训练日历'
          });
        } catch (error) { saved = null; }
        if (!saved) {
          toast(hText('day.toastSaveFail'));
          return;
        }
        isPb = !!saved.isPB;
      }
    }

    var next = {
      note: note,
      mood: mood,
      eventId: eventId || '',
      value: eventId && value !== null && value > 0 ? value : null,
      pb: eventId && value !== null && value > 0 ? isPb : false,
      updatedAt: Date.now()
    };

    if (!next.note && !next.mood && !next.eventId && next.value === null) {
      delete state.store.diary[key];
    } else {
      state.store.diary[key] = next;
    }

    if (!isTargetKey(key)) {
      var deadlineIndex = customDeadlineIndex(key);
      if (ui.dayDeadline.checked && deadlineIndex < 0) {
        state.store.deadlines.push({ date: key, title: '自定义目标日' });
      } else if (!ui.dayDeadline.checked && deadlineIndex >= 0) {
        state.store.deadlines.splice(deadlineIndex, 1);
      }
    }

    if (!saveStore()) return;

    refreshPbs();
    renderCalendar();
    renderMeta();
    renderPosterPanel();
    if (state.view === 'entry') {
      renderScoreList();
      if (state.scorePage === 'detail') renderScoreDetail();
    }
    closeDaySheet();

    if (saved) {
      if (saved.first) toast(hText('day.toastFirstPb') + eventLabel(eventId));
      else if (saved.isPB) toast(hText('day.toastNewPb') + eventLabel(eventId));
      else toast(hText('day.toastSavedBoth'));
    } else if (note || mood) {
      toast(hText('day.toastSavedMood'));
    } else {
      toast(hText('day.toastSaved'));
    }
  }

  function deleteDay() {
    if (!state.selectedDate) return;
    var key = state.selectedDate;
    delete state.store.diary[key];
    var deadlineIndex = customDeadlineIndex(key);
    if (deadlineIndex >= 0) state.store.deadlines.splice(deadlineIndex, 1);
    if (!saveStore()) return;
    refreshPbs();
    renderCalendar();
    renderMeta();
    closeDaySheet();
    toast(hText('day.toastCleared'));
  }

  function eventLabel(eventId) {
    var event = getEventMeta(eventId);
    return event ? hEventName(event) : '';
  }

  /* ---------------- 装备 ---------------- */

  function renderOwned() {
    if (!ui.gearOwned) return;
    var html = '';
    for (var i = 0; i < OWNED_GEAR.length; i++) {
      var item = OWNED_GEAR[i];
      var itemName = hKeyOr('gear.o' + i + '.name', item.name);
      var itemDesc = hKeyOr('gear.o' + i + '.desc', item.desc);
      html += '<div class="ah-owned">' +
        '<span class="ah-owned-emoji" aria-hidden="true">' + item.emoji + '</span>' +
        '<div class="ah-owned-copy"><strong>' + itemName + '</strong><small>' + itemDesc + '</small></div>' +
        '</div>';
    }
    ui.gearOwned.innerHTML = html;
  }

  function renderGearTargets() {
    if (!ui.gearTargets) return;
    var html = '';
    for (var i = 0; i < GEAR_TARGETS.length; i++) {
      var gear = GEAR_TARGETS[i];
      var progress = state.store.gear[gear.id] || 0;
      var isDone = progress >= 100;
      var gearName = hKeyOr('gear.t' + i + '.name', gear.name);
      var gearDesc = hKeyOr('gear.t' + i + '.desc', gear.desc);
      html += '<article class="ah-target' + (isDone ? ' is-done' : '') + '" data-gear-id="' + gear.id + '">' +
        '<div class="ah-target-head">' +
        '<span class="ah-target-emoji" aria-hidden="true">' + gear.emoji + '</span>' +
        '<div class="ah-target-copy"><strong>' + gearName + '</strong><small>' + gearDesc + '</small></div>' +
        '<span class="ah-target-pct">' + progress + '%</span>' +
        '</div>' +
        '<div class="ah-progress" role="progressbar" aria-label="' + hText('gear.progressAria', { name: gearName }) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + progress + '"><span style="width:' + progress + '%"></span></div>' +
        '<div class="ah-target-foot">' +
        '<span' + (isDone ? ' class="ah-target-done"' : '') + '>' + (isDone ? hText('gear.done') : hText('gear.left', { pct: 100 - progress })) + '</span>' +
        '<button type="button" data-gear-add="' + gear.id + '"' + (isDone ? ' disabled' : '') + '>' + (isDone ? hText('gear.achieved') : '+10%') + '</button>' +
        '</div>' +
        '</article>';
    }
    ui.gearTargets.innerHTML = html;
  }

  function addGearProgress(gearId) {
    var gear = null;
    for (var i = 0; i < GEAR_TARGETS.length; i++) {
      if (GEAR_TARGETS[i].id === gearId) { gear = GEAR_TARGETS[i]; break; }
    }
    if (!gear) return;
    var gearName = hKeyOr('gear.t' + i + '.name', gear.name);
    var before = state.store.gear[gearId] || 0;
    if (before >= 100) return;
    var after = Math.min(100, before + 10);
    state.store.gear[gearId] = after;
    if (!saveStore()) return;
    renderGearTargets();
    renderMeta();
    if (after >= 100) toast(hText('gear.toastDone', { name: gearName }));
    else toast(hText('gear.toastProgress', { name: gearName, pct: after }));
  }

  /* ---------------- 极简成绩录入 ---------------- */

  /* ---------------- 成绩与目标 ---------------- */

  function renderScoreTabs() {
    if (!ui.scoreTabs) return;
    var trackCount = getScoreTabEvents('track').length;
    var jumpCount = getScoreTabEvents('jump').length;
    var throwCount = getScoreTabEvents('throw').length;
    setText(ui.scoreCountTrack, trackCount);
    setText(ui.scoreCountJump, jumpCount);
    setText(ui.scoreCountThrow, throwCount);

    var buttons = ui.scoreTabs.querySelectorAll('button[data-score-tab]');
    for (var i = 0; i < buttons.length; i++) {
      var active = buttons[i].getAttribute('data-score-tab') === state.scoreTab;
      buttons[i].classList.toggle('is-active', active);
      buttons[i].setAttribute('aria-selected', active ? 'true' : 'false');
      buttons[i].setAttribute('tabindex', active ? '0' : '-1');
    }
  }

  function renderScoreList() {
    if (!ui.scoreList) return;
    renderScoreTabs();
    var tab = getScoreTab(state.scoreTab);
    var list = getScoreTabEvents(tab.id);
    var html = '';
    var otherHeader = false;

    for (var i = 0; i < list.length; i++) {
      var event = list[i];
      if (!event) continue;
      var record = state.pbs[event.id] || null;
      var pbText = record ? formatNumber(record.value, event) : '--';
      var unit = record ? eventUnit(event) : '';
      var label = hEventName(event) + (record ? hText('score.ariaPb', { value: formatWithUnit(record.value, event) }) : hText('score.ariaNoPb'));

      if (tab.id === 'track' && event.category === 'other' && !otherHeader) {
        html += '<p class="ah-score-subhead">' + hText('score.otherHead') + '</p>';
        otherHeader = true;
      }

      html += '<button type="button" class="ah-score-item" data-score-event="' + event.id + '" aria-label="' + label + '">' +
        '<span class="ah-score-item-icon" aria-hidden="true">' + (event.icon || '🏅') + '</span>' +
        '<span class="ah-score-item-name">' + hEventName(event) + '</span>' +
        '<span class="ah-score-item-pb' + (record ? '' : ' is-empty') + '">' + pbText + (unit ? '<small>' + unit + '</small>' : '') + '</span>' +
        '<span class="ah-score-item-chev" aria-hidden="true">›</span>' +
        '</button>';
    }

    ui.scoreList.innerHTML = html;
  }

  function hideScoreDetailFlash() {
    if (state.scoreFlashTimer) {
      window.clearTimeout(state.scoreFlashTimer);
      state.scoreFlashTimer = null;
    }
    if (ui.scoreDetailFlash) {
      ui.scoreDetailFlash.hidden = true;
      ui.scoreDetailFlash.textContent = '';
    }
  }

  function flashScoreDetail(text) {
    if (!ui.scoreDetailFlash) return;
    hideScoreDetailFlash();
    ui.scoreDetailFlash.textContent = text;
    ui.scoreDetailFlash.hidden = false;
    state.scoreFlashTimer = window.setTimeout(function () {
      if (ui.scoreDetailFlash) ui.scoreDetailFlash.hidden = true;
    }, 5200);
  }

  function renderScoreDetail() {
    var event = getScoreEvent();
    if (!event) {
      showScorePage('list');
      return;
    }

    var record = state.pbs[event.id] || null;
    var goal = getScoreGoal(event);
    var progress = scoreGoalProgress(event, record, goal);
    var unit = eventUnit(event);

    setText(ui.scoreDetailIcon, event.icon || '🏅');
    setText(ui.scoreDetailName, hEventName(event));
    setText(ui.scoreDetailEn, hLang() === 'en' ? '' : String(event.en || '').toUpperCase());
    setText(ui.scorePb, record ? formatNumber(record.value, event) : '--');
    setText(ui.scorePbUnit, record ? unit : '');
    if (ui.scorePb) ui.scorePb.classList.toggle('is-empty', !record);
    setText(ui.scoreTarget, goal ? formatNumber(goal.target, event) : '--');
    setText(ui.scoreTargetUnit, goal ? unit : '');

    var achieved = !!(goal && record && progress.achieved);
    var empty = !goal || !record;
    var percent = goal ? (progress.percent || 0) : 0;
    if (goal && record && progress.achieved) percent = 100;

    if (ui.scoreProgressFill) ui.scoreProgressFill.style.width = percent + '%';
    if (ui.scoreProgress) {
      ui.scoreProgress.classList.toggle('is-achieved', achieved);
      ui.scoreProgress.classList.toggle('is-behind', !!(goal && record && !achieved));
      ui.scoreProgress.classList.toggle('is-empty', empty && !achieved);
      ui.scoreProgress.setAttribute('aria-valuenow', String(percent));
    }

    var targetState = hText('score.targetStateNone');
    if (goal) targetState = achieved ? hText('score.targetStateAchieved') : hText('score.targetStateDoing');
    setText(ui.scoreTargetState, targetState);
    if (ui.scoreTargetState) {
      ui.scoreTargetState.classList.toggle('is-achieved', achieved);
      ui.scoreTargetState.classList.toggle('is-empty', !goal);
    }

    var gapText = hText('score.gapNone');
    if (goal && !record) {
      gapText = hText('score.gapNoRecord');
    } else if (goal && record) {
      gapText = achieved
        ? hText('score.gapAchieved', { value: formatWithUnit(progress.remaining || 0, event) })
        : hText('score.gapBehind', { value: formatWithUnit(progress.remaining || 0, event) });
    }
    setText(ui.scoreGap, gapText);
    setText(ui.scorePercent, goal ? (achieved ? hText('score.targetStateAchieved') : percent + '%') : '--');
    setText(ui.scoreTargetBtn, goal ? hText('score.changeGoal') : hText('score.setGoal'));
    setText(ui.scoreAdd, hText('score.add'));
  }

  function renderScoreKeypad() {
    var event = getScoreEvent();
    if (!event) return;
    var record = state.pbs[event.id] || null;
    var goal = getScoreGoal(event);
    var isGoal = state.scoreMode === 'goal';
    var unit = eventUnit(event);
    setText(ui.scoreKeyIcon, event.icon || '🏅');
    setText(ui.scoreKeyTitle, isGoal ? hText('score.keyEditGoal') : hText('score.keyLog'));
    setText(ui.scoreKeyEvent, hEventName(event));
    setText(ui.scoreKeyValue, state.scoreBuffer || '0');
    setText(ui.scoreKeyUnit, unit);
    setText(ui.scoreKeyHint, isGoal
      ? (goal ? hText('score.hintGoalCurrent', { value: formatWithUnit(goal.target, event) }) : hText('score.hintNoGoal'))
      : (record ? hText('score.hintPbCurrent', { value: formatWithUnit(record.value, event) }) : hText('score.hintNoPb')));
    setText(ui.scoreKeySave, isGoal ? hText('score.keySaveGoal') : hText('score.keySaveScore'));
  }

  function showScorePage(page) {
    if (!ui.score) return;
    state.scorePage = page;
    var pages = ui.score.querySelectorAll('[data-score-page]');
    for (var i = 0; i < pages.length; i++) {
      pages[i].hidden = pages[i].getAttribute('data-score-page') !== page;
    }

    var body = ui.overlay ? ui.overlay.querySelector('.ah-overlay-body') : null;
    if (body) body.scrollTop = 0;

    var event = getScoreEvent();
    if (page === 'list') {
      setText(ui.overlayIcon, '🏃');
      setText(ui.overlayTitle, hText('view.entry'));
      setText(ui.overlaySub, 'SCORES & GOALS');
      renderScoreList();
    } else if (page === 'detail') {
      if (!event) { showScorePage('list'); return; }
      setText(ui.overlayIcon, '🏃');
      setText(ui.overlayTitle, hText('view.entry'));
      setText(ui.overlaySub, 'SCORES & GOALS');
      renderScoreDetail();
      tryFocus(ui.scoreBack);
    } else if (page === 'keypad') {
      if (!event) { showScorePage('list'); return; }
      setText(ui.overlayIcon, '🏃');
      setText(ui.overlayTitle, hText('view.entry'));
      setText(ui.overlaySub, 'SCORES & GOALS');
      renderScoreKeypad();
      tryFocus(ui.scoreKeyBack);
    }
  }

  function openScoreDetail(eventId) {
    var event = getEventMeta(eventId);
    if (!event) return;
    state.scoreEventId = event.id;
    state.scoreBuffer = '';
    hideScoreDetailFlash();
    if (ui.scoreKeyFlash) ui.scoreKeyFlash.hidden = true;
    showScorePage('detail');
  }

  function openScoreKeypad(mode) {
    var event = getScoreEvent();
    if (!event) return;
    state.scoreMode = mode === 'goal' ? 'goal' : 'score';
    state.scoreBuffer = '';
    if (ui.scoreKeyFlash) {
      ui.scoreKeyFlash.textContent = '';
      ui.scoreKeyFlash.hidden = true;
    }
    showScorePage('keypad');
  }

  function pressScoreKey(key) {
    var buffer = state.scoreBuffer;
    if (key === 'back') {
      buffer = buffer.slice(0, -1);
    } else if (key === '.') {
      if (buffer.indexOf('.') === -1) buffer = (buffer || '0') + '.';
    } else if (/^[0-9]$/.test(key)) {
      if (buffer === '0') buffer = key;
      else if (buffer.length < 9) buffer += key;
    } else {
      return;
    }
    var dot = buffer.indexOf('.');
    if (dot !== -1 && buffer.length - dot - 1 > 3) return;
    state.scoreBuffer = buffer;
    if (ui.scoreKeyFlash) ui.scoreKeyFlash.hidden = true;
    renderScoreKeypad();
  }

  function clearScoreKey() {
    state.scoreBuffer = '';
    if (ui.scoreKeyFlash) ui.scoreKeyFlash.hidden = true;
    renderScoreKeypad();
  }

  function flashScoreKey(text) {
    if (!ui.scoreKeyFlash) return;
    ui.scoreKeyFlash.textContent = text;
    ui.scoreKeyFlash.hidden = false;
  }

  function playGoldFlash() {
    if (!ui.goldFlash) return;
    if (state.goldFlashTimer) window.clearTimeout(state.goldFlashTimer);
    ui.goldFlash.hidden = false;
    ui.goldFlash.classList.remove('is-on');
    void ui.goldFlash.offsetWidth;
    ui.goldFlash.classList.add('is-on');
    state.goldFlashTimer = window.setTimeout(function () {
      if (!ui.goldFlash) return;
      ui.goldFlash.classList.remove('is-on');
      ui.goldFlash.hidden = true;
    }, 1150);
  }

  function saveScoreKey() {
    var event = getScoreEvent();
    if (!event) return;
    if (!state.scoreBuffer || state.scoreBuffer === '.') {
      flashScoreKey(hText('score.flashNeedValue'));
      return;
    }
    var value = toNumber(state.scoreBuffer);
    if (value === null || value <= 0) {
      flashScoreKey(hText('score.flashPositive'));
      return;
    }
    if (!trackApi) {
      flashScoreKey(hText('day.toastNoPb'));
      return;
    }

    if (state.scoreMode === 'goal') {
      var goal = null;
      try {
        goal = trackApi.setGoal(athleteName(), event.id, value);
      } catch (error) { goal = null; }
      if (!goal) {
        flashScoreKey(hText('score.flashGoalFail'));
        return;
      }
      refreshPbs();
      renderMeta();
      showScorePage('detail');
      flashScoreDetail(hText('score.flashGoalUpdated', { value: formatWithUnit(value, event) }));
      return;
    }

    var result = null;
    try {
      result = trackApi.saveRecord({
        eventId: event.id,
        athlete: athleteName(),
        value: value,
        date: todayKey(),
        note: '成绩与目标 · ' + event.name
      });
    } catch (error) { result = null; }
    if (!result) {
      flashScoreKey(hText('score.flashSaveFail'));
      return;
    }

    var key = todayKey();
    var day = state.store.diary[key] || {};
    day.eventId = event.id;
    day.value = value;
    day.pb = !!result.isPB;
    day.updatedAt = Date.now();
    if (!day.note) day.note = '成绩与目标 · ' + event.name;
    state.store.diary[key] = day;
    saveStore();

    state.scoreBuffer = '';
    refreshPbs();
    renderScoreList();
    renderCalendar();
    renderMeta();
    renderPosterPanel();
    showScorePage('detail');

    var detailText;
    if (result.first) {
      detailText = hText('score.flashFirstPb', { name: hEventName(event), value: formatWithUnit(value, event) });
    } else if (result.isPB) {
      detailText = hText('score.flashNewPb', { value: formatWithUnit(value, event), prev: formatWithUnit(result.previousBest ? result.previousBest.value : value, event) });
    } else {
      detailText = hText('score.flashSaved', { value: formatWithUnit(value, event) });
    }
    flashScoreDetail(detailText);
    if (result.first || result.isPB) playGoldFlash();
  }

  /* ---------------- 战报 ---------------- */

  function renderPosterPanel() {
    if (!ui.posterPanelPbs) return;
    var latest = latestPbs(2);
    if (!latest.length) {
      setText(ui.posterPanelPbs, hText('poster.panelWaiting'));
      return;
    }
    var parts = [];
    for (var i = 0; i < latest.length; i++) {
      parts.push(hEventName(latest[i].event) + ' ' + formatWithUnit(latest[i].record.value, latest[i].event));
    }
    setText(ui.posterPanelPbs, hText('poster.panelLatest', { list: parts.join(' · ') }));
  }

  function fillPoster() {
    var days = String(daysLeft());
    setText(ui.posterDays, days);
    setText(ui.posterPanelDays, days);
    var latest = latestPbs(2);
    var slots = [
      { value: ui.posterPb1Value, name: ui.posterPb1Name },
      { value: ui.posterPb2Value, name: ui.posterPb2Name }
    ];
    for (var i = 0; i < slots.length; i++) {
      if (latest[i]) {
        setText(slots[i].value, formatNumber(latest[i].record.value, latest[i].event));
        setText(slots[i].name, hEventName(latest[i].event) + ' · ' + eventUnit(latest[i].event));
      } else {
        setText(slots[i].value, '—');
        setText(slots[i].name, hText('poster.fillWaiting'));
      }
    }
  }

  function whenFontsReady(callback) {
    var called = false;
    function run() {
      if (called) return;
      called = true;
      callback();
    }
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(function () { window.setTimeout(run, 20); }, function () { window.setTimeout(run, 20); });
      window.setTimeout(run, 700);
    } else {
      window.setTimeout(run, 20);
    }
  }

  function roundRect(ctx, x, y, width, height, radius) {
    var r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function spacedText(ctx, text, x, y, spacing) {
    var cursor = x;
    for (var i = 0; i < text.length; i++) {
      var char = text.charAt(i);
      ctx.fillText(char, cursor, y);
      cursor += ctx.measureText(char).width + spacing;
    }
  }

  function drawFallbackPoster() {
    var canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1280;
    var ctx = canvas.getContext('2d');
    if (!ctx) return '';

    var background = ctx.createLinearGradient(0, 0, 720, 1280);
    background.addColorStop(0, '#09130c');
    background.addColorStop(0.46, '#050505');
    background.addColorStop(1, '#130e02');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 720, 1280);

    function glow(cx, cy, radius, inner, outer) {
      var gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      gradient.addColorStop(0, inner);
      gradient.addColorStop(0.55, outer);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    glow(690, -40, 310, 'rgba(255,215,0,0.20)', 'rgba(255,215,0,0.03)');
    glow(-20, 1180, 330, 'rgba(255,215,0,0.12)', 'rgba(255,215,0,0.02)');

    ctx.strokeStyle = 'rgba(255,215,0,0.05)';
    ctx.lineWidth = 1;
    for (var x = 0; x <= 720; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1280);
      ctx.stroke();
    }
    for (var y = 0; y <= 1280; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(720, y);
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd700';
    ctx.font = '900 36px ' + FONT;
    ctx.fillText('DUOBANG', 58, 112);
    ctx.fillStyle = '#9c9c9c';
    ctx.font = '800 12px ' + FONT;
    spacedText(ctx, 'ATHLETE HUB', 58, 140, 4);

    roundRect(ctx, 556, 78, 106, 46, 23);
    ctx.strokeStyle = 'rgba(255,215,0,0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffd700';
    ctx.font = '900 17px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('2027', 609, 108);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#ffd700';
    ctx.font = '800 15px ' + FONT;
    spacedText(ctx, hText('poster.eyebrow'), 58, 250, 1.5);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 62px ' + FONT;
    ctx.fillText(hText('poster.canvas.l1'), 58, 330);
    ctx.fillText(hText('poster.canvas.l2'), 58, 402);

    var days = String(daysLeft());
    ctx.save();
    ctx.fillStyle = '#ffd700';
    ctx.shadowColor = 'rgba(255,215,0,0.30)';
    ctx.shadowBlur = 42;
    ctx.font = '900 150px ' + FONT;
    ctx.fillText(days, 58, 540);
    ctx.restore();
    var daysWidth = ctx.measureText(days).width;
    ctx.fillStyle = '#ffd700';
    ctx.font = '900 42px ' + FONT;
    ctx.fillText(hText('poster.canvas.unit'), 58 + daysWidth + 16, 530);

    ctx.fillStyle = '#7e7e7e';
    ctx.font = '800 12px ' + FONT;
    spacedText(ctx, 'CHAMPIONSHIP COUNTDOWN / TRACK & FIELD', 58, 590, 2);

    var latest = latestPbs(2);
    var cards = [
      { x: 58, y: 730, width: 292, height: 176, pb: latest[0] },
      { x: 370, y: 730, width: 292, height: 176, pb: latest[1] }
    ];
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      roundRect(ctx, card.x, card.y, card.width, card.height, 20);
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,215,0,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#ffd700';
      ctx.font = '900 11px ' + FONT;
      spacedText(ctx, 'PB 0' + (i + 1), card.x + 24, card.y + 38, 3);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 48px ' + FONT;
      ctx.fillText(card.pb ? formatNumber(card.pb.record.value, card.pb.event) : '—', card.x + 24, card.y + 112);

      ctx.fillStyle = '#9a9a9a';
      ctx.font = '700 14px ' + FONT;
      var name = card.pb ? hEventName(card.pb.event) + ' · ' + eventUnit(card.pb.event) : hText('poster.fillWaiting');
      ctx.fillText(name, card.x + 24, card.y + 146);
    }

    ctx.fillStyle = 'rgba(255,215,0,0.30)';
    ctx.font = '700 58px Georgia,serif';
    ctx.fillText('“', 52, 1030);
    ctx.fillStyle = '#ffd700';
    ctx.font = '800 24px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(hText('poster.quote'), 360, 1015);
    ctx.fillStyle = 'rgba(255,215,0,0.30)';
    ctx.font = '700 58px Georgia,serif';
    ctx.fillText('”', 620, 1060);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(255,215,0,0.20)';
    ctx.beginPath();
    ctx.moveTo(58, 1130);
    ctx.lineTo(662, 1130);
    ctx.stroke();

    ctx.fillStyle = '#858585';
    ctx.font = '800 12px ' + FONT;
    spacedText(ctx, hText('poster.canvas.foot'), 58, 1172, 1.5);
    ctx.textAlign = 'right';
    ctx.fillText(hText('poster.canvas.tags'), 662, 1172);
    ctx.textAlign = 'left';

    try { return canvas.toDataURL('image/png'); } catch (error) { return ''; }
  }

  function showPreview(dataUrl) {
    if (!dataUrl) {
      toast(hText('poster.toastFail'));
      return;
    }
    ui.previewImg.src = dataUrl;
    ui.preview.hidden = false;
    ui.preview.setAttribute('aria-hidden', 'false');
    syncBodyLock();
    tryFocus(ui.posterSave);
  }

  function hidePreview() {
    if (!ui.preview || ui.preview.hidden) return;
    ui.preview.hidden = true;
    ui.preview.setAttribute('aria-hidden', 'true');
    syncBodyLock();
    if (ui.overlay && !ui.overlay.hidden) tryFocus(ui.posterGenerate);
  }

  function setPosterBusy(busy) {
    state.busy = busy;
    if (!ui.posterGenerate) return;
    ui.posterGenerate.disabled = busy;
    ui.posterGenerate.textContent = busy ? hText('poster.busy') : hText('poster.generate');
  }

  function generatePoster() {
    if (state.busy) return;
    fillPoster();
    hidePreview();
    setPosterBusy(true);

    whenFontsReady(function () {
      var poster = ui.poster;
      if (!poster) {
        setPosterBusy(false);
        toast(hText('poster.toastTemplateMissing'));
        return;
      }
      var previousLeft = poster.style.left;
      var previousTop = poster.style.top;
      var previousZ = poster.style.zIndex;
      poster.style.left = '0px';
      poster.style.top = '0px';
      poster.style.zIndex = '-1';

      var settled = false;
      var timer = null;

      function finish(dataUrl, fallback) {
        if (settled) return;
        settled = true;
        if (timer) window.clearTimeout(timer);
        poster.style.left = previousLeft;
        poster.style.top = previousTop;
        poster.style.zIndex = previousZ;
        setPosterBusy(false);
        if (!dataUrl) {
          toast(hText('poster.toastFail'));
          return;
        }
        showPreview(dataUrl);
        toast(fallback ? hText('poster.toastFallback') : hText('poster.toastReady'));
      }

      function fallbackNow() {
        finish(drawFallbackPoster(), true);
      }

      timer = window.setTimeout(fallbackNow, 12000);

      if (window.html2canvas && typeof window.html2canvas === 'function') {
        try {
          window.html2canvas(poster, {
            scale: 2,
            backgroundColor: '#050505',
            useCORS: true,
            logging: false,
            width: 720,
            height: 1280,
            scrollX: 0,
            scrollY: 0
          }).then(function (canvas) {
            var dataUrl = '';
            try { dataUrl = canvas.toDataURL('image/png'); } catch (error) { dataUrl = ''; }
            if (dataUrl) finish(dataUrl, false);
            else fallbackNow();
          }).catch(function () {
            fallbackNow();
          });
        } catch (error) {
          fallbackNow();
        }
      } else {
        window.setTimeout(fallbackNow, 30);
      }
    });
  }

  function savePoster() {
    var dataUrl = ui.previewImg.getAttribute('src');
    if (!dataUrl || dataUrl.indexOf('data:image/') !== 0) {
      toast(hText('poster.toastNothing'));
      return;
    }
    var link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'duobang-2027-poster-' + todayKey().replace(/-/g, '') + '.png';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(function () {
      if (link.parentNode) link.parentNode.removeChild(link);
    }, 300);
    toast(hText('poster.toastDownload'));
  }

  /* ---------------- 面板 / 交互 ---------------- */

  function syncBodyLock() {
    var locked = false;
    if (ui.overlay && !ui.overlay.hidden) locked = true;
    if (ui.daySheet && !ui.daySheet.hidden) locked = true;
    if (ui.preview && !ui.preview.hidden) locked = true;
    if (locked) document.body.classList.add('ah-lock');
    else document.body.classList.remove('ah-lock');
  }

  function openView(name, trigger) {
    var meta = VIEW_META[name];
    if (!meta || !ui.overlay) return;
    state.view = name;
    state.lastFocus = trigger || document.activeElement;
    closeDaySheet();
    hidePreview();

    var views = ui.overlay.querySelectorAll('.ah-view');
    for (var i = 0; i < views.length; i++) {
      views[i].hidden = views[i].getAttribute('data-view') !== name;
    }
    setText(ui.overlayIcon, meta.icon);
    setText(ui.overlayTitle, hViewTitle(name));
    setText(ui.overlaySub, meta.sub);

    ui.overlay.hidden = false;
    ui.overlay.setAttribute('aria-hidden', 'false');

    if (name === 'calendar') {
      renderCalendar();
    } else if (name === 'gear') {
      renderOwned();
      renderGearTargets();
    } else if (name === 'entry') {
      refreshPbs();
      state.scorePage = 'list';
      state.scoreEventId = '';
      state.scoreBuffer = '';
      hideScoreDetailFlash();
      if (ui.scoreKeyFlash) ui.scoreKeyFlash.hidden = true;
      showScorePage('list');
      renderMeta();
    } else if (name === 'poster') {
      refreshPbs();
      renderPosterPanel();
      renderMeta();
    }

    syncBodyLock();
    tryFocus(ui.overlayClose);
  }

  function closeOverlay() {
    if (!ui.overlay) return;
    hidePreview();
    closeDaySheet();
    hideScoreDetailFlash();
    if (ui.goldFlash) {
      ui.goldFlash.classList.remove('is-on');
      ui.goldFlash.hidden = true;
    }
    if (state.goldFlashTimer) {
      window.clearTimeout(state.goldFlashTimer);
      state.goldFlashTimer = null;
    }
    state.scorePage = 'list';
    state.scoreBuffer = '';
    state.scoreEventId = '';
    ui.overlay.hidden = true;
    ui.overlay.setAttribute('aria-hidden', 'true');
    syncBodyLock();
    state.view = '';
    tryFocus(state.lastFocus);
  }

  function toggleOverlay() {
    if (ui.overlay && !ui.overlay.hidden) closeOverlay();
  }

  /* ---------------- 3D 锁定：只留田径场 ---------------- */

  function forceTrack(force) {
    var island = byId('dbIsland');
    if (!island) return;
    if (island.getAttribute('data-scene') === 'track') return;
    var now = Date.now();
    if (!force && now - state.lastForce < 900) return;
    state.lastForce = now;
    var dot = island.querySelector('#dbIslandDots .dbisland-dot[data-index="' + SCENE_INDEX + '"]');
    if (dot) {
      try { dot.click(); } catch (error) { /* ignore */ }
    }
  }

  function lockIsland() {
    var island = byId('dbIsland');
    if (!island) return;
    island.classList.add('ah-island-lock');

    var stage = island.querySelector('.dbisland-stage');
    if (stage) stage.style.pointerEvents = 'none';

    var canvas = byId('dbIslandCanvas');
    if (canvas) {
      canvas.setAttribute('tabindex', '-1');
      canvas.style.pointerEvents = 'none';
    }

    var controls = island.querySelectorAll('button, [tabindex]');
    for (var i = 0; i < controls.length; i++) {
      controls[i].setAttribute('tabindex', '-1');
    }
    forceTrack(true);
  }

  function scheduleSceneLock() {
    var delays = [0, 120, 450, 900, 1600, 2600, 4200];
    for (var i = 0; i < delays.length; i++) {
      (function (delay) {
        window.setTimeout(function () { forceTrack(true); }, delay);
      })(delays[i]);
    }

    var island = byId('dbIsland');
    if (island && window.MutationObserver) {
      var observer = new MutationObserver(function () {
        if (island.getAttribute('data-scene') !== 'track') forceTrack();
      });
      observer.observe(island, { attributes: true, attributeFilter: ['data-scene'] });
    }

    var home = byId('homeTab');
    if (home && window.MutationObserver) {
      var homeObserver = new MutationObserver(function () {
        if (home.classList.contains('active')) forceTrack(true);
      });
      homeObserver.observe(home, { attributes: true, attributeFilter: ['class'] });
    }

    window.setInterval(function () {
      if (homeActive()) forceTrack();
    }, 3000);
  }

  /* ---------------- 闯关训练：冠军主场内的「学员 / 教练」双面板 ---------------- */

  function questHubApi() {
    var api = window.DuoBangTrack;
    return api && typeof api.renderQuestHub === 'function' ? api : null;
  }

  function buildQuestHub() {
    var hub = ui.hub || byId('athleteHub');
    var api = questHubApi();
    if (!hub || !api) return;
    if (hub.querySelector('.ah-quest')) {
      paintQuestHub();
      return;
    }

    var wrap = document.createElement('section');
    wrap.className = 'ah-quest';
    wrap.setAttribute('aria-label', hText('questHub.aria'));

    var tabs = document.createElement('div');
    tabs.className = 'ah-quest-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.innerHTML =
      '<button type="button" class="ah-quest-tab is-active" role="tab" data-quest-role="student" aria-selected="true">' +
        '<span aria-hidden="true">🏃</span><span>' + hText('questHub.tabStudent') + '</span>' +
      '</button>' +
      '<button type="button" class="ah-quest-tab" role="tab" data-quest-role="coach" aria-selected="false">' +
        '<span aria-hidden="true">📣</span><span>' + hText('questHub.tabCoach') + '</span>' +
      '</button>' +
      '<span class="ah-quest-tab-hint" aria-hidden="true">' + hText('questHub.hint') + '</span>';
    wrap.appendChild(tabs);

    var panel = document.createElement('div');
    panel.className = 'ah-quest-panel';
    panel.setAttribute('role', 'tabpanel');
    wrap.appendChild(panel);

    var head = hub.querySelector('.ah-hub-head');
    if (head && head.parentNode === hub && head.nextSibling) {
      hub.insertBefore(wrap, head.nextSibling);
    } else if (head && head.parentNode === hub) {
      hub.insertBefore(wrap, head.nextSibling);
    } else {
      hub.insertBefore(wrap, hub.firstChild);
    }

    tabs.addEventListener('click', function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('[data-quest-role]') : null;
      if (!btn) return;
      var role = btn.getAttribute('data-quest-role');
      if (!role || role === state.questRole) return;
      state.questRole = role;
      try { window.localStorage.setItem('duobang_quest_hub_role', role); } catch (error) { /* 忽略 */ }
      paintQuestHub();
    });

    var saved = 'student';
    try { saved = window.localStorage.getItem('duobang_quest_hub_role') || 'student'; } catch (error) { /* 忽略 */ }
    state.questRole = saved === 'coach' ? 'coach' : 'student';

    state.questPaint = paintQuestHub;
    paintQuestHub();
  }

  function paintQuestHub() {
    var hub = ui.hub || byId('athleteHub');
    if (!hub) return;
    var api = questHubApi();
    if (!api) return;
    var panel = hub.querySelector('.ah-quest-panel');
    var tabs = hub.querySelectorAll('.ah-quest-tab');
    if (!panel) return;
    var wrap = hub.querySelector('.ah-quest');
    if (wrap) wrap.setAttribute('aria-label', hText('questHub.aria'));
    var hint = hub.querySelector('.ah-quest-tab-hint');
    if (hint) hint.textContent = hText('questHub.hint');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-quest-role') === state.questRole;
      tabs[i].classList.toggle('is-active', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      var spans = tabs[i].querySelectorAll('span');
      if (spans.length) {
        var role = tabs[i].getAttribute('data-quest-role');
        setText(spans[spans.length - 1], role === 'coach' ? hText('questHub.tabCoach') : hText('questHub.tabStudent'));
      }
    }
    try {
      api.renderQuestHub(panel, state.questRole);
    } catch (error) {
      panel.innerHTML = '<p class="ah-quest-error">' + hText('questHub.error') + '</p>';
    }
  }

  window.addEventListener('duobang:quest-updated', function () {
    if (state.inited) paintQuestHub();
  });

  function onKeydown(event) {
    if (event.key === 'Escape') {
      if (ui.preview && !ui.preview.hidden) {
        event.preventDefault();
        event.stopPropagation();
        hidePreview();
        return;
      }
      if (ui.daySheet && !ui.daySheet.hidden) {
        event.preventDefault();
        event.stopPropagation();
        closeDaySheet();
        return;
      }
      if (ui.overlay && !ui.overlay.hidden && state.view === 'entry' && state.scorePage !== 'list') {
        event.preventDefault();
        event.stopPropagation();
        showScorePage(state.scorePage === 'keypad' ? 'detail' : 'list');
        return;
      }
      if (ui.overlay && !ui.overlay.hidden) {
        event.preventDefault();
        event.stopPropagation();
        closeOverlay();
        return;
      }
    }

    if (ui.overlay && !ui.overlay.hidden && state.view === 'entry' && state.scorePage === 'keypad' && !isTypingTarget(event.target)) {
      if (/^[0-9.]$/.test(event.key)) {
        event.preventDefault();
        pressScoreKey(event.key);
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        pressScoreKey('back');
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        saveScoreKey();
        return;
      }
    }

    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !isTypingTarget(event.target) && homeActive()) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function isTypingTarget(target) {
    if (!target) return false;
    var tag = String(target.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable === true;
  }

  function toast(message) {
    if (!ui.toast) return;
    ui.toast.textContent = message;
    ui.toast.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      if (ui.toast) ui.toast.hidden = true;
    }, 2800);
  }

  function buildDayEventOptions() {
    if (!ui.dayEvent) return;
    var zh = hLang() === 'zh';
    var bracketOpen = zh ? '（' : ' (';
    var bracketClose = zh ? '）' : ')';
    var groups = [
      { label: hText('day.groupTrack'), category: 'track' },
      { label: hText('day.groupJump'), category: 'jump' },
      { label: hText('day.groupThrow'), category: 'throw' },
      { label: hText('day.groupOther'), category: 'other' }
    ];
    var all = getAllEvents();
    var html = '<option value="">' + hText('day.optionNone') + '</option>';
    for (var g = 0; g < groups.length; g++) {
      var rows = '';
      for (var i = 0; i < all.length; i++) {
        var event = all[i];
        if (!event || event.category !== groups[g].category) continue;
        rows += '<option value="' + event.id + '">' + hEventName(event) + bracketOpen + eventUnit(event) + bracketClose + '</option>';
      }
      if (rows) html += '<optgroup label="' + groups[g].label + '">' + rows + '</optgroup>';
    }
    ui.dayEvent.innerHTML = html;
  }

  function cacheEls() {
    ui.hub = byId('athleteHub');
    ui.countdownDays = byId('ahCountdownDays');
    ui.metaCalendar = byId('ahMetaCalendar');
    ui.metaGear = byId('ahMetaGear');
    ui.metaEntry = byId('ahMetaEntry');
    ui.metaPoster = byId('ahMetaPoster');

    ui.overlay = byId('ahOverlay');
    ui.overlayIcon = byId('ahOverlayIcon');
    ui.overlayTitle = byId('ahOverlayTitle');
    ui.overlaySub = byId('ahOverlaySub');
    ui.overlayClose = byId('ahOverlayClose');

    ui.calPrev = byId('ahCalPrev');
    ui.calNext = byId('ahCalNext');
    ui.calTitle = byId('ahCalTitle');
    ui.calSummary = byId('ahCalSummary');
    ui.calGrid = byId('ahCalGrid');
    ui.calToday = byId('ahCalToday');

    ui.gearOwned = byId('ahGearOwned');
    ui.gearTargets = byId('ahGearTargets');

    ui.score = byId('ahScore');
    ui.scoreTabs = ui.score ? ui.score.querySelector('.ah-score-tabs') : null;
    ui.scoreList = byId('ahScoreList');
    ui.scoreCountTrack = byId('ahScoreCountTrack');
    ui.scoreCountJump = byId('ahScoreCountJump');
    ui.scoreCountThrow = byId('ahScoreCountThrow');
    ui.scorePageList = ui.score ? ui.score.querySelector('[data-score-page="list"]') : null;
    ui.scorePageDetail = ui.score ? ui.score.querySelector('[data-score-page="detail"]') : null;
    ui.scorePageKeypad = ui.score ? ui.score.querySelector('[data-score-page="keypad"]') : null;
    ui.scoreBack = byId('ahScoreBack');
    ui.scoreDetailIcon = byId('ahScoreDetailIcon');
    ui.scoreDetailName = byId('ahScoreDetailName');
    ui.scoreDetailEn = byId('ahScoreDetailEn');
    ui.scorePb = byId('ahScorePb');
    ui.scorePbUnit = byId('ahScorePbUnit');
    ui.scoreTarget = byId('ahScoreTarget');
    ui.scoreTargetUnit = byId('ahScoreTargetUnit');
    ui.scoreTargetState = byId('ahScoreTargetState');
    ui.scoreGap = byId('ahScoreGap');
    ui.scorePercent = byId('ahScorePercent');
    ui.scoreProgress = byId('ahScoreProgress');
    ui.scoreProgressFill = byId('ahScoreProgressFill');
    ui.scoreAdd = byId('ahScoreAdd');
    ui.scoreTargetBtn = byId('ahScoreTargetBtn');
    ui.scoreDetailFlash = byId('ahScoreDetailFlash');
    ui.scoreKeyBack = byId('ahScoreKeyBack');
    ui.scoreKeyIcon = byId('ahScoreKeyIcon');
    ui.scoreKeyTitle = byId('ahScoreKeyTitle');
    ui.scoreKeyEvent = byId('ahScoreKeyEvent');
    ui.scoreKeyValue = byId('ahScoreKeyValue');
    ui.scoreKeyUnit = byId('ahScoreKeyUnit');
    ui.scoreKeyHint = byId('ahScoreKeyHint');
    ui.scoreKeypad = byId('ahScoreKeypad');
    ui.scoreKeyClear = byId('ahScoreKeyClear');
    ui.scoreKeySave = byId('ahScoreKeySave');
    ui.scoreKeyFlash = byId('ahScoreKeyFlash');
    ui.goldFlash = byId('ahScoreGoldFlash');

    ui.posterPanelDays = byId('ahPosterPanelDays');
    ui.posterPanelPbs = byId('ahPosterPanelPbs');
    ui.posterGenerate = byId('ahPosterGenerate');

    ui.daySheet = byId('ahDaySheet');
    ui.dayTitle = byId('ahDayTitle');
    ui.dayWeek = byId('ahDayWeek');
    ui.dayClose = byId('ahDayClose');
    ui.dayMoods = byId('ahDayMoods');
    ui.dayNote = byId('ahDayNote');
    ui.dayEvent = byId('ahDayEvent');
    ui.dayValue = byId('ahDayValue');
    ui.dayUnit = byId('ahDayUnit');
    ui.dayDeadline = byId('ahDayDeadline');
    ui.dayDelete = byId('ahDayDelete');
    ui.daySave = byId('ahDaySave');

    ui.poster = byId('ahPoster');
    ui.posterDays = byId('ahPosterDays');
    ui.posterPb1Value = byId('ahPosterPb1Value');
    ui.posterPb1Name = byId('ahPosterPb1Name');
    ui.posterPb2Value = byId('ahPosterPb2Value');
    ui.posterPb2Name = byId('ahPosterPb2Name');

    ui.preview = byId('ahPosterPreview');
    ui.previewClose = byId('ahPreviewClose');
    ui.previewImg = byId('ahPosterImg');
    ui.posterSave = byId('ahPosterSave');
    ui.previewAgain = byId('ahPreviewAgain');

    ui.toast = byId('ahToast');
  }

  function bindEvents() {
    ui.hub.addEventListener('click', function (event) {
      var row = event.target && event.target.closest ? event.target.closest('.ah-row') : null;
      if (!row || !ui.hub.contains(row)) return;
      openView(row.getAttribute('data-ah-view'), row);
    });

    ui.overlayClose.addEventListener('click', closeOverlay);

    ui.calPrev.addEventListener('click', function () { shiftCalendar(-1); });
    ui.calNext.addEventListener('click', function () { shiftCalendar(1); });
    ui.calToday.addEventListener('click', function () {
      var now = new Date();
      state.calYear = now.getFullYear();
      state.calMonth = now.getMonth();
      renderCalendar();
    });
    ui.calGrid.addEventListener('click', function (event) {
      var day = event.target && event.target.closest ? event.target.closest('.ah-cal-day') : null;
      if (!day) return;
      openDaySheet(day.getAttribute('data-date'));
    });

    ui.gearTargets.addEventListener('click', function (event) {
      var button = event.target && event.target.closest ? event.target.closest('button[data-gear-add]') : null;
      if (!button) return;
      addGearProgress(button.getAttribute('data-gear-add'));
    });

    if (ui.scoreTabs) {
      ui.scoreTabs.addEventListener('click', function (event) {
        var tab = event.target && event.target.closest ? event.target.closest('button[data-score-tab]') : null;
        if (!tab) return;
        state.scoreTab = tab.getAttribute('data-score-tab');
        renderScoreList();
      });
    }

    if (ui.scoreList) {
      ui.scoreList.addEventListener('click', function (event) {
        var row = event.target && event.target.closest ? event.target.closest('button[data-score-event]') : null;
        if (!row) return;
        openScoreDetail(row.getAttribute('data-score-event'));
      });
    }

    if (ui.scoreBack) ui.scoreBack.addEventListener('click', function () { showScorePage('list'); });
    if (ui.scoreKeyBack) ui.scoreKeyBack.addEventListener('click', function () { showScorePage('detail'); });
    if (ui.scoreAdd) ui.scoreAdd.addEventListener('click', function () { openScoreKeypad('score'); });
    if (ui.scoreTargetBtn) ui.scoreTargetBtn.addEventListener('click', function () { openScoreKeypad('goal'); });
    if (ui.scoreKeypad) {
      ui.scoreKeypad.addEventListener('click', function (event) {
        var button = event.target && event.target.closest ? event.target.closest('button[data-key]') : null;
        if (!button) return;
        pressScoreKey(button.getAttribute('data-key'));
      });
    }
    if (ui.scoreKeyClear) ui.scoreKeyClear.addEventListener('click', clearScoreKey);
    if (ui.scoreKeySave) ui.scoreKeySave.addEventListener('click', saveScoreKey);
    ui.posterGenerate.addEventListener('click', generatePoster);

    ui.dayClose.addEventListener('click', closeDaySheet);
    ui.daySave.addEventListener('click', saveDay);
    ui.dayDelete.addEventListener('click', deleteDay);
    ui.dayEvent.addEventListener('change', updateDayUnit);
    ui.dayMoods.addEventListener('click', function (event) {
      var button = event.target && event.target.closest ? event.target.closest('button[data-mood]') : null;
      if (!button) return;
      setMood(button.getAttribute('data-mood'));
    });

    var dayMask = ui.daySheet.querySelector('[data-ah-close-day]');
    if (dayMask) dayMask.addEventListener('click', closeDaySheet);

    ui.previewClose.addEventListener('click', hidePreview);
    ui.posterSave.addEventListener('click', savePoster);
    ui.previewAgain.addEventListener('click', function () {
      hidePreview();
      window.setTimeout(generatePoster, 80);
    });
    var previewMask = ui.preview.querySelector('[data-ah-close-preview]');
    if (previewMask) previewMask.addEventListener('click', hidePreview);

    document.addEventListener('keydown', onKeydown, true);

    window.addEventListener('duobang:lang-changed', function () {
      rerenderLang();
    });

    window.addEventListener('focus', function () {
      refreshPbs();
      renderMeta();
      if (state.view === 'entry') {
        if (state.scorePage === 'detail') renderScoreDetail();
        else if (state.scorePage === 'keypad') renderScoreKeypad();
        else renderScoreList();
      } else if (state.view === 'poster') {
        renderPosterPanel();
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) renderCountdown();
    });

    window.addEventListener('storage', function (event) {
      if (!event || !event.key) return;
      if (event.key === STORE_KEY) {
        state.store = readStore();
        renderCalendar();
        renderGearTargets();
        renderMeta();
        renderPosterPanel();
      } else if (event.key.indexOf('duobang_track') === 0) {
        refreshPbs();
        renderMeta();
        if (state.view === 'entry') {
          renderScoreList();
          if (state.scorePage === 'detail') renderScoreDetail();
          else if (state.scorePage === 'keypad') renderScoreKeypad();
        } else if (state.view === 'poster') {
          renderPosterPanel();
        }
      }
    });
  }

  function refreshAll() {
    refreshPbs();
    renderCountdown();
    renderCalendar();
    renderGearTargets();
    renderScoreList();
    if (state.view === 'entry' && state.scorePage === 'detail') renderScoreDetail();
    renderPosterPanel();
    renderMeta();
    paintQuestHub();
  }

  function init() {
    if (state.inited) return;
    cacheEls();
    if (!ui.hub || !ui.overlay) return;

    applyStaticLabels();
    trackApi = window.DuoBangTrack || null;
    state.store = readStore();
    var now = new Date();
    state.calYear = now.getFullYear();
    state.calMonth = now.getMonth();

    if (ui.poster && ui.poster.parentNode !== document.body) {
      document.body.appendChild(ui.poster);
    }

    buildDayEventOptions();
    bindEvents();
    renderOwned();
    refreshAll();
    buildQuestHub();
    lockIsland();
    scheduleSceneLock();
    state.inited = true;

    window.DuoBangAthleteHub = {
      version: VERSION,
      open: openView,
      close: closeOverlay,
      refresh: refreshAll,
      daysLeft: daysLeft,
      getStore: function () { return state.store; }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
