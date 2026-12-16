/* ============================================================
   DuoBang 多帮 · 2.5D 双环竞技场 + 3D 悬浮岛
   源: index.html 第 39690-43225 行, 第 43226-45638 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ===== DuoBang 2.5D dual-ring arena v2 — fully isolated IIFE ===== */
(function () {
  'use strict';

  if (window.__dbArenaInstalled) { return; }
  window.__dbArenaInstalled = true;

  var card = document.getElementById('dbArenaCard');
  var stage = document.getElementById('dbaStage');
  var canvas = document.getElementById('dbaCanvas');
  if (!card || !stage || !canvas) { return; }

  var ctx = canvas.getContext('2d');
  if (!ctx) { return; }

  /* Static layers are expensive to repath every frame. Render them once into
     offscreen canvases and blit; only stars, spectators, athletes and cars
     stay dynamic. */
  var backdropCache = null;
  var backdropCacheCtx = null;
  var stadiumCache = null;
  var stadiumCacheCtx = null;
  var stadiumCacheW = 0;
  var stadiumCacheH = 0;

  var TAU = Math.PI * 2;
  var TILT = 0.54;
  var FONT = '"Segoe UI", "PingFang SC", "Microsoft YaHei", Arial, sans-serif';
  var STORE_KEY = 'duobang.arena.pb.v1';
  var SPRINT_LEN = 100;
  var SPRINT_VMAX = 12.6;
  var JUMP_BOARD = 32;
  var JUMP_ANGLE = 21.5 * Math.PI / 180;
  var GRAVITY = 9.8;
  var FIXED = 1 / 120;
  var ARC_R = 90;
  var HAMMER_X = -0.38;
  var HAMMER_Y = 0.025;
  var HAMMER_HIT = 0.10;

  var el = {
    carSpeed: document.getElementById('dbaCarSpeed'),
    runSpeed: document.getElementById('dbaRunSpeed'),
    raceClock: document.getElementById('dbaRaceClock'),
    headClock: document.getElementById('dbaClock'),
    viewChip: document.getElementById('dbaViewChip'),
    focus: document.getElementById('dbaFocus'),
    pbFoot: document.getElementById('dbaPBFoot'),
    hintText: document.getElementById('dbaHintText'),
    hintBar: document.getElementById('dbaHintBar'),
    toast: document.getElementById('dbaToast'),
    driveBtn: document.getElementById('dbaDriveBtn'),
    touch: document.getElementById('dbaTouch'),
    modal: document.getElementById('dbaModal'),
    modalScrim: document.getElementById('dbaModalScrim'),
    modalCarSpeed: document.getElementById('dbaModalCarSpeed'),
    modalLive: document.getElementById('dbaModalLiveTag'),
    gameStage: document.getElementById('dbaGameStage'),
    gameCanvas: document.getElementById('dbaGameCanvas'),
    gameTitle: document.getElementById('dbaGameTitle'),
    gameKicker: document.getElementById('dbaGameKicker'),
    gamePB: document.getElementById('dbaGamePB'),
    gameClose: document.getElementById('dbaGameClose'),
    gameBadge: document.getElementById('dbaGameBadge'),
    gameCountdown: document.getElementById('dbaGameCountdown'),
    tapL: document.getElementById('dbaTapL'),
    tapR: document.getElementById('dbaTapR'),
    jumpBtn: document.getElementById('dbaJumpBtn'),
    pbBurst: document.getElementById('dbaPBBurst'),
    pbBurstValue: document.getElementById('dbaPBBurstValue'),
    confetti: document.getElementById('dbaConfetti'),
    mTime: document.getElementById('dbaMTime'),
    mDist: document.getElementById('dbaMDist'),
    mSpeed: document.getElementById('dbaMSpeed'),
    mPhase: document.getElementById('dbaMPhase'),
    mPhaseUnit: document.getElementById('dbaMPhaseUnit'),
    gameStart: document.getElementById('dbaGameStart'),
    gameReplay: document.getElementById('dbaGameReplay'),
    gameHint: document.getElementById('dbaGameHint'),
    miniLive: document.getElementById('dbaMiniLive'),
    miniCaption: document.getElementById('dbaMiniCaption'),
    canvas: canvas
  };

  var gctx = el.gameCanvas ? el.gameCanvas.getContext('2d') : null;
  var miniCtx = el.miniLive ? el.miniLive.getContext('2d') : null;

  var RUNNERS = [
    { angle: 0.55, speed: 0.70, orbit: 0.78, color: '#ffd166', dark: '#9e6b16', phase: 0.0, name: 'RUNNER 01' },
    { angle: 2.52, speed: 0.58, orbit: 0.87, color: '#65e6ff', dark: '#127f9e', phase: 1.7, name: 'RUNNER 02' },
    { angle: 4.52, speed: 0.64, orbit: 0.96, color: '#ff7aa8', dark: '#9e2c58', phase: 3.1, name: 'RUNNER 03' }
  ];

  var CARS = [
    { angle: 0.20, speed: 33, orbit: 1.16, lateralV: 0, yaw: 0, wallHits: 0, wallCooldown: 0, color: '#ff5b64', dark: '#7f111d', accent: '#ffd4d6', name: 'CAR 01' },
    { angle: 3.32, speed: 30, orbit: 1.25, lateralV: 0, yaw: 0, wallHits: 0, wallCooldown: 0, color: '#65e6ff', dark: '#0f6074', accent: '#d5fbff', name: 'CAR 02' }
  ];

  var state = {
    view: 'god',
    camMode: 'god',
    zoom: 1,
    panX: 0,
    panY: 0,
    w: 0,
    h: 0,
    dpr: 1,
    R: 180,
    time: 0,
    last: 0,
    raf: 0,
    running: true,
    lastHud: 0,
    reduced: false,
    hover: null,
    drive: false,
    gameOpen: false,
    shake: 0,
    pbFlash: 0,
    fps: 60,
    fpsFrames: 0,
    fpsSince: 0,
    keys: Object.create(null),
    toastTimer: 0,
    burstTimer: 0,
    confettiTimer: 0,
    lastWallToast: -10,
    lastFocus: null,
    hoverAt: 0
  };

  var pbs = { sprint: null, jump: null, hammer: null };
  var game = {
    open: false,
    type: 'sprint',
    phase: 'idle',
    elapsed: 0,
    distance: 0,
    speed: 0,
    board: JUMP_BOARD,
    countdown: 0,
    goFlash: 0,
    score: null,
    valid: false,
    foul: false,
    newPB: false,
    replay: false,
    result: null,
    touches: 0,
    presses: [],
    lastSide: -1,
    steps: [],
    stepIndex: 0,
    pressIdx: 0,
    replayData: null,
    replayStage: '',
    air: false,
    airT: 0,
    airY: 0,
    vx: 0,
    vy: 0,
    jumpAngle: JUMP_ANGLE,
    takeoffX: 0,
    takeoffSpeed: 0,
    landingX: 0,
    startX: 0,
    trail: [],
    cdShown: '',
    uiTimer: 0,
    renderTime: 0,
    acc: 0,
    w: 0,
    h: 0,
    buffered: false,
    bufferedSide: 0,
    spinAngle: 0,
    spinSpeed: 0,
    energy: 0,
    laps: 0,
    pointerId: null,
    pointerLastAngle: 0,
    pointerLastTime: 0,
    spinning: false,
    launchSpeed: 0,
    launchAngle: 0
  };

  var stars = [];
  var glowSeeds = [];
  var sparks = [];
  var ambient = { t: 1.4, jumper: { x: -0.34, y: 0, h: 0, phase: 0 } };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function formatSprint(time) {
    if (time == null || !isFinite(time)) { return '—'; }
    return Number(time).toFixed(2) + 's';
  }
  function formatJump(dist) {
    if (dist == null || !isFinite(dist)) { return '—'; }
    return Number(dist).toFixed(2) + 'm';
  }
  function round(v, digits) {
    var p = Math.pow(10, digits || 2);
    return Math.round(v * p) / p;
  }

  function mulberry32(seed) {
    return function () {
      seed |= 0;
      seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function buildBackdrop() {
    var rnd = mulberry32(20261106);
    stars = [];
    for (var i = 0; i < 90; i++) {
      stars.push({
        x: rnd(),
        y: rnd() * 0.58,
        r: 0.35 + rnd() * 1.1,
        a: 0.16 + rnd() * 0.62,
        phase: rnd() * TAU
      });
    }
    glowSeeds = [0.18, 0.44, 0.71, 0.86].map(function (x, i) {
      return { x: x, y: 0.18 + (i % 2) * 0.2, hue: i % 2 ? '255, 91, 100' : '101, 230, 255' };
    });
  }

  function roundRectPath(c, x, y, w, h, r) {
    var rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rr);
    c.lineTo(x + w, y + h - rr);
    c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    c.lineTo(x + rr, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rr);
    c.lineTo(x, y + rr);
    c.quadraticCurveTo(x, y, x + rr, y);
    c.closePath();
  }

  function ellipsePath(c, rx, ry) {
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, TAU);
  }

  function ring(inner, outer, fill, stroke, lineWidth) {
    ctx.beginPath();
    ctx.ellipse(0, 0, outer, outer * TILT, 0, 0, TAU);
    ctx.ellipse(0, 0, inner, inner * TILT, 0, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill('evenodd');
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth || 1;
      ctx.stroke();
    }
  }

  function project(angle, orbit, lift) {
    return {
      x: Math.cos(angle) * state.R * orbit,
      y: Math.sin(angle) * state.R * orbit * TILT - (lift || 0)
    };
  }

  function tangentAngle(angle, orbit) {
    var dx = -Math.sin(angle) * state.R * orbit;
    var dy = Math.cos(angle) * state.R * orbit * TILT;
    return Math.atan2(dy, dx);
  }

  function resize() {
    var rect = stage.getBoundingClientRect();
    var nw = Math.max(1, Math.round(rect.width));
    var nh = Math.max(1, Math.round(rect.height));
    if (nw < 20 || nh < 20) { return false; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (state.w === nw && state.h === nh && state.dpr === dpr && canvas.width) {
      if (!backdropCache || !stadiumCache) { buildBackdropCache(); buildStadiumCache(); }
      if (game.open) { resizeGameCanvas(); placeModal(); }
      return true;
    }
    state.w = nw;
    state.h = nh;
    state.dpr = dpr;
    canvas.width = Math.round(nw * dpr);
    canvas.height = Math.round(nh * dpr);
    canvas.style.width = nw + 'px';
    canvas.style.height = nh + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    state.R = Math.min(nw * 0.355, nh * 0.60);
    buildBackdropCache();
    buildStadiumCache();
    if (game.open) { resizeGameCanvas(true); placeModal(); }
    return true;
  }

  function drawBackdrop() {
    if (backdropCache) {
      ctx.drawImage(backdropCache, 0, 0, state.w, state.h);
    } else {
      drawBackdropBase();
    }
    drawBackdropStars();
  }

  function drawBackdropStars() {
    var w = state.w;
    var h = state.h;
    var t = state.time;
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      var tw = 0.64 + 0.36 * Math.sin(t * 0.55 + st.phase);
      ctx.globalAlpha = st.a * tw;
      ctx.fillStyle = '#bfe9ff';
      ctx.beginPath();
      ctx.arc(st.x * w, st.y * h, st.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function buildBackdropCache() {
    var pw = Math.max(2, Math.round(state.w * state.dpr));
    var ph = Math.max(2, Math.round(state.h * state.dpr));
    if (!backdropCache) {
      backdropCache = document.createElement('canvas');
      backdropCacheCtx = backdropCache.getContext('2d');
      if (!backdropCacheCtx) { backdropCache = null; return; }
    }
    if (backdropCache.width !== pw || backdropCache.height !== ph) {
      backdropCache.width = pw;
      backdropCache.height = ph;
    }
    backdropCacheCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    backdropCacheCtx.clearRect(0, 0, state.w, state.h);
    var real = ctx;
    ctx = backdropCacheCtx;
    drawBackdropBase();
    ctx = real;
  }

  function drawBackdropBase() {
    var w = state.w;
    var h = state.h;

    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#050b15');
    bg.addColorStop(0.44, '#071321');
    bg.addColorStop(1, '#040910');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    var glow = ctx.createRadialGradient(w * 0.5, h * 0.3, 0, w * 0.5, h * 0.42, h * 0.82);
    glow.addColorStop(0, 'rgba(30, 104, 140, 0.26)');
    glow.addColorStop(0.42, 'rgba(13, 52, 83, 0.11)');
    glow.addColorStop(1, 'rgba(3, 7, 13, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (var i = 0; i < glowSeeds.length; i++) {
      var g = glowSeeds[i];
      var rg = ctx.createRadialGradient(w * g.x, h * g.y, 0, w * g.x, h * g.y, h * 0.42);
      rg.addColorStop(0, 'rgba(' + g.hue + ', 0.045)');
      rg.addColorStop(1, 'rgba(' + g.hue + ', 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.strokeStyle = 'rgba(83, 141, 177, 0.075)';
    ctx.lineWidth = 1;
    for (var y = h * 0.56; y < h * 0.95; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (var x = -w; x < w * 2; x += 44) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.50);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    var floor = ctx.createLinearGradient(0, h * 0.58, 0, h);
    floor.addColorStop(0, 'rgba(8, 20, 30, 0)');
    floor.addColorStop(1, 'rgba(3, 8, 14, 0.48)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.58, w, h * 0.42);
  }

  function buildStadiumCache() {
    var R = state.R;
    if (!R) { return; }
    var cw = R * 3.24;
    var ch = R * 2.44;
    var scale = Math.min(2.4, Math.max(1.2, state.dpr * 1.35));
    var pw = Math.max(2, Math.round(cw * scale));
    var ph = Math.max(2, Math.round(ch * scale));
    var maxDim = 2600;
    if (pw > maxDim) { ph = Math.round(ph * (maxDim / pw)); pw = maxDim; }
    if (ph > maxDim) { pw = Math.round(pw * (maxDim / ph)); ph = maxDim; }
    if (!stadiumCache) {
      stadiumCache = document.createElement('canvas');
      stadiumCacheCtx = stadiumCache.getContext('2d');
      if (!stadiumCacheCtx) { stadiumCache = null; return; }
    }
    if (stadiumCache.width !== pw || stadiumCache.height !== ph) {
      stadiumCache.width = pw;
      stadiumCache.height = ph;
    }
    stadiumCacheW = cw;
    stadiumCacheH = ch;
    stadiumCacheCtx.setTransform(pw / cw, 0, 0, ph / ch, pw / 2, ph / 2);
    stadiumCacheCtx.clearRect(-cw / 2, -ch / 2, cw, ch);
    var real = ctx;
    ctx = stadiumCacheCtx;
    drawStadium();
    ctx = real;
  }

  function drawStadiumCached() {
    if (stadiumCache && stadiumCacheW > 0) {
      ctx.drawImage(stadiumCache, -stadiumCacheW / 2, -stadiumCacheH / 2, stadiumCacheW, stadiumCacheH);
    } else {
      drawStadium();
    }
    drawSpectators();
  }

  function drawStadium() {
    var R = state.R;

    ctx.save();
    ctx.translate(0, R * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 1.44, R * 1.44 * TILT, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fill();
    ctx.restore();

    ring(R * 1.31, R * 1.42, '#070e17', 'rgba(141, 190, 220, 0.13)', 1);
    ring(R * 1.31, R * 1.355, '#111c28', 'rgba(162, 204, 232, 0.12)', 1);

    var carGrad = ctx.createLinearGradient(-R, -R * TILT, R, R * TILT);
    carGrad.addColorStop(0, '#252f3c');
    carGrad.addColorStop(0.55, '#161f2a');
    carGrad.addColorStop(1, '#0e1721');
    ring(R * 1.06, R * 1.31, carGrad, 'rgba(178, 214, 235, 0.20)', 1.4);

    ctx.lineWidth = 1;
    ctx.setLineDash([9, 10]);
    [1.115, 1.18, 1.245].forEach(function (r) {
      ctx.strokeStyle = 'rgba(186, 215, 234, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 0, R * r, R * r * TILT, 0, 0, TAU);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(255, 205, 92, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 1.315, R * 1.315 * TILT, 0, 0, TAU);
    ctx.stroke();

    var trackGrad = ctx.createLinearGradient(-R, -R * TILT, R, R * TILT);
    trackGrad.addColorStop(0, '#a8323a');
    trackGrad.addColorStop(0.36, '#7f222c');
    trackGrad.addColorStop(0.72, '#a9323b');
    trackGrad.addColorStop(1, '#641821');
    ring(R * 0.70, R * 1.02, trackGrad, 'rgba(255, 208, 205, 0.42)', 1.5);

    for (var l = 0; l < 7; l++) {
      var lane = 0.735 + l * 0.041;
      ctx.strokeStyle = l === 0 || l === 6 ? 'rgba(255, 238, 232, 0.54)' : 'rgba(255, 235, 232, 0.23)';
      ctx.lineWidth = l === 0 || l === 6 ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, R * lane, R * lane * TILT, 0, 0, TAU);
      ctx.stroke();
    }

    var step = TAU / 38;
    ctx.lineWidth = 3.2;
    for (var c = 0; c < 38; c++) {
      ctx.strokeStyle = c % 2 ? 'rgba(246, 240, 223, 0.80)' : 'rgba(210, 54, 60, 0.88)';
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 1.038, R * 1.038 * TILT, 0, c * step, (c + 1) * step - 0.012);
      ctx.stroke();
    }

    var innerGrad = ctx.createRadialGradient(-R * 0.18, -R * 0.18, 0, 0, 0, R * 0.76);
    innerGrad.addColorStop(0, '#24573f');
    innerGrad.addColorStop(0.58, '#173f2d');
    innerGrad.addColorStop(1, '#0d2c21');
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.685, R * 0.685 * TILT, 0, 0, TAU);
    ctx.fillStyle = innerGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(194, 239, 203, 0.30)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.68, R * 0.68 * TILT, 0, 0, TAU);
    ctx.clip();
    for (var stripe = -8; stripe <= 8; stripe++) {
      if (stripe % 2) { continue; }
      ctx.fillStyle = 'rgba(180, 236, 185, 0.035)';
      ctx.fillRect(stripe * R * 0.09, -R * 0.70, R * 0.09, R * 1.4);
    }
    ctx.restore();

    drawInfieldDetails();
    drawStartLine();
    drawFloodlights();

    ctx.save();
    ctx.translate(0, -R * 0.015);
    ctx.scale(1, TILT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(216, 249, 225, 0.20)';
    ctx.font = '800 ' + Math.max(17, R * 0.075) + 'px ' + FONT;
    ctx.fillText('DUOBANG', 0, 0);
    ctx.fillStyle = 'rgba(216, 249, 225, 0.26)';
    ctx.font = '700 ' + Math.max(8, R * 0.026) + 'px ' + FONT;
    ctx.fillText('A T H L E T I C S   ·   4 0 0 M', 0, R * 0.075);
    ctx.restore();

    ctx.save();
    ctx.translate(0, R * 0.86 * TILT);
    ctx.scale(1, 0.62);
    ctx.fillStyle = 'rgba(255, 238, 205, 0.66)';
    ctx.font = '700 ' + Math.max(8, R * 0.024) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('START / FINISH', 0, 0);
    ctx.restore();
  }

  function drawInfieldDetails() {
    var R = state.R;

    ctx.save();
    ctx.translate(R * 0.30, R * 0.035);
    ctx.scale(1, TILT);
    ctx.rotate(-0.08);

    ctx.strokeStyle = 'rgba(239, 246, 225, 0.30)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(-R * 0.29, 0);
    ctx.lineTo(-R * 0.025, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    roundRectPath(ctx, -R * 0.10, -R * 0.056, R * 0.20, R * 0.112, R * 0.014);
    var sand = ctx.createLinearGradient(-R * 0.1, 0, R * 0.1, 0);
    sand.addColorStop(0, '#d8b775');
    sand.addColorStop(1, '#f0d39a');
    ctx.fillStyle = sand;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 248, 220, 0.75)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = 'rgba(120, 90, 45, 0.32)';
    for (var i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(-R * 0.076 + i * R * 0.025, R * 0.012 * (i % 2 ? 1 : -1), R * 0.004, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(-R * 0.38, R * 0.025);
    ctx.scale(1, TILT);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.070, 0, TAU);
    ctx.fillStyle = '#222c33';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 247, 220, 0.62)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.042, 0, TAU);
    ctx.strokeStyle = 'rgba(255, 247, 220, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(R * 0.20, -R * 0.06);
    ctx.moveTo(0, 0);
    ctx.lineTo(R * 0.21, R * 0.075);
    ctx.strokeStyle = 'rgba(255, 233, 180, 0.30)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(R * 0.56, -R * 0.14);
    ctx.scale(1, TILT);
    ctx.strokeStyle = 'rgba(204, 234, 215, 0.22)';
    ctx.lineWidth = 0.8;
    for (var h = 0; h < 3; h++) {
      ctx.beginPath();
      ctx.moveTo(-R * 0.06, h * 5);
      ctx.lineTo(R * 0.06, h * 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStartLine() {
    var R = state.R;
    ctx.save();
    ctx.translate(0, R * 0.855 * TILT);
    ctx.scale(1, 0.55);
    var blocks = 12;
    var bw = R * 0.018;
    var total = blocks * bw;
    for (var i = 0; i < blocks; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(247, 241, 222, 0.86)' : 'rgba(27, 34, 40, 0.82)';
      ctx.fillRect(-total / 2 + i * bw, -3, bw, 6);
    }
    ctx.restore();
  }

  function drawSpectators() {
    var R = state.R;
    for (var i = 0; i < 64; i++) {
      var a = (i / 64) * TAU + 0.02;
      var p = project(a, 1.395, 0);
      var pulse = 0.36 + 0.34 * Math.sin(state.time * 0.8 + i * 0.9);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = i % 5 === 0 ? '#ffad68' : (i % 7 === 0 ? '#65e6ff' : '#c5d9e9');
      ctx.beginPath();
      ctx.arc(p.x, p.y, i % 9 === 0 ? 1.35 : 0.8, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloodlights() {
    var R = state.R;
    var angles = [0.72, 2.18, 3.66, 5.08];
    for (var i = 0; i < angles.length; i++) {
      var a = angles[i];
      var p = project(a, 1.42, 0);
      var topY = p.y - R * 0.24;
      ctx.strokeStyle = 'rgba(161, 201, 225, 0.18)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, topY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(180, 218, 236, 0.55)';
      ctx.fillRect(p.x - 3, topY, 6, 2.2);
      var g = ctx.createRadialGradient(p.x, topY - 1, 0, p.x, topY - 1, R * 0.12);
      g.addColorStop(0, 'rgba(184, 240, 255, 0.22)');
      g.addColorStop(1, 'rgba(184, 240, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, topY - 1, R * 0.12, 0, TAU);
      ctx.fill();
    }
  }

  function drawCarTrail(car) {
    var color = car.color;
    var rate = car.speed / ARC_R;
    for (var k = 1; k <= 7; k++) {
      var a = car.angle - rate * k * 0.10;
      var p = project(a, car.orbit, 3);
      ctx.globalAlpha = (1 - k / 8) * 0.16;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.1, state.R * 0.007) * (1 - k / 11), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawCar(car, index) {
    var R = state.R;
    var p = project(car.angle, car.orbit, 6);
    var angle = tangentAngle(car.angle, car.orbit) + (car.yaw || 0);
    var L = Math.max(22, R * 0.085);
    var W = L * 0.42;

    drawCarTrail(car);

    ctx.save();
    ctx.translate(p.x + 3, p.y + 8);
    ctx.rotate(angle);
    ctx.scale(1, 0.54);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.58, W * 0.62, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);

    var beam = ctx.createLinearGradient(L * 0.5, 0, L * 2.0, 0);
    beam.addColorStop(0, 'rgba(255, 245, 200, 0.20)');
    beam.addColorStop(1, 'rgba(255, 245, 200, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(L * 0.44, -W * 0.20);
    ctx.lineTo(L * 1.85, -W * 0.75);
    ctx.lineTo(L * 1.85, W * 0.75);
    ctx.lineTo(L * 0.44, W * 0.20);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = car.color;
    ctx.shadowBlur = 10;
    var body = ctx.createLinearGradient(-L * 0.5, 0, L * 0.5, 0);
    body.addColorStop(0, car.dark);
    body.addColorStop(0.48, car.color);
    body.addColorStop(1, car.dark);
    roundRectPath(ctx, -L * 0.5, -W * 0.5, L, W, W * 0.24);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    ctx.fillStyle = 'rgba(5, 10, 15, 0.76)';
    roundRectPath(ctx, -L * 0.10, -W * 0.28, L * 0.28, W * 0.56, W * 0.12);
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 235, 255, 0.24)';
    roundRectPath(ctx, -L * 0.035, -W * 0.20, L * 0.10, W * 0.40, W * 0.07);
    ctx.fill();

    ctx.fillStyle = 'rgba(4, 7, 10, 0.95)';
    [[-L * 0.29, -W * 0.55], [-L * 0.29, W * 0.55], [L * 0.27, -W * 0.55], [L * 0.27, W * 0.55]].forEach(function (w) {
      roundRectPath(ctx, w[0] - L * 0.07, w[1] - W * 0.10, L * 0.14, W * 0.20, 1.5);
      ctx.fill();
    });

    ctx.fillStyle = car.accent;
    ctx.fillRect(-L * 0.015, -W * 0.50, L * 0.025, W);
    ctx.fillStyle = '#fff6c7';
    ctx.beginPath();
    ctx.arc(L * 0.44, -W * 0.22, Math.max(1.1, W * 0.10), 0, TAU);
    ctx.arc(L * 0.44, W * 0.22, Math.max(1.1, W * 0.10), 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff4f62';
    ctx.beginPath();
    ctx.arc(-L * 0.46, -W * 0.19, Math.max(1, W * 0.08), 0, TAU);
    ctx.arc(-L * 0.46, W * 0.19, Math.max(1, W * 0.08), 0, TAU);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.font = '800 ' + Math.max(5, L * 0.20) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(index === 0 ? '01' : '02', -L * 0.22, 0);

    ctx.restore();
  }

  function drawRunnerTrail(runner) {
    for (var k = 1; k <= 4; k++) {
      var a = runner.angle - runner.speed * k * 0.16;
      var p = project(a, runner.orbit, 0);
      ctx.globalAlpha = (1 - k / 5) * 0.16;
      ctx.fillStyle = runner.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 2, Math.max(1.2, state.R * 0.012), Math.max(0.7, state.R * 0.007), 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRunner(runner, index) {
    var R = state.R;
    var p = project(runner.angle, runner.orbit, 0);
    var angle = tangentAngle(runner.angle, runner.orbit) + Math.PI / 2;
    var s = Math.max(6.5, R * 0.037);
    var swing = Math.sin(state.time * 11 + runner.phase) * s * 0.76;
    var bob = Math.abs(Math.cos(state.time * 11 + runner.phase)) * s * 0.18;

    drawRunnerTrail(runner);

    ctx.save();
    ctx.translate(p.x + 1, p.y + s * 0.9);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.7, s * 0.30, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(p.x, p.y - bob);
    ctx.rotate(angle);
    ctx.shadowColor = runner.color;
    ctx.shadowBlur = 7;

    ctx.strokeStyle = runner.dark;
    ctx.lineWidth = Math.max(1.2, s * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.20, s * 0.42);
    ctx.lineTo(-s * 0.45 - swing * 0.16, s * 1.20);
    ctx.moveTo(s * 0.20, s * 0.42);
    ctx.lineTo(s * 0.45 + swing * 0.16, s * 1.20);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(238, 216, 190, 0.88)';
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.beginPath();
    ctx.moveTo(-s * 0.46, s * 0.02);
    ctx.lineTo(-s * 0.78, s * 0.40 - swing * 0.20);
    ctx.moveTo(s * 0.46, s * 0.02);
    ctx.lineTo(s * 0.78, s * 0.40 + swing * 0.20);
    ctx.stroke();

    var shirt = ctx.createLinearGradient(0, -s, 0, s);
    shirt.addColorStop(0, runner.color);
    shirt.addColorStop(1, runner.dark);
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.55, s * 0.92, 0, 0, TAU);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 245, 231, 0.80)';
    ctx.fillRect(-s * 0.075, -s * 0.45, s * 0.15, s * 0.8);
    ctx.fillStyle = '#f3d3b2';
    ctx.beginPath();
    ctx.arc(0, -s * 1.25, s * 0.38, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(9, 18, 27, 0.85)';
    ctx.beginPath();
    ctx.arc(0, -s * 1.31, s * 0.40, Math.PI, TAU);
    ctx.fill();

    ctx.fillStyle = runner.color;
    ctx.beginPath();
    ctx.arc(0, s * 0.86, s * 0.12, 0, TAU);
    ctx.fill();
    ctx.restore();

    if (index === 0) {
      ctx.save();
      ctx.translate(p.x, p.y - s * 2.6);
      ctx.fillStyle = 'rgba(255, 244, 198, 0.72)';
      ctx.font = '700 ' + Math.max(5, s * 0.52) + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('LEAD', 0, 0);
      ctx.restore();
    }
  }

  /* ---------- Interactive zone painting ---------- */

  function drawZoneHighlights() {
    if (state.gameOpen) { return; }
    var R = state.R;
    var hammerHover = state.hover === 'hammer';
    var hammerPulse = 0.30 + 0.13 * Math.sin(state.time * 2.4);
    ctx.save();
    ctx.translate(R * HAMMER_X, R * HAMMER_Y);
    ctx.scale(1, TILT);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.091, 0, TAU);
    ctx.fillStyle = hammerHover ? 'rgba(255, 209, 102, 0.18)' : 'rgba(255, 209, 102, ' + hammerPulse * 0.22 + ')';
    ctx.fill();
    ctx.strokeStyle = hammerHover ? 'rgba(255, 226, 158, 0.96)' : 'rgba(255, 209, 102, ' + hammerPulse + ')';
    ctx.lineWidth = hammerHover ? 1.9 : 1.2;
    ctx.setLineDash([3, 6]);
    ctx.lineDashOffset = -state.time * 11;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.restore();

    if (state.hover === 'track') {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 1.012, R * 1.012 * TILT, 0, 0, TAU);
      ctx.ellipse(0, 0, R * 0.705, R * 0.705 * TILT, 0, 0, TAU);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.12)';
      ctx.fill('evenodd');
      ctx.strokeStyle = 'rgba(255, 226, 158, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    } else if (state.hover === 'sand') {
      ctx.save();
      ctx.translate(R * 0.30, R * 0.035);
      ctx.scale(1, TILT);
      ctx.rotate(-0.08);
      roundRectPath(ctx, -R * 0.31, -R * 0.066, R * 0.42, R * 0.132, R * 0.02);
      ctx.fillStyle = 'rgba(255, 218, 137, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 235, 186, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    } else if (state.hover === 'outer') {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 1.335, R * 1.335 * TILT, 0, 0, TAU);
      ctx.ellipse(0, 0, R * 1.055, R * 1.055 * TILT, 0, 0, TAU);
      ctx.fillStyle = 'rgba(255, 91, 100, 0.07)';
      ctx.fill('evenodd');
      ctx.restore();
    }
  }

  function drawZoneChip(x, y, icon, title, sub, hovered, tone) {
    var scale = hovered ? 1.045 : 1;
    var width = 158;
    var height = 34;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.shadowColor = hovered ? 'rgba(255, 209, 102, 0.5)' : 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = hovered ? 18 : 10;
    ctx.shadowOffsetY = 3;

    var bg = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
    bg.addColorStop(0, hovered ? 'rgba(25, 26, 18, 0.95)' : 'rgba(8, 18, 29, 0.88)');
    bg.addColorStop(1, hovered ? 'rgba(15, 15, 10, 0.96)' : 'rgba(5, 12, 20, 0.9)');
    roundRectPath(ctx, -width / 2, -height / 2, width, height, 9);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = hovered ? 'rgba(255, 218, 138, 0.95)' : (tone === 'gold' ? 'rgba(255, 209, 102, 0.42)' : 'rgba(101, 230, 255, 0.34)');
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = hovered ? '#ffe8b4' : 'rgba(238, 248, 255, 0.9)';
    ctx.font = '800 10px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, -width / 2 + 9, -5);
    ctx.fillText(title, -width / 2 + 27, -5);
    ctx.fillStyle = 'rgba(186, 219, 237, 0.62)';
    ctx.font = '600 8px ' + FONT;
    ctx.fillText(sub, -width / 2 + 9, 9);
    ctx.fillStyle = hovered ? '#ffe9b0' : 'rgba(255, 209, 102, 0.78)';
    ctx.font = '800 7px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('点击挑战 ↗', width / 2 - 8, 9);

    ctx.restore();
  }

  function drawZoneLabels() {
    if (state.gameOpen) { return; }
    var R = state.R;
    var pulse = 0.82 + 0.18 * Math.sin(state.time * 2.2);
    ctx.globalAlpha = pulse;

    var trackHover = state.hover === 'track';
    drawZoneChip(-R * 0.61, R * 0.345, '🏁', '100 米短跑', 'PB ' + formatSprint(pbs.sprint ? pbs.sprint.time : null), trackHover, 'gold');
    if (trackHover) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 222, 150, 0.55)';
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(-R * 0.61, R * 0.345 + 18);
      ctx.lineTo(-R * 0.46, R * 0.44);
      ctx.stroke();
      ctx.restore();
    }

    var sandHover = state.hover === 'sand';
    drawZoneChip(R * 0.305, -R * 0.145, '🏖️', '跳远沙池', 'PB ' + formatJump(pbs.jump ? pbs.jump.distance : null), sandHover, 'cyan');
    if (sandHover) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 222, 150, 0.5)';
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(R * 0.305, -R * 0.145 + 17);
      ctx.lineTo(R * 0.30, R * 0.012);
      ctx.stroke();
      ctx.restore();
    }

    var hammerHover = state.hover === 'hammer';
    if (R >= 225) {
      drawZoneChip(-R * 0.40, -R * 0.18, '🔨', '链球投掷圈', 'PB ' + formatJump(pbs.hammer ? pbs.hammer.distance : null), hammerHover, 'gold');
      if (hammerHover) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 222, 150, 0.55)';
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(-R * 0.40, -R * 0.18 + 18);
        ctx.lineTo(-R * 0.38, -R * 0.01);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.translate(-R * 0.72, -R * 0.22);
      roundRectPath(ctx, -42, -10, 84, 20, 7);
      ctx.fillStyle = hammerHover ? 'rgba(57, 45, 17, 0.95)' : 'rgba(7, 17, 26, 0.82)';
      ctx.fill();
      ctx.strokeStyle = hammerHover ? 'rgba(255, 226, 158, 0.95)' : 'rgba(255, 209, 102, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#ffe6a8';
      ctx.font = '800 8px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔨 链球 · 点击', 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayerHalo(car) {
    var p = project(car.angle, car.orbit, 4);
    var pulse = 0.55 + 0.25 * Math.sin(state.time * 5);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.beginPath();
    ctx.ellipse(0, 6, state.R * 0.075, state.R * 0.075 * TILT, 0, 0, TAU);
    ctx.fillStyle = 'rgba(255, 209, 102, ' + (0.09 + pulse * 0.07) + ')';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 226, 158, ' + (0.28 + pulse * 0.2) + ')';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 238, 189, 0.9)';
    ctx.font = '800 7px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('YOU', 0, -state.R * 0.085);
    ctx.restore();
  }

  function drawAmbientJumper() {
    var R = state.R;
    var t = ambient.t % 9;
    if (t > 4.6) { return; }
    var runPhase = clamp(t / 2.5, 0, 1);
    var x = -R * 0.30 + runPhase * R * 0.30;
    var air = t > 2.5 && t < 3.55;
    var airT = clamp(t - 2.5, 0, 1.05);
    var lift = 0;
    if (air) {
      x = -R * 0.015 + airT * R * 0.30;
      lift = Math.sin((airT / 1.05) * Math.PI) * R * 0.105;
    } else if (t >= 3.55) {
      x = R * 0.285;
    }

    ctx.save();
    ctx.translate(R * 0.30, R * 0.035);
    ctx.scale(1, TILT);
    ctx.rotate(-0.08);
    ctx.translate(x, -lift / TILT);

    var s = Math.max(4.5, R * 0.020);
    var stride = air ? 0.9 : Math.sin(t * 20) * 0.7;
    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = 'rgba(255, 226, 155, 0.95)';
    ctx.lineWidth = Math.max(1.1, s * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, 0);
    ctx.lineTo(-s * 0.1, -s * 0.9);
    ctx.lineTo(s * 0.35, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.9);
    ctx.lineTo(s * 0.25 + stride * s * 0.4, -s * 1.35);
    ctx.stroke();

    ctx.fillStyle = 'rgba(101, 230, 255, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x, 1, s * 0.3, s * 0.1, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function spawnSparks(car) {
    var p = project(car.angle, car.orbit, 7);
    var out = car.orbit < 1.18 ? -1 : 1;
    for (var i = 0; i < 12; i++) {
      sparks.push({
        x: p.x + (Math.random() - 0.5) * 8,
        y: p.y + (Math.random() - 0.5) * 8,
        vx: out * (20 + Math.random() * 60) + (Math.random() - 0.5) * 30,
        vy: -20 - Math.random() * 70,
        life: 0.35 + Math.random() * 0.35,
        max: 0.7,
        color: Math.random() > 0.4 ? '#ffd166' : '#ff7a5c'
      });
    }
  }

  function drawSparks() {
    for (var i = 0; i < sparks.length; i++) {
      var s = sparks[i];
      var a = clamp(s.life / s.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.1 + a * 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  function drawPBGlow() {
    var R = state.R;
    var k = clamp(state.pbFlash / 1.8, 0, 1);
    var r = R * (0.7 + (1 - k) * 0.55);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * TILT, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(255, 214, 120, ' + (k * 0.55) + ')';
    ctx.lineWidth = 2.2 + k * 2;
    ctx.shadowColor = 'rgba(255, 190, 70, 0.8)';
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.restore();
  }

  function drawScene() {
    drawBackdrop();

    ctx.save();
    if (state.shake > 0.2) {
      ctx.translate((Math.random() * 2 - 1) * state.shake, (Math.random() * 2 - 1) * state.shake);
    }
    ctx.translate(state.w * 0.5 + state.panX, state.h * 0.512 + state.panY);
    ctx.scale(state.zoom, state.zoom);
    drawStadiumCached();
    drawZoneHighlights();
    drawAmbientJumper();
    if (state.pbFlash > 0) { drawPBGlow(); }
    for (var c = 0; c < CARS.length; c++) {
      if (c === 0 && state.drive) { drawPlayerHalo(CARS[c]); }
      drawCar(CARS[c], c);
    }
    for (var r = 0; r < RUNNERS.length; r++) { drawRunner(RUNNERS[r], r); }
    drawSparks();
    drawZoneLabels();
    ctx.restore();
  }

  /* ---------- Hit testing / public anchors ---------- */

  function canvasPointFromClient(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top, rect: rect };
  }

  function worldPointFromScreen(x, y) {
    return {
      x: (x - (state.w * 0.5 + state.panX)) / (state.zoom || 1),
      y: (y - (state.h * 0.512 + state.panY)) / (state.zoom || 1)
    };
  }

  function orbitOf(wx, wy) {
    var R = state.R;
    return Math.sqrt(wx * wx + (wy / TILT) * (wy / TILT)) / R;
  }

  function sandLocal(wx, wy) {
    var R = state.R;
    var dx = wx - R * 0.30;
    var dy = (wy - R * 0.035) / TILT;
    var c = Math.cos(0.08);
    var s = Math.sin(0.08);
    return { x: c * dx - s * dy, y: s * dx + c * dy };
  }

  function hitTest(clientX, clientY) {
    var pt = canvasPointFromClient(clientX, clientY);
    if (pt.x < 0 || pt.y < 0 || pt.x > state.w || pt.y > state.h) {
      return { zone: 'outside', x: pt.x, y: pt.y, orbit: null };
    }
    var wp = worldPointFromScreen(pt.x, pt.y);
    var orbit = orbitOf(wp.x, wp.y);
    var local = sandLocal(wp.x, wp.y);
    var R = state.R;

    if (local.x >= -R * 0.305 && local.x <= R * 0.105 && Math.abs(local.y) <= R * 0.070) {
      return { zone: 'sand', x: pt.x, y: pt.y, orbit: orbit, worldX: wp.x, worldY: wp.y };
    }
    /* The sand-pit callout sits above the pit; make the callout itself clickable. */
    if (Math.abs(wp.x - R * 0.305) <= R * 0.28 && Math.abs(wp.y + R * 0.145) <= R * 0.078) {
      return { zone: 'sand', x: pt.x, y: pt.y, orbit: orbit, worldX: wp.x, worldY: wp.y };
    }
    var hx = wp.x - R * HAMMER_X;
    var hy = (wp.y - R * HAMMER_Y) / TILT;
    if (Math.sqrt(hx * hx + hy * hy) <= R * HAMMER_HIT) {
      return { zone: 'hammer', x: pt.x, y: pt.y, orbit: orbit, worldX: wp.x, worldY: wp.y };
    }
    /* The hammer callout above the throwing circle is also clickable. */
    if (R >= 225 && Math.abs(wp.x + R * 0.40) <= R * 0.30 && Math.abs(wp.y + R * 0.18) <= R * 0.080) {
      return { zone: 'hammer', x: pt.x, y: pt.y, orbit: orbit, worldX: wp.x, worldY: wp.y };
    }
    if (R < 225 && Math.abs(wp.x + R * 0.72) <= R * 0.34 && Math.abs(wp.y + R * 0.22) <= R * 0.090) {
      return { zone: 'hammer', x: pt.x, y: pt.y, orbit: orbit, worldX: wp.x, worldY: wp.y };
    }
    if (orbit >= 0.695 && orbit <= 1.035) {
      return { zone: 'track', x: pt.x, y: pt.y, orbit: orbit, worldX: wp.x, worldY: wp.y };
    }
    if (orbit > 1.035 && orbit <= 1.345) {
      return { zone: 'outer', x: pt.x, y: pt.y, orbit: orbit, worldX: wp.x, worldY: wp.y };
    }
    if (orbit < 0.695) {
      return { zone: 'field', x: pt.x, y: pt.y, orbit: orbit, worldX: wp.x, worldY: wp.y };
    }
    return { zone: 'outside', x: pt.x, y: pt.y, orbit: orbit, worldX: wp.x, worldY: wp.y };
  }

  function screenFromWorld(wx, wy) {
    var rect = canvas.getBoundingClientRect();
    var x = rect.left + state.w * 0.5 + state.panX + wx * (state.zoom || 1);
    var y = rect.top + state.h * 0.512 + state.panY + wy * (state.zoom || 1);
    return {
      x: clamp(x, rect.left + 6, rect.right - 6),
      y: clamp(y, rect.top + 6, rect.bottom - 6)
    };
  }

  function zonePoint(zone) {
    var R = state.R;
    var wx = 0;
    var wy = 0;
    if (zone === 'track') {
      wx = Math.cos(2.30) * R * 0.86;
      wy = Math.sin(2.30) * R * 0.86 * TILT;
    } else if (zone === 'sand') {
      wx = R * 0.30;
      wy = R * 0.035;
    } else if (zone === 'hammer') {
      wx = R * HAMMER_X;
      wy = R * HAMMER_Y;
    } else if (zone === 'field') {
      wx = 0;
      wy = -R * 0.16;
    } else if (zone === 'outer') {
      wx = Math.cos(0.40) * R * 1.18;
      wy = Math.sin(0.40) * R * 1.18 * TILT;
    } else {
      return null;
    }
    return screenFromWorld(wx, wy);
  }

  /* ================= Persistence + modal shell ================= */

  var pbsLoaded = false;

  function loadPBs() {
    pbsLoaded = true;
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) { return; }
      var data = JSON.parse(raw);
      if (!data || data.v !== 1) { return; }
      if (data.sprint && isFinite(data.sprint.time) && data.sprint.time > 0 && data.sprint.time < 120) {
        pbs.sprint = data.sprint;
      }
      if (data.jump && isFinite(data.jump.distance) && data.jump.distance > 0 && data.jump.distance < 40) {
        pbs.jump = data.jump;
      }
      if (data.hammer && isFinite(data.hammer.distance) && data.hammer.distance > 0 && data.hammer.distance < 120) {
        pbs.hammer = data.hammer;
      }
    } catch (e) { /* storage can be unavailable in private mode */ }
    if (typeof syncLegacyRecords === 'function') { syncLegacyRecords(); }
  }

  function savePBs() {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, sprint: pbs.sprint, jump: pbs.jump, hammer: pbs.hammer }));
    } catch (e) { /* ignore quota / privacy errors */ }
  }

  function updatePBFoot() {
    if (!el.pbFoot) { return; }
    el.pbFoot.textContent = '🏁 100M PB ' + formatSprint(pbs.sprint ? pbs.sprint.time : null) +
      ' · 🏖️ 跳远 PB ' + formatJump(pbs.jump ? pbs.jump.distance : null) +
      ' · 🔨 链球 PB ' + formatJump(pbs.hammer ? pbs.hammer.distance : null);
  }

  function currentPBText() {
    if (game.type === 'sprint') {
      return 'PB ' + formatSprint(pbs.sprint ? pbs.sprint.time : null);
    }
    if (game.type === 'hammer') {
      return 'PB ' + formatJump(pbs.hammer ? pbs.hammer.distance : null);
    }
    return 'PB ' + formatJump(pbs.jump ? pbs.jump.distance : null);
  }

  function gameHasReplay() {
    if (game.type === 'sprint') { return !!pbs.sprint; }
    if (game.type === 'hammer') { return !!pbs.hammer; }
    return !!pbs.jump;
  }

  function celebrate(value) {
    if (!el.pbBurst) { return; }
    el.pbBurstValue.textContent = value;
    el.pbBurst.classList.remove('is-on');
    if (el.confetti) {
      el.confetti.innerHTML = '';
      var colors = ['#ffd166', '#65e6ff', '#ff7aa8', '#c8ff9e', '#ffe9b0'];
      for (var i = 0; i < 26; i++) {
        var s = document.createElement('span');
        s.style.setProperty('--c', colors[i % colors.length]);
        s.style.setProperty('--t', (1.1 + (i % 5) * 0.16).toFixed(2) + 's');
        s.style.setProperty('--delay', ((i % 8) * 0.045).toFixed(2) + 's');
        s.style.setProperty('--tx', ((i % 2 ? 1 : -1) * (22 + (i * 37) % 120)) + 'px');
        s.style.setProperty('--ty', (-(46 + (i * 53) % 120)) + 'px');
        s.style.setProperty('--rot', ((i * 71) % 360) + 'deg');
        el.confetti.appendChild(s);
      }
    }
    void el.pbBurst.offsetWidth;
    el.pbBurst.classList.add('is-on');
    window.clearTimeout(game.burstTimer);
    game.burstTimer = window.setTimeout(function () {
      if (el.pbBurst) { el.pbBurst.classList.remove('is-on'); }
    }, 2600);
  }

  function placeModal() {
    if (!el.modal) { return; }
    var mobile = window.matchMedia && window.matchMedia('(max-width: 720px)').matches;
    el.modal.classList.toggle('is-full', !!mobile);
    if (mobile) {
      el.modal.style.removeProperty('inset');
      el.modal.style.removeProperty('left');
      el.modal.style.removeProperty('top');
      el.modal.style.removeProperty('width');
      el.modal.style.removeProperty('height');
      return;
    }
    var rect = stage.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) { return; }
    el.modal.style.inset = 'auto';
    el.modal.style.left = Math.round(rect.left) + 'px';
    el.modal.style.top = Math.round(rect.top) + 'px';
    el.modal.style.width = Math.round(rect.width) + 'px';
    el.modal.style.height = Math.round(rect.height) + 'px';
  }

  function resizeGameCanvas(force) {
    if (!el.gameCanvas || !el.gameStage || !gctx) { return; }
    var rect = el.gameStage.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    if (w < 20 || h < 20) { return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!force && game.w === w && game.h === h && game.dpr === dpr) { return; }
    game.w = w;
    game.h = h;
    game.dpr = dpr;
    el.gameCanvas.width = Math.round(w * dpr);
    el.gameCanvas.height = Math.round(h * dpr);
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setHint(html) {
    if (el.gameHint) { el.gameHint.innerHTML = html; }
  }

  function updateGameChrome() {
    if (!el.modal) { return; }
    var sprint = game.type === 'sprint';
    var jump = game.type === 'jump';
    var hammer = game.type === 'hammer';
    el.modal.dataset.dbaGame = game.type;
    el.modal.classList.toggle('is-replay', !!game.replay);
    el.gameKicker.textContent = sprint
      ? 'INNER TRACK · 100M SPRINT'
      : (jump ? 'INNER FIELD · LONG JUMP' : 'INNER FIELD · HAMMER THROW');
    el.gameTitle.textContent = sprint ? '100 米短跑' : (jump ? '跳远' : '链球');
    el.gamePB.textContent = currentPBText();
    el.gameBadge.hidden = !game.replay;
    el.gameCanvas.setAttribute('aria-label', sprint
      ? '100 米短跑侧视图：运动员、跑道与计时成绩'
      : (jump
        ? '跳远侧视图：助跑道、起跳板、沙池与抛物线'
        : '链球侧视图：投掷圈、画圈蓄力、链球抛物线与落点距离'));

    var active = game.phase === 'countdown' || game.phase === 'running';
    el.gameStart.disabled = active && !game.replay;
    if (game.replay) {
      el.gameStart.disabled = false;
      el.gameStart.textContent = '退出回放';
    } else if (game.phase === 'result') {
      el.gameStart.textContent = '再来一次';
    } else {
      el.gameStart.textContent = game.phase === 'countdown' ? '准备中…' : '开始挑战';
    }
    el.gameReplay.hidden = !!game.replay;
    el.gameReplay.disabled = !gameHasReplay() || active;
    el.gameReplay.textContent = gameHasReplay() ? '回放 PB' : '暂无 PB';

    var showJump = game.type === 'jump' && game.phase === 'running' && !game.air && !game.replay;
    el.jumpBtn.hidden = !showJump;
    var showPads = !game.replay && game.phase === 'running' &&
      (game.type === 'sprint' || (game.type === 'jump' && !game.air));
    el.tapL.style.display = showPads ? 'flex' : 'none';
    el.tapR.style.display = showPads ? 'flex' : 'none';
    el.tapL.classList.toggle('is-hit', false);
    el.tapR.classList.toggle('is-hit', false);

    if (game.phase === 'ready') {
      if (sprint) {
        setHint('按下 <strong>开始挑战</strong>，或直接交替按 <strong>A / D</strong> 起跑。手机端交替点击左右触控区。');
      } else if (jump) {
        setHint('按下 <strong>开始挑战</strong>，或按 <strong>A / D</strong> 开始助跑；逼近起跳线时按 <strong>空格</strong> 起跳。');
      } else {
        setHint('按下 <strong>开始挑战</strong>，然后在屏幕上<strong>按住并快速画圈</strong>蓄力；松手投出链球。');
      }
    } else if (game.phase === 'countdown') {
      setHint('预备……倒计时结束后立刻交替按 <strong>A / D</strong> 冲刺！');
    } else if (game.replay) {
      setHint('回放模式 · 依据历史 PB 参数自动重演，本次成绩不会写入 PB。');
    } else if (game.type === 'sprint' && game.phase === 'running') {
      setHint('交替冲刺！<strong>A / D</strong> 或 <strong>← / →</strong>；同一侧连按只有 18% 加速。');
    } else if (game.type === 'jump' && game.phase === 'running' && !game.air) {
      setHint('狂按 <strong>A / D</strong> 助跑，在 <strong>32m 起跳线前</strong> 按 <strong>空格</strong> 或点击起跳按钮！');
    } else if (game.type === 'jump' && game.air) {
      setHint('抛物线飞行中……落地成绩按起跳点到落点的水平距离计算。');
    } else if (game.type === 'hammer' && game.phase === 'running' && !game.air) {
      setHint('按住屏幕<strong>快速画圈</strong>蓄力，松手瞬间按 42° 切线投出；圈速越快、圈数越多，飞得越远。');
    } else if (game.type === 'hammer' && game.air) {
      setHint('链球飞行中……落地后按投掷圈到落点的水平距离计分。');
    } else if (game.phase === 'result') {
      if (game.type === 'hammer') {
        if (game.foul) {
          setHint('本次投掷未形成有效成绩，按 <strong>再来一次</strong> 重试。');
        } else if (game.newPB) {
          setHint('新的个人最佳！链球成绩已写入本地 PB 与仪表盘，可点击 <strong>回放 PB</strong> 观看重演。');
        } else {
          var gapH = pbs.hammer ? Math.max(0, pbs.hammer.distance - (game.score || 0)) : 0;
          setHint('落地！距 PB 还差 <strong>' + gapH.toFixed(2) + 'm</strong>，再来一次。');
        }
      } else if (game.foul) {
        setHint('犯规：越过起跳线仍未起跳，本次成绩无效。按 <strong>再来一次</strong> 重试。');
      } else if (game.newPB) {
        setHint('新的个人最佳！成绩已写入本地 PB，可点击 <strong>回放 PB</strong> 观看完美重演。');
      } else if (game.type === 'sprint') {
        var gap = pbs.sprint ? Math.max(0, game.elapsed - pbs.sprint.time) : 0;
        setHint('完成！距 PB 还差 <strong>' + gap.toFixed(2) + 's</strong>，再快一点。');
      } else {
        var gap2 = pbs.jump ? Math.max(0, pbs.jump.distance - (game.score || 0)) : 0;
        setHint('落地！距 PB 还差 <strong>' + gap2.toFixed(2) + 'm</strong>，再来一次。');
      }
    }
  }

  function updateGameMetrics() {
    if (!el.mTime) { return; }
    el.mTime.textContent = (game.elapsed || 0).toFixed(2);
    var dist = game.distance;
    if (game.type === 'jump') {
      if (game.phase === 'result' && game.valid) { dist = game.score; }
      else if (game.air) { dist = game.landingX; }
    } else if (game.type === 'hammer') {
      if (game.phase === 'result' && game.score != null) { dist = game.score; }
    }
    el.mDist.textContent = (dist || 0).toFixed(2);
    el.mSpeed.textContent = (game.speed || 0).toFixed(1);

    var label = '待开始';
    var unit = 'READY';
    if (game.replay && (game.phase === 'running')) { label = '回放中'; unit = 'REPLAY'; }
    else if (game.phase === 'countdown') { label = '准备'; unit = 'SET'; }
    else if (game.phase === 'running') {
      if (game.type === 'sprint') { label = '冲刺'; unit = 'RUN'; }
      else if (game.type === 'hammer') { label = game.air ? '飞行' : '旋转'; unit = game.air ? 'AIR' : 'SPIN'; }
      else { label = game.air ? '飞行' : '助跑'; unit = game.air ? 'AIR' : 'RUN'; }
    } else if (game.phase === 'result') {
      if (game.foul) { label = '犯规'; unit = 'FOUL'; }
      else if (game.newPB) { label = '新 PB'; unit = 'NEW PB'; }
      else { label = '完成'; unit = 'DONE'; }
    }
    el.mPhase.textContent = label;
    el.mPhaseUnit.textContent = unit;
    if (el.modalCarSpeed) {
      el.modalCarSpeed.textContent = String(Math.round(CARS[0].speed * 3.6));
    }
  }

  function syncCountdown() {
    if (!el.gameCountdown) { return; }
    var label = '';
    if (game.phase === 'countdown') {
      label = String(Math.max(1, Math.ceil(game.countdown / 0.7)));
    } else if (game.phase === 'running' && game.goFlash > 0) {
      label = 'GO!';
    }
    if (label === game.cdShown) { return; }
    game.cdShown = label;
    if (!label) {
      el.gameCountdown.classList.remove('is-on', 'is-go');
    } else {
      el.gameCountdown.textContent = label;
      el.gameCountdown.classList.add('is-on');
      el.gameCountdown.classList.toggle('is-go', label === 'GO!');
    }
  }

  /* ================= Game state ================= */

  function resetGame() {
    game.phase = 'ready';
    game.elapsed = 0;
    game.distance = 0;
    game.speed = 0;
    game.board = JUMP_BOARD;
    game.countdown = 0;
    game.goFlash = 0;
    game.score = null;
    game.valid = false;
    game.foul = false;
    game.newPB = false;
    game.replay = false;
    game.result = null;
    game.touches = 0;
    game.presses = [];
    game.lastSide = -1;
    game.steps = [];
    game.stepIndex = 0;
    game.pressIdx = 0;
    game.replayData = null;
    game.replayStage = '';
    game.air = false;
    game.airT = 0;
    game.airY = 0;
    game.vx = 0;
    game.vy = 0;
    game.jumpAngle = JUMP_ANGLE;
    game.takeoffX = 0;
    game.takeoffSpeed = 0;
    game.landingX = 0;
    game.flightT = 0;
    game.trail = [];
    game.cdShown = '';
    game.uiTimer = 0;
    game.acc = 0;
    game.buffered = false;
    game.bufferedSide = 0;
    game.spinAngle = 0;
    game.spinSpeed = 0;
    game.energy = 0;
    game.laps = 0;
    game.pointerId = null;
    game.pointerLastAngle = 0;
    game.pointerLastTime = 0;
    game.spinning = false;
    game.launchSpeed = 0;
    game.launchAngle = 0;
    game.camX = 0;
    game.finishedAt = 0;
    if (el.gameCountdown) { el.gameCountdown.classList.remove('is-on', 'is-go'); }
    if (el.gameBadge) { el.gameBadge.hidden = true; }
    if (el.pbBurst) { el.pbBurst.classList.remove('is-on'); }
    window.clearTimeout(game.burstTimer);
  }

  function openGame(type) {
    if (!el.modal || (type !== 'sprint' && type !== 'jump' && type !== 'hammer')) { return; }
    if (game.open) { return; }
    if (!pbsLoaded) { loadPBs(); }
    game.type = type;
    game.open = true;
    game.prevView = state.view;
    game.prevFocus = document.activeElement;
    state.gameOpen = true;
    clearKeys();

    if (el.modal.parentNode !== document.body) { document.body.appendChild(el.modal); }
    el.modal.hidden = false;
    el.modal.setAttribute('aria-hidden', 'false');
    el.modal.classList.add('is-open');
    document.body.classList.add('dba-game-open');
    if (state.view !== 'god' && typeof setView === 'function') { setView('god'); }

    resetGame();
    updatePBFoot();
    updateGameChrome();
    updateGameMetrics();
    placeModal();
    resizeGameCanvas(true);
    el.gameStart.disabled = false;
    window.requestAnimationFrame(function () {
      if (!game.open) { return; }
      placeModal();
      resizeGameCanvas(true);
      if (el.gameStage) { el.gameStage.focus({ preventScroll: true }); }
    });
  }

  function closeGame() {
    if (!game.open || !el.modal) { return; }
    game.open = false;
    state.gameOpen = false;
    game.phase = 'idle';
    game.spinning = false;
    game.pointerId = null;
    el.modal.classList.remove('is-open', 'is-replay');
    el.modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('dba-game-open');
    if (el.gameCountdown) { el.gameCountdown.classList.remove('is-on', 'is-go'); }
    if (el.gameBadge) { el.gameBadge.hidden = true; }
    if (el.pbBurst) { el.pbBurst.classList.remove('is-on'); }
    if (el.jumpBtn) { el.jumpBtn.hidden = true; }
    if (el.tapL) { el.tapL.style.display = 'none'; }
    if (el.tapR) { el.tapR.style.display = 'none'; }
    window.clearTimeout(game.burstTimer);
    game.cdShown = '';
    if (game.prevView && game.prevView !== state.view && typeof setView === 'function') {
      setView(game.prevView);
    }
    if (state.drive && typeof syncDriveUI === 'function') { syncDriveUI(); }
    window.setTimeout(function () {
      if (!game.open && el.modal) { el.modal.hidden = true; }
    }, 240);
    if (game.prevFocus && game.prevFocus.focus) {
      try { game.prevFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    } else if (stage) {
      try { stage.focus({ preventScroll: true }); } catch (e2) { /* ignore */ }
    }
  }

  function startCurrentGame() {
    if (!game.open) { return; }
    var sprint = game.type === 'sprint';
    var hammer = game.type === 'hammer';
    resetGame();
    if (sprint) {
      game.phase = 'countdown';
      game.countdown = 2.1;
      game.cdShown = '';
      setHint('预备……倒计时结束后立刻交替按 <strong>A / D</strong> 冲刺！');
    } else if (hammer) {
      game.phase = 'running';
      game.goFlash = 0.7;
      setHint('按住屏幕<strong>快速画圈</strong>蓄力，松手瞬间按 42° 切线投出！');
    } else {
      game.phase = 'running';
      game.goFlash = 0.7;
      setHint('狂按 <strong>A / D</strong> 助跑，在 <strong>32m 起跳线前</strong> 按 <strong>空格</strong> 起跳！');
    }
    updateGameChrome();
    updateGameMetrics();
    syncCountdown();
    resizeGameCanvas(true);
    if (el.gameStage) { el.gameStage.focus({ preventScroll: true }); }
  }

  function startReplay() {
    if (!game.open) { return; }
    var pb = game.type === 'sprint' ? pbs.sprint : (game.type === 'hammer' ? pbs.hammer : pbs.jump);
    if (!pb) {
      setHint('还没有历史 PB，先完成一次挑战再来回放。');
      return;
    }
    resetGame();
    game.replay = true;
    game.replayData = pb;
    game.phase = 'running';
    game.goFlash = 0.8;
    if (game.type === 'sprint') {
      game.steps = [];
      for (var i = 0; i < (pb.steps ? pb.steps.length : 0) && i < 4000; i++) {
        var step = pb.steps[i];
        if (step && isFinite(step[0]) && (step[1] === 0 || step[1] === 1)) {
          game.steps.push([step[0] | 0, step[1]]);
        }
      }
      game.stepIndex = 0;
      game.pressIdx = 0;
      game.elapsed = 0;
      game.distance = 0;
      game.speed = 0;
    } else if (game.type === 'hammer') {
      game.replayStage = 'spin';
      game.distance = 0;
      game.speed = pb.speed || 18;
      game.takeoffSpeed = pb.speed || 18;
      game.elapsed = 0;
      game.spinSpeed = 13;
      game.energy = 1;
      game.laps = pb.laps || 0;
    } else {
      game.replayStage = 'run';
      game.distance = 0;
      game.speed = 0;
      game.elapsed = 0;
    }
    updateGameChrome();
    updateGameMetrics();
    setHint('回放模式 · 依据历史 PB 参数自动重演，本次成绩不会写入 PB。');
  }

  function finishSprint() {
    var over = Math.max(0, game.distance - SPRINT_LEN);
    if (game.speed > 0.01) {
      game.elapsed = Math.max(0.05, game.elapsed - over / game.speed);
    }
    game.distance = SPRINT_LEN;
    game.phase = 'result';
    game.result = { type: 'sprint', time: game.elapsed, replay: game.replay };
    game.newPB = false;
    if (!game.replay) {
      var payload = {
        time: round(game.elapsed, 3),
        steps: game.steps.slice(0, 4000).map(function (s) { return [s[0], s[1]]; }),
        stepHz: 120,
        at: Date.now()
      };
      if (checkPB('sprint', payload)) { game.newPB = true; }
    }
    updateGameChrome();
    updateGameMetrics();
  }

  function finishJump(foul) {
    game.air = false;
    game.airY = 0;
    game.phase = 'result';
    game.foul = !!foul;
    if (foul) {
      game.valid = false;
      game.score = null;
      game.result = { type: 'jump', foul: true, replay: game.replay };
      updateGameChrome();
      updateGameMetrics();
      return;
    }
    game.score = game.landingX - JUMP_BOARD;
    game.valid = game.score > 0.02;
    game.result = {
      type: 'jump',
      distance: game.score,
      speed: game.takeoffSpeed,
      takeoffX: game.takeoffX,
      landingX: game.landingX,
      valid: game.valid,
      replay: game.replay
    };
    game.newPB = false;
    if (!game.replay && game.valid) {
      var payload = {
        distance: round(game.score, 3),
        speed: round(game.takeoffSpeed, 3),
        angle: round(game.jumpAngle, 4),
        takeoffX: round(game.takeoffX, 3),
        at: Date.now()
      };
      if (checkPB('jump', payload)) { game.newPB = true; }
    }
    if (!game.valid) { game.foul = false; }
    updateGameChrome();
    updateGameMetrics();
  }

  function checkPB(type, payload) {
    if (game.replay) { return false; }
    var old = pbs[type];
    var better = !old || (type === 'sprint' ? payload.time < old.time : payload.distance > old.distance);
    if (!better) { return false; }
    pbs[type] = payload;
    savePBs();
    updatePBFoot();
    state.pbFlash = 1.8;
    celebrate(type === 'sprint' ? formatSprint(payload.time) : formatJump(payload.distance));
    if (typeof notifyGlobalPB === 'function') { notifyGlobalPB(type, payload); }
    return true;
  }

  /* ================= Physics ================= */

  function applySprintImpulse(side) {
    var alt = side !== game.lastSide;
    var quality = alt ? 1 : 0.18;
    var impulse = 0.62 * (1 - 0.55 * game.speed / SPRINT_VMAX) * quality;
    game.speed = Math.min(SPRINT_VMAX, game.speed + impulse);
    game.lastSide = side;
    game.presses.push(side);
  }

  function sprintStep(dt) {
    while (game.pressIdx < game.steps.length && game.steps[game.pressIdx][0] <= game.stepIndex) {
      applySprintImpulse(game.steps[game.pressIdx][1]);
      game.pressIdx++;
    }
    var drag = 0.18 * game.speed + 0.15;
    game.speed = Math.max(0, game.speed - drag * dt);
    game.distance += game.speed * dt;
    game.elapsed += dt;
    game.stepIndex++;
    if (game.distance >= SPRINT_LEN) { finishSprint(); }
  }

  function applyJumpImpulse(side) {
    if (game.phase !== 'running' || game.air || game.replay) { return; }
    var alt = side !== game.lastSide;
    var quality = alt ? 1 : 0.18;
    var impulse = 0.55 * (1 - 0.55 * game.speed / SPRINT_VMAX) * quality;
    game.speed = Math.min(SPRINT_VMAX, game.speed + impulse);
    game.lastSide = side;
    game.presses.push(side);
  }

  function triggerJump() {
    if (game.phase !== 'running' || game.air || game.replay) { return; }
    if (game.distance > JUMP_BOARD + 0.001) { finishJump(true); return; }
    game.jumpAngle = JUMP_ANGLE;
    game.takeoffX = game.distance;
    game.takeoffSpeed = game.speed;
    game.vx = Math.cos(game.jumpAngle) * game.speed;
    game.vy = Math.sin(game.jumpAngle) * game.speed;
    game.flightT = (2 * game.vy) / GRAVITY;
    game.landingX = game.takeoffX + game.vx * game.flightT;
    game.air = true;
    game.airT = 0;
    game.airY = 0;
    updateGameChrome();
  }

  function jumpStep(dt) {
    if (game.replay) { jumpReplayStep(dt); return; }
    if (game.air) {
      game.airT += dt;
      game.airY = game.vy * game.airT - 0.5 * GRAVITY * game.airT * game.airT;
      game.elapsed += dt;
      if (game.airT >= game.flightT) { finishJump(false); }
      return;
    }
    var drag = 0.12 * game.speed + 0.10;
    game.speed = Math.max(0, game.speed - drag * dt);
    game.distance += game.speed * dt;
    game.elapsed += dt;
    if (game.distance >= JUMP_BOARD) {
      game.distance = JUMP_BOARD;
      finishJump(true);
    }
  }

  function jumpReplayStep(dt) {
    game.elapsed += dt;
    if (game.replayStage === 'run') {
      var p = clamp(game.elapsed / 1.3, 0, 1);
      game.speed = game.replayData.speed * (0.42 + 0.58 * p);
      game.distance += game.speed * dt;
      if (game.distance >= game.replayData.takeoffX) {
        game.distance = game.replayData.takeoffX;
        var ang = game.replayData.angle || JUMP_ANGLE;
        game.jumpAngle = ang;
        game.takeoffX = game.replayData.takeoffX;
        game.takeoffSpeed = game.replayData.speed;
        game.vy = Math.sin(ang) * game.takeoffSpeed;
        game.flightT = (2 * game.vy) / GRAVITY;
        game.landingX = JUMP_BOARD + game.replayData.distance;
        game.vx = (game.landingX - game.takeoffX) / Math.max(0.001, game.flightT);
        game.air = true;
        game.airT = 0;
        game.airY = 0;
        game.replayStage = 'fly';
      }
    } else {
      game.airT += dt;
      game.airY = game.vy * game.airT - 0.5 * GRAVITY * game.airT * game.airT;
      if (game.airT >= game.flightT) {
        game.air = false;
        game.airY = 0;
        game.phase = 'result';
        game.score = game.replayData.distance;
        game.valid = true;
        game.result = { type: 'jump', distance: game.score, replay: true, valid: true };
        updateGameChrome();
        updateGameMetrics();
      }
    }
  }

  function fixedGameStep(dt) {
    if (game.phase !== 'running') { return; }
    if (game.type === 'sprint') { sprintStep(dt); }
    else if (game.type === 'hammer') { hammerStep(dt); }
    else { jumpStep(dt); }
  }

  function updateGameCamera(dt) {
    var target;
    if (game.type === 'hammer') {
      target = 0;
    } else if (game.type === 'sprint') {
      target = clamp(game.distance - 5, 0, SPRINT_LEN - 18);
    } else {
      var focus = game.air
        ? game.takeoffX + game.vx * Math.min(game.airT, game.flightT * 0.6)
        : game.distance;
      target = clamp(focus - 8, 0, 18);
      if (game.phase === 'ready' || game.phase === 'countdown') { target = 0; }
    }
    game.camX += (target - game.camX) * Math.min(1, dt * 4.2);
  }

  function updateGame(dt) {
    if (!game.open) { return; }
    game.renderTime += dt;
    if (game.phase === 'countdown') {
      game.countdown -= dt;
      if (game.countdown <= 0) {
        game.countdown = 0;
        game.phase = 'running';
        game.goFlash = 0.6;
        if (game.buffered) {
          game.steps.push([0, game.bufferedSide]);
          game.buffered = false;
        }
        updateGameChrome();
        updateGameMetrics();
      }
    } else if (game.phase === 'running') {
      game.acc += dt * (game.replay ? 1.5 : 1);
      if (game.acc > 0.5) { game.acc = 0.5; }
      var guard = 0;
      while (game.acc >= FIXED && guard < 240) {
        game.acc -= FIXED;
        fixedGameStep(FIXED);
        guard++;
        if (game.phase !== 'running') { break; }
      }
    }
    if (game.goFlash > 0) { game.goFlash = Math.max(0, game.goFlash - dt); }
    updateGameCamera(dt);
    syncCountdown();
    drawGame();
    drawMiniLive();
    game.uiTimer -= dt;
    if (game.uiTimer <= 0) {
      game.uiTimer = 0.09;
      updateGameMetrics();
      if (el.modalCarSpeed) {
        el.modalCarSpeed.textContent = String(Math.round(CARS[0].speed * 3.6));
      }
    }
  }

  /* ================= Game rendering ================= */

  function textLine(text, x, y, size, color, align, weight) {
    gctx.fillStyle = color;
    gctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
    gctx.textAlign = align || 'left';
    gctx.textBaseline = 'middle';
    gctx.fillText(text, x, y);
  }

  function line(x1, y1, x2, y2, color, width, dash) {
    gctx.strokeStyle = color;
    gctx.lineWidth = width || 1;
    gctx.beginPath();
    if (dash) { gctx.setLineDash(dash); }
    gctx.moveTo(x1, y1);
    gctx.lineTo(x2, y2);
    gctx.stroke();
    gctx.setLineDash([]);
  }

  function drawGameSky() {
    var w = game.w;
    var h = game.h;
    var sky = gctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#050d18');
    sky.addColorStop(0.42, '#0a2033');
    sky.addColorStop(1, '#14222c');
    gctx.fillStyle = sky;
    gctx.fillRect(0, 0, w, h);

    var glow = gctx.createRadialGradient(w * 0.72, h * 0.05, 0, w * 0.72, h * 0.05, h * 0.75);
    glow.addColorStop(0, 'rgba(126, 205, 238, 0.18)');
    glow.addColorStop(0.5, 'rgba(42, 119, 156, 0.06)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    gctx.fillStyle = glow;
    gctx.fillRect(0, 0, w, h);

    var standTop = h * 0.30;
    var standH = h * 0.20;
    gctx.fillStyle = '#08131d';
    gctx.fillRect(0, standTop, w, standH);
    gctx.fillStyle = 'rgba(10, 24, 36, 0.8)';
    for (var row = 0; row < 6; row++) {
      var yy = standTop + 5 + row * (standH / 6.4);
      for (var i = 0; i < 54; i++) {
        var xx = ((i * 73 + row * 41) % 100) / 100 * w;
        var palette = (i + row) % 7 === 0 ? 'rgba(255, 209, 102, 0.5)' : ((i + row) % 5 === 0 ? 'rgba(101, 230, 255, 0.38)' : 'rgba(176, 211, 230, 0.22)');
        gctx.fillStyle = palette;
        gctx.beginPath();
        gctx.arc(xx, yy, 1 + ((i + row) % 3) * 0.35, 0, TAU);
        gctx.fill();
      }
    }
    gctx.fillStyle = 'rgba(120, 181, 210, 0.10)';
    gctx.fillRect(0, standTop - 2, w, 2);
    gctx.fillStyle = 'rgba(4, 10, 15, 0.55)';
    gctx.fillRect(0, standTop + standH - 4, w, 4);

    for (var f = 0; f < 4; f++) {
      var fx = w * (0.12 + f * 0.25);
      gctx.strokeStyle = 'rgba(146, 191, 213, 0.16)';
      gctx.lineWidth = 1;
      gctx.beginPath();
      gctx.moveTo(fx, h * 0.12);
      gctx.lineTo(fx, standTop + 2);
      gctx.stroke();
      gctx.fillStyle = 'rgba(194, 232, 245, 0.8)';
      gctx.fillRect(fx - 3, h * 0.12, 6, 2);
      var beam = gctx.createLinearGradient(fx, h * 0.12, fx, h * 0.6);
      beam.addColorStop(0, 'rgba(170, 227, 247, 0.10)');
      beam.addColorStop(1, 'rgba(170, 227, 247, 0)');
      gctx.fillStyle = beam;
      gctx.beginPath();
      gctx.moveTo(fx - 3, h * 0.13);
      gctx.lineTo(fx - w * 0.10, h * 0.60);
      gctx.lineTo(fx + w * 0.10, h * 0.60);
      gctx.lineTo(fx + 3, h * 0.13);
      gctx.closePath();
      gctx.fill();
    }

    var groundLine = h * 0.70;
    gctx.fillStyle = 'rgba(6, 13, 20, 0.55)';
    gctx.fillRect(0, groundLine - 4, w, 4);
  }

  function drawSideAthlete(x, groundY, s, phase, lean, color, dark, air) {
    gctx.save();
    gctx.translate(x, groundY);
    gctx.rotate(lean || 0);
    gctx.lineCap = 'round';
    gctx.lineJoin = 'round';

    if (!air) {
      var swing = Math.sin(phase) * 0.55;
      gctx.strokeStyle = 'rgba(10, 16, 22, 0.9)';
      gctx.lineWidth = 0.16;
      gctx.beginPath();
      gctx.moveTo(0, -0.88);
      gctx.lineTo(0.20 + swing * 0.45, -0.44);
      gctx.lineTo(0.38 + swing * 0.55, -0.02);
      gctx.moveTo(0, -0.88);
      gctx.lineTo(-0.18 - swing * 0.45, -0.42);
      gctx.lineTo(-0.42 - swing * 0.55, -0.02);
      gctx.stroke();

      gctx.strokeStyle = color;
      gctx.lineWidth = 0.13;
      gctx.beginPath();
      gctx.moveTo(0, -1.35);
      gctx.lineTo(-0.34 - swing * 0.4, -0.96);
      gctx.moveTo(0, -1.35);
      gctx.lineTo(0.34 + swing * 0.4, -0.96);
      gctx.stroke();
    } else {
      gctx.strokeStyle = 'rgba(10, 16, 22, 0.9)';
      gctx.lineWidth = 0.16;
      gctx.beginPath();
      gctx.moveTo(0, -0.88);
      gctx.lineTo(0.38, -0.52);
      gctx.lineTo(0.66, -0.24);
      gctx.moveTo(0, -0.88);
      gctx.lineTo(-0.24, -0.56);
      gctx.lineTo(-0.55, -0.70);
      gctx.stroke();

      gctx.strokeStyle = color;
      gctx.lineWidth = 0.13;
      gctx.beginPath();
      gctx.moveTo(0, -1.35);
      gctx.lineTo(0.32, -1.62);
      gctx.moveTo(0, -1.35);
      gctx.lineTo(-0.34, -1.56);
      gctx.stroke();
    }

    var jersey = gctx.createLinearGradient(0, -1.5, 0, -0.8);
    jersey.addColorStop(0, color);
    jersey.addColorStop(1, dark);
    gctx.fillStyle = jersey;
    gctx.beginPath();
    gctx.ellipse(0, -1.12, 0.27, 0.42, 0, 0, TAU);
    gctx.fill();

    gctx.fillStyle = 'rgba(245, 249, 255, 0.7)';
    gctx.fillRect(-0.035, -1.38, 0.07, 0.36);
    gctx.fillStyle = '#f0ceb0';
    gctx.beginPath();
    gctx.arc(0.02, -1.57, 0.175, 0, TAU);
    gctx.fill();
    gctx.fillStyle = 'rgba(7, 14, 20, 0.9)';
    gctx.beginPath();
    gctx.arc(0.02, -1.60, 0.185, Math.PI, TAU);
    gctx.fill();
    gctx.fillStyle = color;
    gctx.beginPath();
    gctx.arc(-0.012, -0.84, 0.055, 0, TAU);
    gctx.fill();

    gctx.restore();
  }

  function sprintX(m) {
    var pad = 22;
    return pad + ((m - game.camX) / 18) * (game.w - pad * 2);
  }

  function drawSprintScene() {
    var w = game.w;
    var h = game.h;
    drawGameSky();

    var groundY = h * 0.73;
    var track = gctx.createLinearGradient(0, groundY - 10, 0, h);
    track.addColorStop(0, '#8b2a33');
    track.addColorStop(0.55, '#76212b');
    track.addColorStop(1, '#48131b');
    gctx.fillStyle = track;
    gctx.fillRect(0, groundY - 8, w, h - groundY + 8);

    gctx.fillStyle = 'rgba(255, 236, 227, 0.12)';
    gctx.fillRect(0, groundY - 8, w, 1.5);
    for (var lane = 1; lane < 5; lane++) {
      var ly = groundY + lane * ((h - groundY) / 5);
      line(0, ly, w, ly, 'rgba(255, 239, 233, 0.16)', 0.8);
    }

    var startX = sprintX(0);
    var finishX = sprintX(100);
    if (startX > -40 && startX < w + 40) {
      for (var b = 0; b < 8; b++) {
        gctx.fillStyle = b % 2 ? 'rgba(247, 241, 222, 0.85)' : 'rgba(26, 31, 37, 0.9)';
        gctx.fillRect(startX - 6, groundY - 2 + b * 3, 12, 3);
      }
      textLine('START', startX, groundY + 24, 7, 'rgba(255, 240, 215, 0.55)', 'center');
    }
    if (finishX > -80 && finishX < w + 80) {
      var poleTop = groundY - h * 0.24;
      line(finishX, groundY, finishX, poleTop, 'rgba(235, 244, 250, 0.7)', 1.5);
      for (var cy = 0; cy < 6; cy++) {
        for (var cx = 0; cx < 3; cx++) {
          gctx.fillStyle = (cx + cy) % 2 ? '#f3efe1' : '#151b22';
          gctx.fillRect(finishX + cx * 5, poleTop + cy * 5, 5, 5);
        }
      }
      textLine('FINISH', finishX + 8, poleTop + 12, 8, '#ffe6a6', 'left', 800);
    }

    for (var m = 0; m <= 100; m += 10) {
      var mx = sprintX(m);
      if (mx < -20 || mx > w + 20) { continue; }
      line(mx, groundY - 4, mx, groundY + 8, 'rgba(255, 241, 232, 0.30)', 1);
      if (m > 0 && m < 100) {
        textLine(m + 'm', mx, groundY + 15, 7, 'rgba(255, 234, 220, 0.46)', 'center', 700);
      }
    }

    var runnerS = clamp(h * 0.112, 15, 25);
    var runnerX = sprintX(game.distance);
    var lean = -0.06 - Math.min(0.16, game.speed / 80);
    var runPhase = game.elapsed * (10 + game.speed * 0.9) + game.distance * 0.35;
    if (game.speed > 0.2 || game.goFlash > 0) {
      gctx.strokeStyle = 'rgba(255, 231, 177, ' + Math.min(0.24, 0.03 + game.speed * 0.018) + ')';
      gctx.lineWidth = 1.4;
      for (var sp = 0; sp < 5; sp++) {
        var sy = groundY - 6 - sp * 8;
        gctx.beginPath();
        gctx.moveTo(runnerX - runnerS * (1.2 + sp * 0.1), sy);
        gctx.lineTo(runnerX - runnerS * (2.8 + sp * 0.2), sy - 1);
        gctx.stroke();
      }
    }

    if (game.distance > 0.4 || game.phase !== 'ready') {
      gctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      gctx.beginPath();
      gctx.ellipse(runnerX, groundY + 2, runnerS * 1.15, runnerS * 0.26, 0, 0, TAU);
      gctx.fill();
    }
    drawSideAthlete(runnerX, groundY + 2, runnerS, runPhase, lean, '#ffd166', '#9e6b16', false);

    if (game.speed > 1) {
      gctx.fillStyle = 'rgba(255, 239, 214, 0.24)';
      for (var d = 0; d < 4; d++) {
        var dustX = runnerX - runnerS * (0.5 + d * 0.25);
        var dustY = groundY - 2 - ((game.renderTime * 80 + d * 13) % 18);
        gctx.beginPath();
        gctx.arc(dustX, dustY, 1 + d * 0.35, 0, TAU);
        gctx.fill();
      }
    }

    textLine('100M SPRINT · SIDE VIEW', 16, 16, 8, 'rgba(197, 229, 244, 0.42)', 'left', 800);
    if (game.phase === 'ready') {
      textLine('按 A / D 起跑', w / 2, h * 0.30, 12, 'rgba(255, 239, 197, 0.72)', 'center', 800);
    }
  }

  function jumpX(m) {
    var pad = 20;
    return pad + ((m - game.camX) / 24) * (game.w - pad * 2);
  }

  function drawJumpScene() {
    var w = game.w;
    var h = game.h;
    drawGameSky();

    var groundY = h * 0.74;
    var pxPerM = (w - 40) / 24;
    var camX = game.camX;

    gctx.fillStyle = '#163b28';
    gctx.fillRect(0, groundY - 3, w, h - groundY + 3);
    gctx.fillStyle = 'rgba(117, 194, 138, 0.18)';
    for (var gx = 0; gx < w; gx += 14) {
      gctx.fillRect(gx, groundY - 1, 6, 2);
    }

    var runwayStart = jumpX(17);
    var boardX = jumpX(JUMP_BOARD);
    var pitEnd = jumpX(42.4);
    gctx.fillStyle = '#862832';
    gctx.fillRect(runwayStart, groundY - 2, boardX - runwayStart, 13);
    gctx.fillStyle = 'rgba(255, 240, 232, 0.14)';
    for (var rl = 0; rl < 3; rl++) {
      gctx.fillRect(runwayStart, groundY + 2 + rl * 4, boardX - runwayStart, 0.8);
    }
    line(runwayStart, groundY - 2, boardX, groundY - 2, 'rgba(255, 239, 225, 0.32)', 1);

    gctx.fillStyle = '#c9a14e';
    gctx.fillRect(boardX - 2, groundY - 4, Math.max(5, 0.45 * pxPerM), 6);
    gctx.fillStyle = 'rgba(255, 246, 219, 0.85)';
    gctx.fillRect(boardX - 2, groundY - 4, Math.max(5, 0.45 * pxPerM), 1.5);

    var pit = gctx.createLinearGradient(0, groundY, 0, h);
    pit.addColorStop(0, '#e6c887');
    pit.addColorStop(0.6, '#cfa96a');
    pit.addColorStop(1, '#a47d45');
    gctx.fillStyle = pit;
    gctx.fillRect(boardX, groundY - 1, Math.max(10, pitEnd - boardX), h - groundY + 1);
    gctx.fillStyle = 'rgba(94, 63, 30, 0.30)';
    for (var sd = 0; sd < 28; sd++) {
      var sx = boardX + ((sd * 47) % Math.max(1, pitEnd - boardX));
      var sy = groundY + 4 + ((sd * 31) % Math.max(1, h - groundY - 5));
      gctx.beginPath();
      gctx.arc(sx, sy, 0.8 + (sd % 2) * 0.4, 0, TAU);
      gctx.fill();
    }

    for (var dm = 1; dm <= 8; dm++) {
      var dx = jumpX(JUMP_BOARD + 0.4 + dm);
      if (dx < -20 || dx > w + 20) { continue; }
      line(dx, groundY - 2, dx, groundY + 7, 'rgba(88, 59, 28, 0.5)', 1);
      textLine(dm + 'm', dx, groundY + 16, 7, 'rgba(255, 245, 218, 0.6)', 'center');
    }

    textLine('32m 起跳线', boardX, groundY - 12, 7, 'rgba(255, 232, 174, 0.78)', 'center', 800);
    textLine('LONG JUMP · SIDE VIEW', 16, 16, 8, 'rgba(197, 229, 244, 0.42)', 'left', 800);

    var athleteX = game.air ? (game.takeoffX + game.vx * game.airT) : game.distance;
    var lift = game.air ? game.airY * pxPerM * 2.15 : 0;
    var athleteS = clamp(h * 0.112, 15, 25);
    var runPhase = game.elapsed * (10 + game.speed * 0.9);
    var drawX = jumpX(athleteX);

    if (game.air || game.phase === 'result') {
      var tMax = game.flightT || 0.01;
      gctx.strokeStyle = 'rgba(255, 214, 120, 0.32)';
      gctx.setLineDash([3, 4]);
      gctx.beginPath();
      for (var ti = 0; ti <= 24; ti++) {
        var tt = (ti / 24) * tMax;
        var tx = jumpX(game.takeoffX + game.vx * tt);
        var ty = groundY - (game.vy * tt - 0.5 * GRAVITY * tt * tt) * pxPerM * 2.15;
        if (ti === 0) { gctx.moveTo(tx, ty); } else { gctx.lineTo(tx, ty); }
      }
      gctx.stroke();
      gctx.setLineDash([]);
    }

    if (game.air || game.distance > 0.5) {
      gctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      gctx.beginPath();
      gctx.ellipse(drawX, groundY + 1, athleteS * 1.1, athleteS * 0.24, 0, 0, TAU);
      gctx.fill();
    }
    drawSideAthlete(drawX, groundY + 2 - lift, athleteS, runPhase, game.air ? -0.28 : -0.04, '#65e6ff', '#127f9e', !!game.air);

    if (game.phase === 'result' && game.valid && game.landingX) {
      var lx = jumpX(game.landingX);
      line(lx, groundY - 6, lx, groundY - h * 0.17, 'rgba(255, 224, 138, 0.8)', 1.4);
      gctx.fillStyle = 'rgba(255, 209, 102, 0.16)';
      gctx.fillRect(lx, groundY - h * 0.17, 68, 16);
      textLine((game.score || 0).toFixed(2) + ' m', lx + 34, groundY - h * 0.17 + 8, 8, '#ffe6a6', 'center', 800);
    }
    if (game.phase === 'result' && game.foul) {
      textLine('FOUL · 未在起跳线前起跳', w / 2, h * 0.28, 11, '#ff8b93', 'center', 800);
    }
    if (game.phase === 'ready') {
      textLine('按 A / D 开始助跑', w / 2, h * 0.30, 12, 'rgba(255, 239, 197, 0.72)', 'center', 800);
    }
  }

  function drawGame() {
    if (!game.open || !gctx || !game.w || !game.h) { return; }
    var dpr = game.dpr || 1;
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gctx.clearRect(0, 0, game.w, game.h);
    if (game.type === 'sprint') { drawSprintScene(); }
    else if (game.type === 'hammer') { drawHammerScene(); }
    else { drawJumpScene(); }
  }

  function drawMiniLive() {
    if (!miniCtx || !el.miniLive) { return; }
    var mw = el.miniLive.width;
    var mh = el.miniLive.height;
    try {
      miniCtx.clearRect(0, 0, mw, mh);
      miniCtx.drawImage(canvas, 0, 0, canvas.width || 1, canvas.height || 1, 0, 0, mw, mh);
      miniCtx.fillStyle = 'rgba(3, 9, 16, 0.14)';
      miniCtx.fillRect(0, 0, mw, mh);
    } catch (e) { /* tainted canvas is impossible here */ }
  }

  /* ================= Game UI bindings ================= */

  function handleGamePress(side) {
    if (!game.open) { return false; }
    side = side ? 1 : 0;
    if (game.phase === 'ready') { startCurrentGame(); }
    if (game.type === 'sprint') {
      if (game.phase === 'countdown') {
        game.buffered = true;
        game.bufferedSide = side;
        return true;
      }
      if (game.phase === 'running' && !game.replay) {
        game.steps.push([game.stepIndex, side]);
        if (game.steps.length > 4000) { game.steps.shift(); }
        game.pressIdx = Math.min(game.pressIdx, game.steps.length);
        return true;
      }
    } else if (game.type === 'jump') {
      if (game.phase === 'running' && !game.replay && !game.air) {
        applyJumpImpulse(side);
        return true;
      }
    } else if (game.type === 'hammer') {
      return true;
    }
    return true;
  }

  function handleJump() {
    if (!game.open) { return false; }
    if (game.type !== 'jump') { return true; }
    if (game.phase === 'ready') { startCurrentGame(); return true; }
    if (game.phase === 'running' && !game.replay && !game.air) {
      triggerJump();
      return true;
    }
    return true;
  }

  function flashTap(btn) {
    if (!btn) { return; }
    btn.classList.add('is-hit');
    window.setTimeout(function () { btn.classList.remove('is-hit'); }, 110);
  }

  function bindGameUI() {
    if (!el.modal) { return; }
    el.gameStart.addEventListener('click', function () {
      if (game.replay) { closeGame(); return; }
      if (game.phase === 'running' || game.phase === 'countdown') { return; }
      startCurrentGame();
    });
    el.gameReplay.addEventListener('click', function () {
      if (game.phase === 'running' || game.phase === 'countdown') { return; }
      startReplay();
    });
    el.gameClose.addEventListener('click', closeGame);
    el.modalScrim.addEventListener('click', closeGame);
    el.jumpBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      handleJump();
    });
    el.jumpBtn.addEventListener('click', function (e) {
      e.preventDefault();
      handleJump();
    });
    [el.tapL, el.tapR].forEach(function (btn, idx) {
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        handleGamePress(idx);
        flashTap(btn);
      });
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    bindHammerUI();
  }

  /* ================= Hammer throw mini-game ================= */

  var HAMMER_ANGLE = 42 * Math.PI / 180;
  var HAMMER_MAX_SPEED = 28;

  function hammerPower() {
    return clamp(game.energy || 0, 0, 1);
  }

  function hammerSpeed() {
    return 5 + hammerPower() * 23;
  }

  function hammerGestureCenter() {
    return { x: game.w * 0.50, y: game.h * 0.55 };
  }

  function hammerPointerAngle(e) {
    var rect = el.gameCanvas.getBoundingClientRect();
    var c = hammerGestureCenter();
    var x = (e.clientX - rect.left) - c.x;
    var y = (e.clientY - rect.top) - c.y;
    return Math.atan2(y, x);
  }

  function beginHammerSpin(e) {
    if (!game.open || game.type !== 'hammer' || game.replay) { return false; }
    if (game.phase === 'ready') { startCurrentGame(); }
    if (game.phase !== 'running' || game.air) { return false; }
    e.preventDefault();
    e.stopPropagation();
    try { el.gameCanvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    game.pointerId = e.pointerId;
    game.pointerLastAngle = hammerPointerAngle(e);
    game.pointerLastTime = performance.now();
    game.spinning = true;
    setHint('按住并<strong>快速画圈</strong>蓄力，松手瞬间沿切线飞出！');
    return true;
  }

  function moveHammerSpin(e) {
    if (game.pointerId == null || e.pointerId !== game.pointerId || !game.spinning) { return; }
    if (!game.open || game.type !== 'hammer' || game.phase !== 'running' || game.air) { return; }
    e.preventDefault();
    var now = performance.now();
    var angle = hammerPointerAngle(e);
    var delta = angle - game.pointerLastAngle;
    while (delta > Math.PI) { delta -= TAU; }
    while (delta < -Math.PI) { delta += TAU; }
    var dt = Math.max(0.008, (now - game.pointerLastTime) / 1000);
    var abs = Math.abs(delta);

    if (abs > 0.012 && abs < 1.35) {
      var omega = Math.min(30, abs / dt);
      if (omega > 0.65) {
        var gain = (abs / TAU) * clamp(omega / 7.5, 0.18, 1.8) * 0.20;
        game.energy = clamp((game.energy || 0) + gain, 0, 1);
        game.laps = (game.laps || 0) + abs / TAU;
        game.spinSpeed = Math.min(26, Math.max(game.spinSpeed || 0, omega * 0.42));
        game.spinAngle = (game.spinAngle || 0) + Math.sign(delta) * Math.min(abs, 0.55);
        game.speed = hammerSpeed();
        game.launchSpeed = game.speed;
      }
    }
    game.pointerLastAngle = angle;
    game.pointerLastTime = now;
  }

  function endHammerSpin(e) {
    if (game.pointerId == null || (e && e.pointerId !== game.pointerId)) { return; }
    if (game.open && game.type === 'hammer' && game.phase === 'running' && !game.air && !game.replay) {
      e.preventDefault();
      game.spinning = false;
      launchHammer();
    }
    try { el.gameCanvas.releasePointerCapture(game.pointerId); } catch (err) { /* ignore */ }
    game.pointerId = null;
  }

  function launchHammer() {
    if (game.phase !== 'running' || game.air) { return; }
    var speed = Math.max(4.5, hammerSpeed());
    game.launchSpeed = speed;
    game.launchAngle = HAMMER_ANGLE;
    game.takeoffSpeed = speed;
    game.takeoffX = 0;
    game.speed = speed;
    game.vx = Math.cos(HAMMER_ANGLE) * speed;
    game.vy = Math.sin(HAMMER_ANGLE) * speed;
    game.flightT = (2 * game.vy) / GRAVITY;
    game.landingX = game.vx * game.flightT;
    game.air = true;
    game.airT = 0;
    game.airY = 0;
    game.distance = 0;
    game.trail = [];
    game.goFlash = 0.35;
    updateGameChrome();
    updateGameMetrics();
  }

  function finishHammer() {
    game.air = false;
    game.airY = 0;
    game.phase = 'result';
    game.score = Math.max(0, game.landingX);
    game.valid = game.score > 0.25;
    game.result = {
      type: 'hammer',
      distance: round(game.score, 3),
      speed: round(game.takeoffSpeed, 3),
      angle: round(HAMMER_ANGLE, 4),
      laps: round(game.laps || 0, 2),
      valid: game.valid,
      replay: game.replay
    };
    game.newPB = false;
    if (!game.replay && game.valid) {
      var payload = {
        distance: round(game.score, 3),
        speed: round(game.takeoffSpeed, 3),
        angle: round(HAMMER_ANGLE, 4),
        laps: round(game.laps || 0, 2),
        at: Date.now()
      };
      if (checkPB('hammer', payload)) { game.newPB = true; }
    }
    if (!game.valid) { game.foul = true; }
    updateGameChrome();
    updateGameMetrics();
  }

  function hammerStep(dt) {
    if (game.replay) { hammerReplayStep(dt); return; }
    if (game.air) {
      game.airT += dt;
      game.distance = game.vx * game.airT;
      game.airY = game.vy * game.airT - 0.5 * GRAVITY * game.airT * game.airT;
      game.elapsed += dt;
      if (game.airT >= game.flightT) {
        game.distance = game.landingX;
        finishHammer();
      }
      return;
    }
    game.elapsed += dt;
    game.spinAngle = (game.spinAngle || 0) + (game.spinSpeed || 0) * dt;
    game.spinSpeed = Math.max(0, (game.spinSpeed || 0) * (1 - 0.55 * dt));
    if (!game.spinning) {
      game.energy = Math.max(0, (game.energy || 0) - 0.035 * dt);
    }
    if (game.elapsed > 20 && !game.spinning) {
      launchHammer();
    }
  }

  function hammerReplayStep(dt) {
    game.elapsed += dt;
    if (game.replayStage === 'spin') {
      game.spinAngle = (game.spinAngle || 0) + 13 * dt;
      if (game.elapsed > 0.9) {
        var pb = game.replayData || {};
        var angle = pb.angle || HAMMER_ANGLE;
        var speed = pb.speed || 18;
        game.hammerAngle = angle;
        game.takeoffSpeed = speed;
        game.launchSpeed = speed;
        game.vy = Math.sin(angle) * speed;
        game.flightT = (2 * game.vy) / GRAVITY;
        game.landingX = pb.distance || (Math.cos(angle) * speed * game.flightT);
        game.vx = game.landingX / Math.max(0.001, game.flightT);
        game.air = true;
        game.airT = 0;
        game.airY = 0;
        game.distance = 0;
        game.replayStage = 'fly';
        game.spinAngle = 0;
      }
      return;
    }
    game.airT += dt;
    game.distance = game.vx * game.airT;
    game.airY = game.vy * game.airT - 0.5 * GRAVITY * game.airT * game.airT;
    if (game.airT >= game.flightT) {
      game.air = false;
      game.airY = 0;
      game.phase = 'result';
      game.score = game.replayData && isFinite(game.replayData.distance)
        ? game.replayData.distance : game.landingX;
      game.valid = true;
      game.result = { type: 'hammer', distance: game.score, replay: true, valid: true };
      game.distance = game.score;
      updateGameChrome();
      updateGameMetrics();
    }
  }

  /* ---------- Scene ---------- */

  function drawHammerScene() {
    var w = game.w;
    var h = game.h;
    var groundY = h * 0.73;
    var releaseX = Math.max(58, w * 0.24);
    var worldW = 84;
    var pxPerM = (w - releaseX - 22) / worldW;
    var athleteS = Math.max(19, h * 0.077);

    drawGameSky();

    var field = gctx.createLinearGradient(0, h * 0.49, 0, h);
    field.addColorStop(0, '#27452f');
    field.addColorStop(0.55, '#1f3b2a');
    field.addColorStop(1, '#13271d');
    gctx.fillStyle = field;
    gctx.fillRect(0, h * 0.49, w, h * 0.51);

    gctx.globalAlpha = 0.16;
    for (var i = 0; i < 9; i++) {
      gctx.fillStyle = i % 2 ? '#89b96c' : '#6fa356';
      gctx.fillRect(0, h * 0.50 + i * h * 0.055, w, h * 0.027);
    }
    gctx.globalAlpha = 1;
    line(0, groundY + 3, w, groundY + 3, 'rgba(233, 247, 225, 0.34)', 1);

    /* Distance ruler from the throwing circle. */
    for (var m = 0; m <= worldW; m += 5) {
      var rx = releaseX + m * pxPerM;
      var major = m % 10 === 0;
      line(rx, groundY + 4, rx, groundY + (major ? 14 : 9), major ? 'rgba(232, 246, 224, 0.42)' : 'rgba(232, 246, 224, 0.2)', 1);
      if (major && m > 0) {
        textLine(m + 'm', rx, groundY + 23, 8.5, 'rgba(226, 242, 217, 0.52)', 'center', 700);
      }
    }

    /* Landing marker. */
    if (game.phase === 'result' && game.score != null) {
      var lx = releaseX + clamp(game.score, 0, worldW) * pxPerM;
      line(lx, groundY + 4, lx, groundY - h * 0.16, 'rgba(255, 224, 138, 0.86)', 1.5);
      gctx.fillStyle = 'rgba(255, 209, 102, 0.18)';
      gctx.fillRect(lx - 1, groundY - h * 0.16, 66, 18);
      textLine((game.score || 0).toFixed(2) + ' m', lx + 33, groundY - h * 0.16 + 9, 9, '#ffe6a6', 'center', 800);
    }

    /* Throwing circle + athlete. */
    gctx.save();
    gctx.beginPath();
    gctx.ellipse(releaseX, groundY + 1, athleteS * 1.55, athleteS * 0.42, 0, 0, TAU);
    gctx.fillStyle = 'rgba(4, 10, 8, 0.33)';
    gctx.fill();
    gctx.strokeStyle = 'rgba(255, 230, 168, 0.82)';
    gctx.lineWidth = 1.5;
    gctx.stroke();
    gctx.beginPath();
    gctx.ellipse(releaseX, groundY + 1, athleteS * 1.18, athleteS * 0.32, 0, 0, TAU);
    gctx.strokeStyle = 'rgba(255, 248, 220, 0.25)';
    gctx.lineWidth = 1;
    gctx.stroke();
    gctx.restore();

    var spinning = game.type === 'hammer' && game.phase === 'running' && !game.air;
    var bodyLean = game.air ? -0.55 : (spinning ? -0.24 : -0.04);
    var drawX = releaseX;
    drawSideAthlete(drawX, groundY + 2, athleteS, game.spinAngle || 0, bodyLean, '#ffd166', '#9e6b16', !!game.air);

    /* Hammer ball, wire and trajectory. */
    if (game.phase === 'ready') {
      var restX = releaseX + athleteS * 1.35;
      var restY = groundY - 2;
      gctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      gctx.beginPath();
      gctx.ellipse(restX, groundY + 1, 8, 3, 0, 0, TAU);
      gctx.fill();
      line(releaseX + 5, groundY - athleteS * 0.55, restX, restY, 'rgba(218, 232, 242, 0.5)', 1);
      drawHammerBall(restX, restY, 7);
    } else if (spinning) {
      var orbR = athleteS * 2.65;
      var ba = game.spinAngle || 0;
      var bx = releaseX + Math.cos(ba) * orbR;
      var by = groundY - athleteS * 0.62 + Math.sin(ba) * orbR * 0.36;
      line(releaseX + 3, groundY - athleteS * 0.72, bx, by, 'rgba(218, 232, 242, 0.66)', 1);
      drawHammerBall(bx, by, 7.5);
    }

    if (game.air || game.phase === 'result') {
      var tMax = Math.max(0.001, game.flightT);
      var tNow = game.phase === 'result' ? tMax : Math.min(game.airT, tMax);
      gctx.strokeStyle = 'rgba(255, 214, 120, 0.34)';
      gctx.setLineDash([3, 4]);
      gctx.beginPath();
      for (var ti = 0; ti <= 26; ti++) {
        var tt = (ti / 26) * tMax;
        var tx = releaseX + (game.vx * tt) * pxPerM;
        var ty = groundY - (game.vy * tt - 0.5 * GRAVITY * tt * tt) * pxPerM * 1.55;
        if (ti === 0) { gctx.moveTo(tx, ty); } else { gctx.lineTo(tx, ty); }
      }
      gctx.stroke();
      gctx.setLineDash([]);

      var ballT = tNow;
      var ballX = releaseX + (game.vx * ballT) * pxPerM;
      var ballY = groundY - Math.max(0, game.vy * ballT - 0.5 * GRAVITY * ballT * ballT) * pxPerM * 1.55;
      gctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      gctx.beginPath();
      gctx.ellipse(ballX, groundY + 2, 7, 2.6, 0, 0, TAU);
      gctx.fill();
      drawHammerBall(ballX, ballY, 8);
    }

    /* Power meter. */
    if (spinning || game.phase === 'ready') {
      var power = game.phase === 'ready' ? 0 : hammerPower();
      var cx = w * 0.50;
      var cy = h * 0.55;
      var ringR = Math.min(w, h) * 0.17;
      gctx.save();
      gctx.globalAlpha = 0.5;
      gctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
      gctx.lineWidth = 3;
      gctx.setLineDash([5, 7]);
      gctx.beginPath();
      gctx.arc(cx, cy, ringR, 0, TAU);
      gctx.stroke();
      gctx.setLineDash([]);
      gctx.globalAlpha = 1;
      if (game.phase === 'running') {
        gctx.strokeStyle = power > 0.78 ? '#ffe08a' : '#65e6ff';
        gctx.lineWidth = 4;
        gctx.shadowColor = gctx.strokeStyle;
        gctx.shadowBlur = 14;
        gctx.beginPath();
        gctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + TAU * power);
        gctx.stroke();
        gctx.shadowBlur = 0;
        textLine(Math.round(power * 100) + '%', cx, cy - 4, Math.max(14, ringR * 0.34), '#fff4d0', 'center', 800);
        textLine('蓄力 · 画圈', cx, cy + Math.max(15, ringR * 0.28), 9, 'rgba(220, 241, 251, 0.65)', 'center', 700);
      }
      gctx.restore();
    }

    if (game.phase === 'ready') {
      textLine('按住并快速画圈 → 松手投掷', w / 2, h * 0.24, 12, 'rgba(255, 239, 197, 0.78)', 'center', 800);
    } else if (spinning) {
      textLine('松手释放链球 · 角度 42°', w / 2, h * 0.26, 10, 'rgba(232, 247, 255, 0.66)', 'center', 700);
    } else if (game.air) {
      textLine('链球飞行中……', w / 2, h * 0.26, 11, 'rgba(255, 236, 188, 0.78)', 'center', 800);
    } else if (game.phase === 'result') {
      if (!game.newPB) {
        if (game.valid) {
          textLine(game.score.toFixed(2) + ' m', w / 2, h * 0.27, Math.max(20, h * 0.072), '#f2fbff', 'center', 900);
        } else {
          textLine('未形成有效投掷', w / 2, h * 0.28, 11, '#ff8b93', 'center', 800);
        }
      }
    }
  }

  function drawHammerBall(x, y, r) {
    gctx.save();
    gctx.shadowColor = 'rgba(255, 209, 102, 0.65)';
    gctx.shadowBlur = 10;
    var grad = gctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r);
    grad.addColorStop(0, '#fff8dc');
    grad.addColorStop(0.45, '#d7dee6');
    grad.addColorStop(1, '#5d6975');
    gctx.fillStyle = grad;
    gctx.beginPath();
    gctx.arc(x, y, r, 0, TAU);
    gctx.fill();
    gctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    gctx.lineWidth = 0.7;
    gctx.stroke();
    gctx.restore();
  }

  function bindHammerUI() {
    if (!el.gameCanvas || el.gameCanvas.__dbaHammerBound) { return; }
    el.gameCanvas.__dbaHammerBound = true;
    el.gameCanvas.style.touchAction = 'none';
    el.gameCanvas.addEventListener('pointerdown', beginHammerSpin, { passive: false });
    el.gameCanvas.addEventListener('pointermove', moveHammerSpin, { passive: false });
    window.addEventListener('pointerup', endHammerSpin, { passive: false });
    window.addEventListener('pointercancel', endHammerSpin, { passive: false });
  }

  function syncLegacyRecords() {
    if (typeof window.syncAthleticsFromArena === 'function') {
      window.syncAthleticsFromArena({
        sprint: pbs.sprint ? pbs.sprint.time : null,
        jump: pbs.jump ? pbs.jump.distance : null,
        hammer: pbs.hammer ? pbs.hammer.distance : null
      });
    }
  }

  function notifyGlobalPB(type, payload) {
    if (typeof window.updatePB !== 'function') { return; }
    var name = type === 'sprint' ? '100m' : (type === 'jump' ? '跳远' : '链球');
    var value = type === 'sprint' ? payload.time : payload.distance;
    window.updatePB(name, value);
  }

  /* ================= Car physics, camera, HUD ================= */

  function keyDown(code) { return !!state.keys[code]; }

  function clearKeys() {
    state.keys = Object.create(null);
  }

  function isTypingTarget(target) {
    if (!target || !target.tagName) { return false; }
    var tag = target.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable === true;
  }

  function touchDown(name) { return !!state.keys['touch:' + name]; }

  function formatClock(seconds) {
    var s = Math.max(0, Math.floor(seconds || 0));
    var m = Math.floor(s / 60) % 100;
    var rest = s % 60;
    return pad2(m) + ':' + pad2(rest);
  }

  function setHintBar(html) {
    if (el.hintText) { el.hintText.innerHTML = html; }
  }

  function defaultHint() {
    return '<strong>红色跑道</strong>开跑 · <strong>沙池</strong>跳远 · <strong>投掷圈</strong>链球 · <strong>外圈</strong>接管赛车';
  }

  function showToast(message, duration) {
    if (!el.toast) { return; }
    el.toast.textContent = message;
    el.toast.classList.add('is-on');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(function () {
      if (el.toast) { el.toast.classList.remove('is-on'); }
    }, duration || 1800);
  }

  function syncView() {
    var buttons = card.querySelectorAll('[data-dba-view]');
    for (var i = 0; i < buttons.length; i++) {
      var active = buttons[i].getAttribute('data-dba-view') === state.view;
      buttons[i].classList.toggle('is-active', active);
      buttons[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (el.viewChip) {
      if (state.drive) {
        el.viewChip.textContent = state.view === 'car' ? '🏎️ 驾驶中 · 拉远跟车' : '🏎️ 已接管 · 上帝视角';
      } else {
        el.viewChip.textContent = state.view === 'car' ? '🏎️ 赛车视角 · 拉远跟车' : '🔭 上帝视角 · 全场景';
      }
    }
    card.classList.toggle('dba-car-view', state.view === 'car');
  }

  function setView(view) {
    state.view = view === 'car' ? 'car' : 'god';
    state.camMode = state.view;
    syncView();
    if (state.view === 'god') {
      state.keys['ArrowUp'] = false;
    }
  }

  function syncDriveUI() {
    if (el.driveBtn) {
      el.driveBtn.classList.toggle('is-on', state.drive);
      el.driveBtn.setAttribute('aria-pressed', state.drive ? 'true' : 'false');
      el.driveBtn.innerHTML = state.drive
        ? '🏁 退出驾驶 <small>ESC</small>'
        : '🏎️ 接管赛车 <small>键盘</small>';
    }
    if (stage) { stage.classList.toggle('is-driving', state.drive); }
    if (!state.drive) {
      setHintBar(defaultHint());
    } else {
      setHintBar('<strong>W / S</strong> 加减速 · <strong>A / D</strong> 变线 · 撞墙会减速 · <strong>ESC</strong> 退出');
    }
    syncView();
  }

  function engageDrive(on) {
    if (game.open) { return; }
    var next = !!on;
    if (next === state.drive) {
      if (next && stage) { stage.focus({ preventScroll: true }); }
      return;
    }
    state.drive = next;
    clearKeys();
    if (state.drive) {
      setView('car');
      showToast('已接管 CAR 01 · W/S 加减速，A/D 变线', 2200);
      if (stage) { stage.focus({ preventScroll: true }); }
    } else {
      setView('god');
      showToast('已交还自动驾驶 · 上帝视角', 1600);
    }
    syncDriveUI();
  }

  function applyPlayerCar(dt) {
    var car = CARS[0];
    var gas = keyDown('KeyW') || keyDown('ArrowUp') || touchDown('gas');
    var brake = keyDown('KeyS') || keyDown('ArrowDown') || touchDown('brake');
    var steer = 0;
    if (keyDown('KeyA') || keyDown('ArrowLeft') || touchDown('left')) { steer -= 1; }
    if (keyDown('KeyD') || keyDown('ArrowRight') || touchDown('right')) { steer += 1; }

    if (gas) {
      car.speed = Math.min(46, car.speed + 15 * dt);
    } else if (brake) {
      car.speed = Math.max(0, car.speed - 28 * dt);
    } else {
      car.speed = Math.max(0, car.speed - (4 + car.speed * 0.11) * dt);
    }

    var turnFactor = 0.35 + clamp(car.speed / 32, 0, 1) * 0.65;
    car.orbit += steer * 0.19 * turnFactor * dt;
    car.lateralV = steer * turnFactor;
    if (steer !== 0) {
      car.yaw += (steer * 0.16 * turnFactor - car.yaw) * Math.min(1, dt * 7);
    } else {
      car.yaw += (0 - car.yaw) * Math.min(1, dt * 5);
    }

    if (car.orbit < 1.075) {
      car.orbit = 1.075;
      hitWall(car, 1);
    } else if (car.orbit > 1.300) {
      car.orbit = 1.300;
      hitWall(car, -1);
    }
  }

  function hitWall(car, dir) {
    car.lateralV = 0;
    car.yaw *= 0.4;
    if (car.wallCooldown > 0) { return; }
    car.wallCooldown = 0.8;
    car.wallHits++;
    car.speed *= 0.62;
    state.shake = 11;
    spawnSparks(car);
    showToast('撞上赛道边界！车速损失 38%', 1500);
  }

  function applyAutoCar(car, index, dt) {
    var base = index === 0 ? 1.16 : 1.25;
    var targetSpeed = 30 + 5 * Math.sin(state.time * 0.55 + index * 2.1) +
      (state.time % 17 < 3 ? 5 : 0);
    if (game.open) { targetSpeed = 34; }
    if (index === 0 && state.drive) { return; }
    car.speed += (targetSpeed - car.speed) * Math.min(1, dt * 0.9);
    var targetOrbit = base + Math.sin(state.time * 0.32 + index * 1.7) * 0.032;
    car.orbit += (targetOrbit - car.orbit) * Math.min(1, dt * 1.1);
    car.orbit = clamp(car.orbit, 1.075, 1.30);
    car.yaw += (Math.sin(state.time * 0.4 + index) * 0.07 - car.yaw) * Math.min(1, dt * 2.4);
    car.lateralV = 0;
  }

  function updateCars(dt) {
    for (var i = 0; i < CARS.length; i++) {
      var car = CARS[i];
      car.wallCooldown = Math.max(0, car.wallCooldown - dt);
      if (i === 0 && state.drive && !game.open) {
        applyPlayerCar(dt);
      } else {
        applyAutoCar(car, i, dt);
      }
      car.angle = (car.angle + (car.speed / ARC_R) * dt) % TAU;
      if (car.angle < 0) { car.angle += TAU; }
    }
  }

  function updateSparks(dt) {
    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 210 * dt;
    }
  }

  function updateAmbient(dt) {
    ambient.t += dt;
    if (ambient.t > 9000) { ambient.t = 0; }
  }

  function updateCamera(dt) {
    var targetZoom = 1;
    var targetX = 0;
    var targetY = 0;
    if (state.view === 'car' && !game.open) {
      var car = CARS[0];
      var p = project(car.angle, car.orbit, 0);
      targetZoom = 1.22;
      targetX = p.x * (0.56 - targetZoom);
      targetY = p.y * (0.56 - targetZoom) + state.h * 0.012;
    }
    var k = Math.min(1, dt * 4.2);
    state.zoom += (targetZoom - state.zoom) * k;
    state.panX += (targetX - state.panX) * k;
    state.panY += (targetY - state.panY) * k;
    if (state.shake > 0) {
      state.shake = Math.max(0, state.shake - dt * 26);
    }
  }

  function updateHud() {
    var car = CARS[0];
    if (el.carSpeed) { el.carSpeed.textContent = String(Math.round(car.speed * 3.6)); }
    if (el.runSpeed) {
      var lead = 5.9 + Math.sin(state.time * 0.9) * 0.7 + Math.sin(state.time * 2.3) * 0.25;
      el.runSpeed.textContent = lead.toFixed(1);
    }
    var clock = formatClock(state.time);
    if (el.raceClock) { el.raceClock.textContent = clock; }
    if (el.headClock) { el.headClock.textContent = clock; }
    if (el.focus) { el.focus.textContent = '实时渲染 · ' + Math.round(state.fps) + ' FPS'; }
    if (el.modalCarSpeed) { el.modalCarSpeed.textContent = String(Math.round(car.speed * 3.6)); }
  }

  function update(dt) {
    state.time += dt;
    var mul = state.reduced ? 0.45 : 1;
    for (var i = 0; i < RUNNERS.length; i++) {
      var r = RUNNERS[i];
      r.angle += r.speed * dt * mul;
      if (r.angle > TAU) { r.angle -= TAU; }
    }
    updateAmbient(dt);
    updateCars(dt);
    updateSparks(dt);
    updateCamera(dt);
    if (state.pbFlash > 0) { state.pbFlash = Math.max(0, state.pbFlash - dt); }
    state.lastHud -= dt;
    if (state.lastHud <= 0) {
      state.lastHud = 0.2;
      updateHud();
    }
  }

  /* ================= Input ================= */

  function isDriveKey(code) {
    return code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
      code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight';
  }

  function focusNearStage() {
    if (!stage) { return false; }
    var active = document.activeElement;
    return active === stage || active === canvas || card.contains(active);
  }

  function onKeyDown(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) { return; }
    var typing = isTypingTarget(e.target);

    if (game.open) {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeGame();
        return;
      }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) { handleGamePress(0); flashTap(el.tapL); }
        return;
      }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) { handleGamePress(1); flashTap(el.tapR); }
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) { handleJump(); }
        return;
      }
      if (e.code === 'Enter' && !typing && (game.phase === 'ready' || game.phase === 'result')) {
        e.preventDefault();
        e.stopPropagation();
        startCurrentGame();
        return;
      }
      return;
    }

    if (typing) { return; }

    if (e.code === 'Escape' && state.drive) {
      e.preventDefault();
      e.stopPropagation();
      engageDrive(false);
      return;
    }

    if (!state.drive && isDriveKey(e.code) && focusNearStage()) {
      engageDrive(true);
    }

    if (!state.drive) { return; }

    if (isDriveKey(e.code) || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Space') { state.keys[e.code] = true; }
    }
  }

  function onKeyUp(e) {
    if (e.code && state.keys[e.code]) {
      state.keys[e.code] = false;
    }
  }

  function bindViewButtons() {
    var buttons = card.querySelectorAll('[data-dba-view]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function (e) {
        e.preventDefault();
        setView(this.getAttribute('data-dba-view'));
        if (stage) { stage.focus({ preventScroll: true }); }
      });
    }
  }

  function bindTouchControls() {
    if (!el.touch) { return; }
    var buttons = el.touch.querySelectorAll('[data-dba-touch]');
    for (var i = 0; i < buttons.length; i++) {
      (function (btn) {
        var name = btn.getAttribute('data-dba-touch');
        function down(e) {
          if (!state.drive) { return; }
          e.preventDefault();
          state.keys['touch:' + name] = true;
          btn.classList.add('is-down');
          syncView();
          if (state.view !== 'car') { setView('car'); }
        }
        function up(e) {
          if (e) { e.preventDefault(); }
          state.keys['touch:' + name] = false;
          btn.classList.remove('is-down');
        }
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      })(buttons[i]);
    }
  }

  function onPointerMove(e) {
    if (game.open) { return; }
    var hit = hitTest(e.clientX, e.clientY);
    state.hover = hit.zone;
    state.hoverAt = performance.now();
    canvas.style.cursor = (hit.zone === 'track' || hit.zone === 'sand' || hit.zone === 'hammer' || hit.zone === 'outer') ? 'pointer' : 'default';
    if (state.drive) { return; }
    if (hit.zone === 'track') {
      setHintBar('🏁 <strong>红色跑道</strong> · 点击进入 100 米短跑');
    } else if (hit.zone === 'sand') {
      setHintBar('🏖️ <strong>沙池</strong> · 点击进入跳远挑战');
    } else if (hit.zone === 'hammer') {
      setHintBar('🔨 <strong>链球投掷圈</strong> · 点击进入画圈投掷');
    } else if (hit.zone === 'outer') {
      setHintBar('🏎️ <strong>外圈赛道</strong> · 点击接管 CAR 01');
    } else {
      setHintBar(defaultHint());
    }
  }

  function onPointerLeave() {
    state.hover = null;
    canvas.style.cursor = 'default';
    if (!state.drive) { setHintBar(defaultHint()); }
  }

  function onClick(e) {
    if (game.open) { return; }
    if (stage) { stage.focus({ preventScroll: true }); }
    var hit = hitTest(e.clientX, e.clientY);
    if (hit.zone === 'track') {
      openGame('sprint');
    } else if (hit.zone === 'sand') {
      openGame('jump');
    } else if (hit.zone === 'hammer') {
      openGame('hammer');
    } else if (hit.zone === 'outer') {
      if (state.drive) {
        showToast('已接管 CAR 01 · 点击「退出驾驶」交还自动驾驶', 1600);
      } else {
        engageDrive(true);
      }
    } else if (hit.zone === 'field') {
      showToast('内场中央 · 点击红色跑道、沙池或投掷圈开始挑战', 1800);
    }
  }

  /* ================= Lifecycle ================= */

  var resizeTimer = 0;
  var started = false;

  function scheduleResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      resize();
      if (game.open) {
        placeModal();
        resizeGameCanvas(true);
      }
    }, 80);
  }

  function onTabChanged(e) {
    var tab = e && e.detail ? e.detail.tab : '';
    if (tab && tab !== 'study') {
      if (game.open) { closeGame(); }
      if (state.drive) { engageDrive(false); }
      return;
    }
    scheduleResize();
  }

  function loop(ts) {
    state.raf = window.requestAnimationFrame(loop);
    if (!state.running) { return; }
    if (!card.getClientRects().length) { return; }

    var now = typeof ts === 'number' ? ts : performance.now();
    if (!state.last) { state.last = now; }
    var rawDt = Math.max(0.001, (now - state.last) / 1000);
    var dt = Math.min(0.05, rawDt);
    state.last = now;

    state.fpsFrames++;
    if (!state.fpsSince) { state.fpsSince = now; }
    if (now - state.fpsSince >= 500) {
      state.fps = Math.round((state.fpsFrames * 1000) / Math.max(1, now - state.fpsSince));
      state.fpsFrames = 0;
      state.fpsSince = now;
    }

    if (!resize()) { return; }
    update(dt);
    drawScene();
    updateGame(Math.min(0.5, rawDt));
  }

  function start() {
    if (started) { return; }
    started = true;
    loadPBs();
    state.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    buildBackdrop();
    resize();
    syncView();
    syncDriveUI();
    updatePBFoot();
    updateHud();
    bindGameUI();
    bindViewButtons();
    bindTouchControls();

    if (el.driveBtn) {
      el.driveBtn.addEventListener('click', function (e) {
        e.preventDefault();
        if (game.open) { return; }
        engageDrive(!state.drive);
      });
    }
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', clearKeys);
    window.addEventListener('resize', scheduleResize);
    window.addEventListener('orientationchange', scheduleResize);
    document.addEventListener('scroll', function () {
      if (game.open) { placeModal(); }
    }, true);
    document.addEventListener('duobang:tab-changed', onTabChanged);
    window.addEventListener('duobang:tab-changed', onTabChanged);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        state.running = false;
        clearKeys();
      } else {
        state.running = true;
        state.last = 0;
        scheduleResize();
      }
    });
    window.addEventListener('pagehide', function () {
      state.running = false;
      clearKeys();
    });
    window.addEventListener('pageshow', function () {
      state.running = true;
      state.last = 0;
      scheduleResize();
    });

    if (typeof ResizeObserver === 'function') {
      try {
        var ro = new ResizeObserver(scheduleResize);
        ro.observe(stage);
      } catch (e) { /* ignore */ }
    }

    window.DuoBangArena = {
      version: '2.1.0',
      setView: setView,
      getView: function () { return state.view; },
      resize: resize,
      openGame: openGame,
      closeGame: closeGame,
      replayPB: replayPB,
      engageDrive: engageDrive,
      isDriving: function () { return state.drive; },
      hitTest: hitTest,
      zonePoint: zonePoint,
      getPBs: getPBs,
      getPBRecords: getPBRecords,
      getState: getState,
      __test: {
        clearPBs: function () {
          pbs.sprint = null;
          pbs.jump = null;
          pbs.hammer = null;
          savePBs();
          try {
            window.localStorage.removeItem('duobang_pb_100m');
            window.localStorage.removeItem('duobang_pb_longjump');
            window.localStorage.removeItem('duobang_pb_hammer');
          } catch (e) { /* ignore */ }
          if (typeof window.renderAthleticsRecords === 'function') { window.renderAthleticsRecords(); }
          updatePBFoot();
          if (game.open) { updateGameChrome(); updateGameMetrics(); }
          return true;
        }
      }
    };

    state.last = 0;
    state.fpsSince = 0;
    state.raf = window.requestAnimationFrame(loop);
  }

  function getPBs() {
    return {
      sprint: pbs.sprint ? round(pbs.sprint.time, 3) : null,
      jump: pbs.jump ? round(pbs.jump.distance, 3) : null,
      hammer: pbs.hammer ? round(pbs.hammer.distance, 3) : null
    };
  }

  function getPBRecords() {
    return {
      sprint: pbs.sprint ? {
        time: pbs.sprint.time,
        stepHz: pbs.sprint.stepHz,
        steps: (pbs.sprint.steps || []).map(function (s) { return [s[0], s[1]]; }),
        at: pbs.sprint.at
      } : null,
      jump: pbs.jump ? {
        distance: pbs.jump.distance,
        speed: pbs.jump.speed,
        angle: pbs.jump.angle,
        takeoffX: pbs.jump.takeoffX,
        at: pbs.jump.at
      } : null,
      hammer: pbs.hammer ? {
        distance: pbs.hammer.distance,
        speed: pbs.hammer.speed,
        angle: pbs.hammer.angle,
        laps: pbs.hammer.laps,
        at: pbs.hammer.at
      } : null
    };
  }

  function getState() {
    var car = CARS[0];
    return {
      view: state.view,
      dview: state.view,
      camMode: state.camMode,
      zoom: round(state.zoom, 4),
      panX: round(state.panX, 2),
      panY: round(state.panY, 2),
      time: round(state.time, 3),
      width: state.w,
      height: state.h,
      dpr: state.dpr,
      fps: state.fps,
      running: state.running,
      hover: state.hover,
      drive: {
        active: state.drive,
        speed: round(car.speed, 2),
        kmh: Math.round(car.speed * 3.6),
        orbit: round(car.orbit, 4),
        lateral: round(car.lateralV, 3),
        hits: car.wallHits
      },
      game: {
        open: game.open,
        type: game.type,
        phase: game.air ? 'flight' : game.phase,
        rawPhase: game.phase,
        elapsed: round(game.elapsed, 3),
        distance: round(game.distance, 3),
        speed: round(game.speed, 3),
        board: game.board,
        score: game.score == null ? null : round(game.score, 3),
        countdown: round(game.countdown, 3),
        newPB: game.newPB,
        replay: game.replay,
        replayStage: game.replayStage,
        air: game.air,
        airY: round(game.airY, 3),
        jumpY: round(game.airY, 3),
        airT: round(game.airT, 3),
        flightT: round(game.flightT, 3),
        takeoffX: round(game.takeoffX, 3),
        takeoffSpeed: round(game.takeoffSpeed, 3),
        vx: round(game.vx, 3),
        vy: round(game.vy, 3),
        landingX: round(game.landingX, 3),
        hammerPower: round(hammerPower(), 3),
        spinSpeed: round(game.spinSpeed, 3),
        spinAngle: round(game.spinAngle, 3),
        laps: round(game.laps || 0, 3),
        spinning: !!game.spinning,
        launchSpeed: round(game.launchSpeed || 0, 3),
        result: game.result
      },
      pb: getPBRecords(),
      runners: RUNNERS.map(function (r) {
        return { name: r.name, angle: round(r.angle, 4), speed: r.speed, orbit: r.orbit };
      }),
      cars: CARS.map(function (c) {
        return { name: c.name, angle: round(c.angle, 4), speed: round(c.speed, 2), orbit: round(c.orbit, 4), wallHits: c.wallHits };
      })
    };
  }

  function replayPB(type) {
    var t = type === 'jump' ? 'jump' : (type === 'hammer' ? 'hammer' : 'sprint');
    var pb = t === 'sprint' ? pbs.sprint : (t === 'jump' ? pbs.jump : pbs.hammer);
    if (!pb) { return false; }
    if (!game.open || game.type !== t) {
      if (game.open) { closeGame(); }
      openGame(t);
    }
    startReplay();
    return true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();

/* =========================================================
   DuoBang · 3D 悬浮岛（首页）
   独立 IIFE：只控制 #dbIsland，不修改任何底层业务代码。
   Three.js r128 已由页面顶部的全局 script 提供。
   ========================================================= */
(function () {
  'use strict';

  var root = document.getElementById('dbIsland');
  if (!root) return;

  var stage = document.getElementById('dbIslandStage');
  var canvas = document.getElementById('dbIslandCanvas');
  if (!stage || !canvas) return;

  var prevBtn = document.getElementById('dbIslandPrev');
  var nextBtn = document.getElementById('dbIslandNext');
  var dotsWrap = document.getElementById('dbIslandDots');
  var loadingEl = document.getElementById('dbIslandLoading');
  var fallbackEl = document.getElementById('dbIslandFallback');
  var hotspotsWrap = document.getElementById('dbIslandHotspots');
  var gestureEl = document.getElementById('dbIslandGesture');
  var hotspotGroups = hotspotsWrap
    ? Array.prototype.slice.call(hotspotsWrap.querySelectorAll('.dbisland-hotspot-group'))
    : [];

  var recycleModal = document.getElementById('dbRecycleModal');
  var recycleCloseBtn = document.getElementById('dbRecycleClose');
  var recycleTabButtons = recycleModal ? Array.prototype.slice.call(recycleModal.querySelectorAll('[data-recycle-tab]')) : [];
  var recyclePanes = recycleModal ? Array.prototype.slice.call(recycleModal.querySelectorAll('[data-recycle-pane]')) : [];
  var recycleNameEl = document.getElementById('dbRecycleName');
  var recyclePhoneEl = document.getElementById('dbRecyclePhone');
  var recycleCategoryEl = document.getElementById('dbRecycleCategory');
  var recycleWeightEl = document.getElementById('dbRecycleWeight');
  var recycleAreaEl = document.getElementById('dbRecycleArea');
  var recyclePhotoEl = document.getElementById('dbRecyclePhoto');
  var recyclePhotoNameEl = document.getElementById('dbRecyclePhotoName');
  var recycleErrorEl = document.getElementById('dbRecycleError');
  var recycleSuccessEl = document.getElementById('dbRecycleSuccess');
  var recycleFormEl = document.getElementById('dbRecycleForm');
  var recycleCustomerPane = document.getElementById('dbRecycleCustomerPane');
  var recycleFactoryPane = document.getElementById('dbRecycleFactoryPane');
  var recycleOrdersEl = document.getElementById('dbRecycleOrders');
  var recycleRefreshBtn = document.getElementById('dbRecycleRefresh');
  var recycleOrdersBadge = document.getElementById('dbRecycleOrdersBadge');

  var THEME_KEY = 'duobang_theme';
  var RECYCLE_ORDER_KEY = 'duobang_recycle_orders';
  var SPACING = 18;
  var RECYCLE_CATEGORY_LABELS = {
    copper: '废铜 / Copper',
    aluminium: '废铝 / Aluminium',
    iron: '废铁 / Iron',
    cardboard: '纸皮 / Cardboard',
    mixed: '混合废品 / Mixed'
  };
  var recycleMode = 'customer';
  var recycleLastFocus = null;

  var SCENES = [
    {
      key: 'home',
      title: '家',
      en: 'HOME',
      num: '01'
    },
    {
      key: 'track',
      title: '田径场',
      en: 'TRACK',
      num: '02'
    },
    {
      key: 'garage',
      title: '修车厂',
      en: 'GARAGE',
      num: '03'
    },
    {
      key: 'recycle',
      title: '回收厂',
      en: 'RECYCLE',
      num: '04'
    }
  ];

  var current = 0;
  var ready = false;
  var world = null;
  var isNight = false;
  var nightApplied = false;
  var reducedMotion = false;
  var gestureHidden = true;
  var gestureTimer = 0;
  var renderMode = (window.DuoBangRenderMode && typeof window.DuoBangRenderMode.get === 'function')
    ? window.DuoBangRenderMode.get()
    : 'beauty';
  var modeToggle = null;

  try {
    reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) { reducedMotion = false; }

  var dots = [];

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function pad2(value) {
    return (value < 10 ? '0' : '') + value;
  }

  function safeStorageGet(key) {
    try { return window.localStorage.getItem(key) || ''; } catch (e) { return ''; }
  }

  function safeStorageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* 本机存储不可用时静默降级 */ }
  }

  function hideGesture() {
    if (!gestureEl) return;
    if (gestureTimer) { window.clearTimeout(gestureTimer); gestureTimer = 0; }
    gestureEl.classList.add('is-hidden');
    gestureEl.setAttribute('aria-hidden', 'true');
    gestureHidden = true;
  }

  function showGesture() {
    if (!gestureEl || !ready) return;
    if (gestureTimer) window.clearTimeout(gestureTimer);
    gestureHidden = false;
    gestureEl.classList.remove('is-hidden');
    gestureEl.removeAttribute('aria-hidden');
    gestureTimer = window.setTimeout(hideGesture, 2000);
  }

  function handleHotspotAction(action) {
    var showTab = typeof window.showTab === 'function' ? window.showTab : null;
    var goFeature = typeof window.goFeature === 'function' ? window.goFeature : null;
    var requireAuth = typeof window.requireAuth === 'function' ? window.requireAuth : null;

    function goTab(name) {
      if (!showTab) return;
      try { showTab(name); } catch (e) { /* 底层模块异常时不影响悬浮岛 */ }
    }

    function guardedTab(name) {
      if (!requireAuth) { goTab(name); return; }
      try {
        requireAuth(function () { goTab(name); });
      } catch (e) {
        goTab(name);
      }
    }

    function goAnchor(tab, anchor) {
      if (goFeature) {
        try { goFeature(tab, anchor); return; } catch (e) { /* 回退到对应标签页 */ }
      }
      goTab(tab);
    }

    hideGesture();

    if (action === 'dashboard') { guardedTab('dashboard'); return; }
    if (action === 'notes') {
      if (typeof window.openNotes === 'function') {
        try { window.openNotes(); return; } catch (e) { /* ignore */ }
      }
      goAnchor('study', '#notesCard');
      return;
    }
    if (action === 'timer') {
      if (typeof window.openSiteInfo === 'function') {
        try { window.openSiteInfo(); return; } catch (e) { /* ignore */ }
      }
      goAnchor('study', '#trackCard');
      return;
    }
    if (action === 'train') { goAnchor('study', '#trackCard'); return; }
    if (action === 'records') { goAnchor('dashboard', '#dashAthTitle'); return; }
    if (action === 'engine') { goAnchor('study', '#engine-container'); return; }
    if (action === 'circuit') { goAnchor('study', '#circuitSandbox'); return; }
    if (action === 'race') { goTab('game'); return; }
    if (action === 'prices') {
      openRecycleModal('customer');
      setRecycleTab('prices');
      return;
    }
    if (action === 'order') {
      openRecycleModal('customer');
      setRecycleTab('form');
    }
  }

  function renderScene(index) {
    var scene = SCENES[index];
    if (!scene) return;

    root.dataset.scene = scene.key;

    dots.forEach(function (dot) {
      var active = Number(dot.dataset.index) === index;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (prevBtn) {
      prevBtn.disabled = false;
      prevBtn.setAttribute('aria-label', '切换到' + SCENES[(index - 1 + SCENES.length) % SCENES.length].title);
    }
    if (nextBtn) {
      nextBtn.disabled = false;
      nextBtn.setAttribute('aria-label', '切换到' + SCENES[(index + 1) % SCENES.length].title);
    }

    if (scene.key !== 'recycle' && recycleModal && !recycleModal.hidden) closeRecycleModal();
  }

  function readRecycleOrders() {
    var raw = safeStorageGet(RECYCLE_ORDER_KEY);
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveRecycleOrder(order) {
    try {
      var orders = readRecycleOrders();
      orders.push(order);
      window.localStorage.setItem(RECYCLE_ORDER_KEY, JSON.stringify(orders));
      return true;
    } catch (e) {
      return false;
    }
  }

  function updateRecycleOrdersBadge() {
    if (!recycleOrdersBadge) return;
    var count = readRecycleOrders().length;
    recycleOrdersBadge.textContent = String(count);
    recycleOrdersBadge.hidden = count === 0;
  }

  function formatRecycleTime(value) {
    var date = new Date(value);
    if (!value || isNaN(date.getTime())) return '刚刚';
    var diff = Date.now() - date.getTime();
    if (diff >= 0 && diff < 60000) return '刚刚';
    try {
      return date.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch (e) {
      return date.toLocaleString();
    }
  }

  function makeRecycleOrderField(label, value) {
    var span = document.createElement('span');
    var key = document.createElement('b');
    key.textContent = label;
    span.appendChild(document.createTextNode(value || '未填写'));
    span.appendChild(key);
    return span;
  }

  function renderRecycleOrders() {
    if (!recycleOrdersEl) return;
    while (recycleOrdersEl.firstChild) recycleOrdersEl.removeChild(recycleOrdersEl.firstChild);
    updateRecycleOrdersBadge();

    var orders = readRecycleOrders();
    if (!orders.length) {
      var empty = document.createElement('div');
      empty.className = 'db-recycle-empty';
      empty.textContent = '还没有回收订单。切到「发起回收」提交第一单，这里就会出现记录。';
      recycleOrdersEl.appendChild(empty);
      return;
    }

    orders.slice().reverse().forEach(function (order) {
      var card = document.createElement('article');
      card.className = 'db-recycle-order';

      var top = document.createElement('div');
      top.className = 'db-recycle-order-top';
      var name = document.createElement('strong');
      name.textContent = order.name || '匿名顾客';
      var time = document.createElement('time');
      time.textContent = formatRecycleTime(order.createdAt);
      var status = document.createElement('b');
      status.textContent = order.status || '待联系';
      top.appendChild(name);
      top.appendChild(time);
      top.appendChild(status);
      card.appendChild(top);

      var grid = document.createElement('div');
      grid.className = 'db-recycle-order-grid';
      grid.appendChild(makeRecycleOrderField('WhatsApp', order.phone));
      grid.appendChild(makeRecycleOrderField('回收品类', RECYCLE_CATEGORY_LABELS[order.category] || order.category));
      grid.appendChild(makeRecycleOrderField('预估重量', (order.weight || 0) + ' kg'));
      grid.appendChild(makeRecycleOrderField('地址区域', order.area));
      grid.appendChild(makeRecycleOrderField('照片', order.photo || '未上传'));
      grid.appendChild(makeRecycleOrderField('单号', order.id));
      card.appendChild(grid);
      recycleOrdersEl.appendChild(card);
    });
  }

  function setRecycleTab(name) {
    recycleTabButtons.forEach(function (button) {
      var active = button.dataset.recycleTab === name;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
      button.tabIndex = active ? 0 : -1;
    });
    recyclePanes.forEach(function (pane) {
      var active = pane.dataset.recyclePane === name;
      pane.classList.toggle('is-active', active);
      pane.hidden = !active;
    });
  }

  function showRecycleError(message) {
    if (!recycleErrorEl) return;
    recycleErrorEl.textContent = message;
    recycleErrorEl.hidden = false;
  }

  function openRecycleModal(mode) {
    if (!recycleModal) return;
    recycleMode = mode === 'factory' ? 'factory' : 'customer';
    recycleLastFocus = document.activeElement;
    root.dataset.recycleView = recycleMode;
    recycleModal.dataset.mode = recycleMode;
    recycleModal.hidden = false;
    document.body.classList.add('db-recycle-open');

    setRecycleTab('form');
    if (recycleCustomerPane) recycleCustomerPane.hidden = recycleMode !== 'customer';
    if (recycleFactoryPane) recycleFactoryPane.hidden = recycleMode !== 'factory';
    if (recycleSuccessEl) recycleSuccessEl.hidden = true;
    if (recycleErrorEl) {
      recycleErrorEl.hidden = true;
      recycleErrorEl.textContent = '';
    }

    if (recycleMode === 'factory') {
      renderRecycleOrders();
    } else {
      updateRecycleOrdersBadge();
    }

    window.setTimeout(function () {
      var target = recycleMode === 'factory' ? recycleRefreshBtn : recycleNameEl;
      if (target && typeof target.focus === 'function') {
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      }
    }, 40);
  }

  function closeRecycleModal() {
    if (!recycleModal || recycleModal.hidden) return;
    recycleModal.hidden = true;
    document.body.classList.remove('db-recycle-open');
    var target = recycleLastFocus;
    recycleLastFocus = null;
    if (target && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
    }
  }

  function handleRecycleSubmit(event) {
    if (event) event.preventDefault();
    var name = recycleNameEl ? recycleNameEl.value.trim() : '';
    var phone = recyclePhoneEl ? recyclePhoneEl.value.trim() : '';
    var category = recycleCategoryEl ? recycleCategoryEl.value : '';
    var weight = recycleWeightEl ? parseFloat(recycleWeightEl.value) : 0;
    var area = recycleAreaEl ? recycleAreaEl.value.trim() : '';
    var phoneDigits = phone.replace(/\D/g, '');

    if (!name) { showRecycleError('请填写联系人称呼。'); return; }
    if (!phone || phoneDigits.length < 7) { showRecycleError('请填写正确的 WhatsApp 号码（至少 7 位数字）。'); return; }
    if (!category) { showRecycleError('请选择回收品类。'); return; }
    if (!isFinite(weight) || weight <= 0) { showRecycleError('请填写大于 0 的预估重量。'); return; }
    if (!area) { showRecycleError('请填写地址区域。'); return; }

    var order = {
      id: 'R' + Date.now().toString(36).toUpperCase(),
      name: name,
      phone: phone,
      category: category,
      weight: Math.round(weight * 10) / 10,
      area: area,
      areaLabel: area,
      photo: recyclePhotoEl && recyclePhotoEl.files && recyclePhotoEl.files[0] ? recyclePhotoEl.files[0].name : '',
      status: '待联系',
      createdAt: new Date().toISOString()
    };

    if (!saveRecycleOrder(order)) {
      showRecycleError('本机存储不可用，无法保存需求。请检查浏览器存储权限后重试。');
      return;
    }

    try { console.info('[DuoBang Recycle] 回收需求已保存', order); } catch (e) { /* 忽略控制台限制 */ }
    if (recycleErrorEl) {
      recycleErrorEl.hidden = true;
      recycleErrorEl.textContent = '';
    }
    if (recycleSuccessEl) {
      recycleSuccessEl.hidden = false;
      recycleSuccessEl.scrollIntoView({ block: 'nearest' });
    }
    if (recycleFormEl) recycleFormEl.reset();
    if (recyclePhotoNameEl) recyclePhotoNameEl.textContent = '未选择文件';
    updateRecycleOrdersBadge();
    renderRecycleOrders();
  }

  function initRecycleModule() {
    if (!recycleModal) return;

    recycleTabButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        setRecycleTab(button.dataset.recycleTab);
      });
    });

    if (recycleCloseBtn) recycleCloseBtn.addEventListener('click', closeRecycleModal);
    recycleModal.addEventListener('click', function (event) {
      var target = event.target;
      if (target && target.closest && target.closest('[data-recycle-close]')) closeRecycleModal();
    });
    if (recycleRefreshBtn) recycleRefreshBtn.addEventListener('click', renderRecycleOrders);
    if (recycleFormEl) recycleFormEl.addEventListener('submit', handleRecycleSubmit);
    if (recyclePhotoEl) {
      recyclePhotoEl.addEventListener('change', function () {
        if (recyclePhotoNameEl) {
          recyclePhotoNameEl.textContent = recyclePhotoEl.files && recyclePhotoEl.files[0]
            ? '已选择：' + recyclePhotoEl.files[0].name
            : '未选择文件';
        }
      });
    }
    if (recycleFormEl) {
      recycleFormEl.addEventListener('input', function () {
        if (recycleErrorEl) recycleErrorEl.hidden = true;
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && recycleModal && !recycleModal.hidden) {
        event.preventDefault();
        closeRecycleModal();
      }
      if (event.key !== 'Tab' || !recycleModal || recycleModal.hidden) return;
      var focusable = Array.prototype.filter.call(
        recycleModal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'),
        function (node) {
          return node.type !== 'hidden' && !!(node.offsetWidth || node.offsetHeight || node.getClientRects().length);
        }
      );
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener('duobang:tab-changed', function () {
      if (recycleModal && !recycleModal.hidden) closeRecycleModal();
    });

    updateRecycleOrdersBadge();
    renderRecycleOrders();
  }

  function goScene(index, direction) {
    var total = SCENES.length;
    index = ((index % total) + total) % total;
    if (index === current) return;
    hideGesture();
    if (!world || !ready) {
      current = index;
      renderScene(index);
      return;
    }

    var diff = (index - current + total) % total;
    var dir = direction === 1 || direction === -1 ? direction : (diff === total - 1 ? -1 : 1);
    var started = world.moveTo(index, dir, function () {
      current = index;
      renderScene(index);
    });
    if (started === false) return;
  }

  function initUI() {
    dots = Array.prototype.slice.call(dotsWrap ? dotsWrap.querySelectorAll('.dbisland-dot') : []);

    dots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        hideGesture();
        goScene(Number(dot.dataset.index));
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', function () { goScene(current - 1, -1); });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () { goScene(current + 1, 1); });
    }

    if (hotspotsWrap) {
      hotspotsWrap.addEventListener('click', function (event) {
        var button = event.target && event.target.closest ? event.target.closest('.dbisland-hotspot') : null;
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        handleHotspotAction(button.dataset.action);
      });
    }

    initRecycleModule();
    setupRenderModeToggle();

    canvas.tabIndex = 0;
    canvas.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goScene(current - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goScene(current + 1);
      }
    });

    window.addEventListener('resize', function () {
      if (world) world.resize();
    });

    if (typeof ResizeObserver === 'function') {
      try {
        var ro = new ResizeObserver(function () { if (world) world.resize(); });
        ro.observe(stage);
      } catch (e) { /* 老浏览器忽略 */ }
    }

    window.addEventListener('duobang:tab-changed', syncLoop);
    document.addEventListener('duobang:tab-changed', syncLoop);
    document.addEventListener('visibilitychange', syncLoop);
    window.addEventListener('duobang:render-mode', function (event) {
      var next = event && event.detail ? event.detail.mode : null;
      if (!next && window.DuoBangRenderMode) next = window.DuoBangRenderMode.get();
      applyRenderMode(next);
    });
  }

  function isHomeVisible() {
    var home = document.getElementById('homeTab');
    return !!(home && home.classList.contains('active')) && !document.hidden;
  }

  function syncLoop() {
    if (!world || !ready) return;
    if (isHomeVisible()) world.start();
    else world.stop();
  }

  function syncRenderModeToggle() {
    if (!modeToggle) return;
    var lite = renderMode === 'lite';
    modeToggle.textContent = lite ? '🚀 极简' : '✨ 美观';
    modeToggle.setAttribute('aria-pressed', lite ? 'true' : 'false');
    modeToggle.setAttribute('aria-label', '当前画质：' + (lite ? '极简模式' : '美观模式') + '，点击切换');
    modeToggle.title = lite ? '当前极简模式，点击切换到美观模式' : '当前美观模式，点击切换到极简模式';
  }

  function setupRenderModeToggle() {
    if (modeToggle || !stage) return;
    modeToggle = document.createElement('button');
    modeToggle.type = 'button';
    modeToggle.id = 'dbIslandRenderToggle';
    modeToggle.className = 'dbisland-mode-toggle';
    modeToggle.addEventListener('click', function () {
      var manager = window.DuoBangRenderMode;
      if (!manager) return;
      hideGesture();
      manager.set(manager.get() === 'lite' ? 'beauty' : 'lite');
    });
    stage.appendChild(modeToggle);
    syncRenderModeToggle();
  }

  function applyRenderMode(mode) {
    renderMode = mode === 'lite' ? 'lite' : 'beauty';
    if (world && typeof world.setRenderMode === 'function') {
      world.setRenderMode(renderMode);
    }
    syncRenderModeToggle();
  }

  function syncTheme() {
    var dark = false;
    if (document.body && document.body.classList.contains('dark-mode')) {
      dark = true;
    } else {
      dark = safeStorageGet(THEME_KEY) === 'dark';
    }
    if (nightApplied && dark === isNight) return;
    nightApplied = true;
    isNight = dark;
    root.classList.toggle('is-night', dark);
    root.dataset.night = dark ? '1' : '0';
    if (world) world.setNight(dark);
  }

  function watchTheme() {
    if (!document.body || typeof MutationObserver !== 'function') return;
    try {
      var observer = new MutationObserver(function () { syncTheme(); });
      observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } catch (e) { /* 忽略 */ }
    window.addEventListener('storage', function (event) {
      if (!event || event.key === THEME_KEY) syncTheme();
    });
  }

  function fail3D(message) {
    if (loadingEl) loadingEl.style.display = 'none';
    if (fallbackEl) {
      fallbackEl.hidden = false;
      fallbackEl.textContent = message || '3D 场景暂时无法加载，刷新页面或稍后再试。';
    }
    root.classList.add('has-fallback');
  }

  function makeSkyTexture(THREE, night) {
    var surface = document.createElement('canvas');
    surface.width = 32;
    surface.height = 512;
    var ctx = surface.getContext('2d');
    if (!ctx) return null;
    var gradient = ctx.createLinearGradient(0, 0, 0, 512);
    if (night) {
      gradient.addColorStop(0, '#040712');
      gradient.addColorStop(0.42, '#0b1226');
      gradient.addColorStop(0.72, '#18203b');
      gradient.addColorStop(1, '#2b2031');
    } else {
      gradient.addColorStop(0, '#9fd4ff');
      gradient.addColorStop(0.42, '#dceeff');
      gradient.addColorStop(0.72, '#f9ead7');
      gradient.addColorStop(1, '#f0d3bb');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 512);
    var texture = new THREE.CanvasTexture(surface);
    if (THREE.sRGBEncoding !== undefined) texture.encoding = THREE.sRGBEncoding;
    texture.needsUpdate = true;
    return texture;
  }

  function makeGlowTexture(THREE) {
    var surface = document.createElement('canvas');
    surface.width = 128;
    surface.height = 128;
    var ctx = surface.getContext('2d');
    if (!ctx) return null;
    var gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255, 244, 209, 0.95)');
    gradient.addColorStop(0.32, 'rgba(255, 208, 133, 0.48)');
    gradient.addColorStop(1, 'rgba(255, 190, 100, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(surface);
  }

  function createEngine(THREE) {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
    } catch (e) {
      throw new Error('WebGL unavailable');
    }

    renderer.setPixelRatio(renderMode === 'lite' ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = renderMode !== 'lite';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.sRGBEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
    if (renderMode !== 'lite' && THREE.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
    } else if (THREE.NoToneMapping !== undefined) {
      renderer.toneMapping = THREE.NoToneMapping;
    }

    var scene = new THREE.Scene();
    var daySky = makeSkyTexture(THREE, false);
    var nightSky = makeSkyTexture(THREE, true);
    var liteDayBg = new THREE.Color(0xdfe9f2);
    var liteNightBg = new THREE.Color(0x0f1726);
    scene.background = renderMode === 'lite' ? liteDayBg : daySky;
    var fog = new THREE.Fog(0xdde9f3, 32, 76);
    scene.fog = renderMode === 'lite' ? null : fog;

    var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 140);
    camera.position.set(0, 7.4, 15.2);

    var hemi = new THREE.HemisphereLight(0xdff3ff, 0x8b6b50, 0.72);
    scene.add(hemi);

    var sun = new THREE.DirectionalLight(0xfff2d8, 1.08);
    sun.position.set(18, 30, 18);
    sun.castShadow = renderMode !== 'lite';
    if (sun.shadow) {
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -32;
      sun.shadow.camera.right = 32;
      sun.shadow.camera.top = 28;
      sun.shadow.camera.bottom = -28;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 90;
      sun.shadow.bias = -0.0007;
    }
    scene.add(sun);
    scene.add(sun.target);

    var fill = new THREE.DirectionalLight(0xb9dcff, 0.28);
    fill.position.set(-16, 10, -14);
    scene.add(fill);

    var glowTexture = makeGlowTexture(THREE);

    var sunGroup = new THREE.Group();
    var moonGroup = new THREE.Group();
    var sunBody = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xffd890, fog: false })
    );
    var moonBody = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xe8eeff, fog: false })
    );
    sunGroup.add(sunBody);
    moonGroup.add(moonBody);
    var glowSprites = [];
    if (glowTexture) {
      var sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffd18a, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.45
      }));
      sunGlow.scale.set(7.5, 7.5, 1);
      sunGroup.add(sunGlow);
      glowSprites.push(sunGlow);

      var moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xaecbff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.4
      }));
      moonGlow.scale.set(6.5, 6.5, 1);
      moonGroup.add(moonGlow);
      glowSprites.push(moonGlow);
    }
    sunGroup.position.set(10, 9, -30);
    moonGroup.position.set(-11, 10, -32);
    moonGroup.visible = false;
    scene.add(sunGroup);
    scene.add(moonGroup);
    var sunAnchor = sunGroup;
    var moonAnchor = moonGroup;

    var starGeometry = new THREE.BufferGeometry();
    var starPositions = new Float32Array(180 * 3);
    var starSeed = 173;
    function starRandom() {
      starSeed = (starSeed * 1664525 + 1013904223) >>> 0;
      return starSeed / 4294967296;
    }
    for (var si = 0; si < 180; si++) {
      starPositions[si * 3] = (starRandom() - 0.5) * 78;
      starPositions[si * 3 + 1] = 7 + starRandom() * 24;
      starPositions[si * 3 + 2] = -12 - starRandom() * 34;
    }
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    var starMaterial = new THREE.PointsMaterial({
      color: 0xfff4d6, size: 0.15, transparent: true, opacity: 0,
      depthWrite: false, fog: false, sizeAttenuation: true
    });
    var stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);

    var cloudMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, metalness: 0,
      transparent: true, opacity: 0.82, flatShading: true
    });
    var clouds = [];
    var cloudRandom = 29;
    function cloudRand() {
      cloudRandom = (cloudRandom * 1103515245 + 12345) >>> 0;
      return cloudRandom / 4294967296;
    }
    for (var ci = 0; ci < 8; ci++) {
      var cloud = new THREE.Group();
      var pieces = 3 + Math.floor(cloudRand() * 2);
      for (var cp = 0; cp < pieces; cp++) {
        var puff = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.75 + cloudRand() * 0.55, 0),
          cloudMaterial
        );
        puff.position.set(
          (cp - (pieces - 1) / 2) * 0.85 + (cloudRand() - 0.5) * 0.3,
          cloudRand() * 0.32,
          (cloudRand() - 0.5) * 0.5
        );
        puff.scale.y = 0.7 + cloudRand() * 0.25;
        puff.castShadow = false;
        puff.receiveShadow = false;
        cloud.add(puff);
      }
      var cloudBaseX = -30 + cloudRand() * 60;
      cloud.position.set(cloudBaseX, 4.4 + cloudRand() * 3.4, -9 - cloudRand() * 15);
      cloud.scale.setScalar(0.8 + cloudRand() * 0.65);
      cloud.userData.relX = cloudBaseX;
      scene.add(cloud);
      clouds.push(cloud);
    }

    var materialCache = {};
    function material(color, opts) {
      opts = opts || {};
      var roughness = typeof opts.roughness === 'number' ? opts.roughness : 0.86;
      var metalness = typeof opts.metalness === 'number' ? opts.metalness : 0;
      var flat = opts.flat !== false;
      var key = color + '|' + roughness + '|' + metalness + '|' + (flat ? 1 : 0);
      if (!materialCache[key]) {
        materialCache[key] = new THREE.MeshStandardMaterial({
          color: color,
          roughness: roughness,
          metalness: metalness,
          flatShading: flat
        });
      }
      return materialCache[key];
    }

    function addBox(parent, width, height, depth, x, y, z, color, opts) {
      opts = opts || {};
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), opts.material || material(color, opts));
      mesh.position.set(x, y, z);
      mesh.castShadow = opts.cast !== false;
      mesh.receiveShadow = opts.receive !== false;
      parent.add(mesh);
      return mesh;
    }

    function addCylinder(parent, radiusTop, radiusBottom, height, segments, x, y, z, color, opts) {
      opts = opts || {};
      var mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments || 10),
        opts.material || material(color, opts)
      );
      mesh.position.set(x, y, z);
      mesh.castShadow = opts.cast !== false;
      mesh.receiveShadow = opts.receive !== false;
      parent.add(mesh);
      return mesh;
    }

    function addCone(parent, radius, height, segments, x, y, z, color, opts) {
      opts = opts || {};
      var mesh = new THREE.Mesh(
        new THREE.ConeGeometry(radius, height, segments || 8),
        opts.material || material(color, opts)
      );
      mesh.position.set(x, y, z);
      mesh.castShadow = opts.cast !== false;
      mesh.receiveShadow = opts.receive !== false;
      parent.add(mesh);
      return mesh;
    }

    function addSphere(parent, radius, x, y, z, color, opts) {
      opts = opts || {};
      var mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, opts.segments || 10, opts.rings || 8),
        opts.material || material(color, opts)
      );
      mesh.position.set(x, y, z);
      mesh.castShadow = opts.cast !== false;
      mesh.receiveShadow = opts.receive !== false;
      if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
      parent.add(mesh);
      return mesh;
    }

    function addIco(parent, radius, x, y, z, color, opts) {
      opts = opts || {};
      var mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(radius, 0),
        opts.material || material(color, opts)
      );
      mesh.position.set(x, y, z);
      mesh.castShadow = opts.cast !== false;
      mesh.receiveShadow = opts.receive !== false;
      if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
      parent.add(mesh);
      return mesh;
    }

    function addWindow(parent, x, y, z, rotationY, width, height, warm, frameColor) {
      var group = new THREE.Group();
      group.position.set(x, y, z);
      group.rotation.y = rotationY || 0;

      addBox(group, width + 0.17, height + 0.17, 0.09, 0, 0, 0, frameColor || 0x6e4c34, { cast: false });
      var paneMaterial = new THREE.MeshStandardMaterial({
        color: 0xffc46a,
        emissive: 0xff9a36,
        emissiveIntensity: 0.05,
        roughness: 0.22,
        metalness: 0
      });
      paneMaterial.toneMapped = false;
      var pane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), paneMaterial);
      pane.position.z = 0.058;
      pane.castShadow = false;
      pane.receiveShadow = false;
      group.add(pane);

      addBox(group, 0.045, height, 0.03, 0, 0, 0.073, frameColor || 0x6e4c34, { cast: false });
      addBox(group, width, 0.045, 0.03, 0, 0, 0.073, frameColor || 0x6e4c34, { cast: false });
      parent.add(group);
      warm.windows.push(paneMaterial);
      return group;
    }

    function addWarmLight(parent, color, nightIntensity, distance, x, y, z, warm) {
      var light = new THREE.PointLight(color, 0, distance || 7, 2);
      light.position.set(x, y, z);
      light.userData.nightIntensity = nightIntensity;
      parent.add(light);
      if (warm && warm.lights) warm.lights.push(light);
      return light;
    }

    function addBulb(parent, x, y, z, radius, warm) {
      var bulbMaterial = new THREE.MeshStandardMaterial({
        color: 0xffe7b8,
        emissive: 0xffb35c,
        emissiveIntensity: 0.08,
        roughness: 0.28,
        metalness: 0.05
      });
      var bulb = new THREE.Mesh(new THREE.SphereGeometry(radius || 0.12, 10, 8), bulbMaterial);
      bulb.position.set(x, y, z);
      bulb.castShadow = false;
      parent.add(bulb);
      warm.bulbs.push(bulbMaterial);
      return bulb;
    }

    function makeTextTexture(THREE, text, opts) {
      opts = opts || {};
      var surface = document.createElement('canvas');
      surface.width = opts.width || 512;
      surface.height = opts.height || 256;
      var ctx = surface.getContext('2d');
      if (!ctx) return null;
      ctx.clearRect(0, 0, surface.width, surface.height);

      if (opts.background) {
        ctx.fillStyle = opts.background;
        ctx.fillRect(0, 0, surface.width, surface.height);
      }

      var lines = String(text).split('\n');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = opts.color || '#2b211a';
      var fontSize = opts.fontSize || 64;
      var lineHeight = fontSize * 1.22;
      ctx.font = '800 ' + fontSize + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
      var startY = surface.height / 2 - (lines.length - 1) * lineHeight / 2;
      lines.forEach(function (line, index) {
        if (index > 0 && opts.secondaryColor) ctx.fillStyle = opts.secondaryColor;
        if (index > 0 && opts.secondarySize) {
          ctx.font = '700 ' + opts.secondarySize + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
        }
        ctx.fillText(line, surface.width / 2, startY + index * lineHeight);
      });

      var texture = new THREE.CanvasTexture(surface);
      if (THREE.sRGBEncoding !== undefined) texture.encoding = THREE.sRGBEncoding;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      return texture;
    }

    function addSign(parent, text, width, height, x, y, z, opts) {
      opts = opts || {};
      var boardColor = opts.boardColor || 0x2f2b29;
      addBox(parent, width + 0.16, height + 0.14, 0.09, x, y, z - 0.05, boardColor, {
        cast: false,
        material: material(boardColor, { roughness: 0.78 })
      });
      var texture = makeTextTexture(THREE, text, opts);
      var signMaterial = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false
      });
      var sign = new THREE.Mesh(new THREE.PlaneGeometry(width, height), signMaterial);
      sign.position.set(x, y, z + 0.005);
      sign.castShadow = false;
      sign.receiveShadow = false;
      parent.add(sign);
      return sign;
    }

    function makeRandom(seed) {
      var value = seed >>> 0;
      return function () {
        value = (value * 1664525 + 1013904223) >>> 0;
        return value / 4294967296;
      };
    }

    function addTree(parent, x, z, scale, seed, warm) {
      var tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(scale || 1);
      parent.add(tree);
      addCylinder(tree, 0.1, 0.14, 1.0, 6, 0, 0.5, 0, 0x72513a, { cast: true });
      var rng = makeRandom(seed || 5);
      addIco(tree, 0.76, 0, 1.35, 0, 0x4f9559, { cast: true });
      addIco(tree, 0.62, -0.45, 1.5 + rng() * 0.15, 0.12, 0x5ca263, { cast: true });
      addIco(tree, 0.58, 0.42, 1.66 + rng() * 0.12, -0.12, 0x468c50, { cast: true });
      return tree;
    }

    function addBase(radius, seed) {
      var base = new THREE.Group();
      var rng = makeRandom(seed || 11);

      var top = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius * 0.985, 0.56, 28),
        material(0x6ba45a, { roughness: 0.94 })
      );
      top.position.y = 0.28;
      top.receiveShadow = true;
      top.castShadow = true;
      base.add(top);

      var earth = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.985, radius * 0.84, 1.35, 28),
        material(0x82634a, { roughness: 1 })
      );
      earth.position.y = -0.675;
      earth.castShadow = true;
      earth.receiveShadow = true;
      base.add(earth);

      var rock = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.8, 3.9, 9),
        material(0x746a60, { roughness: 1, flat: true })
      );
      rock.rotation.x = Math.PI;
      rock.position.y = -2.95;
      rock.castShadow = true;
      rock.receiveShadow = true;
      base.add(rock);

      var rim = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.995, 0.035, 4, 36),
        material(0xb4d49a, { roughness: 0.9 })
      );
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.552;
      rim.castShadow = false;
      base.add(rim);

      for (var ri = 0; ri < 7; ri++) {
        var angle = rng() * Math.PI * 2;
        var rr = radius * (0.9 + rng() * 0.08);
        var rockPiece = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.32 + rng() * 0.26, 0),
          material(ri % 2 ? 0x6a6159 : 0x82756a, { roughness: 1 })
        );
        rockPiece.position.set(Math.cos(angle) * rr, -1.0 - rng() * 0.55, Math.sin(angle) * rr);
        rockPiece.rotation.set(rng() * 2, rng() * 2, rng() * 2);
        rockPiece.castShadow = true;
        base.add(rockPiece);
      }

      for (var ti = 0; ti < 22; ti++) {
        var ta = rng() * Math.PI * 2;
        var tr = radius * (0.9 + rng() * 0.075);
        var tuft = new THREE.Mesh(
          new THREE.ConeGeometry(0.055 + rng() * 0.025, 0.18 + rng() * 0.14, 5),
          material(ti % 3 === 0 ? 0x5c9b58 : 0x579447, { roughness: 1 })
        );
        tuft.position.set(Math.cos(ta) * tr, 0.57, Math.sin(ta) * tr);
        tuft.rotation.z = (rng() - 0.5) * 0.25;
        tuft.castShadow = false;
        base.add(tuft);
        if (ti % 4 === 0) {
          var flower = new THREE.Mesh(
            new THREE.SphereGeometry(0.045, 6, 5),
            material(ti % 8 === 0 ? 0xffc857 : 0xf2a7b8, { roughness: 0.7 })
          );
          flower.position.set(Math.cos(ta) * tr, 0.72, Math.sin(ta) * tr);
          flower.castShadow = false;
          base.add(flower);
        }
      }

      var core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshStandardMaterial({
          color: 0x8fe1ff,
          emissive: 0x4fc4ff,
          emissiveIntensity: 0.75,
          roughness: 0.2,
          metalness: 0.1
        })
      );
      core.position.y = -2.15;
      core.castShadow = false;
      base.add(core);

      return { group: base, core: core };
    }

    function addFence(parent, x1, x2, z) {
      var fence = new THREE.Group();
      fence.position.set(0, 0, z);
      parent.add(fence);
      var count = 6;
      for (var i = 0; i < count; i++) {
        var x = x1 + (x2 - x1) * (i / (count - 1));
        addBox(fence, 0.1, 0.55, 0.1, x, 0.275, 0, 0xe9d7bd, { cast: false });
        if (i < count - 1) {
          var mid = x + (x2 - x1) / (count - 1) / 2;
          addBox(fence, Math.abs((x2 - x1) / (count - 1)), 0.07, 0.06, mid, 0.22, 0, 0xe9d7bd, { cast: false });
          addBox(fence, Math.abs((x2 - x1) / (count - 1)), 0.07, 0.06, mid, 0.4, 0, 0xe9d7bd, { cast: false });
        }
      }
      return fence;
    }

    var updaters = [];
    var warmSets = [];
    var cores = [];
    var islands = [];

    function buildHome(warm) {
      var content = new THREE.Group();

      addBox(content, 3.65, 2.15, 2.9, 0, 1.08, -0.35, 0xf6e7d0, { roughness: 0.9 });
      addBox(content, 3.72, 0.15, 2.98, 0, 2.19, -0.35, 0x6e4c34, { roughness: 0.85 });

      var roof = new THREE.Mesh(
        new THREE.ConeGeometry(2.78, 1.55, 4),
        material(0xad3228, { roughness: 0.82 })
      );
      roof.position.set(0, 3.03, -0.35);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      roof.receiveShadow = true;
      content.add(roof);

      addBox(content, 0.46, 1.05, 0.46, 1.0, 3.42, -0.9, 0xb86a4a, { roughness: 0.95 });
      addBox(content, 0.58, 0.12, 0.58, 1.0, 3.97, -0.9, 0x6c4c3b, { roughness: 0.9 });

      addBox(content, 0.8, 1.28, 0.12, 0, 0.64, 1.115, 0x7a4a2e, { roughness: 0.78 });
      addSphere(content, 0.045, 0.25, 0.7, 1.19, 0xf0c35a, { cast: false, segments: 8, rings: 6 });
      addBox(content, 1.22, 0.12, 0.62, 0, 0.06, 1.5, 0xd9c4a8, { cast: false });

      addWindow(content, -1.12, 1.38, 1.115, 0, 0.72, 0.65, warm, 0x6e4c34);
      addWindow(content, 1.12, 1.38, 1.115, 0, 0.72, 0.65, warm, 0x6e4c34);
      addWindow(content, -1.845, 1.42, -0.35, -Math.PI / 2, 0.68, 0.62, warm, 0x6e4c34);

      addBox(content, 1.52, 0.09, 0.66, 0, 1.98, 1.36, 0xad3228, { roughness: 0.85 });
      addBox(content, 0.09, 0.72, 0.09, -0.63, 1.61, 1.55, 0x6e4c34, { cast: false });
      addBox(content, 0.09, 0.72, 0.09, 0.63, 1.61, 1.55, 0x6e4c34, { cast: false });

      addSign(content, 'HOME', 1.3, 0.3, 0, 2.08, 1.45, {
        background: 'rgba(43, 34, 28, 0.92)',
        color: '#ffe0a8',
        fontSize: 56,
        boardColor: 0x2b221c
      });

      addWarmLight(content, 0xffb35c, 1.7, 6.2, 0, 2.0, 1.72, warm);
      addBulb(content, 0, 1.97, 1.62, 0.1, warm);
      addBulb(content, -1.12, 1.36, 1.16, 0.075, warm);
      addBulb(content, 1.12, 1.36, 1.16, 0.075, warm);

      addTree(content, 2.5, 0.5, 1.22, 51, warm);
      addTree(content, -2.6, 0.3, 0.88, 52, warm);
      addFence(content, -3.0, -1.95, 1.98);

      var mailbox = new THREE.Group();
      mailbox.position.set(-2.72, 0, 1.35);
      content.add(mailbox);
      addCylinder(mailbox, 0.055, 0.065, 0.85, 6, 0, 0.425, 0, 0x6e4c34, { cast: true });
      addBox(mailbox, 0.42, 0.26, 0.28, 0, 0.88, 0, 0x5d7e8f, { roughness: 0.68 });
      addBox(mailbox, 0.24, 0.1, 0.03, 0.16, 0.95, 0.15, 0xcf2d3d, { cast: false });

      for (var si = 0; si < 5; si++) {
        addCylinder(content, 0.28, 0.3, 0.045, 10, 0, 0.03, 1.72 + si * 0.44, 0xc9b69a, {
          cast: false,
          receive: true
        });
      }

      var flowerRng = makeRandom(63);
      for (var fi = 0; fi < 14; fi++) {
        var fx = -1.5 + flowerRng() * 3.0;
        var fz = 1.35 + flowerRng() * 1.15;
        if (Math.abs(fx) < 0.55 && fz < 2.3) continue;
        addCylinder(content, 0.014, 0.018, 0.26, 4, fx, 0.13, fz, 0x4f8f57, { cast: false });
        addSphere(content, 0.065, fx, 0.3, fz, fi % 2 ? 0xffc857 : 0xf39bad, {
          cast: false,
          segments: 7,
          rings: 5
        });
      }

      addCylinder(content, 0.07, 0.08, 0.18, 6, 0, 3.72, -0.9, 0x4b4642, { cast: false });
      var smokeMaterial = new THREE.MeshStandardMaterial({
        color: 0xd8d0c5,
        roughness: 1,
        transparent: true,
        opacity: 0.38,
        flatShading: true
      });
      var smoke = [];
      for (var pi = 0; pi < 3; pi++) {
        var puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + pi * 0.06, 0), smokeMaterial);
        puff.position.set((pi - 1) * 0.08, 3.95 + pi * 0.28, -0.9);
        puff.castShadow = false;
        content.add(puff);
        smoke.push(puff);
      }
      updaters.push(function (t, dt) {
        smoke.forEach(function (puff, index) {
          puff.position.y += dt * (0.18 + index * 0.035);
          puff.position.x += dt * 0.055;
          puff.rotation.y += dt * 0.4;
          if (puff.position.y > 5.15) {
            puff.position.y = 3.9;
            puff.position.x = (index - 1) * 0.08;
          }
        });
      });

      return content;
    }

    function buildTrack(warm) {
      var content = new THREE.Group();

      var infield = new THREE.Mesh(
        new THREE.CircleGeometry(3.05, 56),
        material(0x579447, { roughness: 1 })
      );
      infield.rotation.x = -Math.PI / 2;
      infield.position.y = 0.028;
      infield.receiveShadow = true;
      content.add(infield);

      var track = new THREE.Mesh(
        new THREE.RingGeometry(3.0, 4.86, 72),
        material(0xad3228, { roughness: 0.92 })
      );
      track.rotation.x = -Math.PI / 2;
      track.position.y = 0.026;
      track.receiveShadow = true;
      content.add(track);

      [3.36, 3.72, 4.08, 4.44, 4.76].forEach(function (radius) {
        var line = new THREE.Mesh(
          new THREE.RingGeometry(radius - 0.032, radius + 0.032, 72),
          material(0xf7f1e4, { roughness: 0.9 })
        );
        line.rotation.x = -Math.PI / 2;
        line.position.y = 0.04;
        line.receiveShadow = true;
        content.add(line);
      });

      var startTexture = makeTextTexture(THREE, 'START', {
        width: 256,
        height: 128,
        background: '#f7f1e4',
        color: '#2b211a',
        fontSize: 44
      });
      if (startTexture) {
        var startLine = new THREE.Mesh(
          new THREE.PlaneGeometry(1.35, 0.52),
          new THREE.MeshBasicMaterial({ map: startTexture, transparent: true, depthWrite: false, fog: false })
        );
        startLine.rotation.x = -Math.PI / 2;
        startLine.position.set(0, 0.048, 4.03);
        content.add(startLine);
      }

      addBox(content, 1.15, 0.05, 2.25, -1.2, 0.055, -1.75, 0xe3c48e, {
        cast: false,
        roughness: 1
      });
      addBox(content, 0.85, 0.03, 0.22, -1.2, 0.065, -2.91, 0xf7f1e4, { cast: false });

      var flagGroup = new THREE.Group();
      flagGroup.position.set(-2.1, 0, -0.6);
      content.add(flagGroup);
      addCylinder(flagGroup, 0.028, 0.032, 2.9, 6, 0, 1.45, 0, 0xd8d3c8, { cast: true });
      addSphere(flagGroup, 0.075, 0, 2.94, 0, 0xf0c35a, { cast: false, segments: 8, rings: 6 });
      var flagPivot = new THREE.Group();
      flagPivot.position.set(0, 2.7, 0);
      flagGroup.add(flagPivot);
      addBox(flagPivot, 1.15, 0.62, 0.025, 0.58, -0.31, 0, 0xcf2d3d, { cast: false });
      updaters.push(function (t) {
        flagPivot.rotation.y = Math.sin(t * 2.1) * 0.13;
      });

      function addHurdle(angle) {
        var group = new THREE.Group();
        var radius = 4.0;
        group.position.set(Math.cos(angle) * radius, 0.04, Math.sin(angle) * radius);
        group.rotation.y = -angle - Math.PI / 2;
        content.add(group);
        addBox(group, 0.06, 0.7, 0.06, -0.48, 0.35, 0, 0xf2eee4, { cast: true });
        addBox(group, 0.06, 0.7, 0.06, 0.48, 0.35, 0, 0xf2eee4, { cast: true });
        addBox(group, 1.08, 0.08, 0.06, 0, 0.64, 0, 0xcf2d3d, { cast: true });
        addBox(group, 0.32, 0.035, 0.26, -0.48, 0.02, 0, 0x5c5149, { cast: false });
        addBox(group, 0.32, 0.035, 0.26, 0.48, 0.02, 0, 0x5c5149, { cast: false });
      }
      addHurdle(1.0);
      addHurdle(1.42);

      var board = new THREE.Group();
      board.position.set(0, 0, -5.2);
      content.add(board);
      addBox(board, 0.11, 1.75, 0.11, -1.35, 0.875, 0, 0x5b5148, { cast: true });
      addBox(board, 0.11, 1.75, 0.11, 1.35, 0.875, 0, 0x5b5148, { cast: true });
      addBox(board, 3.15, 1.18, 0.13, 0, 1.55, 0, 0x29323a, { cast: true });
      addSign(board, 'DUOBANG\nTRACK', 2.8, 1.0, 0, 1.55, 0.075, {
        background: 'rgba(20, 26, 33, 0.88)',
        color: '#ffd9a0',
        secondaryColor: '#9be3b4',
        secondarySize: 34,
        fontSize: 54,
        boardColor: 0x29323a
      });
      addBox(board, 3.0, 0.12, 0.22, 0, 2.2, 0, 0xad3228, { cast: true });

      var floodPole = new THREE.Group();
      floodPole.position.set(4.4, 0, -2.3);
      content.add(floodPole);
      addCylinder(floodPole, 0.055, 0.075, 2.4, 6, 0, 1.2, 0, 0xb8b2a6, { cast: true });
      addBox(floodPole, 0.5, 0.16, 0.22, 0, 2.42, 0, 0x5b5148, { cast: true });
      addBulb(floodPole, 0, 2.32, 0.1, 0.1, warm);
      addWarmLight(floodPole, 0xffd39b, 2.0, 13, 0, 2.2, 0.2, warm);

      var runner = new THREE.Group();
      runner.position.set(4.0, 0.055, 0);
      content.add(runner);
      addBox(runner, 0.33, 0.43, 0.22, 0, 0.62, 0, 0xcf2d3d, { cast: true });
      addSphere(runner, 0.17, 0, 0.96, 0, 0xf0c39d, { cast: true, segments: 10, rings: 8 });
      addSphere(runner, 0.155, 0, 1.03, -0.025, 0x3b2a22, {
        cast: false,
        scale: [1, 0.58, 1],
        segments: 10,
        rings: 8
      });
      var legLeft = new THREE.Group();
      var legRight = new THREE.Group();
      legLeft.position.set(-0.09, 0.42, 0);
      legRight.position.set(0.09, 0.42, 0);
      runner.add(legLeft);
      runner.add(legRight);
      addBox(legLeft, 0.1, 0.42, 0.12, 0, -0.21, 0, 0x35465d, { cast: true });
      addBox(legRight, 0.1, 0.42, 0.12, 0, -0.21, 0, 0x35465d, { cast: true });
      var armLeft = new THREE.Group();
      var armRight = new THREE.Group();
      armLeft.position.set(-0.18, 0.8, 0);
      armRight.position.set(0.18, 0.8, 0);
      runner.add(armLeft);
      runner.add(armRight);
      addBox(armLeft, 0.075, 0.34, 0.08, 0, -0.17, 0, 0xf0c39d, { cast: true });
      addBox(armRight, 0.075, 0.34, 0.08, 0, -0.17, 0, 0xf0c39d, { cast: true });
      updaters.push(function (t) {
        var angle = t * 0.95;
        runner.position.x = Math.cos(angle) * 4.0;
        runner.position.z = Math.sin(angle) * 4.0;
        runner.rotation.y = -angle;
        var swing = Math.sin(t * 7.2);
        legLeft.rotation.x = swing * 0.72;
        legRight.rotation.x = -swing * 0.72;
        armLeft.rotation.x = -swing * 0.58;
        armRight.rotation.x = swing * 0.58;
      });

      addTree(content, -5.0, 2.3, 0.78, 71, warm);
      addTree(content, 5.1, 1.8, 0.68, 72, warm);
      addTree(content, -4.9, -3.2, 0.6, 73, warm);

      addBox(content, 1.35, 0.085, 0.36, -1.5, 0.22, 5.05, 0x9c6a45, { cast: true });
      addBox(content, 1.35, 0.33, 0.08, -1.5, 0.38, 5.2, 0x9c6a45, { cast: true });

      return content;
    }

    function buildGarage(warm) {
      var content = new THREE.Group();

      var pad = new THREE.Mesh(
        new THREE.CylinderGeometry(5.22, 5.22, 0.09, 32),
        material(0xaaa79d, { roughness: 1 })
      );
      pad.position.y = 0.045;
      pad.receiveShadow = true;
      content.add(pad);

      addBox(content, 4.65, 2.35, 3.35, 0, 1.175, -1.15, 0x6c7a85, { roughness: 0.9 });
      addBox(content, 4.9, 0.22, 3.6, 0, 2.45, -1.15, 0x3c4853, { roughness: 0.9 });
      addBox(content, 1.85, 1.55, 2.15, -2.82, 0.775, -0.72, 0x8997a1, { roughness: 0.92 });
      addBox(content, 2.1, 0.16, 2.4, -2.82, 1.6, -0.72, 0x3c4853, { roughness: 0.9 });

      addBox(content, 2.35, 1.82, 0.12, 0, 0.91, 0.536, 0x1e2429, { roughness: 0.75 });
      addBox(content, 2.55, 0.14, 0.18, 0, 1.9, 0.55, 0x3c4853, { cast: true });
      addBox(content, 2.5, 0.26, 0.16, 0, 0.12, 0.56, 0x3c4853, { cast: false });
      addBulb(content, 0, 1.55, 0.62, 0.11, warm);
      addWarmLight(content, 0xffb35c, 1.9, 7.5, 0, 1.5, 0.7, warm);

      addWindow(content, 1.72, 1.65, 0.55, 0, 0.62, 0.52, warm, 0x3a444c);
      addWindow(content, -1.25, 1.25, 0.55, 0, 0.5, 0.44, warm, 0x3a444c);

      addSign(content, 'GARAGE', 2.35, 0.5, 0, 2.15, 0.58, {
        background: 'rgba(24, 29, 34, 0.94)',
        color: '#ffd9a0',
        fontSize: 58,
        boardColor: 0x1d2328
      });

      addCylinder(content, 0.22, 0.25, 1.35, 8, -1.72, 3.22, -1.75, 0x8d8c86, { cast: true });
      addCylinder(content, 0.24, 0.24, 0.16, 8, -1.72, 3.7, -1.75, 0xb85d45, { cast: true });
      addCylinder(content, 0.21, 0.22, 0.14, 8, -1.72, 3.84, -1.75, 0x6e6d68, { cast: true });

      var smokeMaterial = new THREE.MeshStandardMaterial({
        color: 0xb8b3ab,
        roughness: 1,
        transparent: true,
        opacity: 0.28,
        flatShading: true
      });
      var smoke = [];
      for (var si = 0; si < 3; si++) {
        var puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2 + si * 0.05, 0), smokeMaterial);
        puff.position.set(-1.72, 4.0 + si * 0.28, -1.75);
        puff.castShadow = false;
        content.add(puff);
        smoke.push(puff);
      }
      updaters.push(function (t, dt) {
        smoke.forEach(function (puff, index) {
          puff.position.y += dt * (0.18 + index * 0.03);
          puff.position.x -= dt * 0.06;
          puff.rotation.y += dt * 0.35;
          if (puff.position.y > 5.3) {
            puff.position.y = 3.95;
            puff.position.x = -1.72;
          }
        });
      });

      var crane = new THREE.Group();
      crane.position.set(1.65, 2.55, -1.55);
      content.add(crane);
      addBox(crane, 0.18, 1.65, 0.18, 0, 0.825, 0, 0xe0b84c, { roughness: 0.6, metalness: 0.2 });
      addBox(crane, 2.35, 0.14, 0.18, 0.95, 1.6, 0, 0xe0b84c, { roughness: 0.6, metalness: 0.2 });
      addBox(crane, 0.9, 0.13, 0.18, -0.36, 1.6, 0, 0xe0b84c, { roughness: 0.6, metalness: 0.2 });
      addBox(crane, 0.55, 0.16, 0.5, -0.74, 1.42, 0, 0x5b5148, { cast: true });
      addBox(crane, 0.48, 0.42, 0.48, 0.1, 1.2, 0.1, 0x36424c, { cast: true });
      addBox(crane, 0.08, 0.28, 0.08, 0.86, 1.45, 0, 0x4f453e, { cast: false });

      var cable = addBox(crane, 0.026, 1, 0.026, 1.95, 1.1, 0, 0x3f3a36, {
        cast: false,
        material: material(0x3f3a36, { roughness: 0.7, metalness: 0.35 })
      });
      var hookGroup = new THREE.Group();
      hookGroup.position.set(1.95, 0.7, 0);
      crane.add(hookGroup);
      addBox(hookGroup, 0.16, 0.16, 0.16, 0, 0, 0, 0x4b4640, { cast: true });
      addBox(hookGroup, 0.62, 0.34, 0.5, 0, -0.35, 0, 0x7c858a, { cast: true });
      addBox(hookGroup, 0.44, 0.14, 0.36, 0, -0.54, 0, 0x4d5559, { cast: true });

      var beaconMaterial = new THREE.MeshStandardMaterial({
        color: 0xff6a58,
        emissive: 0xff3a25,
        emissiveIntensity: 0.5,
        roughness: 0.3
      });
      var beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), beaconMaterial);
      beacon.position.set(-0.74, 1.63, 0);
      beacon.castShadow = false;
      crane.add(beacon);

      updaters.push(function (t) {
        var hookY = 0.86 + Math.sin(t * 1.55) * 0.36;
        hookGroup.position.y = hookY;
        var top = 1.6;
        var length = Math.max(0.08, top - hookY);
        cable.scale.y = length;
        cable.position.y = (top + hookY) / 2;
        beaconMaterial.emissiveIntensity = 0.45 + Math.abs(Math.sin(t * 2.6)) * 1.1;
      });

      var car = new THREE.Group();
      car.position.set(1.15, 0.08, 1.9);
      car.rotation.y = -0.18;
      content.add(car);
      addBox(car, 2.2, 0.58, 1.1, 0, 0.62, 0, 0xba4e36, { roughness: 0.52, metalness: 0.15 });
      addBox(car, 1.15, 0.52, 0.98, 0.02, 1.08, 0, 0xa34432, { roughness: 0.5, metalness: 0.12 });
      addBox(car, 1.18, 0.34, 0.04, 0.02, 1.16, 0.5, 0x263844, { roughness: 0.22, metalness: 0.4 });
      addBox(car, 1.18, 0.34, 0.04, 0.02, 1.16, -0.5, 0x263844, { roughness: 0.22, metalness: 0.4 });
      addBox(car, 0.04, 0.34, 0.78, 0.59, 1.16, 0, 0x263844, { roughness: 0.22, metalness: 0.4 });
      addBox(car, 0.04, 0.34, 0.78, -0.59, 1.16, 0, 0x263844, { roughness: 0.22, metalness: 0.4 });
      addBox(car, 2.28, 0.12, 1.14, 0, 0.32, 0, 0x8e4938, { roughness: 0.65 });
      addBox(car, 0.36, 0.16, 0.1, 0, 0.65, 0.56, 0x3a3f43, { cast: false });
      addSphere(car, 0.09, -0.68, 0.66, 0.56, 0xffe3a3, { cast: false, segments: 8, rings: 6 });
      addSphere(car, 0.09, 0.68, 0.66, 0.56, 0xffe3a3, { cast: false, segments: 8, rings: 6 });

      [-0.95, 0.95].forEach(function (wx) {
        [-0.56, 0.56].forEach(function (wz) {
          var wheel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.3, 0.3, 0.18, 12),
            material(0x2d3033, { roughness: 0.9 })
          );
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(wx, 0.31, wz);
          wheel.castShadow = true;
          car.add(wheel);
          var hub = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 0.19, 10),
            material(0xb9b6ae, { roughness: 0.4, metalness: 0.35 })
          );
          hub.rotation.z = Math.PI / 2;
          hub.position.set(wx, 0.31, wz);
          car.add(hub);
        });
      });

      function addDrum(x, z, color) {
        var drum = addCylinder(content, 0.28, 0.28, 0.72, 12, x, 0.36, z, color, {
          roughness: 0.7,
          metalness: 0.2
        });
        addCylinder(content, 0.29, 0.29, 0.05, 12, x, 0.73, z, 0x6b6157, { cast: false });
        return drum;
      }
      addDrum(3.55, 0.1, 0x4f6f8a);
      addDrum(3.15, 0.55, 0xc08b3e);
      addDrum(3.55, 0.95, 0x8a4b4b);

      for (var ti = 0; ti < 3; ti++) {
        var tire = new THREE.Mesh(
          new THREE.TorusGeometry(0.34, 0.13, 6, 14),
          material(0x2b2f32, { roughness: 0.95 })
        );
        tire.rotation.x = Math.PI / 2;
        tire.position.set(-3.55, 0.16 + ti * 0.22, 1.55);
        tire.castShadow = true;
        content.add(tire);
      }

      [-2.75, 2.9].forEach(function (x, index) {
        var cone = new THREE.Group();
        cone.position.set(x, 0, 2.75 - index * 0.3);
        content.add(cone);
        addCone(cone, 0.2, 0.52, 8, 0, 0.26, 0, 0xe56d3d, { roughness: 0.8 });
        addBox(cone, 0.42, 0.05, 0.42, 0, 0.025, 0, 0x3b3a37, { cast: false });
      });

      addTree(content, -4.7, 2.75, 0.62, 81, warm);
      addSign(content, 'SERVICE', 0.9, 0.24, -2.2, 2.05, 0.59, {
        background: 'rgba(24, 29, 34, 0.9)',
        color: '#b9ffcf',
        fontSize: 46,
        boardColor: 0x1d2328
      });

      return content;
    }

    function buildRecycle(warm) {
      var content = new THREE.Group();

      var pad = new THREE.Mesh(
        new THREE.CylinderGeometry(4.95, 4.95, 0.07, 36),
        material(0xc8d4c7, { roughness: 1 })
      );
      pad.position.y = 0.035;
      pad.receiveShadow = true;
      content.add(pad);

      addBox(content, 4.6, 2.5, 3.0, 0.75, 1.3, -1.15, 0x2f8f72, { roughness: 0.85 });
      addBox(content, 4.9, 0.18, 3.25, 0.75, 2.62, -1.15, 0x1d6f5a, { roughness: 0.8 });
      addBox(content, 1.7, 1.65, 2.3, -2.25, 0.825, -1.5, 0x397f99, { roughness: 0.85 });
      addBox(content, 1.95, 0.16, 2.5, -2.25, 1.72, -1.5, 0x235f72, { roughness: 0.8 });

      addBox(content, 4.62, 0.16, 0.05, 0.75, 2.3, 0.36, 0x3a82b8, { cast: false });
      addBox(content, 1.55, 1.95, 0.12, 0.75, 1.0, 0.36, 0x123b33, { roughness: 0.72 });
      addBox(content, 2.0, 0.14, 0.6, 0.75, 2.08, 0.55, 0x1d6f5a, { cast: true });
      for (var d = 0; d < 4; d++) {
        addBox(content, 1.35, 0.05, 0.04, 0.75, 0.64 + d * 0.28, 0.43, 0x2f8f72, { cast: false });
      }

      addWindow(content, -0.55, 1.55, 0.36, 0, 0.62, 0.5, warm, 0x1d6f5a);
      addWindow(content, 2.1, 1.55, 0.36, 0, 0.62, 0.5, warm, 0x1d6f5a);
      addWindow(content, 2.38, 1.35, -1.15, Math.PI / 2, 0.7, 0.52, warm, 0x1d6f5a);
      addWindow(content, -2.25, 1.05, -0.33, 0, 0.46, 0.4, warm, 0x235f72);

      addBulb(content, 0.75, 1.92, 0.44, 0.1, warm);
      addWarmLight(content, 0xffc46a, 1.7, 6.4, 0.75, 1.6, 0.8, warm);

      addSign(content, 'RECYCLE', 2.65, 0.52, 0.75, 2.3, 0.41, {
        background: 'rgba(5, 40, 32, 0.95)',
        color: '#a8ffd6',
        fontSize: 52,
        boardColor: 0x0c352b
      });

      for (var s = 0; s < 3; s++) {
        addBox(content, 1.1, 0.07, 0.85, -1.0 + s * 1.1, 2.74, -1.3, 0x203f5d, {
          roughness: 0.35,
          metalness: 0.35,
          cast: false
        });
      }
      addCylinder(content, 0.2, 0.24, 0.5, 8, -1.4, 2.9, -2.2, 0x8aa39a, { cast: true });

      var emblem = new THREE.Group();
      emblem.position.set(1.4, 3.6, -1.15);
      content.add(emblem);
      addCylinder(emblem, 0.06, 0.06, 1.2, 8, 0, -0.6, 0, 0x86a496, { cast: true });
      var emblemDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.12, 24),
        material(0x0f5b47, { roughness: 0.5, metalness: 0.2 })
      );
      emblemDisc.rotation.x = Math.PI / 2;
      emblemDisc.castShadow = true;
      emblem.add(emblemDisc);

      var leafGroup = new THREE.Group();
      leafGroup.position.z = 0.1;
      emblem.add(leafGroup);
      function addLeaf(x, y, rotation) {
        var leaf = addSphere(leafGroup, 0.32, x, y, 0, 0x9ff5c5, { cast: false, segments: 8 });
        leaf.scale.set(1.15, 0.55, 0.3);
        leaf.rotation.z = rotation;
        return leaf;
      }
      addLeaf(-0.15, 0.08, 0.55);
      addLeaf(0.16, 0.14, -0.55);
      addBox(leafGroup, 0.045, 0.26, 0.045, 0, -0.2, 0.01, 0x9ff5c5, { cast: false });

      updaters.push(function (t, dt) {
        emblem.rotation.y += dt * 0.38;
      });

      function addBin(x, z, color) {
        var bin = new THREE.Group();
        bin.position.set(x, 0, z);
        bin.rotation.y = -0.18;
        content.add(bin);
        addCylinder(bin, 0.38, 0.42, 0.86, 12, 0, 0.45, 0, color, { roughness: 0.7 });
        addCylinder(bin, 0.43, 0.43, 0.09, 12, 0, 0.92, 0, 0x33433c, { roughness: 0.6 });
        addBox(bin, 0.5, 0.07, 0.2, 0, 0.98, 0.24, 0x27302b, { cast: false });
        addBox(bin, 0.3, 0.22, 0.03, 0, 0.6, 0.41, 0xf0f5e9, { cast: false });
        addBox(bin, 0.16, 0.08, 0.035, 0, 0.55, 0.425, color, { cast: false });
      }
      addBin(2.1, 1.45, 0xe3b23c);
      addBin(3.0, 1.05, 0x3a82b8);
      addBin(2.55, 2.1, 0xc0503e);

      var conveyor = new THREE.Group();
      conveyor.position.set(-2.55, 0, 1.9);
      conveyor.rotation.y = 0.28;
      content.add(conveyor);
      addBox(conveyor, 2.3, 0.12, 0.68, 0, 0.6, 0, 0x344a44, { roughness: 0.85 });
      [-1.0, 1.0].forEach(function (x) {
        addBox(conveyor, 0.12, 0.58, 0.12, x, 0.29, 0.25, 0x5b6b64, { cast: true });
        addBox(conveyor, 0.12, 0.58, 0.12, x, 0.29, -0.25, 0x5b6b64, { cast: true });
      });
      addBox(conveyor, 2.4, 0.1, 0.06, 0, 0.7, 0.33, 0x77918a, { cast: false });
      addBox(conveyor, 2.4, 0.1, 0.06, 0, 0.7, -0.33, 0x77918a, { cast: false });
      var slats = [];
      for (var sl = 0; sl < 5; sl++) {
        slats.push(addBox(conveyor, 0.2, 0.04, 0.55, -1.0 + sl * 0.5, 0.68, 0, 0x77918a, { cast: false }));
      }
      addBox(conveyor, 0.78, 0.6, 0.78, 1.3, 1.02, 0, 0x3a82b8, { roughness: 0.75 });
      addBox(conveyor, 0.88, 0.08, 0.88, 1.3, 1.34, 0, 0x1d6f5a, { cast: true });
      updaters.push(function (t, dt) {
        for (var i = 0; i < slats.length; i++) {
          slats[i].position.x = ((t * 0.7 + i * 0.46) % 2.3) - 1.15;
        }
      });

      addBox(content, 1.0, 0.62, 0.8, -3.9, 0.31, 2.65, 0xc9b48a, { roughness: 0.95 });
      addBox(content, 0.08, 0.66, 0.83, -3.9, 0.33, 2.65, 0x6d6252, { cast: false });
      addBox(content, 1.0, 0.62, 0.8, -3.9, 0.93, 2.65, 0xb9a47a, { roughness: 0.95 });
      addBox(content, 1.0, 0.62, 0.8, -4.55, 0.31, 3.18, 0xc9b48a, { roughness: 0.95 });
      addBox(content, 0.08, 0.66, 0.83, -4.55, 0.33, 3.18, 0x6d6252, { cast: false });

      addBox(content, 0.82, 0.58, 0.72, -3.35, 0.29, -1.55, 0x3a82b8, { roughness: 0.8 });
      addBox(content, 0.82, 0.58, 0.72, -3.35, 0.87, -1.55, 0x2f8f72, { roughness: 0.8 });
      addBox(content, 0.72, 0.5, 0.62, -4.05, 0.25, -0.95, 0xe3b23c, { roughness: 0.85 });

      [0.9, 1.55, 2.2].forEach(function (z, index) {
        addCylinder(content, 0.46 - index * 0.04, 0.46 - index * 0.04, 0.06, 10, 0.75, 0.03 + index * 0.002, z, 0xd9d2be, { cast: false });
      });

      var steamMaterial = new THREE.MeshStandardMaterial({
        color: 0xd6efe4,
        roughness: 1,
        transparent: true,
        opacity: 0.28,
        flatShading: true
      });
      var steam = [];
      for (var st = 0; st < 3; st++) {
        var puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + st * 0.04, 0), steamMaterial);
        puff.position.set(-1.4, 3.15 + st * 0.22, -2.2);
        puff.castShadow = false;
        content.add(puff);
        steam.push(puff);
      }
      updaters.push(function (t, dt) {
        steam.forEach(function (puff, index) {
          puff.position.y += dt * (0.14 + index * 0.02);
          puff.position.x -= dt * 0.04;
          puff.rotation.y += dt * 0.3;
          if (puff.position.y > 4.2) {
            puff.position.y = 3.1;
            puff.position.x = -1.4;
          }
        });
      });

      addTree(content, -4.65, -2.7, 0.62, 151, warm);
      addTree(content, 4.55, -2.85, 0.52, 152, warm);
      addIco(content, 0.42, -4.55, 0.22, 0.4, 0x4e9a57, { cast: true });
      addIco(content, 0.36, 4.45, 0.18, 1.05, 0x5aa861, { cast: true });

      return content;
    }

    var activeIndex = current;
    var dragging = false;
    var dragX = 0;
    var transition = null;
    var elapsed = 0;
    var running = false;
    var rafId = 0;
    var frameTimer = 0;
    var clock = new THREE.Clock();
    var engineNight = false;
    var viewW = 0;
    var viewH = 0;
    var hotspotVec = new THREE.Vector3();
    var sceneIndexByKey = {};
    var frames = 0;
    var modeApplied = false;
    var engineMode = renderMode;
    var liteMaterialCache = Object.create(null);
    var liteMaterialSeq = 0;
    SCENES.forEach(function (scene, index) { sceneIndexByKey[scene.key] = index; });

    function mod(value, total) {
      return ((value % total) + total) % total;
    }

    function stageSlots(index) {
      for (var i = 0; i < islands.length; i++) {
        var diff = mod(i - index, islands.length);
        var offset = diff === 0 ? 0 : diff === 1 ? SPACING : diff === 2 ? SPACING * 2 : -SPACING;
        islands[i].group.position.x = offset;
      }
    }

    function showOnlyActive() {
      for (var i = 0; i < islands.length; i++) {
        islands[i].group.visible = i === activeIndex;
      }
    }

    function updateHotspots() {
      if (!hotspotGroups.length) return;
      var width = viewW || stage.clientWidth;
      var height = viewH || stage.clientHeight;
      if (!width || !height) return;

      for (var g = 0; g < hotspotGroups.length; g++) {
        var group = hotspotGroups[g];
        var index = sceneIndexByKey[group.dataset.scene];
        var island = islands[index];
        if (!island || !island.group.visible) {
          group.hidden = true;
          continue;
        }

        var relative = island.group.position.x - camera.position.x;
        if (Math.abs(relative) > SPACING * 0.3) {
          group.hidden = true;
          continue;
        }

        hotspotVec.set(
          island.group.position.x,
          island.group.position.y + (island.anchorY || 4.8),
          island.group.position.z || 0
        ).project(camera);

        if (hotspotVec.z < -1 || hotspotVec.z > 1) {
          group.hidden = true;
          continue;
        }

        var screenX = (hotspotVec.x * 0.5 + 0.5) * width;
        var screenY = (-hotspotVec.y * 0.5 + 0.5) * height;
        if (screenX < -90 || screenX > width + 90 || screenY < 24 || screenY > height - 8) {
          group.hidden = true;
          continue;
        }

        group.hidden = false;
        group.style.left = screenX.toFixed(1) + 'px';
        group.style.top = screenY.toFixed(1) + 'px';
      }
    }

    function startTransition(targetIndex, direction, fromX, done) {
      var distance = Math.abs(direction * SPACING - fromX);
      var duration = reducedMotion ? 1 : clamp(520 + (distance / SPACING) * 360, 520, 900);
      transition = {
        fromX: fromX,
        toX: direction * SPACING,
        targetIndex: targetIndex,
        direction: direction,
        start: (typeof performance !== 'undefined' ? performance.now() : Date.now()),
        duration: duration,
        done: done
      };

      for (var i = 0; i < islands.length; i++) {
        islands[i].group.visible = direction === 0 ||
          i === activeIndex ||
          i === targetIndex;
      }
    }

    function completeTransition() {
      var finished = transition;
      if (!finished) return;
      transition = null;

      if (finished.direction === 0) {
        camera.position.x = 0;
        stageSlots(activeIndex);
      } else {
        camera.position.x = 0;
        for (var i = 0; i < islands.length; i++) {
          islands[i].group.position.x -= finished.direction * SPACING;
        }
        activeIndex = finished.targetIndex;
        stageSlots(activeIndex);
      }

      camera.position.y = camera.userData.baseY || 7.4;
      camera.position.z = camera.userData.baseZ || 15.2;
      dragX = 0;
      showOnlyActive();

      if (typeof finished.done === 'function') finished.done();
    }

    function moveTo(index, direction, done) {
      if (!ready || transition || dragging) return false;
      var total = islands.length;
      index = mod(index, total);
      if (index === activeIndex) return false;
      var dir = direction === -1 ? -1 : 1;
      stageSlots(activeIndex);
      islands[index].group.position.x = dir * SPACING;
      startTransition(index, dir, camera.position.x, done);
      return true;
    }

    function beginDrag() {
      if (!ready || transition || dragging) return false;
      dragging = true;
      dragX = 0;
      stageSlots(activeIndex);
      for (var i = 0; i < islands.length; i++) islands[i].group.visible = true;
      camera.position.y = camera.userData.baseY || 7.4;
      camera.position.z = camera.userData.baseZ || 15.2;
      return true;
    }

    function dragByPixels(totalDx, width) {
      if (!dragging || !width) return;
      dragX = clamp(-totalDx / (width * 0.5), -1, 1) * SPACING * 0.98;
      camera.position.x = dragX;
    }

    function endDrag(direction, done) {
      if (!dragging) return false;
      dragging = false;
      var fromX = camera.position.x;

      if (direction === 1 || direction === -1) {
        var targetIndex = mod(activeIndex + direction, islands.length);
        stageSlots(activeIndex);
        islands[targetIndex].group.position.x = direction * SPACING;
        startTransition(targetIndex, direction, fromX, done);
      } else if (Math.abs(fromX) < 0.4) {
        camera.position.x = 0;
        dragX = 0;
        stageSlots(activeIndex);
        showOnlyActive();
      } else {
        startTransition(activeIndex, 0, fromX, null);
      }
      return true;
    }

    function isBusy() {
      return !!transition || dragging;
    }

    function makeLiteMaterial(original) {
      if (!original) return original;
      if (Array.isArray(original)) {
        return original.map(function (item) { return makeLiteMaterial(item); });
      }
      if (original.isMeshBasicMaterial || original.isSpriteMaterial ||
          original.isPointsMaterial || original.isShaderMaterial) {
        return original;
      }
      var key = original.uuid || 'm' + (++liteMaterialSeq);
      if (liteMaterialCache[key]) return liteMaterialCache[key];
      var params = {
        color: 0xffffff,
        transparent: !!original.transparent,
        opacity: typeof original.opacity === 'number' ? original.opacity : 1,
        side: original.side,
        depthWrite: original.depthWrite !== false,
        fog: false
      };
      if (original.map) {
        params.map = original.map;
      } else if (original.color) {
        params.color = original.color.getHex();
      }
      if (original.vertexColors) params.vertexColors = true;
      if (typeof original.alphaTest === 'number') params.alphaTest = original.alphaTest;
      var basic = new THREE.MeshBasicMaterial(params);
      basic.name = original.name || 'lite';
      basic.toneMapped = false;
      liteMaterialCache[key] = basic;
      return basic;
    }

    function applyEngineRenderMode(lite) {
      renderer.shadowMap.enabled = !lite;
      if (sun) sun.castShadow = !lite;
      renderer.setPixelRatio(lite ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
      if (THREE.NoToneMapping !== undefined) {
        renderer.toneMapping = lite
          ? THREE.NoToneMapping
          : (THREE.ACESFilmicToneMapping !== undefined ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping);
        renderer.toneMappingExposure = 0.92;
      }

      scene.fog = lite ? null : fog;
      hemi.visible = !lite;
      sun.visible = !lite;
      fill.visible = !lite;
      stars.visible = !lite;
      for (var ci = 0; ci < clouds.length; ci++) clouds[ci].visible = !lite;
      for (var gi = 0; gi < glowSprites.length; gi++) glowSprites[gi].visible = !lite;
      warmSets.forEach(function (warm) {
        warm.lights.forEach(function (light) { light.visible = !lite; });
      });

      scene.traverse(function (object) {
        if (!object.isMesh || !object.material) return;
        if (!object.userData.__dbBeautyMaterial) {
          object.userData.__dbBeautyMaterial = object.material;
        }
        if (typeof object.userData.__dbCastShadow !== 'boolean') {
          object.userData.__dbCastShadow = !!object.castShadow;
          object.userData.__dbReceiveShadow = !!object.receiveShadow;
        }
        if (lite) {
          object.castShadow = false;
          object.receiveShadow = false;
          object.material = makeLiteMaterial(object.userData.__dbBeautyMaterial);
        } else {
          object.material = object.userData.__dbBeautyMaterial;
          object.castShadow = object.userData.__dbCastShadow;
          object.receiveShadow = object.userData.__dbReceiveShadow;
        }
      });
      renderer.shadowMap.needsUpdate = true;
    }

    function setRenderMode(next) {
      next = next === 'lite' ? 'lite' : 'beauty';
      if (modeApplied && next === engineMode) return;
      engineMode = next;
      renderMode = next;
      modeApplied = true;
      applyEngineRenderMode(engineMode === 'lite');
      setNight(engineNight);
      resize();
    }

    function getStats() {
      return {
        mode: engineMode,
        running: running,
        shadows: renderer.shadowMap.enabled,
        pixelRatio: renderer.getPixelRatio(),
        frames: frames,
        width: viewW,
        height: viewH
      };
    }

    function resize() {
      var width = stage.clientWidth;
      var height = stage.clientHeight;
      if (!width || !height) return;
      viewW = width;
      viewH = height;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      var fovRadians = camera.fov * Math.PI / 180;
      var fitZ = 6.45 / (Math.tan(fovRadians / 2) * camera.aspect) * 1.04;
      var baseZ = Math.max(15.2, Math.min(30, fitZ));
      var baseY = 7.4 + (baseZ - 15.2) * 0.13;
      camera.userData.baseZ = baseZ;
      camera.userData.baseY = baseY;

      if (!camera.userData.initialized) {
        camera.position.set(0, baseY, baseZ);
        camera.userData.initialized = true;
      } else if (!transition) {
        camera.position.y = baseY;
        camera.position.z = baseZ;
        if (!dragging) {
          camera.position.x = 0;
          dragX = 0;
        }
      }
      camera.updateProjectionMatrix();
      camera.lookAt(camera.position.x, 1.32, 0);
      renderer.render(scene, camera);
      updateHotspots();
    }

    function setNight(night) {
      engineNight = !!night;
      scene.background = engineMode === 'lite'
        ? (night ? liteNightBg : liteDayBg)
        : (night ? nightSky : daySky);
      if (scene.fog) scene.fog.color.setHex(night ? 0x0a1224 : 0xdde9f3);
      hemi.intensity = night ? 0.56 : 0.72;
      hemi.color.setHex(night ? 0x334b7a : 0xdff3ff);
      hemi.groundColor.setHex(night ? 0x1a2236 : 0x8b6b50);
      sun.intensity = night ? 0.36 : 1.08;
      sun.color.setHex(night ? 0x9db7e8 : 0xfff2d8);
      fill.intensity = night ? 0.26 : 0.28;
      fill.color.setHex(night ? 0x6f91c9 : 0xb9dcff);

      sunAnchor.visible = engineMode !== 'lite' && !night;
      moonAnchor.visible = engineMode !== 'lite' && night;
      starMaterial.opacity = night ? 0.9 : 0;
      cloudMaterial.color.setHex(night ? 0x55647f : 0xffffff);
      cloudMaterial.emissive.setHex(night ? 0x16223c : 0x000000);
      cloudMaterial.emissiveIntensity = night ? 0.55 : 0;
      cloudMaterial.opacity = night ? 0.52 : 0.82;

      warmSets.forEach(function (warm) {
        warm.windows.forEach(function (windowMaterial) {
          windowMaterial.emissiveIntensity = night ? 1.8 : 0.04;
        });
        warm.lights.forEach(function (light) {
          light.intensity = night ? (light.userData.nightIntensity || 0.8) : 0;
        });
        warm.bulbs.forEach(function (bulbMaterial) {
          bulbMaterial.emissiveIntensity = night ? 2.5 : 0.07;
        });
      });
    }

    function scheduleNextFrame(delay) {
      if (!running) return;
      if (dragging) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      frameTimer = window.setTimeout(function () {
        frameTimer = 0;
        frame(performance.now());
      }, Math.max(0, delay || 0));
    }

    function frame(stamp) {
      if (!running) return;

      var now = typeof stamp === 'number'
        ? stamp
        : (typeof performance !== 'undefined' ? performance.now() : Date.now());
      var delta = Math.min(clock.getDelta(), 0.05);
      elapsed += delta;
      var lite = renderMode === 'lite';
      var baseY = camera.userData.baseY || 7.4;
      var baseZ = camera.userData.baseZ || 15.2;

      if (transition) {
        var t = clamp((now - transition.start) / transition.duration, 0, 1);
        var ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        var arc = Math.sin(ease * Math.PI);
        camera.position.x = transition.fromX + (transition.toX - transition.fromX) * ease;
        camera.position.y = baseY + arc * 0.26;
        camera.position.z = baseZ + arc * 0.85;
        if (t >= 1) completeTransition();
      } else {
        camera.position.x = dragging ? dragX : 0;
        camera.position.y = baseY;
        camera.position.z = baseZ;
      }

      camera.lookAt(camera.position.x, 1.32, 0);

      for (var i = 0; i < islands.length; i++) {
        islands[i].group.position.y = lite ? 0 : Math.sin(elapsed * 0.55 + i * 2.05) * 0.1;
      }

      if (!lite) {
        for (var u = 0; u < updaters.length; u++) {
          updaters[u](elapsed, delta);
        }

        for (var c = 0; c < cores.length; c++) {
          cores[c].rotation.y += delta * 0.55;
        }

        for (var cl = 0; cl < clouds.length; cl++) {
          var cloud = clouds[cl];
          cloud.userData.relX += delta * 0.32;
          if (cloud.userData.relX > 34) cloud.userData.relX = -34;
          cloud.position.x = camera.position.x + cloud.userData.relX;
        }

        stars.position.x = camera.position.x;
        if (engineNight) {
          starMaterial.opacity = 0.78 + Math.sin(elapsed * 1.35) * 0.1;
        }
      }

      sunAnchor.position.set(camera.position.x + 10, 9, -30);
      moonAnchor.position.set(camera.position.x - 11, 10, -32);

      sun.position.x = camera.position.x + 18;
      sun.target.position.x = camera.position.x;
      fill.position.x = camera.position.x - 16;

      renderer.render(scene, camera);
      frames++;
      updateHotspots();

      var spent = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - now;
      scheduleNextFrame(32 - spent);
    }

    function start() {
      if (running) return;
      running = true;
      clock.getDelta();
      scheduleNextFrame(0);
    }

    function stop() {
      running = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (frameTimer) window.clearTimeout(frameTimer);
      rafId = 0;
      frameTimer = 0;
      dragging = false;
      dragX = 0;
      if (!transition) {
        camera.position.x = 0;
        stageSlots(activeIndex);
        showOnlyActive();
      }
    }

    /* ---------------- build world ---------------- */
    var configs = SCENES;
    configs.forEach(function (config, index) {
      var island = new THREE.Group();
      island.position.set(0, 0, 0);
      var baseObj = addBase(6, 900 + index * 17);
      island.add(baseObj.group);

      var warm = { windows: [], lights: [], bulbs: [] };
      var content;
      if (config.key === 'home') content = buildHome(warm);
      else if (config.key === 'track') content = buildTrack(warm);
      else if (config.key === 'garage') content = buildGarage(warm);
      else content = buildRecycle(warm);
      content.position.y = 0.55;
      island.add(content);

      var anchorByKey = { home: 4.9, track: 4.05, garage: 4.55, recycle: 4.05 };
      var anchorY = anchorByKey[config.key] || 4.4;

      scene.add(island);
      islands.push({ group: island, config: config, warm: warm, anchorY: anchorY });
      warmSets.push(warm);
      cores.push(baseObj.core);
    });

    stageSlots(activeIndex);
    showOnlyActive();
    setNight(isNight);
    setRenderMode(renderMode);

    return {
      moveTo: moveTo,
      resize: resize,
      setNight: setNight,
      setRenderMode: setRenderMode,
      getStats: getStats,
      isRunning: function () { return running; },
      beginDrag: beginDrag,
      dragByPixels: dragByPixels,
      endDrag: endDrag,
      isBusy: isBusy,
      start: start,
      stop: stop
    };
  }

  /* ---------------- pointer drag / swipe ---------------- */
  var drag = null;

  function onPointerDown(event) {
    if (!world || !ready) return;
    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;
    hideGesture();
    if (!world.beginDrag()) return;
    try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* 合成事件或旧浏览器忽略 */ }
    drag = {
      id: event.pointerId,
      pointerType: event.pointerType || 'mouse',
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      startTime: (typeof performance !== 'undefined' ? performance.now() : Date.now())
    };
    if (canvas.classList) canvas.classList.add('is-dragging');
  }

  function onPointerMove(event) {
    if (!drag || !world) return;
    if (event.pointerId !== drag.id) return;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    world.dragByPixels(event.clientX - drag.startX, stage.clientWidth);
    if (event.cancelable) event.preventDefault();
  }

  function finishPointer(event) {
    if (!drag || !world) return;
    if (event && event.pointerId !== drag.id) return;
    var pointerType = drag.pointerType;
    var totalX = (event ? event.clientX : drag.lastX) - drag.startX;
    var totalY = (event ? event.clientY : drag.lastY) - drag.startY;
    var elapsedMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - drag.startTime;
    var width = stage.clientWidth || 1;
    var commit = Math.abs(totalX) > width * 0.16 ||
      (pointerType !== 'mouse' && elapsedMs < 460 && Math.abs(totalX) > 54 && Math.abs(totalX) > Math.abs(totalY) * 1.25);
    var direction = commit ? (totalX < 0 ? 1 : -1) : 0;
    var previous = current;

    try { canvas.releasePointerCapture(drag.id); } catch (e) { /* 忽略 */ }
    if (canvas.classList) canvas.classList.remove('is-dragging');
    drag = null;

    if (direction) {
      current = ((previous + direction) % SCENES.length + SCENES.length) % SCENES.length;
      renderScene(current);
    }

    world.endDrag(direction, function () {
      current = direction
        ? ((previous + direction) % SCENES.length + SCENES.length) % SCENES.length
        : previous;
      renderScene(current);
    });
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('dragstart', function (event) { event.preventDefault(); });

  /* ---------------- boot ---------------- */
  initUI();
  renderScene(current);
  syncTheme();
  watchTheme();

  function boot3D() {
    if (!window.THREE) {
      fail3D('3D 引擎未加载，请检查网络后刷新页面。');
      return;
    }
    try {
      renderMode = (window.DuoBangRenderMode && typeof window.DuoBangRenderMode.get === 'function')
        ? window.DuoBangRenderMode.get()
        : renderMode;
      world = createEngine(window.THREE);
      ready = true;
      root.dataset.ready = '1';
      root.classList.add('is-ready');
      if (loadingEl) loadingEl.setAttribute('aria-hidden', 'true');
      if (world && world.setNight) world.setNight(isNight);
      syncRenderModeToggle();
      syncLoop();
      showGesture();
    } catch (error) {
      fail3D('3D 场景暂时无法加载，刷新页面或稍后再试。');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot3D);
  } else {
    boot3D();
  }

  window.addEventListener('load', syncTheme);

  window.DuoBangIsland = {
    getMode: function () { return renderMode; },
    setMode: function (mode) {
      if (window.DuoBangRenderMode && typeof window.DuoBangRenderMode.set === 'function') {
        window.DuoBangRenderMode.set(mode);
      } else {
        applyRenderMode(mode);
      }
    },
    getStats: function () {
      return world && typeof world.getStats === 'function' ? world.getStats() : null;
    },
    isRunning: function () {
      return !!(world && typeof world.isRunning === 'function' && world.isRunning());
    },
    start: function () { if (world) world.start(); },
    stop: function () { if (world) world.stop(); }
  };
})();
