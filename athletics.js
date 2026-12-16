/* ============================================================
   DuoBang 多帮 · 8 项目田径 PB 相册引擎
   源: index.html 第 17955-19655 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ==================== 多帮 · 8 项目田径 PB 相册引擎（Bowmasters 画风） ==================== */
(function () {
  'use strict';
  if (document.getElementById('dbTrack2Root')) return;

  /* ---------- 0. 工具 ---------- */
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function loadJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { return {}; }
  }
  function saveJson(key, val) {
    try { safeSetItem(key, JSON.stringify(val)); } catch (e) { /* 忽略 */ }
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function star(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#FFD34D';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 5 * i - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function banner(ctx, w, text, sub) {
    ctx.save();
    ctx.font = 'bold 26px "Helvetica Neue", Arial, sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 46, bh = 44, x = (w - bw) / 2, y = 14;
    ctx.fillStyle = 'rgba(32,36,43,0.88)';
    rr(ctx, x, y, bw, bh, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, y + bh / 2);
    if (sub) {
      ctx.font = 'bold 15px "Helvetica Neue", Arial, sans-serif';
      ctx.fillStyle = '#FFD34D';
      ctx.fillText(sub, w / 2, y + bh + 24);
    }
    ctx.restore();
  }

  /* ---------- 1. 调色板（扁平 / 高饱和 / 无渐变） ---------- */
  const PAL = {
    sky: '#4DC3F8',
    building: '#FFFFFF',
    buildingWin: '#BFEAFB',
    dirt: '#D34545',
    dirtDark: '#B53737',
    dirtPit: '#8E2B2B',
    track: '#CC3A38',
    trackLine: '#FFFFFF',
    sand: '#E8C87A',
    sandDark: '#D9B25F',
    mat: '#3F7BD9',
    matDark: '#2F5FA8',
    post: '#D8DEE6',
    bar: '#FFFFFF',
    barRed: '#E23B2E',
    shirtRed: '#E23B2E',
    shirtBlue: '#2F6FE4',
    shirtGreen: '#2FA84F',
    skin: '#F5C79A',
    skinDark: '#DCA97C',
    beard: '#4A2A1A',
    pants: '#2B3A55',
    pantsBack: '#22304A',
    boots: '#1B2530',
    bandana: '#D62828',
    wood: '#8B5A2B',
    metal: '#E7EDF3',
    shotBall: '#3A3F47',
    discus: '#6B4A2F',
    discusRim: '#E7EDF3',
    wire: '#9AA4AF',
    ink: '#20242B'
  };

  /* ---------- 2. DOM ---------- */
  const card   = document.getElementById('trackCard');
  const album  = document.getElementById('trackAlbum');
  const modal  = document.getElementById('trackModal');
  const stage  = document.getElementById('trackStage');
  const canvas = document.getElementById('trackCanvas');
  const slider = document.getElementById('pbSlider');
  const valueEl = document.getElementById('pbValue');
  const titleEl = document.getElementById('trackModalTitle');
  const closeBtn = document.getElementById('trackModalClose');
  if (!card || !album || !modal || !stage || !canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const shirtBtns = Array.prototype.slice.call(card.querySelectorAll('[data-shirt]'));
  const albumCards = Array.prototype.slice.call(album.querySelectorAll('[data-event]'));

  /* ---------- 3. 器材绘制 ---------- */
  function drawJavelinItem(ctx, x, y, ang, len) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const tipX = x + dx * len / 2, tipY = y + dy * len / 2;
    const tailX = x - dx * len / 2, tailY = y - dy * len / 2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = PAL.bandana;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tailX + dx * 9 - dy * 7, tailY + dy * 9 + dx * 7);
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tailX + dx * 9 + dy * 7, tailY + dy * 9 - dx * 7);
    ctx.stroke();
    ctx.strokeStyle = PAL.wood;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tipX - dx * 13, tipY - dy * 13);
    ctx.stroke();
    ctx.fillStyle = PAL.metal;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - dx * 14 - dy * 5.5, tipY - dy * 14 + dx * 5.5);
    ctx.lineTo(tipX - dx * 14 + dy * 5.5, tipY - dy * 14 - dx * 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBallItem(ctx, x, y, r) {
    ctx.save();
    ctx.fillStyle = PAL.shotBall;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.32, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawDiscusItem(ctx, x, y, ang, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(s, s);
    ctx.fillStyle = PAL.discus;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 9, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = PAL.discusRim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 9, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawHammerItem(ctx, cx, cy, a, R, s) {
    const bx = cx + Math.cos(a) * R, by = cy + Math.sin(a) * R;
    ctx.save();
    ctx.strokeStyle = PAL.wire;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(bx, by);
    ctx.stroke();
    drawBallItem(ctx, bx, by, 11 * s);
    ctx.restore();
  }

  /* ---------- 4. Bowmasters 风格大胡子运动员 ---------- */
  const HIP_Y = 46;

  const ARM_POSES = {
    idle:     { back: { e: [-14, -62], h: [-16, -44] }, front: { e: [14, -62], h: [18, -42] } },
    wind:     { back: { e: [-18, -92], h: [-4, -112] }, front: { e: [16, -82], h: [30, -92] } },
    throw:    { back: { e: [4, -94], h: [30, -102] },  front: { e: [-14, -64], h: [-20, -46] } },
    hurt:     { back: { e: [8, -34], h: [16, -42] },   front: { e: [18, -44], h: [26, -34] } },
    cheer:    { back: { e: [-24, -100], h: [-36, -120] }, front: { e: [24, -100], h: [36, -120] } },
    shotput:  { back: { e: [-10, -58], h: [-16, -46] }, front: { e: [16, -80], h: [14, -94] } },
    spinHold: { back: { e: [-22, -78], h: [-40, -76] }, front: { e: [22, -78], h: [40, -76] } },
    tuck:     { back: { e: [-8, -66], h: [-14, -86] }, front: { e: [8, -66], h: [14, -86] } }
  };

  const Athlete = {
    draw(ctx, p) {
      const s = p.scale || 1;
      ctx.save();
      ctx.translate(p.x, p.y + 3);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 6, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(p.x, p.y + (p.hop || 0));
      ctx.scale(s, s);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.save();
      ctx.translate(0, -70);
      ctx.rotate(p.spin || 0);
      ctx.translate(0, 70);

      this._legs(ctx, p);

      ctx.save();
      ctx.translate(0, -HIP_Y);
      ctx.rotate(p.lean || 0);
      ctx.translate(0, HIP_Y);
      this._upper(ctx, p);
      ctx.restore();

      ctx.restore();
      ctx.restore();
    },

    _limb(ctx, a, b, c, w, color, boot) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
      ctx.fillStyle = boot;
      ctx.beginPath();
      ctx.ellipse(c.x + 2, c.y - 2, w * 0.5, w * 0.34, 0, 0, TAU);
      ctx.fill();
    },

    _legs(ctx, p) {
      const hip = { x: 0, y: -HIP_Y };

      if (p.legMode === 'crouch') {
        this._limb(ctx, hip, { x: -12, y: -26 }, { x: -17, y: 0 }, 13, PAL.pantsBack, PAL.boots);
        this._limb(ctx, hip, { x: 12, y: -26 }, { x: 17, y: 0 }, 14, PAL.pants, PAL.boots);
        return;
      }
      if (p.legMode === 'tuck') {
        this._limb(ctx, hip, { x: -13, y: -54 }, { x: -9, y: -34 }, 13, PAL.pantsBack, PAL.boots);
        this._limb(ctx, hip, { x: 13, y: -54 }, { x: 9, y: -34 }, 14, PAL.pants, PAL.boots);
        return;
      }
      if (p.legMode === 'hurt') {
        this._limb(ctx, hip, { x: -4, y: -24 }, { x: -7, y: 0 }, 13, PAL.pantsBack, PAL.boots);
        this._limb(ctx, hip, { x: 12, y: -22 }, { x: 20, y: -34 }, 13, PAL.pants, PAL.boots);
        return;
      }
      if (p.legMode === 'run') {
        const amp = clamp(p.legAmp || 0, 0, 1);
        const ph = p.phase || 0;
        const swing = 4 + amp * 30;
        const lift = 3 + amp * 26;
        const drawLeg = (phase, back) => {
          const fx = Math.sin(phase) * swing;
          const fy = -Math.max(0, Math.cos(phase)) * lift;
          const knee = {
            x: fx * 0.45 + (back ? -2 : 3) + amp * 6,
            y: -HIP_Y * 0.5 + fy * 0.35 - amp * 5
          };
          this._limb(ctx, hip, knee, { x: fx, y: fy }, back ? 12 : 13,
            back ? PAL.pantsBack : PAL.pants, PAL.boots);
        };
        drawLeg(ph + Math.PI, true);
        drawLeg(ph, false);
        return;
      }
      this._limb(ctx, hip, { x: -5, y: -24 }, { x: -8, y: 0 }, 13, PAL.pantsBack, PAL.boots);
      this._limb(ctx, hip, { x: 5, y: -24 }, { x: 8, y: 0 }, 14, PAL.pants, PAL.boots);
    },

    _arm(ctx, p, side) {
      const front = side === 'front';
      const sx = front ? 9 : -9;
      const sy = -80;
      let e, h;
      if (p.armMode === 'run') {
        const amp = clamp(p.legAmp || 0, 0, 1);
        const swing = Math.sin((p.phase || 0) + (front ? 0 : Math.PI)) * (10 + amp * 18);
        e = { x: sx + swing * 0.5, y: -66 };
        h = { x: sx + swing, y: -52 - Math.abs(swing) * 0.25 };
      } else {
        const set = ARM_POSES[p.armMode] || ARM_POSES.idle;
        const t = set[side];
        e = { x: t.e[0], y: t.e[1] };
        h = { x: t.h[0], y: t.h[1] };
      }
      ctx.strokeStyle = PAL.skin;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(e.x, e.y);
      ctx.lineTo(h.x, h.y);
      ctx.stroke();
      ctx.fillStyle = PAL.skin;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 5.5, 0, TAU);
      ctx.fill();
    },

    _upper(ctx, p) {
      this._arm(ctx, p, 'back');
      ctx.strokeStyle = p.shirt;
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(0, -HIP_Y + 4);
      ctx.lineTo(0, -82);
      ctx.stroke();
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(-11, -50, 22, 6);
      this._arm(ctx, p, 'front');
      this._head(ctx, p);
    },

    _head(ctx, p) {
      const cy = -108, r = 15;
      ctx.fillStyle = PAL.bandana;
      ctx.beginPath();
      ctx.arc(0, cy, r + 2, Math.PI * 1.02, Math.PI * 2.02);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-12, cy - 6);
      ctx.lineTo(-32, cy - 14);
      ctx.lineTo(-29, cy - 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PAL.skinDark;
      ctx.beginPath();
      ctx.ellipse(-12, cy + 2, 4, 5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PAL.skin;
      ctx.beginPath();
      ctx.arc(0, cy, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PAL.beard;
      ctx.beginPath();
      ctx.moveTo(-13, cy + 2);
      ctx.quadraticCurveTo(-13, cy + 32, 0, cy + 32);
      ctx.quadraticCurveTo(13, cy + 32, 13, cy + 4);
      ctx.quadraticCurveTo(9, cy + 14, 0, cy + 14);
      ctx.quadraticCurveTo(-9, cy + 14, -13, cy + 2);
      ctx.fill();
      ctx.fillStyle = PAL.skinDark;
      ctx.beginPath();
      ctx.ellipse(12, cy + 3, 7.5, 6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(2, cy - 3, 4, 0, TAU);
      ctx.arc(10, cy - 3, 3.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PAL.ink;
      ctx.beginPath();
      ctx.arc(3.4, cy - 2.6, 1.7, 0, TAU);
      ctx.arc(11, cy - 2.8, 1.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-2, cy - 10);
      ctx.lineTo(5, cy - 8);
      ctx.moveTo(8, cy - 9);
      ctx.lineTo(14, cy - 11);
      ctx.stroke();
    }
  };

  /* 摔倒仰面朝天（跳高撞杆专用） */
  function drawAthleteDown(ctx, x, y, s, shirt, flail, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineCap = 'round';

    ctx.strokeStyle = shirt;
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(-62, 0);
    ctx.lineTo(62, 0);
    ctx.stroke();
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(-6, -13, 12, 26);

    const hx = -78, hy = -4;
    ctx.fillStyle = PAL.skin;
    ctx.beginPath();
    ctx.arc(hx, hy, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PAL.bandana;
    ctx.beginPath();
    ctx.arc(hx, hy, 17, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    ctx.fillStyle = PAL.beard;
    ctx.beginPath();
    ctx.ellipse(hx + 3, hy + 8, 11, 9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PAL.skinDark;
    ctx.beginPath();
    ctx.ellipse(hx + 10, hy - 1, 6, 5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(hx + 2, hy - 5, 3.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PAL.ink;
    ctx.beginPath();
    ctx.arc(hx + 3, hy - 4.6, 1.5, 0, TAU);
    ctx.fill();

    const fl = flail ? Math.sin(t * 9) * 6 : 0;
    ctx.strokeStyle = PAL.skin;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-34, -10); ctx.lineTo(-46, -48 + fl);
    ctx.moveTo(34, -10); ctx.lineTo(46, -48 - fl);
    ctx.stroke();
    ctx.strokeStyle = PAL.pants;
    ctx.beginPath();
    ctx.moveTo(-30, -8); ctx.lineTo(-40, -44 - fl);
    ctx.moveTo(30, -8); ctx.lineTo(40, -44 + fl);
    ctx.stroke();
    ctx.fillStyle = PAL.boots;
    ctx.beginPath();
    ctx.ellipse(-41, -48 - fl, 6, 5, 0, 0, TAU);
    ctx.ellipse(41, -48 + fl, 6, 5, 0, 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  /* ---------- 5. 项目配置（8 项，物理参数集中，便于单独微调） ---------- */
  const EVENT_CONFIG = {
    javelin: {
      key: 'javelin', name: '标枪', emoji: '🏹',
      score: { min: 10, max: 70, step: 0.1, def: 45, decimals: 1 },
      slider: { min: 0, max: 100, step: 1, def: 50 },
      best: 'max',
      label: v => '力量: ' + Math.round(v) + '%',
      result: v => (Math.round(v * 10) / 10).toFixed(1) + ' m',
      windup: 0.5, throwT: 0.20, spinUp: 0, turns: 0,
      v0: p => 10 + 16 * p, ang: 0.66, g: 9.8, tScale: 1.6, vyScale: 0.35,
      proj: 'javelin', spin: 8, seed: 101
    },
    shotput: {
      key: 'shotput', name: '铅球', emoji: '🥎',
      score: { min: 4, max: 20, step: 0.1, def: 12, decimals: 1 },
      slider: { min: 0, max: 100, step: 1, def: 50 },
      best: 'max',
      label: v => '力量: ' + Math.round(v) + '%',
      result: v => (Math.round(v * 10) / 10).toFixed(1) + ' m',
      windup: 0.6, throwT: 0.22, spinUp: 0, turns: 0,
      v0: p => 7 + 7 * p, ang: 0.52, g: 11.5, tScale: 1.15, vyScale: 1,
      proj: 'ball', spin: 3, seed: 102
    },
    discus: {
      key: 'discus', name: '铁饼', emoji: '🥏',
      score: { min: 10, max: 60, step: 0.1, def: 38, decimals: 1 },
      slider: { min: 0, max: 100, step: 1, def: 50 },
      best: 'max',
      label: v => '力量: ' + Math.round(v) + '%',
      result: v => (Math.round(v * 10) / 10).toFixed(1) + ' m',
      windup: 1.0, throwT: 0.22, spinUp: 1.0, turns: 1.5,
      v0: p => 9 + 13 * p, ang: 0.61, g: 9.8, tScale: 1.4, vyScale: 0.45,
      proj: 'discus', spin: 22, seed: 103
    },
    hammer: {
      key: 'hammer', name: '链球', emoji: '🔗',
      score: { min: 12, max: 65, step: 0.1, def: 40, decimals: 1 },
      slider: { min: 0, max: 100, step: 1, def: 50 },
      best: 'max',
      label: v => '力量: ' + Math.round(v) + '%',
      result: v => (Math.round(v * 10) / 10).toFixed(1) + ' m',
      windup: 1.4, throwT: 0.22, spinUp: 1.4, turns: 2.5,
      v0: p => 10 + 15 * p, ang: 0.73, g: 9.8, tScale: 1.4, vyScale: 0.26,
      proj: 'hammer', spin: 14, seed: 104
    },
    highjump: {
      key: 'highjump', name: '跳高', emoji: '🧗',
      score: { min: 0.5, max: 2.5, step: 0.01, def: 1.70, decimals: 2 },
      slider: { min: 50, max: 250, step: 5, def: 170 },
      best: 'max',
      label: v => '高度: ' + (v / 100).toFixed(2) + ' m',
      result: v => (Math.round(v * 100) / 100).toFixed(2) + ' m',
      seed: 105
    },
    longjump: {
      key: 'longjump', name: '跳远', emoji: '🏃',
      score: { min: 3, max: 10, step: 0.01, def: 6.50, decimals: 2 },
      slider: { min: 0, max: 100, step: 1, def: 50 },
      best: 'max',
      label: v => '速度: ' + Math.round(v) + '%',
      result: v => (Math.round(v * 100) / 100).toFixed(2) + ' m',
      factor: 1, vx: p => 5.5 + 5.5 * p, seed: 106
    },
    triplejump: {
      key: 'triplejump', name: '三级跳', emoji: '🦘',
      score: { min: 6, max: 18, step: 0.01, def: 13.00, decimals: 2 },
      slider: { min: 0, max: 100, step: 1, def: 50 },
      best: 'max',
      label: v => '速度: ' + Math.round(v) + '%',
      result: v => (Math.round(v * 100) / 100).toFixed(2) + ' m',
      factor: 2.15, vx: p => 5.5 + 5.5 * p, seed: 107
    },
    hurdles: {
      key: 'hurdles', name: '跨栏', emoji: '🚧',
      score: { min: 8, max: 30, step: 0.1, def: 14, decimals: 2 },
      slider: { min: 8, max: 30, step: 0.5, def: 14 },
      best: 'min',
      label: v => '时间: ' + Number(v).toFixed(1) + ' s',
      result: v => Number(v).toFixed(2) + ' s',
      seed: 108
    }
  };

  /* ---------- 6. 场景基类 ---------- */
  class Scene {
    constructor(engine, cfg) {
      this.engine = engine;
      this.cfg = cfg;
      this.power = 0.5;
      this.raw = cfg.slider.def;
      this.score = null; // 卡片 PB（成绩），用于校准动画落点
      this.shirt = PAL.shirtRed;
      this.state = 'idle';
      this.t = 0;
      this.started = false;
      this.result = null;
      this.resultLabel = null;
      this.resultOk = null;
      this.isNew = false;
      const rng = makeRng(cfg.seed);
      this.buildings = [];
      let bx = 0.01;
      while (bx < 1.02) {
        this.buildings.push({ x: bx, w: 0.035 + rng() * 0.06, h: 0.05 + rng() * 0.10 });
        bx += 0.045 + rng() * 0.055;
      }
    }
    get w() { return this.engine.w; }
    get h() { return this.engine.h; }
    get pxM() { return this.w / 90; }
    get pyM() { return this.h / 4.4; }
    get groundY() { return this.h * 0.86; }
    get horizonY() { return this.h * 0.60; }
    get scale() { return clamp(this.h / 300, 0.9, 1.5); }
    enter() { this.started = true; }
    exit() { this.started = false; }
    resize() {}
    setShirt(c) { this.shirt = c; }
    setPower(p) { this.power = p; }
    setRaw(v) { this.raw = v; }
    setScore(v) { this.score = v; }
    play() {
      this.state = 'windup';
      this.t = 0;
      this.result = null;
      this.resultLabel = null;
      this.resultOk = null;
      this.isNew = false;
      this._resetRun();
    }
    _resetRun() {}
    finish(value, opts) {
      opts = opts || {};
      this.result = value;
      this.resultOk = opts.ok;
      this.resultLabel = opts.label || null;
      this.isNew = this.engine.onResult(this.cfg, value, opts.record !== false);
      this.state = 'result';
      this.t = 0;
    }
    bannerText() {
      return this.resultLabel || this.cfg.result(this.result);
    }
    update(dt) { this.t += dt; }
    draw(ctx) {}

    _sky(ctx) {
      ctx.fillStyle = PAL.sky;
      ctx.fillRect(0, 0, this.w, this.horizonY);
      ctx.fillStyle = PAL.building;
      for (let i = 0; i < this.buildings.length; i++) {
        const b = this.buildings[i];
        ctx.fillRect(b.x * this.w, this.horizonY - b.h * this.h, b.w * this.w, b.h * this.h);
      }
    }
    _dirt(ctx) {
      const horizon = this.horizonY;
      ctx.fillStyle = PAL.dirt;
      ctx.fillRect(0, horizon, this.w, this.h - horizon);
      ctx.fillStyle = PAL.dirtDark;
      ctx.fillRect(0, horizon, this.w, 5);
    }
    _drawBanner(ctx) {
      if (this.result == null) return;
      const sub = this.isNew ? '🎉 新纪录!' : null;
      banner(ctx, this.w, this.bannerText(), sub);
    }
    _drawDust(ctx, x, y, u) {
      if (u <= 0 || u >= 1) return;
      ctx.save();
      ctx.fillStyle = 'rgba(255,246,220,0.75)';
      for (let i = 0; i < 3; i++) {
        const a = i * 2.09 + u * 3;
        const r = lerp(4, 14, u) * (1 - i * 0.25);
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * u * 16, y + Math.sin(a) * u * 10 - 4, Math.max(1, r), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /* ---------- 7. 投掷类（标枪 / 铅球 / 铁饼 / 链球 共用抛物线物理） ---------- */
  class ThrowScene extends Scene {
    constructor(engine, cfg) {
      super(engine, cfg);
      this.pits = [];
      this.proj = null;
      this.spinA = 0;
      this.dust = 0;
      this.distanceM = 0;
      const rng = makeRng(cfg.seed + 900);
      this.specks = [];
      for (let i = 0; i < 16; i++) this.specks.push({ x: rng(), y: rng(), r: 2 + rng() * 5 });
    }
    resize() { this.pits = []; }
    _resetRun() {
      this.proj = null;
      this.spinA = 0;
      this.dust = 0;
      this.distanceM = 0;
    }
    get athleteX() { return this.w * 0.16; }
    get athleteXm() { return this.athleteX / this.pxM; }

    _release() {
      const cfg = this.cfg, s = this.scale;
      const ax = this.athleteX, gy = this.groundY;
      const v0 = cfg.v0(this.power), ang = cfg.ang;
      const vyScale = cfg.vyScale || 1;
      let xm, ym;
      if (cfg.proj === 'discus' || cfg.proj === 'hammer') {
        const cx = ax + 8 * s, cy = gy - 86 * s;
        const R = cfg.proj === 'hammer' ? 58 * s : 50 * s;
        const a = this.spinA - Math.PI / 2 + (cfg.proj === 'hammer' ? 1.0 : 0.5);
        xm = (cx + Math.cos(a) * R) / this.pxM;
        ym = (gy - (cy + Math.sin(a) * R)) / (this.pyM * vyScale);
      } else if (cfg.proj === 'ball') {
        xm = (ax + 18 * s) / this.pxM;
        ym = (100 * s) / this.pyM;
      } else {
        xm = (ax + 32 * s) / this.pxM;
        ym = (104 * s) / (this.pyM * vyScale);
      }
      this.proj = {
        x: xm, y: ym,
        vx: Math.cos(ang) * v0, vy: Math.sin(ang) * v0,
        a: 0, spin: cfg.spin, kind: cfg.proj,
        g: cfg.g
      };
      if (this.score != null) {
        // 卡片 PB 反推初速度：落点与成绩一致，飞行物理保持不变
        const target = this.score - (xm - this.athleteXm);
        const sin2 = Math.sin(2 * ang);
        if (target > 0.2 && sin2 > 0.01) {
          const v0t = Math.sqrt(target * cfg.g / sin2);
          this.proj.vx = Math.cos(ang) * v0t;
          this.proj.vy = Math.sin(ang) * v0t;
        }
      }
      this.state = 'flight';
      this.t = 0;
    }

    _flight(dt) {
      const p = this.proj, cfg = this.cfg;
      const d = dt * cfg.tScale;
      p.vy -= p.g * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      p.a += p.spin * d;
      if (p.y <= 0.1 || p.x > 87) this._land();
    }

    _land() {
      const p = this.proj;
      p.y = 0.1;
      p.stuck = true;
      const px = p.x * this.pxM;
      this.pits.push({ x: px, r: 12 * this.scale });
      if (this.pits.length > 8) this.pits.shift();
      this.distanceM = Math.round((p.x - this.athleteXm) * 10) / 10;
      this.state = 'land';
      this.t = 0;
      this.dust = 1;
    }

    update(dt) {
      this.t += dt;
      const cfg = this.cfg;
      switch (this.state) {
        case 'windup':
          if (cfg.spinUp > 0) this.spinA = clamp(this.t / cfg.spinUp, 0, 1) * cfg.turns * TAU;
          if (this.t >= cfg.windup) { this.state = 'throw'; this.t = 0; }
          break;
        case 'throw':
          if (this.t >= cfg.throwT) this._release();
          break;
        case 'flight':
          this._flight(dt);
          break;
        case 'land':
          this.dust = Math.max(0, this.dust - dt * 2.4);
          if (this.t >= 0.45) this.finish(this.score != null ? this.score : this.distanceM);
          break;
        case 'result':
          if (this.t > 2.0) this.state = 'idle';
          break;
      }
    }

    _pose() {
      const p = {
        x: this.athleteX, y: this.groundY, scale: this.scale,
        shirt: this.shirt, hop: 0, lean: 0.02, phase: 0,
        legAmp: 0, legMode: 'stand', armMode: 'idle', spin: 0
      };
      const cfg = this.cfg;
      switch (this.state) {
        case 'windup':
          if (cfg.spinUp > 0) {
            p.spin = -this.spinA;
            p.armMode = 'spinHold';
          } else if (cfg.proj === 'ball') {
            p.legMode = 'crouch';
            p.armMode = 'shotput';
            p.lean = -0.08;
          } else {
            p.lean = -0.32 * clamp(this.t / cfg.windup, 0, 1);
            p.armMode = 'wind';
          }
          break;
        case 'throw':
          if (cfg.spinUp > 0) {
            p.spin = -this.spinA;
            p.armMode = 'spinHold';
          } else if (cfg.proj === 'ball') {
            p.legMode = 'crouch';
            p.armMode = 'throw';
            p.lean = 0.22;
          } else {
            p.lean = 0.28;
            p.armMode = 'throw';
          }
          break;
        case 'result':
          p.armMode = 'cheer';
          break;
      }
      return p;
    }

    _heldItem(ctx) {
      const cfg = this.cfg, s = this.scale;
      const ax = this.athleteX, gy = this.groundY;
      if (cfg.proj === 'javelin') {
        if (this.state === 'windup') drawJavelinItem(ctx, ax - 6 * s, gy - 118 * s, -0.10, 96 * s);
        else if (this.state === 'throw') drawJavelinItem(ctx, ax + 30 * s, gy - 104 * s, -0.55, 96 * s);
        return;
      }
      if (cfg.proj === 'ball') {
        drawBallItem(ctx, ax + 16 * s, gy - 104 * s, 13 * s);
        return;
      }
      if (cfg.proj === 'discus') {
        const cx = ax + 8 * s, cy = gy - 86 * s;
        const a = this.spinA - Math.PI / 2 + 0.5;
        drawDiscusItem(ctx, cx + Math.cos(a) * 50 * s, cy + Math.sin(a) * 50 * s, a, s);
        return;
      }
      if (cfg.proj === 'hammer') {
        const cx = ax + 8 * s, cy = gy - 86 * s;
        const a = this.spinA - Math.PI / 2 + 1.0;
        drawHammerItem(ctx, cx, cy, a, 58 * s, s);
      }
    }

    _flyingItem(ctx) {
      const p = this.proj;
      if (!p) return;
      const s = this.scale;
      const vyScale = this.cfg.vyScale || 1;
      const px = p.x * this.pxM, py = this.groundY - p.y * this.pyM * vyScale;
      if (p.kind === 'javelin') drawJavelinItem(ctx, px, py, p.a, 96 * s);
      else if (p.kind === 'ball') drawBallItem(ctx, px, py, 13 * s);
      else if (p.kind === 'discus') drawDiscusItem(ctx, px, py, p.a, s * (1 + 0.25 * Math.sin(p.a * 3)));
      else drawHammerItem(ctx, px, py - 24 * s, p.a + 0.5, 24 * s, s * 0.8);
    }

    draw(ctx) {
      const w = this.w, h = this.h;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      this._sky(ctx);
      this._dirt(ctx);

      ctx.fillStyle = PAL.dirtDark;
      for (let i = 0; i < this.specks.length; i++) {
        const sp = this.specks[i];
        ctx.beginPath();
        ctx.ellipse(sp.x * w, this.horizonY + 16 + sp.y * (h - this.horizonY - 30), sp.r, sp.r * 0.5, 0, 0, TAU);
        ctx.fill();
      }

      for (let i = 0; i < this.pits.length; i++) {
        const pit = this.pits[i];
        ctx.fillStyle = PAL.dirtPit;
        ctx.beginPath();
        ctx.ellipse(pit.x, this.groundY + 2, pit.r, pit.r * 0.42, 0, 0, TAU);
        ctx.fill();
      }

      const flying = this.proj && !(this.state === 'windup' || this.state === 'throw');
      if (!flying) this._heldItem(ctx);
      else this._flyingItem(ctx);

      Athlete.draw(ctx, this._pose());

      if (this.dust > 0 && this.proj) {
        this._drawDust(ctx, this.proj.x * this.pxM, this.groundY - 6, 1 - this.dust);
      }

      this._drawBanner(ctx);
    }
  }

  /* ---------- 8. 跳跃类（跳远 / 三级跳 共用抛物线） ---------- */
  class JumpScene extends Scene {
    constructor(engine, cfg) {
      super(engine, cfg);
      this.phase = 0;
      this.air = null;
      this.distanceM = 0;
      this.splash = 0;
    }
    _resetRun() { this.phase = 0; this.air = null; this.splash = 0; }
    get takeoffXm() { return 14; }
    get takeoffX() { return this.takeoffXm * this.pxM; }

    _takeoff() {
      const vy0 = 3.7, g = 9.8;
      const tf = 2 * vy0 / g;
      let vx = this.cfg.vx(this.power);
      if (this.score != null) {
        // 卡片 PB 直接校准水平速度，保证落地距离与成绩一致
        vx = this.score / Math.max(0.2, tf * this.cfg.factor);
      }
      this.air = { x: this.takeoffXm, y: 0, vx: vx, vy: vy0, g: g, t: 0, dur: tf };
      this.state = 'flight';
      this.t = 0;
    }

    _flight(dt) {
      const a = this.air;
      a.t += dt;
      a.vy -= a.g * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.y <= 0) {
        a.y = 0;
        this.distanceM = Math.round((a.x - this.takeoffXm) * this.cfg.factor * 100) / 100;
        this.state = 'land';
        this.t = 0;
        this.splash = 1;
      }
    }

    update(dt) {
      this.t += dt;
      switch (this.state) {
        case 'windup':
          this.phase += dt * 9;
          if (this.t >= 0.55) { this.state = 'action'; this.t = 0; }
          break;
        case 'action':
          this.phase += dt * 12;
          if (this.t >= 0.35) this._takeoff();
          break;
        case 'flight':
          this._flight(dt);
          break;
        case 'land':
          this.splash = Math.max(0, this.splash - dt * 2);
          if (this.t >= 0.5) this.finish(this.score != null ? this.score : this.distanceM);
          break;
        case 'result':
          if (this.t > 2.0) this.state = 'idle';
          break;
      }
    }

    _pose() {
      const p = {
        x: this.takeoffX, y: this.groundY, scale: this.scale,
        shirt: this.shirt, hop: 0, lean: 0.05, phase: this.phase,
        legAmp: 0.6, legMode: 'run', armMode: 'run', spin: 0
      };
      if (this.state === 'flight' && this.air) {
        p.x = this.air.x * this.pxM;
        p.y = this.groundY - this.air.y * this.pyM;
        p.legMode = 'tuck';
        p.armMode = 'tuck';
        p.lean = 0.22;
        p.legAmp = 0;
      } else if (this.state === 'land') {
        p.legMode = 'crouch';
        p.armMode = 'idle';
        p.lean = 0.16;
        p.x = this.air ? this.air.x * this.pxM : p.x;
      } else if (this.state === 'result') {
        p.legMode = 'stand';
        p.armMode = 'cheer';
        p.x = this.air ? this.air.x * this.pxM : p.x;
      } else if (this.state === 'windup') {
        p.legAmp = 0.35;
      }
      return p;
    }

    draw(ctx) {
      const w = this.w, h = this.h;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      this._sky(ctx);
      this._dirt(ctx);

      ctx.fillStyle = PAL.bar;
      ctx.fillRect(this.takeoffX - 2, this.horizonY + 8, 4, this.groundY - this.horizonY - 8);

      const sandX = (14 + 4.2) * this.pxM;
      ctx.fillStyle = PAL.sand;
      ctx.fillRect(sandX, this.groundY, w - sandX, h - this.groundY);
      ctx.fillStyle = PAL.sandDark;
      ctx.fillRect(sandX, this.groundY, w - sandX, 5);

      Athlete.draw(ctx, this._pose());

      if (this.splash > 0 && this.air) {
        this._drawDust(ctx, this.air.x * this.pxM, this.groundY - 4, 1 - this.splash);
      }

      this._drawBanner(ctx);
    }
  }

  /* ---------- 9. 跳高：撞杆翻车 ---------- */
  class HighJumpScene extends Scene {
    constructor(engine, cfg) {
      super(engine, cfg);
      this.phase = 0;
      this.air = null;
      this.runXm = 8;
      this.broken = null;
      this.starT = 0;
    }
    _resetRun() {
      this.phase = 0;
      this.air = null;
      this.runXm = 8;
      this.broken = null;
      this.starT = 0;
    }
    get barX() { return this.w * 0.62; }
    get barXm() { return this.barX / this.pxM; }
    get takeoffXm() { return this.barXm - 1.8; }
    get barHm() { return this.raw / 100; }
    get matHm() { return 0.55; }
    get success() { return this.score != null ? this.score >= 1.40 : this.power >= 0.45; }
    get apexM() { return this.barHm + (this.success ? 0.30 : -0.25); }

    _takeoff() {
      const g = 9.8;
      const vy0 = Math.sqrt(2 * g * Math.max(0.25, this.apexM));
      const tf = 2 * vy0 / g;
      const vx = (1.8 + 1.6) / tf;
      this.air = { x: this.takeoffXm, y: 0, vx: vx, vy: vy0, g: g, t: 0, tf: tf, crossed: false };
      this.state = 'flight';
      this.t = 0;
    }

    _cross() {
      if (!this.success) {
        this.broken = { t: 0, la: 0.4, ra: -0.5 };
      }
      this.starT = 0.001;
    }

    _flight(dt) {
      const a = this.air;
      a.t += dt;
      if (!a.crossed && a.t >= a.tf / 2) {
        a.crossed = true;
        this._cross();
      }
      a.vy -= a.g * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.crossed && a.y <= this.matHm) {
        a.y = this.matHm;
        this.state = 'land';
        this.t = 0;
        this.starT = 0.001;
      }
    }

    update(dt) {
      this.t += dt;
      if (this.broken) this.broken.t += dt;
      if (this.starT > 0) this.starT += dt;
      switch (this.state) {
        case 'windup':
          this.phase += dt * 9;
          if (this.t >= 0.5) { this.state = 'action'; this.t = 0; }
          break;
        case 'action':
          this.phase += dt * 12;
          this.runXm = lerp(8, this.takeoffXm, clamp(this.t / 0.45, 0, 1));
          if (this.t >= 0.45) this._takeoff();
          break;
        case 'flight':
          this._flight(dt);
          break;
        case 'land':
          if (this.t >= 1.0) {
            this.finish(this.barHm, {
              ok: this.success,
              record: this.success,
              label: this.success ? '成功 ' + (this.barHm).toFixed(2) + ' m' : '碰杆 ' + (this.barHm).toFixed(2) + ' m'
            });
          }
          break;
        case 'result':
          if (this.t > 2.0) this.state = 'idle';
          break;
      }
    }

    _drawBar(ctx) {
      const gy = this.groundY;
      const barHpx = this.barHm * this.pyM;
      const barY = gy - barHpx;
      const lx = this.barX - 100, rx = this.barX + 100;

      ctx.fillStyle = PAL.post;
      ctx.fillRect(lx - 4, barY, 7, gy - barY);
      ctx.fillRect(rx - 4, barY, 7, gy - barY);

      // 垫子先画（撞断的杆要落在垫子上方）
      ctx.fillStyle = PAL.mat;
      ctx.fillRect(this.barX + 12, gy - 40, 250, 40);
      ctx.fillStyle = PAL.matDark;
      ctx.fillRect(this.barX + 12, gy - 6, 250, 6);

      if (this.broken) {
        // 撞断的两截：旋转着掉到垫子上，之后保持散落状态
        const u = clamp(this.broken.t / 0.55, 0, 1);
        const y = lerp(barY, gy - 40, u * u);
        const rot = (1 + 2.2 * u);
        const halves = [
          { x: this.barX - 50, a: this.broken.la * rot },
          { x: this.barX + 50, a: this.broken.ra * rot }
        ];
        for (let i = 0; i < halves.length; i++) {
          const half = halves[i];
          ctx.save();
          ctx.translate(half.x, y);
          ctx.rotate(half.a);
          ctx.fillStyle = PAL.bar;
          ctx.fillRect(-50, -4, 100, 8);
          ctx.fillStyle = PAL.barRed;
          for (let k = 0; k < 3; k++) ctx.fillRect(-34 + k * 24, -4, 12, 8);
          ctx.restore();
        }
      } else if (!this.broken) {
        ctx.fillStyle = PAL.bar;
        ctx.fillRect(lx, barY - 4, 200, 8);
        ctx.fillStyle = PAL.barRed;
        for (let i = 0; i < 5; i++) ctx.fillRect(lx + 14 + i * 36, barY - 4, 16, 8);
      }
    }

    _pose() {
      const p = {
        x: 8 * this.pxM, y: this.groundY, scale: this.scale,
        shirt: this.shirt, hop: 0, lean: 0.05, phase: this.phase,
        legAmp: 0.6, legMode: 'run', armMode: 'run', spin: 0
      };
      if (this.state === 'action') p.x = this.runXm * this.pxM;
      if (this.state === 'flight' && this.air) {
        p.x = this.air.x * this.pxM;
        p.y = this.groundY - this.air.y * this.pyM;
        p.legMode = 'tuck';
        p.armMode = 'tuck';
        p.lean = 0.24;
        p.legAmp = 0;
      }
      return p;
    }

    draw(ctx) {
      const w = this.w, h = this.h;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      this._sky(ctx);

      ctx.fillStyle = '#6CBB58';
      ctx.fillRect(0, this.horizonY, w, h - this.horizonY);
      ctx.fillStyle = '#4E9440';
      ctx.fillRect(0, this.horizonY, w, 5);

      this._drawBar(ctx);

      const matCx = this.barX + 137;
      const onMat = this.state === 'land' || this.state === 'result' || this.state === 'idle';
      if (onMat && this.air) {
        const fail = !this.success;
        const standUp = this.success && ((this.state === 'land' && this.t > 0.45) || this.state === 'result' || this.state === 'idle');
        if (fail) {
          // 撞杆翻车：四脚朝天 + 乱蹬 + 星星
          drawAthleteDown(ctx, matCx, this.groundY - 44, this.scale, this.shirt, true, this.starT || this.t);
        } else if (standUp) {
          // 成功：起立欢呼
          Athlete.draw(ctx, {
            x: matCx, y: this.groundY - 44, scale: this.scale, shirt: this.shirt,
            hop: 0, lean: 0.02, phase: 0, legAmp: 0, legMode: 'stand', armMode: 'cheer', spin: 0
          });
        } else {
          // 成功：刚落地先仰面（背越式）
          drawAthleteDown(ctx, matCx, this.groundY - 44, this.scale, this.shirt, false, this.t);
        }
      } else {
        Athlete.draw(ctx, this._pose());
      }

      if (!this.success && this.starT > 0 && onMat) {
        for (let k = 0; k < 3; k++) {
          const a = this.starT * 5 + k * 2.09;
          star(ctx, matCx - 70 + Math.cos(a) * 34 * this.scale, this.groundY - 96 + Math.sin(a) * 12 * this.scale, 9 * this.scale, a);
        }
      }

      this._drawBanner(ctx);
    }
  }

  /* ---------- 10. 跨栏（滑块反向：越小越快） ---------- */
  class HurdleScene extends Scene {
    constructor(engine, cfg) {
      super(engine, cfg);
      this.offset = 0;
      this.phase = 0;
      this.jumped = {};
      this.jump = null;
      this.runT = 0;
      this.hurdles = [13.72, 22.86, 32.0, 41.14];
    }
    _resetRun() {
      this.offset = 0;
      this.phase = 0;
      this.jumped = {};
      this.jump = null;
      this.runT = 0;
    }
    get athleteX() { return this.w * 0.30; }
    get time() { return this.raw; }
    get speed() { return 110 / this.time; }
    get intensity() { return clamp((14 - this.time) / 6, 0, 1); }

    update(dt) {
      this.t += dt;
      switch (this.state) {
        case 'windup':
          this.phase += dt * 4;
          if (this.t >= 0.7) { this.state = 'run'; this.t = 0; this.runT = 0; }
          break;
        case 'run': {
          this.runT += dt;
          const sp = this.speed;
          this.offset += sp * this.pxM * dt;
          this.phase += dt * (6 + this.intensity * 16);

          const traveled = sp * this.runT;
          for (let i = 0; i < this.hurdles.length; i++) {
            if (this.jumped[i]) continue;
            const hi = this.hurdles[i];
            const hx = this.athleteX + (hi - traveled) * this.pxM;
            if (hx <= this.athleteX + 10 && hx >= this.athleteX - sp * this.pxM * 0.3) {
              this.jumped[i] = true;
              this.jump = { t: 0, dur: 0.34 };
            }
          }
          if (this.jump) {
            this.jump.t += dt;
            if (this.jump.t > this.jump.dur) this.jump = null;
          }
          if (traveled >= 44 || this.runT >= 4.6) { this.state = 'finish'; this.t = 0; }
          break;
        }
        case 'finish':
          this.phase += dt * 5;
          if (this.t >= 0.9) this.finish(this.time);
          break;
        case 'result':
          if (this.t > 2.0) this.state = 'idle';
          break;
      }
    }

    _drawHurdle(ctx, x) {
      const gy = this.groundY;
      const hh = 1.06 * this.pyM;
      const half = 26;
      ctx.fillStyle = PAL.post;
      ctx.fillRect(x - half - 3, gy - hh, 6, hh);
      ctx.fillRect(x + half - 3, gy - hh, 6, hh);
      ctx.fillStyle = PAL.bar;
      ctx.fillRect(x - half, gy - hh - 4, half * 2, 7);
      ctx.fillStyle = PAL.barRed;
      for (let i = 0; i < 3; i++) ctx.fillRect(x - half + 6 + i * 17, gy - hh - 4, 8, 7);
    }

    _pose() {
      const p = {
        x: this.athleteX, y: this.groundY, scale: this.scale,
        shirt: this.shirt, hop: 0, lean: 0.06 + this.intensity * 0.34,
        phase: this.phase, legAmp: 0.2 + this.intensity * 0.8,
        legMode: 'run', armMode: 'run', spin: 0
      };
      if (this.state === 'windup') {
        p.legMode = 'crouch';
        p.armMode = 'idle';
        p.lean = 0.22;
        p.legAmp = 0;
      } else if (this.state === 'finish') {
        p.armMode = 'cheer';
        p.lean = 0.1;
      } else if (this.state === 'result') {
        p.legMode = 'stand';
        p.armMode = 'cheer';
        p.lean = 0.05;
      }
      if (this.jump) {
        const u = clamp(this.jump.t / this.jump.dur, 0, 1);
        p.hop = -Math.sin(Math.PI * u) * 0.55 * this.pyM;
        p.legMode = 'tuck';
        p.armMode = 'tuck';
        p.legAmp = 0;
        p.lean = 0.18;
      }
      return p;
    }

    draw(ctx) {
      const w = this.w, h = this.h;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);

      const trackTop = h * 0.58;
      ctx.fillStyle = PAL.sky;
      ctx.fillRect(0, 0, w, trackTop);

      ctx.fillStyle = PAL.building;
      const span = w * 2.4;
      for (let i = 0; i < this.buildings.length; i++) {
        const b = this.buildings[i];
        let bx = (b.x * w - this.offset * 0.22) % span;
        if (bx < 0) bx += span;
        bx -= w * 0.2;
        if (bx > w + 40) continue;
        ctx.fillRect(bx, trackTop - b.h * h, b.w * w, b.h * h);
      }

      ctx.fillStyle = PAL.track;
      ctx.fillRect(0, trackTop, w, h - trackTop);
      ctx.fillStyle = PAL.trackLine;
      ctx.fillRect(0, trackTop, w, 4);
      const dash = 46, gap = 28, period = dash + gap;
      const off = this.offset % period;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let lane = 1; lane <= 3; lane++) {
        const ly = trackTop + (h - trackTop) * (lane / 4);
        for (let x = -period - off; x < w; x += period) ctx.fillRect(x, ly, dash, 5);
      }

      if (this.intensity > 0.3) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        for (let i = 0; i < 6; i++) {
          const cycle = w + 260;
          let x = (i * 173 - this.offset * 1.4) % cycle;
          if (x < 0) x += cycle;
          const yy = trackTop + 18 + (i % 3) * ((h - trackTop - 30) / 3);
          ctx.fillRect(x - 40, yy, 24 + this.intensity * 46, 3);
        }
      }

      if (this.state === 'run') {
        const sp = this.speed, traveled = sp * this.runT;
        for (let i = 0; i < this.hurdles.length; i++) {
          const hx = this.athleteX + (this.hurdles[i] - traveled) * this.pxM;
          if (hx > -40 && hx < this.athleteX - 10) this._drawHurdle(ctx, hx);
        }
      }

      const pose = this._pose();
      if (this.intensity > 0.6 && this.state === 'run') {
        for (let g = 2; g >= 1; g--) {
          ctx.save();
          ctx.globalAlpha = 0.10 + (2 - g) * 0.10;
          const ghost = Object.assign({}, pose);
          ghost.x = this.athleteX - g * 18 * this.scale;
          ghost.phase = this.phase - g * 0.35;
          Athlete.draw(ctx, ghost);
          ctx.restore();
        }
      }
      Athlete.draw(ctx, pose);

      if (this.state === 'run') {
        const sp = this.speed, traveled = sp * this.runT;
        for (let i = 0; i < this.hurdles.length; i++) {
          const hx = this.athleteX + (this.hurdles[i] - traveled) * this.pxM;
          if (hx >= this.athleteX - 10 && hx < w + 40) this._drawHurdle(ctx, hx);
        }
      }

      this._drawBanner(ctx);
    }
  }

  /* ---------- 11. 引擎 ---------- */
  const SCENE_FACTORY = {
    javelin: ThrowScene,
    shotput: ThrowScene,
    discus: ThrowScene,
    hammer: ThrowScene,
    highjump: HighJumpScene,
    longjump: JumpScene,
    triplejump: JumpScene,
    hurdles: HurdleScene
  };

  class TrackEngine {
    constructor() {
      this.canvas = canvas;
      this.ctx = ctx;
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.w = 0;
      this.h = 0;
      this.running = false;
      this.rafId = 0;
      this.lastTs = 0;
      this.eventKey = 'javelin';
      this.scene = null;
      this.shirt = localStorage.getItem('duobang_track_shirt') || PAL.shirtRed;
      this.scores = {};
      this._tick = this._tick.bind(this);

      this._bindUI();
      this._initScores();
      this._syncShirts();

      window.addEventListener('resize', duobangThrottle(() => this.sync(), 200));
      if (typeof ResizeObserver !== 'undefined') {
        try { new ResizeObserver(() => this.sync()).observe(stage); } catch (e) { /* 忽略 */ }
      }
      document.addEventListener('visibilitychange', () => { if (!document.hidden) this.sync(); });
    }

    /* ---------- PB 存储：每个项目一个独立 key，例如 duobang_pb_javelin ---------- */
    _storageKey(key) { return 'duobang_pb_' + key; }

    _initialScore(key) {
      const cfg = EVENT_CONFIG[key];
      const stored = localStorage.getItem(this._storageKey(key));
      if (stored != null) {
        const n = parseFloat(stored);
        if (isFinite(n)) return n;
      }
      // 兼容旧版单一对象存储
      const legacy = loadJson('duobang_track_pb');
      if (legacy && isFinite(legacy[key])) return legacy[key];
      return cfg.score.def;
    }

    _initScores() {
      albumCards.forEach(function (el) {
        const key = el.getAttribute('data-event');
        if (!EVENT_CONFIG[key]) return;
        this._setScore(key, this._initialScore(key), 'init', true);
      }, this);
    }

    _bindUI() {
      const self = this;
      albumCards.forEach(function (el) {
        const key = el.getAttribute('data-event');
        if (!EVENT_CONFIG[key]) return;
        const rangeEl = el.querySelector('[data-role="slider"]');
        const numberEl = el.querySelector('[data-role="input"]');
        el.addEventListener('click', function (e) {
          if (e.target && e.target.closest && e.target.closest('input')) return;
          self.open(key);
        });
        el.addEventListener('keydown', function (e) {
          if (e.target && e.target.closest && e.target.closest('input')) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            self.open(key);
          }
        });
        if (rangeEl) {
          rangeEl.addEventListener('input', function () { self._onCardInput(key, rangeEl.value, 'slider'); });
          rangeEl.addEventListener('change', function () { self._onCardInput(key, rangeEl.value, 'slider', true); });
        }
        if (numberEl) {
          numberEl.addEventListener('input', function () { self._onCardInput(key, numberEl.value, 'number'); });
          numberEl.addEventListener('change', function () { self._onCardInput(key, numberEl.value, 'number', true); });
          numberEl.addEventListener('blur', function () { self._onCardInput(key, numberEl.value, 'number', true); });
        }
      });
      closeBtn.addEventListener('click', () => this.close());
      modal.addEventListener('click', function (e) { if (e.target === modal) self.close(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && self.isOpen()) self.close();
      });
      shirtBtns.forEach(function (btn) {
        btn.addEventListener('click', function () { self.setShirt(btn.getAttribute('data-shirt')); });
      });
      slider.addEventListener('input', () => this._onModalSlider(false));
      slider.addEventListener('change', () => this._onModalSlider(true));
    }

    _onCardInput(key, value, source, force) {
      if (value === '' || value == null) {
        if (force) this._syncCard(key, source, true);
        return;
      }
      const v = this._setScore(key, parseFloat(value), source, force);
      if (this.isOpen() && this.eventKey === key) {
        this._applyScoreToScene(v);
        this._updateModalLabel();
      }
    }

    _setScore(key, value, source, force) {
      const cfg = EVENT_CONFIG[key];
      if (!cfg) return 0;
      const s = cfg.score;
      let v = Number(value);
      if (!isFinite(v)) v = this.scores[key] != null ? this.scores[key] : s.def;
      v = clamp(v, s.min, s.max);
      v = Math.round((v - s.min) / s.step) * s.step + s.min;
      v = parseFloat(v.toFixed(s.decimals));
      v = clamp(v, s.min, s.max);
      this.scores[key] = v;
      try { safeSetItem(this._storageKey(key), String(v)); } catch (e) { /* 忽略 */ }
      this._syncCard(key, source, force);
      return v;
    }

    _syncCard(key, source, force) {
      const el = album.querySelector('[data-event="' + key + '"]');
      if (!el) return;
      const cfg = EVENT_CONFIG[key];
      const s = cfg.score;
      const v = this.scores[key];
      if (v == null) return;
      const pbEl = el.querySelector('[data-role="pb"]');
      const rangeEl = el.querySelector('[data-role="slider"]');
      const numberEl = el.querySelector('[data-role="input"]');
      if (pbEl) pbEl.textContent = cfg.result(v);
      if (rangeEl) {
        rangeEl.min = s.min;
        rangeEl.max = s.max;
        rangeEl.step = s.step;
        rangeEl.value = v;
        const pct = clamp((v - s.min) / (s.max - s.min), 0, 1) * 100;
        rangeEl.style.setProperty('--fill', pct.toFixed(1) + '%');
        rangeEl.setAttribute('aria-valuetext', cfg.result(v));
      }
      if (numberEl) {
        numberEl.min = s.min;
        numberEl.max = s.max;
        numberEl.step = s.step;
        if (source !== 'number' || force || document.activeElement !== numberEl) {
          numberEl.value = v.toFixed(s.decimals);
        }
        numberEl.setAttribute('aria-valuetext', cfg.result(v));
      }
    }

    isOpen() { return modal.style.display !== 'none'; }

    open(key) {
      const cfg = EVENT_CONFIG[key];
      if (!cfg) return;
      this.eventKey = key;
      this._setScene(key);
      titleEl.textContent = cfg.emoji + ' ' + cfg.name;
      const s = cfg.score;
      slider.min = s.min;
      slider.max = s.max;
      slider.step = s.step;
      slider.value = this.scores[key];
      this._updateModalLabel();
      modal.style.display = 'flex';
      this.sync();
      this.play();
      try { closeBtn.focus({ preventScroll: true }); } catch (e) { closeBtn.focus(); }
    }

    close() {
      if (!this.isOpen()) return;
      this.stop();
      modal.style.display = 'none';
      const key = this.eventKey;
      if (key && this.scores[key] != null) this._setScore(key, this.scores[key], 'close', true);
    }

    _setScene(key) {
      const cfg = EVENT_CONFIG[key];
      if (this.scene) this.scene.exit();
      const score = this.scores[key];
      const sc = new (SCENE_FACTORY[key])(this, cfg);
      sc.setShirt(this.shirt);
      sc.setScore(score);
      sc.enter();
      this.scene = sc;
      this._applyScoreToScene(score);
    }

    _applyScoreToScene(score) {
      const cfg = EVENT_CONFIG[this.eventKey];
      const sc = this.scene;
      if (!cfg || !sc || score == null) return;
      const s = cfg.score;
      const p = clamp((score - s.min) / (s.max - s.min), 0, 1);
      let raw = p * 100;
      let power = p;
      if (this.eventKey === 'highjump') {
        raw = score * 100;
        power = clamp((raw - 50) / 200, 0, 1);
      } else if (this.eventKey === 'hurdles') {
        raw = score;
      }
      sc.setRaw(raw);
      sc.setPower(power);
      sc.setScore(score);
    }

    play() { if (this.scene) this.scene.play(); }

    setShirt(c) {
      if (!c) return;
      this.shirt = c;
      try { safeSetItem('duobang_track_shirt', c); } catch (e) {}
      if (this.scene) this.scene.setShirt(c);
      this._syncShirts();
    }

    _syncShirts() {
      shirtBtns.forEach(function (btn) {
        const on = btn.getAttribute('data-shirt') === this.shirt;
        btn.style.boxShadow = on ? '0 0 0 2px ' + PAL.ink : '0 0 0 1px #D8DEE6';
      }, this);
    }

    _updateModalLabel() {
      const cfg = EVENT_CONFIG[this.eventKey];
      if (!cfg) return;
      const v = this.scores[this.eventKey];
      valueEl.textContent = 'PB ' + cfg.result(v);
      const s = cfg.score;
      const pct = clamp((v - s.min) / (s.max - s.min), 0, 1) * 100;
      slider.style.setProperty('--fill', pct.toFixed(1) + '%');
    }

    _onModalSlider(replay) {
      const key = this.eventKey;
      const cfg = EVENT_CONFIG[key];
      if (!cfg) return;
      const v = this._setScore(key, parseFloat(slider.value), 'modal', true);
      this._updateModalLabel();
      this._applyScoreToScene(v);
      if (replay && this.isOpen()) this.play();
    }

    onResult(cfg, value, record) {
      // PB 由卡片滑块/数字框维护；动画结果只做展示，不回写用户设定的 PB
      this._updateCards();
      const text = this.scene ? this.scene.resultLabel : null;
      valueEl.textContent = '成绩: ' + (text || cfg.result(value));
      return false;
    }

    _updateCards() {
      albumCards.forEach(function (el) {
        const key = el.getAttribute('data-event');
        if (EVENT_CONFIG[key]) this._syncCard(key, 'sync');
      }, this);
    }

    resizeCanvas() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (w < 4 || h < 4) return false;
      this.w = w;
      this.h = h;
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (this.scene) this.scene.resize();
      return true;
    }

    sync() {
      if (!this.resizeCanvas()) { this.stop(); return; }
      if (this.scene) this.scene.draw(this.ctx);
      this.start();
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this._tick);
    }

    stop() {
      this.running = false;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }
    }

    _tick(ts) {
      if (!this.running) return;
      /* 性能：不在学习中心 / 画布不可见时停掉 2D 赛道循环 */
      if (window.DuoBangPerf && !window.DuoBangPerf.allow('track', 'study')) {
        this.running = false;
        this.rafId = 0;
        const self = this;
        window.DuoBangPerf.resume('track', function () { self.start(); });
        return;
      }
      const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
      this.lastTs = ts;
      if (this.scene && this.w > 0) {
        this.scene.update(dt);
        this.scene.draw(this.ctx);
      }
      this.rafId = requestAnimationFrame(this._tick);
    }
  }

  new TrackEngine();
})();
