/* ============================================================
   DuoBang 多帮 · POWER LAB 2D + 3D 电力闯关
   源: index.html 第 25375-27543 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ===== POWER LAB CORE ===== */
(function () {
  'use strict';

  var root = document.getElementById('powerLab');
  if (!root || root.getAttribute('data-pl-ready') === '1') { return; }
  root.setAttribute('data-pl-ready', '1');

  var studyTab = document.getElementById('studyTab');
  var card = document.getElementById('power-lab-card');
  var els = {
    voltage: document.getElementById('plVoltage'),
    current: document.getElementById('plCurrent'),
    goal: document.getElementById('plGoalState'),
    chipL: document.getElementById('plChipL'),
    chipN: document.getElementById('plChipN'),
    gen: document.getElementById('plGen'),
    env: document.getElementById('plEnv'),
    envOut: document.getElementById('plEnvOut'),
    envLabel: document.getElementById('plEnvLabel'),
    readout: document.getElementById('plReadout'),
    test: document.getElementById('plTest'),
    reset: document.getElementById('plReset'),
    overload: document.getElementById('plOverload'),
    toast: document.getElementById('plToast'),
    result: document.getElementById('plResult'),
    resultIcon: document.getElementById('plResultIcon'),
    resultTitle: document.getElementById('plResultTitle'),
    resultDesc: document.getElementById('plResultDesc'),
    resultMath: document.getElementById('plResultMath'),
    resultOk: document.getElementById('plResultOk'),
    resultReset: document.getElementById('plResultReset'),
    note2d: document.getElementById('pl2dNote'),
    genBadge: document.getElementById('pl3dGen'),
    lab3d: document.getElementById('lab-3d'),
    lab2d: document.getElementById('lab-2d'),
    loading: document.getElementById('pl3dLoading'),
    hint3d: document.getElementById('pl3dHint')
  };

  var BULB_R = 24;
  var MAX_V = 12;
  var TARGET_V = 12;
  var TARGET_I = 0.5;
  var MAINS_V = 220;
  var WIN_DV = 0.5;
  var WIN_DI = 0.05;

  var GENERATORS = {
    solar: { name: '太阳能', icon: '☀️', envName: '光照强度' },
    wind: { name: '风力', icon: '🌬️', envName: '风速' },
    hydro: { name: '水力', icon: '💧', envName: '水流速度' }
  };

  var circuitState = {
    connectedL: false,
    connectedN: false,
    voltage: 0,
    current: 0,
    targetVoltage: TARGET_V,
    targetCurrent: TARGET_I,
    generatorType: 'solar'
  };

  var ui = {
    envPct: 0,
    mains: false,
    bulbBurnt: false,
    win: false,
    lastResult: null,
    toastTimer: 0
  };

  // Bridge to the 3D module (assigned by the 3D section below)
  var fx = {
    ready: false,
    ensure: null,
    build: null,
    wire: null,
    state: null,
    confetti: null,
    sparks: null,
    clearFx: null,
    resetWiring: null,
    resize: null,
    render: null
  };

  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
  function fmtV(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function fmtA(i) { return i.toFixed(2); }
  function generatorMeta() { return GENERATORS[circuitState.generatorType] || GENERATORS.solar; }
  function envName() { return generatorMeta().envName; }
  function isClosed() { return !!(circuitState.connectedL && circuitState.connectedN); }
  function isWin() {
    return isClosed() && !ui.bulbBurnt &&
      Math.abs(circuitState.voltage - TARGET_V) < WIN_DV &&
      Math.abs(circuitState.current - TARGET_I) < WIN_DI;
  }
  function sourceVoltage() {
    if (ui.mains) { return MAINS_V; }
    return Math.round((ui.envPct / 100) * MAX_V * 1000) / 1000;
  }

  /* ---------- toasts & result dialog ---------- */
  function showToast(message, kind) {
    if (!els.toast) { return; }
    clearTimeout(ui.toastTimer);
    els.toast.textContent = message;
    els.toast.setAttribute('data-kind', kind || 'info');
    els.toast.classList.add('is-show');
    ui.toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-show');
    }, 2800);
  }

  function onResultKeydown(e) {
    if (e.key === 'Escape') { closeResult(); }
  }

  function openResult(kind, icon, title, desc, math) {
    if (!els.result) { return; }
    els.result.setAttribute('data-kind', kind || 'info');
    els.resultIcon.textContent = icon || '💡';
    els.resultTitle.textContent = title || '';
    els.resultDesc.textContent = desc || '';
    els.resultMath.textContent = math || '';
    els.resultMath.hidden = !math;
    els.result.hidden = false;
    ui.lastResult = { kind: kind, title: title };
    document.addEventListener('keydown', onResultKeydown);
    setTimeout(function () {
      try { els.resultOk.focus({ preventScroll: true }); } catch (err) { /* noop */ }
    }, 40);
  }

  function closeResult() {
    if (!els.result) { return; }
    els.result.hidden = true;
    document.removeEventListener('keydown', onResultKeydown);
  }

  /* ---------- HUD ---------- */
  function goalInfo() {
    if (ui.bulbBurnt) { return { state: 'over', label: '💀 灯泡烧毁' }; }
    if (!isClosed()) {
      if (circuitState.connectedL || circuitState.connectedN) {
        return { state: 'idle', label: '⚠️ 仅接入 ' + (circuitState.connectedL ? 'L' : 'N') + ' 线' };
      }
      return { state: 'idle', label: '等待接线' };
    }
    if (isWin()) { return { state: 'win', label: '🏆 达标 · 可通电测试' }; }
    if (circuitState.voltage < 0.05) { return { state: 'closed', label: '⚡ 电路闭合 · 无电压' }; }
    return { state: 'closed', label: '⚡ 电路闭合 · 待测试' };
  }

  function updateChips() {
    if (els.chipL) {
      els.chipL.setAttribute('data-on', circuitState.connectedL ? '1' : '0');
      els.chipL.title = circuitState.connectedL ? '火线 L：已接通' : '火线 L：未接通';
    }
    if (els.chipN) {
      els.chipN.setAttribute('data-on', circuitState.connectedN ? '1' : '0');
      els.chipN.title = circuitState.connectedN ? '零线 N：已接通' : '零线 N：未接通';
    }
  }

  function updateHud() {
    if (!els.voltage) { return; }
    els.voltage.textContent = fmtV(circuitState.voltage);
    els.current.textContent = fmtA(circuitState.current);
    var g = goalInfo();
    els.goal.setAttribute('data-state', g.state);
    els.goal.textContent = g.label;
    els.readout.textContent = 'R = 24Ω · I = ' + fmtA(circuitState.current) + 'A';
    updateChips();

    var meta = generatorMeta();
    if (ui.mains) {
      els.genBadge.textContent = '⚡ 220V 市电 · 过载危险';
    } else {
      els.genBadge.textContent = meta.icon + ' ' + meta.name + '发电机 · ' + fmtV(circuitState.voltage) + 'V';
    }

    if (els.note2d) {
      if (ui.bulbBurnt) {
        els.note2d.textContent = '💥 灯泡烧毁';
        els.note2d.setAttribute('data-state', 'over');
      } else if (!isClosed()) {
        els.note2d.textContent = '⚠️ 电路断开';
        els.note2d.setAttribute('data-state', 'open');
      } else if (isWin()) {
        els.note2d.textContent = '🏆 达标 · I = ' + fmtA(circuitState.current) + 'A';
        els.note2d.setAttribute('data-state', 'win');
      } else {
        els.note2d.textContent = '⚡ 闭合 · I = ' + fmtA(circuitState.current) + 'A';
        els.note2d.setAttribute('data-state', 'closed');
      }
    }

    if (els.lab3d) {
      els.lab3d.classList.toggle('is-win', !ui.bulbBurnt && isWin());
      els.lab3d.classList.toggle('is-over', ui.bulbBurnt);
    }
  }

  function paintSlider() {
    if (!els.env) { return; }
    els.env.style.setProperty('--pl-fill', ui.envPct + '%');
    els.env.value = String(ui.envPct);
    els.env.disabled = !!ui.mains;
    els.envOut.textContent = ui.mains ? '220V · 市电' : (ui.envPct + '%');
    els.envLabel.textContent = envName();
  }

  function recompute() {
    circuitState.voltage = sourceVoltage();
    circuitState.current = (isClosed() && !ui.bulbBurnt) ? (circuitState.voltage / BULB_R) : 0;
    circuitState.targetVoltage = TARGET_V;
    circuitState.targetCurrent = TARGET_I;
    updateHud();
    if (typeof fx.state === 'function') { fx.state(); }
  }

  /* ---------- state setters ---------- */
  function setEnv(pct, opts) {
    opts = opts || {};
    if (ui.mains) {
      if (!opts.silent) { showToast('⚠️ 当前为 220V 市电模式，请先重置实验', 'warn'); }
      return;
    }
    ui.envPct = clamp(Math.round(Number(pct) || 0), 0, 100);
    paintSlider();
    ui.win = false;
    recompute();
  }

  function setGenerator(type) {
    if (!GENERATORS[type]) { type = 'solar'; }
    circuitState.generatorType = type;
    if (els.gen && els.gen.value !== type) { els.gen.value = type; }
    paintSlider();
    updateHud();
    if (typeof fx.build === 'function') { fx.build(type); }
    if (typeof fx.state === 'function') { fx.state(); }
    showToast(generatorMeta().icon + ' 已切换为' + generatorMeta().name + '发电机', 'info');
  }

  function setConnected(flag, on, opts) {
    opts = opts || {};
    flag = (flag === 'N') ? 'N' : 'L';
    on = !!on;
    var key = (flag === 'N') ? 'connectedN' : 'connectedL';
    if (circuitState[key] === on) { return; }
    circuitState[key] = on;
    if (typeof fx.wire === 'function') { fx.wire(flag, on); }
    if (!on) { ui.win = false; }
    recompute();
  }

  /* ---------- experiment actions ---------- */
  function runTest() {
    recompute();
    if (!isClosed()) {
      showToast('⚠️ 电路未闭合：请先接好 L / N 两根线', 'warn');
      openResult('warn', '🔌', '⚠️ 电路未闭合',
        '电流没有回路。请先把 3D 视图中的 L 火线与 N 零线都接到插头接线柱上，再点击通电测试。',
        'L：' + (circuitState.connectedL ? '已接通' : '未接通') + '\nN：' + (circuitState.connectedN ? '已接通' : '未接通'));
      return;
    }
    if (ui.bulbBurnt) {
      openResult('over', '💀', '💥 灯泡已烧毁',
        '灯丝已经熔断，电路无法导通。请点击“重置实验”更换灯泡后再挑战。',
        'I = 220V ÷ 24Ω ≈ 9.17A\n额定电流 0.50A → 灯丝熔断');
      return;
    }
    var v = circuitState.voltage;
    var i = v / BULB_R;
    if (v > TARGET_V * 1.2) {
      burnOut(v);
      return;
    }
    if (Math.abs(v - TARGET_V) < WIN_DV && Math.abs(i - TARGET_I) < WIN_DI) {
      succeed(v, i);
      return;
    }
    if (v < TARGET_V - WIN_DV) {
      openResult('warn', '⚠️', '⚠️ 电压不足',
        '当前电源只有 ' + fmtV(v) + 'V，灯泡两端电流仅 ' + fmtA(i) + 'A，灯丝亮度不足。把' + envName() + '调到 96%–100% 再试。',
        'I = V / R = ' + fmtV(v) + 'V ÷ 24Ω ≈ ' + fmtA(i) + 'A\n目标：12.0V / 0.50A');
      showToast('⚠️ 电压不足：' + fmtV(v) + 'V，需要约 12V', 'warn');
      return;
    }
    openResult('warn', '⚡', '⚡ 还差一点',
      '电压 ' + fmtV(v) + 'V、电流 ' + fmtA(i) + 'A，还没进入目标区间。微调' + envName() + '，让电压落在 11.5V–12.5V。',
      'I = ' + fmtV(v) + 'V ÷ 24Ω ≈ ' + fmtA(i) + 'A\n目标区间：11.5V–12.5V ｜ 0.45A–0.55A');
  }

  function succeed(v, i) {
    ui.win = true;
    recompute();
    if (typeof fx.confetti === 'function') { fx.confetti(); }
    openResult('win', '🏆', '🏆 闯关成功！你成功点亮了12V 0.5A灯泡！',
      '干路电流 0.50A，灯泡两端电压 12V，灯泡正好工作在额定状态，亮度拉满！',
      'V = I × R\n12.0V = 0.50A × 24Ω\nP = V × I = 6.0W');
    showToast('🏆 闯关成功！12V / 0.5A 灯泡已点亮', 'ok');
  }

  function burnOut(v) {
    ui.bulbBurnt = true;
    ui.mains = true;
    ui.win = false;
    paintSlider();
    recompute();
    if (typeof fx.sparks === 'function') { fx.sparks(); }
    if (root) {
      root.classList.remove('is-shake');
      void root.offsetWidth;
      root.classList.add('is-shake');
      setTimeout(function () { root.classList.remove('is-shake'); }, 600);
    }
    openResult('over', '💥', '💥 过载！灯泡烧毁',
      '220V 市电直接加在 24Ω 灯泡两端，电流高达 9.17A，是额定电流的 18 倍，灯丝瞬间熔断！',
      'I = V / R = 220V ÷ 24Ω ≈ 9.17A\nP = 220V × 9.17A ≈ 2017W\n额定 0.50A / 6W → 严重过载');
    showToast('💥 过载！220V 直接接入，灯泡烧毁', 'error');
  }

  function runOverload() {
    recompute();
    if (!isClosed()) {
      showToast('⚠️ 请先用 L / N 接好电路，再演示 220V 过载', 'warn');
      return;
    }
    if (ui.bulbBurnt) {
      showToast('💀 灯泡已经烧毁，请先点击“重置实验”', 'warn');
      return;
    }
    burnOut(MAINS_V);
  }

  function resetAll() {
    ui.mains = false;
    ui.bulbBurnt = false;
    ui.win = false;
    ui.envPct = 0;
    circuitState.connectedL = false;
    circuitState.connectedN = false;
    if (typeof fx.resetWiring === 'function') { fx.resetWiring(); }
    if (typeof fx.clearFx === 'function') { fx.clearFx(); }
    paintSlider();
    recompute();
    closeResult();
    showToast('🔄 实验已重置：电路断开，灯泡已更换', 'ok');
  }

  /* ---------- events ---------- */
  if (els.env) {
    els.env.addEventListener('input', function () {
      if (ui.mains) { return; }
      setEnv(this.value);
    });
  }
  if (els.gen) {
    els.gen.addEventListener('change', function () { setGenerator(this.value); });
  }
  if (els.test) { els.test.addEventListener('click', runTest); }
  if (els.reset) { els.reset.addEventListener('click', resetAll); }
  if (els.overload) { els.overload.addEventListener('click', runOverload); }
  if (els.resultOk) { els.resultOk.addEventListener('click', closeResult); }
  if (els.resultReset) {
    els.resultReset.addEventListener('click', function () {
      closeResult();
      resetAll();
    });
  }
  if (els.result) {
    els.result.addEventListener('click', function (e) {
      if (e.target === els.result) { closeResult(); }
    });
  }

  paintSlider();
  recompute();

/* ===== POWER LAB 2D SCHEMATIC ===== */
  var cv = document.getElementById('plCanvas');
  var ctx = cv ? cv.getContext('2d') : null;
  var d2 = { w: 0, h: 0, dpr: 1, last: 0, flow: 0, switchT: 0, sized: false };

  var FONT = '"Segoe UI", "Microsoft YaHei", system-ui, -apple-system, sans-serif';
  var MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

  function resize2D() {
    if (!ctx || !els.lab2d) { return; }
    var w = els.lab2d.clientWidth;
    var h = els.lab2d.clientHeight;
    if (!w || !h) { return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (d2.sized && Math.abs(w - d2.w) < 0.5 && Math.abs(h - d2.h) < 0.5 && dpr === d2.dpr) { return; }
    d2.w = w; d2.h = h; d2.dpr = dpr; d2.sized = true;
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    cv.style.width = '100%';
    cv.style.height = '100%';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function rrPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw2D(ts) {
    if (!ctx || !d2.sized) { return; }
    if (!d2.last) { d2.last = ts; }
    var dt = Math.min(0.05, Math.max(0, (ts - d2.last) / 1000));
    d2.last = ts;

    var W = d2.w, H = d2.h;
    ctx.clearRect(0, 0, W, H);

    var padX = clamp(W * 0.14, 38, 66);
    var xL = padX;
    var xR = W - padX;
    var yTop = clamp(H * 0.2, 62, 88);
    var yBot = H - clamp(H * 0.16, 54, 76);
    var yMid = (yTop + yBot) / 2;
    var srcR = clamp(Math.min(W, H) * 0.075, 22, 32);
    var bulbR = clamp(srcR * 0.92, 20, 30);
    var xs = (xL + xR) / 2;
    var closed = isClosed();
    var live = closed && !ui.bulbBurnt && circuitState.current > 0.001;
    var win = isWin();
    var burnt = ui.bulbBurnt;

    var lit = 0;
    if (closed && !burnt) {
      lit = clamp(1 - Math.abs(circuitState.current - TARGET_I) / TARGET_I, 0, 1);
    }

    var tone = closed && !burnt ? { l: '#f5b35c', n: '#6bb6ff' } : { l: '#7c6a55', n: '#54657a' };

    /* --- under-glow: bulb --- */
    if (lit > 0.01 || win) {
      var g = ctx.createRadialGradient(xR, yMid, bulbR * 0.2, xR, yMid, bulbR * 3.6);
      g.addColorStop(0, 'rgba(255,236,150,' + (0.42 * lit + 0.08) + ')');
      g.addColorStop(0.45, 'rgba(251,191,36,' + (0.16 * lit) + ')');
      g.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(xR, yMid, bulbR * 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    /* --- under-glow: source --- */
    if (closed && !burnt) {
      var sg = ctx.createRadialGradient(xL, yMid, srcR * 0.3, xL, yMid, srcR * 2.6);
      sg.addColorStop(0, 'rgba(56,189,248,.20)');
      sg.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(xL, yMid, srcR * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    /* --- wires --- */
    function wire(x1, y1, x2, y2, color, glow) {
      if (glow) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34,211,238,.16)';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    var glow = live;
    wire(xL, yTop, xs - 20, yTop, tone.l, glow);
    wire(xs + 20, yTop, xR, yTop, tone.n, glow);
    wire(xR, yTop, xR, yMid - bulbR, tone.n, glow);
    wire(xR, yMid + bulbR, xR, yBot, tone.n, glow);
    wire(xL, yBot, xR, yBot, tone.n, glow);

    var lEnd = circuitState.connectedL ? yMid - srcR : yMid - srcR - 15;
    var nEnd = circuitState.connectedN ? yMid + srcR : yMid + srcR + 15;
    wire(xL, yTop, xL, lEnd, tone.l, glow);
    wire(xL, yBot, xL, nEnd, tone.n, glow);

    /* --- unconnected gaps --- */
    if (!circuitState.connectedL) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(245,181,92,.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(xL, yMid - srcR - 14); ctx.lineTo(xL, yMid - srcR);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#f5b35c';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(xL, yMid - srcR - 15, 3, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(xL, yMid - srcR, 3, 0, Math.PI * 2); ctx.stroke();
    }
    if (!circuitState.connectedN) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(107,182,255,.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(xL, yMid + srcR + 14); ctx.lineTo(xL, yMid + srcR);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#6bb6ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(xL, yMid + srcR + 15, 3, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(xL, yMid + srcR, 3, 0, Math.PI * 2); ctx.stroke();
    }

    /* --- current flow dots --- */
    if (live && circuitState.current > 0.02) {
      var path = [
        [xL, yMid - srcR], [xL, yTop], [xs - 20, yTop],
        [xs + 20, yTop], [xR, yTop], [xR, yMid - bulbR],
        [xR, yMid + bulbR], [xR, yBot], [xL, yBot], [xL, yMid + srcR]
      ];
      var total = 0, segs = [];
      for (var i = 1; i < path.length; i++) {
        var dx = path[i][0] - path[i - 1][0];
        var dy = path[i][1] - path[i - 1][1];
        var len = Math.sqrt(dx * dx + dy * dy);
        segs.push({ x1: path[i - 1][0], y1: path[i - 1][1], x2: path[i][0], y2: path[i][1], len: len, start: total });
        total += len;
      }
      d2.flow += dt * (26 + 95 * clamp(circuitState.current / TARGET_I, 0, 1));
      d2.flow = d2.flow % Math.max(total, 1);
      var spacing = 30;
      for (var d = 0; d < total; d += spacing) {
        var p = (d + d2.flow) % total;
        var seg = null;
        for (var s = 0; s < segs.length; s++) {
          if (p >= segs[s].start && p <= segs[s].start + segs[s].len) { seg = segs[s]; break; }
        }
        if (!seg) { continue; }
        var t = (p - seg.start) / (seg.len || 1);
        var px = seg.x1 + (seg.x2 - seg.x1) * t;
        var py = seg.y1 + (seg.y2 - seg.y1) * t;
        ctx.save();
        ctx.shadowColor = '#67e8f9';
        ctx.shadowBlur = 7;
        ctx.fillStyle = 'rgba(165,243,252,.95)';
        ctx.beginPath();
        ctx.arc(px, py, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    /* --- switch (auto, linked to L/N wiring) --- */
    d2.switchT += ((closed ? 1 : 0) - d2.switchT) * Math.min(1, dt * 10);
    var contactY = yTop;
    var leverAngle = (1 - d2.switchT) * -0.62;
    ctx.save();
    ctx.strokeStyle = live ? '#e2f5ff' : '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xs - 20, contactY);
    ctx.lineTo(xs - 20 + Math.cos(leverAngle) * 40, contactY + Math.sin(leverAngle) * 40);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#0b1524';
    ctx.strokeStyle = live ? '#67e8f9' : '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(xs - 20, contactY, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(xs + 20, contactY, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = live ? '#a5f3fc' : '#94a3b8';
    ctx.beginPath(); ctx.arc(xs - 20 + Math.cos(leverAngle) * 40, contactY + Math.sin(leverAngle) * 40, 3, 0, Math.PI * 2); ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '600 9.5px ' + FONT;
    ctx.fillStyle = '#7f9ab5';
    ctx.fillText('总开关', xs, contactY - 11);
    ctx.font = '10px ' + FONT;
    ctx.fillStyle = closed ? 'rgba(103,232,249,.95)' : '#f0a04b';
    ctx.fillText(closed ? '● 闭合' : '○ 断开', xs, contactY + 18);

    /* --- source --- */
    var srcG = ctx.createRadialGradient(xL - srcR * 0.25, yMid - srcR * 0.3, 2, xL, yMid, srcR);
    srcG.addColorStop(0, '#0f2f4a');
    srcG.addColorStop(0.7, '#0a1b2e');
    srcG.addColorStop(1, '#07111d');
    ctx.fillStyle = srcG;
    ctx.strokeStyle = closed ? 'rgba(56,189,248,.85)' : 'rgba(100,140,180,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(xL, yMid, srcR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '22px ' + FONT;
    ctx.fillText(generatorMeta().icon, xL, yMid - 2);
    ctx.textBaseline = 'alphabetic';

    ctx.font = '700 11px ' + MONO;
    ctx.fillStyle = closed && !burnt ? '#a5f3fc' : '#8ba3bd';
    ctx.textAlign = 'center';
    ctx.fillText(fmtV(circuitState.voltage) + 'V', xL, yMid - srcR - 13);

    var srcLabel = generatorMeta().name + '电源';
    ctx.font = '600 9.5px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var srcLabelW = ctx.measureText(srcLabel).width + 14;
    rrPath(xL - srcLabelW / 2, yMid + srcR + 5, srcLabelW, 16, 5);
    ctx.fillStyle = 'rgba(7,12,20,.92)';
    ctx.fill();
    ctx.fillStyle = '#7f9ab5';
    ctx.fillText(srcLabel, xL, yMid + srcR + 13.5);
    ctx.textBaseline = 'alphabetic';

    /* --- bulb --- */
    ctx.save();
    var glass = ctx.createRadialGradient(xR - bulbR * 0.3, yMid - bulbR * 0.35, 2, xR, yMid, bulbR);
    if (burnt) {
      glass.addColorStop(0, 'rgba(74,74,74,.9)');
      glass.addColorStop(0.75, 'rgba(30,30,30,.95)');
      glass.addColorStop(1, 'rgba(12,12,12,.98)');
    } else {
      glass.addColorStop(0, 'rgba(255,251,224,' + (0.28 + 0.68 * lit) + ')');
      glass.addColorStop(0.55, 'rgba(253,224,71,' + (0.15 + 0.55 * lit) + ')');
      glass.addColorStop(1, 'rgba(180,120,20,' + (0.18 + 0.25 * lit) + ')');
    }
    ctx.fillStyle = glass;
    ctx.strokeStyle = burnt ? 'rgba(120,120,120,.7)' : 'rgba(253,224,71,' + (0.45 + 0.5 * lit) + ')';
    ctx.lineWidth = 2;
    ctx.shadowColor = burnt ? 'transparent' : 'rgba(251,191,36,' + (0.75 * lit) + ')';
    ctx.shadowBlur = burnt ? 0 : 24 * lit;
    ctx.beginPath();
    ctx.arc(xR, yMid, bulbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // screw base (below bulb)
    var baseW = bulbR * 0.66;
    var baseY = yMid + bulbR;
    ctx.fillStyle = burnt ? '#3f3f46' : '#8f9bab';
    rrPath(xR - baseW / 2, baseY - 1, baseW, 16, 3);
    ctx.fill();
    ctx.strokeStyle = burnt ? '#27272a' : '#b6c2cf';
    ctx.lineWidth = 1;
    for (var thread = 0; thread < 3; thread++) {
      ctx.beginPath();
      ctx.moveTo(xR - baseW / 2 + 2, baseY + 3 + thread * 4.5);
      ctx.lineTo(xR + baseW / 2 - 2, baseY + 3 + thread * 4.5);
      ctx.stroke();
    }

    // filament
    if (!burnt) {
      ctx.save();
      ctx.strokeStyle = lit > 0.02 ? 'rgba(255,248,200,' + (0.35 + 0.65 * lit) + ')' : 'rgba(148,163,184,.6)';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = 'rgba(253,224,71,' + (0.9 * lit) + ')';
      ctx.shadowBlur = 10 * lit;
      ctx.beginPath();
      ctx.moveTo(xR - bulbR * 0.34, yMid - bulbR * 0.34);
      ctx.lineTo(xR - bulbR * 0.18, yMid + bulbR * 0.18);
      ctx.lineTo(xR, yMid - bulbR * 0.22);
      ctx.lineTo(xR + bulbR * 0.18, yMid + bulbR * 0.18);
      ctx.lineTo(xR + bulbR * 0.34, yMid - bulbR * 0.34);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = 'rgba(113,113,122,.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(xR - bulbR * 0.34, yMid - bulbR * 0.3);
      ctx.lineTo(xR - bulbR * 0.06, yMid + bulbR * 0.02);
      ctx.moveTo(xR + bulbR * 0.34, yMid - bulbR * 0.3);
      ctx.lineTo(xR + bulbR * 0.06, yMid + bulbR * 0.02);
      ctx.stroke();
      ctx.restore();
      // smoke
      for (var sm = 0; sm < 3; sm++) {
        var rise = ((ts * 0.02 + sm * 22) % 46);
        ctx.fillStyle = 'rgba(148,163,184,' + (0.16 * (1 - rise / 46)) + ')';
        ctx.beginPath();
        ctx.arc(xR + Math.sin(ts * 0.002 + sm) * 8, yMid - bulbR - 8 - rise, 4 + rise * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // terminals + junction dots
    ctx.fillStyle = '#0b1524';
    ctx.strokeStyle = burnt ? '#71717a' : 'rgba(226,232,240,.85)';
    ctx.lineWidth = 1.5;
    [yMid - bulbR, yMid + bulbR].forEach(function (yy) {
      ctx.beginPath(); ctx.arc(xR, yy, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    if (closed && !burnt) {
      ctx.fillStyle = '#a5f3fc';
      ctx.beginPath(); ctx.arc(xR, yMid - bulbR, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(xR, yMid + bulbR, 1.6, 0, Math.PI * 2); ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '600 9.5px ' + FONT;
    ctx.fillStyle = burnt ? '#f87171' : '#94a3b8';
    ctx.fillText(burnt ? '灯泡烧毁' : '灯泡 · 24Ω', xR, yMid + bulbR + 34);
    ctx.font = '10px ' + MONO;
    ctx.fillStyle = burnt ? 'rgba(248,113,113,.75)' : (win ? '#fde68a' : 'rgba(148,163,184,.85)');
    ctx.fillText(burnt ? '● 熔断' : (closed ? fmtV(circuitState.voltage) + 'V / ' + fmtA(circuitState.current) + 'A' : '—'), xR, yMid + bulbR + 49);

    /* --- center formula panel --- */
    var panelW = clamp((xR - xL) * 0.46, 128, 170);
    var panelH = 78;
    var pxL = xs - panelW / 2;
    var pyT = yMid - panelH / 2;
    ctx.save();
    rrPath(pxL, pyT, panelW, panelH, 10);
    ctx.fillStyle = 'rgba(5,15,27,.66)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 8px ' + FONT;
    ctx.fillStyle = 'rgba(125,211,252,.65)';
    ctx.fillText('O H M \u2019 S   L A W', xs, pyT + 17);
    ctx.font = '800 17px ' + MONO;
    ctx.fillStyle = closed && !burnt ? '#e0f7ff' : '#cbd5e1';
    ctx.fillText('V = I × R', xs, pyT + 41);
    ctx.font = '10.5px ' + MONO;
    if (closed && !burnt) {
      ctx.fillStyle = win ? '#fde68a' : '#9fd8ee';
      ctx.fillText(fmtV(circuitState.voltage) + 'V ÷ 24Ω = ' + fmtA(circuitState.current) + 'A', xs, pyT + 60);
      ctx.font = '700 8.5px ' + FONT;
      ctx.fillStyle = win ? '#fbbf24' : '#7f9ab5';
      ctx.fillText(win ? '🏆 12V · 0.5A 达标' : '🎯 目标 12V · 0.5A', xs, pyT + 72);
    } else if (burnt) {
      ctx.fillStyle = '#f87171';
      ctx.fillText('220V ÷ 24Ω = 9.17A', xs, pyT + 60);
      ctx.font = '700 8.5px ' + FONT;
      ctx.fillStyle = 'rgba(248,113,113,.8)';
      ctx.fillText('超过额定电流 18 倍', xs, pyT + 72);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('等待接线闭合', xs, pyT + 60);
      ctx.font = '700 8.5px ' + FONT;
      ctx.fillStyle = '#7f9ab5';
      ctx.fillText('L + N → 通电', xs, pyT + 72);
    }

    /* --- L / N corner tags --- */
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 8px ' + MONO;
    ctx.fillStyle = 'rgba(245,181,92,.95)';
    ctx.fillText('L', xL + 9, yTop - 12);
    ctx.font = '600 8.5px ' + FONT;
    ctx.fillStyle = 'rgba(245,181,92,.7)';
    ctx.fillText('火线', xL + 19, yTop - 12);

    ctx.font = '700 8px ' + MONO;
    ctx.fillStyle = 'rgba(107,182,255,.95)';
    ctx.fillText('N', xL + 9, yBot + 15);
    ctx.font = '600 8.5px ' + FONT;
    ctx.fillStyle = 'rgba(107,182,255,.7)';
    ctx.fillText('零线', xL + 19, yBot + 15);

    /* --- success sparkles --- */
    if (win) {
      var tick = ts * 0.0016;
      for (var k = 0; k < 12; k++) {
        var ang = tick + k * (Math.PI * 2 / 12);
        var rad = bulbR + 12 + Math.sin(tick * 3 + k) * 3;
        var sx = xR + Math.cos(ang) * rad;
        var sy = yMid + Math.sin(ang) * rad;
        var tw = 0.55 + 0.45 * Math.abs(Math.sin(tick * 4 + k));
        ctx.fillStyle = 'rgba(253,230,138,' + (0.85 * tw) + ')';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 3.4);
        ctx.lineTo(sx + 1.1, sy - 1.1);
        ctx.lineTo(sx + 3.4, sy);
        ctx.lineTo(sx + 1.1, sy + 1.1);
        ctx.lineTo(sx, sy + 3.4);
        ctx.lineTo(sx - 1.1, sy + 1.1);
        ctx.lineTo(sx - 3.4, sy);
        ctx.lineTo(sx - 1.1, sy - 1.1);
        ctx.closePath();
        ctx.fill();
      }
    }

    /* --- footer legend --- */
    ctx.textAlign = 'center';
    ctx.font = '9px ' + FONT;
    ctx.fillStyle = 'rgba(100,127,153,.85)';
    ctx.fillText('拖动 3D 线头接入 L / N · 2D 图纸实时联动', W / 2, H - 10);
  }

/* ===== POWER LAB 3D (scene) ===== */
  var T = null;
  var threeReady = false;
  var g3 = null;
  var genGroup = null;
  var genAnim = { type: null };
  var plugGroup = null;
  var dockGroup = null;
  var posts = { L: null, N: null };
  var wireObjs = { L: null, N: null };
  var wireAnchors = { L: null, N: null };
  var pickTargets = [];
  var plugLEDMat = null;
  var plugLEDLight = null;
  var postHoverFlag = null;
  var g3Last = 0;
  var orbit = { theta: 0.55, phi: 1.16, radius: 12.2, tx: 0, ty: 1.12, tz: 0.18 };
  var dragState = { mode: null, flag: null, pointerId: null, lastX: 0, lastY: 0, moved: 0, lastPick: 0 };
  var fxState = { confetti: null, sparks: null, flash: null, shake: 0 };
  var dotTexture = null;

  function disposeTree(obj) {
    var geos = [], mats = [];
    obj.traverse(function (o) {
      if (o.geometry && geos.indexOf(o.geometry) < 0) { geos.push(o.geometry); }
      if (o.material) {
        var list = Array.isArray(o.material) ? o.material : [o.material];
        list.forEach(function (m) {
          if (mats.indexOf(m) < 0) { mats.push(m); }
          if (m.map && mats.indexOf(m.map) < 0) { mats.push(m.map); }
        });
      }
    });
    geos.forEach(function (g) { g.dispose(); });
    mats.forEach(function (m) { if (m && m.dispose) { m.dispose(); } });
    if (obj.parent) { obj.parent.remove(obj); }
    while (obj.children.length) { obj.remove(obj.children[0]); }
  }

  function stdMat(color, metalness, roughness, extra) {
    var m = new T.MeshStandardMaterial({
      color: color,
      metalness: (metalness === undefined ? 0.3 : metalness),
      roughness: (roughness === undefined ? 0.6 : roughness)
    });
    if (extra) {
      Object.keys(extra).forEach(function (k) { m[k] = extra[k]; });
    }
    return m;
  }

  function addMesh(parent, geo, material, x, y, z) {
    var m = new T.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function makeCanvasTexture(w, h, painter) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    painter(c.getContext('2d'));
    var tex = new T.CanvasTexture(c);
    tex.minFilter = T.LinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function makeGlowTexture() {
    return makeCanvasTexture(128, 128, function (x) {
      var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.28, 'rgba(255,255,255,.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
    });
  }

  function makeLetterSprite(letter, color) {
    var tex = makeCanvasTexture(128, 128, function (x) {
      x.clearRect(0, 0, 128, 128);
      x.beginPath();
      x.arc(64, 64, 50, 0, Math.PI * 2);
      x.fillStyle = 'rgba(5,14,24,.9)';
      x.fill();
      x.lineWidth = 7;
      x.strokeStyle = color;
      x.stroke();
      x.font = '800 62px ' + FONT;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = color;
      x.fillText(letter, 64, 68);
    });
    var mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
    var sprite = new T.Sprite(mat);
    sprite.scale.set(0.56, 0.56, 0.56);
    return sprite;
  }

  function makeSolarTexture() {
    return makeCanvasTexture(512, 320, function (x) {
      var g = x.createLinearGradient(0, 0, 512, 320);
      g.addColorStop(0, '#0a2450');
      g.addColorStop(0.5, '#123f7d');
      g.addColorStop(1, '#071a38');
      x.fillStyle = g;
      x.fillRect(0, 0, 512, 320);
      var cols = 8, rows = 5;
      var pad = 6;
      var cw = (512 - pad * (cols + 1)) / cols;
      var chh = (320 - pad * (rows + 1)) / rows;
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var px = pad + c * (cw + pad);
          var py = pad + r * (chh + pad);
          x.fillStyle = ((r + c) % 2 === 0) ? 'rgba(37,99,235,.34)' : 'rgba(30,64,175,.26)';
          x.fillRect(px, py, cw, chh);
          x.strokeStyle = 'rgba(125,211,252,.18)';
          x.lineWidth = 1;
          x.strokeRect(px + 0.5, py + 0.5, cw - 1, chh - 1);
          x.fillStyle = 'rgba(191,219,254,.05)';
          x.fillRect(px, py, cw, chh * 0.34);
        }
      }
      x.save();
      x.globalAlpha = 0.16;
      x.fillStyle = '#dbeafe';
      x.beginPath();
      x.moveTo(0, 230);
      x.lineTo(320, 0);
      x.lineTo(512, 0);
      x.lineTo(120, 320);
      x.lineTo(0, 320);
      x.closePath();
      x.fill();
      x.restore();
    });
  }

  function buildEnvironment() {
    var scene = g3.scene;
    scene.add(new T.HemisphereLight(0xd6ecff, 0x08131f, 0.9));

    var key = new T.DirectionalLight(0xffffff, 1.05);
    key.position.set(5, 8.5, 6.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 26;
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 8;
    key.shadow.camera.bottom = -3;
    key.shadow.bias = -0.0006;
    scene.add(key);

    var rim = new T.DirectionalLight(0x38bdf8, 0.65);
    rim.position.set(-6, 4.5, -5);
    scene.add(rim);

    var warm = new T.PointLight(0xfbbf24, 0.4, 22);
    warm.position.set(4.2, 2.4, 3.6);
    scene.add(warm);

    var platform = addMesh(scene, new T.CylinderGeometry(4.25, 4.45, 0.18, 80), stdMat(0x0b1828, 0.55, 0.6), 0, -0.09, 0);
    platform.castShadow = false;
    platform.receiveShadow = true;

    var ring = new T.Mesh(new T.RingGeometry(4.03, 4.13, 90), new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.014;
    scene.add(ring);

    var ring2 = new T.Mesh(new T.RingGeometry(2.5, 2.53, 72), new T.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.14, side: T.DoubleSide }));
    ring2.rotation.x = -Math.PI / 2;
    ring2.position.y = 0.016;
    scene.add(ring2);

    var grid = new T.GridHelper(8, 16, 0x1d4ed8, 0x0e7490);
    grid.position.y = 0.012;
    grid.material.transparent = true;
    grid.material.opacity = 0.18;
    scene.add(grid);

    // star dust
    var starGeo = new T.BufferGeometry();
    var starCount = 240;
    var starPos = new Float32Array(starCount * 3);
    for (var i = 0; i < starCount; i++) {
      var r = 5.5 + Math.random() * 9;
      var a = Math.random() * Math.PI * 2;
      var e = Math.random() * Math.PI - Math.PI / 2;
      starPos[i * 3] = Math.cos(e) * Math.cos(a) * r;
      starPos[i * 3 + 1] = 0.4 + Math.abs(Math.sin(e)) * 6.5;
      starPos[i * 3 + 2] = Math.cos(e) * Math.sin(a) * r;
    }
    starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
    var starMat = new T.PointsMaterial({ color: 0x7dd3fc, size: 0.055, transparent: true, opacity: 0.55, depthWrite: false, map: dotTexture });
    scene.add(new T.Points(starGeo, starMat));
  }

  function buildWind(g) {
    addMesh(g, new T.CylinderGeometry(0.5, 0.62, 0.16, 32), stdMat(0x14283c, 0.55, 0.45), 0, 0.08, 0);
    addMesh(g, new T.CylinderGeometry(0.075, 0.13, 2.15, 18), stdMat(0xdbe6f2, 0.5, 0.4), 0, 1.18, 0);
    addMesh(g, new T.CylinderGeometry(0.14, 0.14, 0.1, 18), stdMat(0x1e293b, 0.6, 0.4), 0, 0.22, 0);

    var nacelle = addMesh(g, new T.BoxGeometry(0.52, 0.42, 0.86), stdMat(0xe6edf5, 0.35, 0.38), 0, 2.36, 0.02);
    nacelle.geometry.translate(0, 0, 0);
    addMesh(g, new T.ConeGeometry(0.2, 0.3, 20), stdMat(0xdfe8f2, 0.4, 0.32), 0, 2.36, 0.56).rotation.x = Math.PI / 2;
    addMesh(g, new T.CylinderGeometry(0.1, 0.1, 0.18, 16), stdMat(0x94a3b8, 0.7, 0.3), 0, 2.36, 0.66).rotation.x = Math.PI / 2;

    var blades = new T.Group();
    blades.position.set(0, 2.36, 0.74);
    g.add(blades);
    var bladeMat = stdMat(0xf1f5f9, 0.25, 0.42);
    var tipMat = stdMat(0xef4444, 0.2, 0.5, { emissive: 0x7f1d1d, emissiveIntensity: 0.25 });
    for (var i = 0; i < 3; i++) {
      var holder = new T.Group();
      holder.rotation.z = i * Math.PI * 2 / 3;
      var blade = addMesh(holder, new T.BoxGeometry(0.1, 1.02, 0.04), bladeMat, 0, 0.62, 0);
      blade.castShadow = true;
      addMesh(holder, new T.BoxGeometry(0.105, 0.14, 0.045), tipMat, 0, 1.06, 0);
      var rootCone = addMesh(holder, new T.ConeGeometry(0.1, 0.22, 8), bladeMat, 0, 0.12, 0);
      rootCone.rotation.z = Math.PI;
      blades.add(holder);
    }
    addMesh(g, new T.SphereGeometry(0.13, 20, 16), stdMat(0x38bdf8, 0.3, 0.25, { emissive: 0x0e7490, emissiveIntensity: 0.5 }), 0, 2.36, 0.8);
    genAnim = { type: 'wind', rotor: blades };
  }

  function buildSolar(g) {
    addMesh(g, new T.CylinderGeometry(0.62, 0.74, 0.16, 36), stdMat(0x14283c, 0.55, 0.45), 0, 0.08, 0);
    addMesh(g, new T.CylinderGeometry(0.07, 0.1, 1.15, 16), stdMat(0x9fb3c8, 0.75, 0.35), 0, 0.75, 0);
    addMesh(g, new T.SphereGeometry(0.14, 18, 14), stdMat(0x38bdf8, 0.3, 0.25, { emissive: 0x0e7490, emissiveIntensity: 0.55 }), 0, 1.34, 0);

    var pgroup = new T.Group();
    pgroup.position.set(0, 1.62, 0.02);
    pgroup.rotation.x = 0.52;
    g.add(pgroup);

    addMesh(pgroup, new T.BoxGeometry(2.18, 0.1, 1.4), stdMat(0x233246, 0.7, 0.4), 0, 0, 0);
    var panelMat = new T.MeshStandardMaterial({
      map: makeSolarTexture(),
      metalness: 0.45,
      roughness: 0.24,
      emissive: 0x0b3b8c,
      emissiveIntensity: 0.22,
      side: T.DoubleSide
    });
    var panel = new T.Mesh(new T.PlaneGeometry(2.0, 1.22), panelMat);
    panel.rotation.x = -Math.PI / 2;
    panel.position.y = 0.06;
    panel.receiveShadow = true;
    pgroup.add(panel);

    var rails = new T.Group();
    for (var s = 0; s < 2; s++) {
      var rail = addMesh(pgroup, new T.BoxGeometry(2.22, 0.06, 0.06), stdMat(0x94a3b8, 0.8, 0.3), 0, 0.05, (s === 0 ? -0.7 : 0.7));
      rail.castShadow = false;
    }
    pgroup.add(rails);

    var sunGroup = new T.Group();
    sunGroup.position.set(1.7, 3.02, 0.4);
    g.add(sunGroup);
    var sunMat = new T.MeshStandardMaterial({ color: 0xffe28a, emissive: 0xffb020, emissiveIntensity: 1.3, roughness: 0.5 });
    sunGroup.add(new T.Mesh(new T.SphereGeometry(0.22, 24, 18), sunMat));
    var halo = new T.Sprite(new T.SpriteMaterial({ map: makeGlowTexture(), color: 0xffc93c, transparent: true, opacity: 0.65, depthWrite: false, blending: T.AdditiveBlending }));
    halo.scale.set(1.6, 1.6, 1.6);
    sunGroup.add(halo);
    var rays = new T.Group();
    var rayMat = new T.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8 });
    for (var r = 0; r < 8; r++) {
      var ray = new T.Mesh(new T.BoxGeometry(0.035, 0.3, 0.035), rayMat);
      ray.position.set(Math.cos(r * Math.PI / 4) * 0.44, Math.sin(r * Math.PI / 4) * 0.44, 0);
      ray.rotation.z = r * Math.PI / 4;
      rays.add(ray);
    }
    sunGroup.add(rays);

    var sunLight = new T.PointLight(0xffc94d, 0.6, 9);
    sunLight.position.set(1.7, 3.02, 1.05);
    g.add(sunLight);

    genAnim = { type: 'solar', panelMat: panelMat, sunMat: sunMat, halo: halo, rays: rays, rayMat: rayMat, sunLight: sunLight };
  }

  function buildHydro(g) {
    addMesh(g, new T.BoxGeometry(2.5, 0.16, 1.35), stdMat(0x14283c, 0.6, 0.45), 0, 0.08, 0);
    var frameMat = stdMat(0x8fa3b8, 0.75, 0.35);
    addMesh(g, new T.BoxGeometry(0.11, 1.95, 0.12), frameMat, -1.08, 1.06, 0);
    addMesh(g, new T.BoxGeometry(0.11, 1.95, 0.12), frameMat, 1.08, 1.06, 0);
    addMesh(g, new T.BoxGeometry(2.27, 0.12, 0.12), frameMat, 0, 1.98, 0);

    var wheel = new T.Group();
    wheel.position.set(0, 1.06, 0.05);
    g.add(wheel);
    addMesh(wheel, new T.TorusGeometry(0.92, 0.055, 10, 40), stdMat(0x9fb3c8, 0.8, 0.3), 0, 0, 0);
    addMesh(wheel, new T.TorusGeometry(0.78, 0.03, 8, 40), stdMat(0x64748b, 0.8, 0.4), 0, 0, 0);
    var paddleMat = stdMat(0xb08968, 0.12, 0.7);
    for (var i = 0; i < 10; i++) {
      var holder = new T.Group();
      holder.rotation.z = i * Math.PI * 2 / 10;
      var paddle = addMesh(holder, new T.BoxGeometry(0.3, 0.18, 0.52), paddleMat, 0, 0.9, 0);
      paddle.castShadow = true;
      wheel.add(holder);
    }
    addMesh(wheel, new T.CylinderGeometry(0.13, 0.13, 0.72, 20), stdMat(0x64748b, 0.85, 0.3), 0, 0, 0).rotation.x = Math.PI / 2;

    var waterMat = new T.MeshStandardMaterial({
      color: 0x0ea5e9, metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.38,
      emissive: 0x075985, emissiveIntensity: 0.55, side: T.DoubleSide
    });
    var water = addMesh(g, new T.BoxGeometry(2.05, 0.09, 0.85), waterMat, 0, 0.36, 0.16);
    water.castShadow = false;
    water.receiveShadow = true;
    var waves = [];
    var waveMat = new T.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.4, side: T.DoubleSide });
    for (var w = 0; w < 4; w++) {
      var wave = new T.Mesh(new T.BoxGeometry(0.42, 0.012, 0.02), waveMat);
      wave.position.set(-0.8 + w * 0.5, 0.415, 0.16);
      g.add(wave);
      waves.push(wave);
    }
    genAnim = { type: 'hydro', wheel: wheel, waterMat: waterMat, waves: waves, waveSeed: 0 };
  }

  function buildGenerator(type) {
    if (!threeReady || !g3) { return; }
    if (genGroup) { disposeTree(genGroup); genGroup = null; }
    genAnim = { type: type };
    var g = new T.Group();
    g.position.set(-1.95, 0, -0.32);
    g.rotation.y = 0.16;
    g3.scene.add(g);
    genGroup = g;
    if (type === 'wind') { buildWind(g); }
    else if (type === 'hydro') { buildHydro(g); }
    else { buildSolar(g); }
    // small name plate
    var label = makePlateSprite(type === 'wind' ? '🌬️ 风力发电机' : (type === 'hydro' ? '💧 水力发电机' : '☀️ 太阳能板'));
    label.position.set(0, type === 'wind' ? 3.3 : (type === 'solar' ? 2.72 : 2.5), 0);
    g.add(label);
    g3.scene.updateMatrixWorld(true);
  }

  function makePlateSprite(text) {
    var tex = makeCanvasTexture(512, 128, function (x) {
      x.clearRect(0, 0, 512, 128);
      x.font = '600 34px ' + FONT;
      var tw = x.measureText(text).width + 56;
      var left = (512 - tw) / 2;
      x.fillStyle = 'rgba(6,17,29,.82)';
      x.strokeStyle = 'rgba(56,189,248,.4)';
      x.lineWidth = 2;
      x.beginPath();
      var rx = left, ry = 24, rw = tw, rh = 80, r = 16;
      x.moveTo(rx + r, ry);
      x.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
      x.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
      x.arcTo(rx, ry + rh, rx, ry, r);
      x.arcTo(rx, ry, rx + rw, ry, r);
      x.closePath();
      x.fill();
      x.stroke();
      x.fillStyle = '#c7e8ff';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(text, 256, 66);
    });
    var mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
    var sp = new T.Sprite(mat);
    sp.scale.set(2.5, 0.625, 1);
    return sp;
  }

  function buildPlug() {
    var g = new T.Group();
    g.position.set(2.02, 0, 0.62);
    g.rotation.y = -0.5;
    g3.scene.add(g);
    plugGroup = g;

    addMesh(g, new T.BoxGeometry(1.95, 0.14, 1.3), stdMat(0x0e2033, 0.6, 0.5), 0, 0.07, 0);
    addMesh(g, new T.BoxGeometry(1.45, 0.6, 0.95), stdMat(0xcbd5e1, 0.28, 0.38), 0, 0.46, 0);
    addMesh(g, new T.BoxGeometry(1.62, 0.12, 1.08), stdMat(0x94a3b8, 0.4, 0.34), 0, 0.82, 0);
    addMesh(g, new T.BoxGeometry(1.2, 0.06, 0.5), stdMat(0x1e293b, 0.4, 0.5), 0, 0.9, 0.02);

    plugLEDMat = new T.MeshStandardMaterial({ color: 0x3f1d1d, emissive: 0x7f1d1d, emissiveIntensity: 0.35, roughness: 0.4 });
    var led = addMesh(g, new T.SphereGeometry(0.055, 16, 12), plugLEDMat, 0.52, 0.94, 0.3);
    led.castShadow = false;
    plugLEDLight = new T.PointLight(0xef4444, 0.25, 1.6);
    plugLEDLight.position.set(0.52, 1.02, 0.3);
    g.add(plugLEDLight);

    var config = { L: 0.42, N: -0.42 };
    Object.keys(config).forEach(function (flag) {
      var x = config[flag];
      var isL = flag === 'L';
      var collar = addMesh(g, new T.CylinderGeometry(0.16, 0.185, 0.1, 28), stdMat(isL ? 0xb45309 : 0x1d4ed8, 0.35, 0.45), x, 0.93, 0);
      collar.castShadow = false;
      addMesh(g, new T.CylinderGeometry(0.085, 0.085, 0.5, 24), stdMat(0xd9a441, 0.9, 0.22), x, 1.22, 0);
      addMesh(g, new T.SphereGeometry(0.1, 18, 14), stdMat(0xe8b95c, 0.9, 0.2), x, 1.48, 0);

      var label = makeLetterSprite(flag, isL ? '#fbbf24' : '#60a5fa');
      label.position.set(x, 1.98, 0);
      g.add(label);

      var ringMat = new T.MeshBasicMaterial({ color: isL ? 0xfbbf24 : 0x60a5fa, transparent: true, opacity: 0.14, side: T.DoubleSide });
      var ring = new T.Mesh(new T.TorusGeometry(0.3, 0.016, 8, 36), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 1.0, 0);
      g.add(ring);

      var pickMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
      var pick = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.95, 12), pickMat);
      pick.position.set(x, 1.2, 0);
      pick.userData.plKind = 'post';
      pick.userData.plFlag = flag;
      g.add(pick);
      pickTargets.push(pick);

      posts[flag] = { ring: ring, ringMat: ringMat, label: label, pick: pick };
    });

    // little "plug" plate label
    var plate = makePlateSprite('🔌 插头 · L / N 接线柱');
    plate.scale.set(2.55, 0.64, 1);
    plate.position.set(0, 2.55, 0.1);
    g.add(plate);

    g.updateMatrixWorld(true);
    posts.L.top = g.localToWorld(new T.Vector3(0.42, 1.55, 0));
    posts.N.top = g.localToWorld(new T.Vector3(-0.42, 1.55, 0));
    posts.L.top.y += 0.05;
    posts.N.top.y += 0.05;
  }

  function buildDock() {
    var g = new T.Group();
    g.position.set(-1.18, 0, 1.28);
    g.rotation.y = 0.28;
    g3.scene.add(g);
    dockGroup = g;

    addMesh(g, new T.BoxGeometry(1.0, 0.2, 0.62), stdMat(0x102033, 0.55, 0.5), 0, 0.1, 0);
    addMesh(g, new T.BoxGeometry(0.86, 0.05, 0.48), stdMat(0x1e3a52, 0.5, 0.45), 0, 0.22, 0);
    var caps = { L: 0.22, N: -0.22 };
    Object.keys(caps).forEach(function (flag) {
      var x = caps[flag];
      addMesh(g, new T.CylinderGeometry(0.085, 0.095, 0.1, 20), stdMat(flag === 'L' ? 0xb45309 : 0x1d4ed8, 0.4, 0.4), x, 0.29, 0);
    });
    var plate = makePlateSprite('发电机输出');
    plate.scale.set(1.6, 0.4, 1);
    plate.position.set(0, 0.78, 0);
    g.add(plate);

    g.updateMatrixWorld(true);
    wireAnchors.L = g.localToWorld(new T.Vector3(0.22, 0.3, 0));
    wireAnchors.N = g.localToWorld(new T.Vector3(-0.22, 0.3, 0));
  }

  function buildWire(flag) {
    var isL = flag === 'L';
    var color = isL ? 0xf59e0b : 0x3b82f6;
    var cableMat = new T.MeshStandardMaterial({
      color: color, metalness: 0.15, roughness: 0.5,
      emissive: color, emissiveIntensity: 0.06
    });
    var cable = new T.Mesh(new T.BufferGeometry(), cableMat);
    cable.castShadow = true;
    cable.frustumCulled = false;
    g3.scene.add(cable);

    var handle = new T.Group();
    var capMat = new T.MeshStandardMaterial({
      color: 0xffd166, metalness: 0.85, roughness: 0.22,
      emissive: 0x7c5305, emissiveIntensity: 0.25
    });
    var cap = new T.Mesh(new T.SphereGeometry(0.115, 20, 16), capMat);
    cap.castShadow = true;
    handle.add(cap);
    var collar = new T.Mesh(new T.CylinderGeometry(0.135, 0.135, 0.1, 20), new T.MeshStandardMaterial({
      color: color, metalness: 0.4, roughness: 0.4, emissive: color, emissiveIntensity: 0.2
    }));
    collar.position.y = -0.11;
    handle.add(collar);
    var pickMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    var pick = new T.Mesh(new T.SphereGeometry(0.26, 12, 10), pickMat);
    pick.userData.plKind = 'handle';
    pick.userData.plFlag = flag;
    handle.add(pick);
    pickTargets.push(pick);

    var home = isL ? new T.Vector3(1.02, 1.62, 1.5) : new T.Vector3(1.78, 1.32, 1.82);
    handle.position.copy(home);
    g3.scene.add(handle);

    wireObjs[flag] = {
      flag: flag, cable: cable, cableMat: cableMat, handle: handle,
      cap: cap, capMat: capMat, home: home, connected: false,
      snap: false, anim: null
    };
    updateWireGeometry(flag);
  }

  function updateWireGeometry(flag) {
    var w = wireObjs[flag];
    if (!w) { return; }
    var a = wireAnchors[flag];
    var b = w.handle.position;
    if (!a || !b) { return; }
    var mid = a.clone().lerp(b, 0.5);
    mid.y += Math.max(0.55, a.distanceTo(b) * 0.2) + 0.15;
    var c1 = a.clone().lerp(mid, 0.55);
    c1.y += 0.12;
    var c2 = b.clone().lerp(mid, 0.55);
    c2.y += 0.12;
    var curve = new T.CatmullRomCurve3([
      a.clone(), c1, mid, c2, b.clone()
    ]);
    var geo = new T.TubeGeometry(curve, 48, 0.042, 8, false);
    if (w.cable.geometry) { w.cable.geometry.dispose(); }
    w.cable.geometry = geo;
  }

  function applyWireState(flag, on) {
    var w = wireObjs[flag];
    if (!w) { return; }
    w.connected = !!on;
    w.anim = null;
    if (on) {
      var top = posts[flag] && posts[flag].top;
      if (top) {
        w.handle.position.copy(top);
        w.handle.position.y += 0.13;
      }
      w.snap = true;
    } else {
      w.handle.position.copy(w.home);
      w.snap = false;
    }
    updateWireGeometry(flag);
    if (posts[flag]) {
      posts[flag].ringMat.opacity = on ? 0.7 : 0.14;
      posts[flag].label.material.opacity = on ? 1 : 0.9;
    }
    update3DState();
  }

  function update3DState() {
    if (!threeReady) { return; }
    var live = isClosed() && !ui.bulbBurnt;
    ['L', 'N'].forEach(function (flag) {
      var w = wireObjs[flag];
      if (!w) { return; }
      var on = !!circuitState['connected' + flag];
      w.cableMat.emissiveIntensity = (live && on) ? 0.55 : (on ? 0.25 : 0.06);
      w.capMat.emissive.setHex(on ? 0x1a7f5a : 0x7c5305);
      w.capMat.emissiveIntensity = on ? 0.55 : 0.25;
      if (posts[flag]) {
        posts[flag].ringMat.opacity = on ? 0.7 : 0.14;
      }
    });
    if (plugLEDMat) {
      if (ui.bulbBurnt) {
        plugLEDMat.color.setHex(0x3f1d1d);
        plugLEDMat.emissive.setHex(0xef4444);
        plugLEDMat.emissiveIntensity = 1.1;
        if (plugLEDLight) { plugLEDLight.color.setHex(0xef4444); plugLEDLight.intensity = 1.1; }
      } else if (live) {
        plugLEDMat.color.setHex(0x052e1b);
        plugLEDMat.emissive.setHex(0x34d399);
        plugLEDMat.emissiveIntensity = 1.2;
        if (plugLEDLight) { plugLEDLight.color.setHex(0x34d399); plugLEDLight.intensity = 0.9; }
      } else {
        plugLEDMat.color.setHex(0x3f1d1d);
        plugLEDMat.emissive.setHex(0xef4444);
        plugLEDMat.emissiveIntensity = 0.3;
        if (plugLEDLight) { plugLEDLight.color.setHex(0xef4444); plugLEDLight.intensity = 0.18; }
      }
    }
  }

  function ensure3D() {
    if (threeReady) { resize3D(); return; }
    if (threeReady === false && g3 === 'failed') { return; }
    if (!window.THREE) {
      if (els.loading) { els.loading.textContent = '⚠️ 3D 引擎未加载，请刷新页面'; }
      return;
    }
    if (!els.lab3d) { return; }
    var w = els.lab3d.clientWidth;
    var h = els.lab3d.clientHeight;
    if (w < 40 || h < 40) { return; }
    try {
      init3D(w, h);
    } catch (err) {
      try {
        if (g3 && g3.renderer) {
          if (g3.renderer.domElement && g3.renderer.domElement.parentNode) {
            g3.renderer.domElement.parentNode.removeChild(g3.renderer.domElement);
          }
          if (g3.renderer.dispose) { g3.renderer.dispose(); }
        }
      } catch (cleanupErr) { /* noop */ }
      threeReady = false;
      g3 = 'failed';
      console.warn('[PowerLab] 3D scene init failed:', err);
      if (els.loading) {
        els.loading.textContent = '⚠️ 3D 场景初始化失败，请刷新页面';
        els.loading.classList.remove('is-hidden');
      }
    }
  }

  function init3D(w, h) {
    T = window.THREE;
    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(40, w / h, 0.1, 120);
    var renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    if ('outputEncoding' in renderer) { renderer.outputEncoding = T.sRGBEncoding; }
    if ('toneMapping' in renderer && T.ACESFilmicToneMapping) {
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
    }
    renderer.domElement.setAttribute('aria-label', '3D 实体接线场景');
    els.lab3d.appendChild(renderer.domElement);
    if (!dotTexture) { dotTexture = makeGlowTexture(); }

    g3 = { scene: scene, camera: camera, renderer: renderer };
    threeReady = true;
    g3.scene.updateMatrixWorld(true);

    buildEnvironment();
    buildGenerator(circuitState.generatorType);
    buildPlug();
    buildDock();
    buildWire('L');
    buildWire('N');

    if (circuitState.connectedL) { applyWireState('L', true); }
    if (circuitState.connectedN) { applyWireState('N', true); }

    attach3DControls();
    resize3D(w, h);
    update3DState();
    updateCamera();
    renderer.render(scene, camera);
    if (els.loading) { els.loading.classList.add('is-hidden'); }
  }

  function resize3D(w, h) {
    if (!threeReady || !g3) { return; }
    if (!w || !h) {
      if (!els.lab3d) { return; }
      w = els.lab3d.clientWidth;
      h = els.lab3d.clientHeight;
    }
    if (!w || !h) { return; }
    var aspect = w / h;
    g3.camera.aspect = aspect;
    /* 竖屏/窄容器：横向视野不足会裁掉发电机，动态放宽 FOV 保证水平取景一致 */
    var baseTan = Math.tan(20 * Math.PI / 180) * 0.86;
    var fov = 40;
    if (aspect < 0.86) {
      fov = 2 * Math.atan(baseTan / aspect) * 180 / Math.PI;
    }
    g3.camera.fov = Math.min(fov, 58);
    g3.camera.updateProjectionMatrix();
    g3.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    g3.renderer.setSize(w, h, false);
  }

  function updateCamera() {
    if (!threeReady || !g3) { return; }
    var p = Math.cos(orbit.phi);
    var s = Math.sin(orbit.phi);
    g3.camera.position.set(
      orbit.tx + orbit.radius * s * Math.sin(orbit.theta),
      orbit.ty + orbit.radius * p,
      orbit.tz + orbit.radius * s * Math.cos(orbit.theta)
    );
    g3.camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
  }

/* ===== POWER LAB 3D (interaction / fx / render) ===== */
  function attach3DControls() {
    var dom = g3.renderer.domElement;
    g3.raycaster = new T.Raycaster();
    g3.ndc = new T.Vector2();
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerCancel);
    dom.addEventListener('pointerleave', function () {
      if (!dragState.mode) { resetHover(); }
    });
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function setNdc(ev) {
    var rect = g3.renderer.domElement.getBoundingClientRect();
    var nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    var ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    g3.ndc.set(nx, ny);
    g3.raycaster.setFromCamera(g3.ndc, g3.camera);
  }

  function pickAt(ev) {
    if (!threeReady) { return null; }
    setNdc(ev);
    var hits = g3.raycaster.intersectObjects(pickTargets, false);
    return hits.length ? hits[0] : null;
  }

  function pointerPlane(ev, y) {
    setNdc(ev);
    var plane = new T.Plane(new T.Vector3(0, 1, 0), -y);
    var point = new T.Vector3();
    var ok = g3.raycaster.ray.intersectPlane(plane, point);
    return ok ? point : null;
  }

  function setWireHover(flag) {
    ['L', 'N'].forEach(function (f) {
      if (!posts[f]) { return; }
      var active = flag === f;
      posts[f].ringMat.opacity = (circuitState['connected' + f] ? 0.7 : 0.14) + (active ? 0.35 : 0);
      posts[f].label.scale.setScalar(active ? 0.7 : 0.56);
      posts[f].label.material.opacity = active ? 1 : 0.92;
    });
  }

  function resetHover() {
    if (g3 && g3.renderer) { g3.renderer.domElement.style.cursor = 'grab'; }
    ['L', 'N'].forEach(function (f) {
      if (posts[f]) {
        posts[f].ringMat.opacity = circuitState['connected' + f] ? 0.7 : 0.14;
        posts[f].label.scale.setScalar(0.56);
        posts[f].label.material.opacity = 0.92;
      }
      if (wireObjs[f]) { wireObjs[f].handle.scale.setScalar(1); }
    });
  }

  function onPointerDown(ev) {
    if (!threeReady) { return; }
    if (ev.pointerType === 'mouse' && ev.button !== 0) { return; }
    var hit = pickAt(ev);
    dragState.lastX = ev.clientX;
    dragState.lastY = ev.clientY;
    dragState.moved = 0;
    dragState.pointerId = ev.pointerId;
    dragState.lastPick = hit;

    if (hit) {
      var kind = hit.object.userData.plKind;
      var flag = hit.object.userData.plFlag;
      if (kind === 'handle') {
        beginWireDrag(flag, ev);
        return;
      }
      if (kind === 'post') {
        dragState.mode = 'post';
        dragState.flag = flag;
        try { g3.renderer.domElement.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
        return;
      }
    }

    dragState.mode = 'orbit';
    dragState.flag = null;
    try { g3.renderer.domElement.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    g3.renderer.domElement.classList.add('pl-grabbing');
  }

  function beginWireDrag(flag, ev) {
    var w = wireObjs[flag];
    if (!w) { return; }
    dragState.mode = 'wire';
    dragState.flag = flag;
    dragState.moved = 0;
    if (w.connected) {
      setConnected(flag, false, { silent: true });
      if (posts[flag] && posts[flag].top) {
        w.handle.position.copy(posts[flag].top);
        w.handle.position.y += 0.13;
      }
    }
    dragState.planeY = w.handle.position.y;
    dragState.offset = new T.Vector3();
    var point = pointerPlane(ev, dragState.planeY);
    if (point) {
      dragState.offset.copy(w.handle.position).sub(point);
      w.handle.position.copy(point).add(dragState.offset);
    }
    w.anim = null;
    w.snap = false;
    w.handle.scale.setScalar(1.2);
    updateWireGeometry(flag);
    try { g3.renderer.domElement.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    g3.renderer.domElement.style.cursor = 'grabbing';
  }

  function onPointerMove(ev) {
    if (!threeReady) { return; }
    var dx = ev.clientX - dragState.lastX;
    var dy = ev.clientY - dragState.lastY;
    dragState.lastX = ev.clientX;
    dragState.lastY = ev.clientY;
    dragState.moved += Math.abs(dx) + Math.abs(dy);

    if (dragState.mode === 'wire') {
      ev.preventDefault();
      moveWireDrag(ev);
      return;
    }
    if (dragState.mode === 'orbit') {
      ev.preventDefault();
      orbit.theta -= dx * 0.007;
      orbit.phi = clamp(orbit.phi - dy * 0.006, 0.52, 1.46);
      return;
    }
    if (dragState.mode === 'post') { return; }

    var hit = pickAt(ev);
    var kind = hit ? hit.object.userData.plKind : null;
    var flag = hit ? hit.object.userData.plFlag : null;
    g3.renderer.domElement.style.cursor = kind ? (kind === 'handle' ? 'grab' : 'pointer') : 'grab';
    ['L', 'N'].forEach(function (f) {
      var w = wireObjs[f];
      if (w) { w.handle.scale.setScalar(kind === 'handle' && flag === f ? 1.2 : 1); }
    });
    setWireHover(kind ? flag : null);
  }

  function moveWireDrag(ev) {
    var flag = dragState.flag;
    var w = wireObjs[flag];
    if (!w) { return; }
    var point = pointerPlane(ev, dragState.planeY);
    if (!point) { return; }
    var cand = point.clone().add(dragState.offset);
    cand.x = clamp(cand.x, -3.9, 3.9);
    cand.z = clamp(cand.z, -3.9, 3.9);
    cand.y = dragState.planeY;
    var top = posts[flag] ? posts[flag].top : null;
    if (top && cand.distanceTo(top) < 0.95) {
      w.handle.position.copy(top);
      w.handle.position.y += 0.13;
      w.snap = true;
      setWireHover(flag);
    } else {
      w.handle.position.copy(cand);
      w.snap = false;
      setWireHover(null);
    }
    updateWireGeometry(flag);
  }

  function finishWireDrag() {
    var flag = dragState.flag;
    var w = flag ? wireObjs[flag] : null;
    var top = flag && posts[flag] ? posts[flag].top : null;
    if (!w) { return; }
    var near = !!(top && (w.snap || w.handle.position.distanceTo(top) < 0.98));
    if (near) {
      if (!circuitState['connected' + flag]) {
        setConnected(flag, true);
      } else {
        applyWireState(flag, true);
      }
    } else {
      var other = flag === 'L' ? 'N' : 'L';
      var wrong = posts[other] && posts[other].top && w.handle.position.distanceTo(posts[other].top) < 0.98;
      if (wrong) {
        showToast('⚠️ 这根是 ' + flag + ' 线，要接到 ' + flag + ' 接线柱', 'warn');
      } else if (dragState.moved > 10) {
        showToast('⚠️ 线头没有对准接线柱，已回到待接位置', 'warn');
      }
      w.snap = false;
      w.anim = { from: w.handle.position.clone(), to: w.home.clone(), t: 0 };
    }
    w.handle.scale.setScalar(1);
    resetHover();
  }

  function onPointerUp(ev) {
    if (!threeReady) { return; }
    if (dragState.pointerId !== null && ev.pointerId !== dragState.pointerId) { return; }
    var mode = dragState.mode;
    var flag = dragState.flag;
    var dom = g3.renderer.domElement;
    dom.classList.remove('pl-grabbing');
    try { dom.releasePointerCapture(ev.pointerId); } catch (e) { /* noop */ }

    if (mode === 'wire') {
      finishWireDrag();
    } else if (mode === 'post') {
      if (flag && dragState.moved < 8) {
        setConnected(flag, !circuitState['connected' + flag]);
      }
      resetHover();
    } else if (mode === 'orbit') {
      resetHover();
    }
    dragState.mode = null;
    dragState.flag = null;
    dragState.pointerId = null;
  }

  function onPointerCancel() {
    if (dragState.mode === 'wire' && dragState.flag && wireObjs[dragState.flag]) {
      var w = wireObjs[dragState.flag];
      w.anim = { from: w.handle.position.clone(), to: w.home.clone(), t: 0 };
      w.handle.scale.setScalar(1);
    }
    if (g3 && g3.renderer) {
      g3.renderer.domElement.classList.remove('pl-grabbing');
      g3.renderer.domElement.style.cursor = 'grab';
    }
    dragState.mode = null;
    dragState.flag = null;
    dragState.pointerId = null;
    resetHover();
  }

  function onWheel(ev) {
    if (!threeReady) { return; }
    ev.preventDefault();
    var delta = ev.deltaY > 0 ? -1 : (ev.deltaY < 0 ? 1 : 0);
    if (delta === 0) { return; }
    if (delta > 0) {
      orbit.radius = clamp(orbit.radius * 0.92, 6.4, 18);
    } else {
      orbit.radius = clamp(orbit.radius * 1.08, 6.4, 18);
    }
  }

  /* ---------- particles ---------- */
  function removeParticleEffect(key) {
    var e = fxState[key];
    if (!e) { return; }
    if (g3 && g3.scene) { g3.scene.remove(e.points); }
    if (e.geo) { e.geo.dispose(); }
    if (e.mat) { e.mat.dispose(); }
    fxState[key] = null;
  }

  function removeFlash() {
    if (fxState.flash && g3 && g3.scene) {
      g3.scene.remove(fxState.flash.light);
    }
    fxState.flash = null;
  }

  function spawnFlash(x, y, z, color, power) {
    if (!threeReady) { return; }
    removeFlash();
    var light = new T.PointLight(color, power, 9);
    light.position.set(x, y, z);
    g3.scene.add(light);
    fxState.flash = { light: light, power: power, t: 0, life: 0.85 };
  }

  function makeParticleTexture() {
    return makeGlowTexture();
  }

  function triggerConfetti3D() {
    if (!threeReady) { return; }
    removeParticleEffect('confetti');
    var count = 260;
    var pos = new Float32Array(count * 3);
    var col = new Float32Array(count * 3);
    var vel = [];
    var palette = [
      [0.99, 0.85, 0.32], [0.38, 0.9, 1.0], [0.55, 1.0, 0.72],
      [1.0, 0.48, 0.52], [0.8, 0.6, 1.0], [1.0, 1.0, 1.0]
    ];
    for (var i = 0; i < count; i++) {
      pos[i * 3] = 0.3 + (Math.random() - 0.5) * 4.8;
      pos[i * 3 + 1] = 2.4 + Math.random() * 1.9;
      pos[i * 3 + 2] = 0.9 + (Math.random() - 0.5) * 2.2;
      var c = palette[Math.floor(Math.random() * palette.length)];
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      vel.push({
        x: (Math.random() - 0.5) * 2.6,
        y: 1.0 + Math.random() * 3.6,
        z: (Math.random() - 0.5) * 2.6
      });
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    var mat = new T.PointsMaterial({
      size: 0.105, map: dotTexture, vertexColors: true,
      transparent: true, opacity: 1, depthWrite: false, sizeAttenuation: true
    });
    var points = new T.Points(geo, mat);
    points.frustumCulled = false;
    g3.scene.add(points);
    fxState.confetti = { points: points, geo: geo, mat: mat, vel: vel, t: 0, life: 4.8 };
    spawnFlash(0.4, 2.4, 0.9, 0xffd166, 2.2);
  }

  function triggerSparks3D() {
    if (!threeReady) { return; }
    removeParticleEffect('sparks');
    var count = 130;
    var pos = new Float32Array(count * 3);
    var col = new Float32Array(count * 3);
    var vel = [];
    var palette = [[1, 0.55, 0.1], [1, 0.22, 0.16], [1, 0.85, 0.3], [1, 1, 1]];
    for (var i = 0; i < count; i++) {
      pos[i * 3] = 2.25 + (Math.random() - 0.5) * 0.3;
      pos[i * 3 + 1] = 2.0 + Math.random() * 0.2;
      pos[i * 3 + 2] = 0.85 + (Math.random() - 0.5) * 0.3;
      var c = palette[Math.floor(Math.random() * palette.length)];
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      var a = Math.random() * Math.PI * 2;
      var sp = 0.8 + Math.random() * 2.8;
      vel.push({ x: Math.cos(a) * sp, y: 1.4 + Math.random() * 3.4, z: Math.sin(a) * sp });
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    var mat = new T.PointsMaterial({
      size: 0.09, map: dotTexture, vertexColors: true,
      transparent: true, opacity: 1, depthWrite: false, sizeAttenuation: true
    });
    var points = new T.Points(geo, mat);
    points.frustumCulled = false;
    g3.scene.add(points);
    fxState.sparks = { points: points, geo: geo, mat: mat, vel: vel, t: 0, life: 1.9 };
    spawnFlash(2.3, 2.0, 0.85, 0xff7a18, 3.2);
    fxState.shake = 0.34;
  }

  function updateParticles(key, dt, gravity, bounce) {
    var e = fxState[key];
    if (!e) { return; }
    e.t += dt;
    var arr = e.geo.attributes.position.array;
    for (var i = 0; i < e.vel.length; i++) {
      var v = e.vel[i];
      v.y -= gravity * dt;
      arr[i * 3] += v.x * dt;
      arr[i * 3 + 1] += v.y * dt;
      arr[i * 3 + 2] += v.z * dt;
      if (bounce && arr[i * 3 + 1] < 0.12 && v.y < 0) {
        arr[i * 3 + 1] = 0.12;
        v.y *= -0.32;
        v.x *= 0.7;
        v.z *= 0.7;
      }
      if (!bounce && arr[i * 3 + 1] < 0) {
        arr[i * 3 + 1] = 0;
        v.y = 0;
      }
    }
    e.geo.attributes.position.needsUpdate = true;
    var k = clamp(1 - e.t / e.life, 0, 1);
    e.mat.opacity = k;
    e.points.rotation.y += dt * 0.25;
    if (e.t >= e.life) { removeParticleEffect(key); }
  }

  function clearFx3D() {
    removeParticleEffect('confetti');
    removeParticleEffect('sparks');
    removeFlash();
    fxState.shake = 0;
    if (threeReady) { render3D(performance.now()); }
  }

  function render3D(ts) {
    if (!threeReady || !g3) { return; }
    var dt = g3Last ? Math.min(0.05, Math.max(0, (ts - g3Last) / 1000)) : 0.016;
    g3Last = ts;
    var env = ui.mains ? 0 : ui.envPct / 100;

    if (genAnim.type === 'wind' && genAnim.rotor) {
      genAnim.rotor.rotation.z -= dt * (ui.envPct > 0 ? (0.5 + env * 9.4) : 0);
    } else if (genAnim.type === 'hydro' && genAnim.wheel) {
      genAnim.wheel.rotation.z -= dt * (0.2 + env * 6.4);
      if (genAnim.waves) {
        for (var wi = 0; wi < genAnim.waves.length; wi++) {
          var wave = genAnim.waves[wi];
          wave.position.x += dt * (0.15 + env * 1.4);
          wave.position.y = 0.415 + Math.sin(ts * 0.002 + wi) * 0.008;
          if (wave.position.x > 1.05) { wave.position.x = -1.05; }
        }
        genAnim.waterMat.emissiveIntensity = 0.28 + env * 0.85;
      }
    } else if (genAnim.type === 'solar') {
      if (genAnim.rays) { genAnim.rays.rotation.z += dt * 0.28; }
      if (genAnim.panelMat) { genAnim.panelMat.emissiveIntensity = 0.12 + env * 0.95; }
      if (genAnim.sunMat) { genAnim.sunMat.emissiveIntensity = 0.6 + env * 1.5; }
      if (genAnim.halo) {
        genAnim.halo.material.opacity = 0.08 + env * 0.72;
        var hs = 0.85 + env * 0.35;
        genAnim.halo.scale.set(1.6 * hs, 1.6 * hs, 1.6);
      }
      if (genAnim.sunLight) { genAnim.sunLight.intensity = 0.2 + env * 1.7; }
      if (genAnim.rayMat) { genAnim.rayMat.opacity = 0.2 + env * 0.7; }
    }

    // cable pulse + handle float
    var live = isClosed() && !ui.bulbBurnt;
    var pulse = 0.5 + 0.5 * Math.sin(ts * 0.007);
    ['L', 'N'].forEach(function (flag) {
      var w = wireObjs[flag];
      if (!w) { return; }
      if (live && w.connected) {
        w.cableMat.emissiveIntensity = 0.35 + 0.3 * pulse;
      }
      if (w.anim) {
        w.anim.t += dt;
        var k = Math.min(1, w.anim.t / 0.3);
        var e = 1 - Math.pow(1 - k, 3);
        w.handle.position.lerpVectors(w.anim.from, w.anim.to, e);
        updateWireGeometry(flag);
        if (k >= 1) { w.anim = null; }
      }
    });

    // post pulse
    ['L', 'N'].forEach(function (flag) {
      var p = posts[flag];
      if (!p) { return; }
      var active = dragState.mode === 'wire' && dragState.flag === flag;
      var s = 1 + (active ? 0.08 + 0.06 * pulse : 0.02 * pulse);
      p.ring.scale.setScalar(s);
    });

    updateParticles('confetti', dt, 2.3, true);
    updateParticles('sparks', dt, 5.4, false);

    if (fxState.flash) {
      var fl = fxState.flash;
      fl.t += dt;
      fl.light.intensity = Math.max(0, fl.power * (1 - fl.t / fl.life));
      if (fl.t >= fl.life) { removeFlash(); }
    }

    updateCamera();
    if (fxState.shake > 0.001) {
      var amp = fxState.shake;
      g3.camera.position.x += (Math.random() - 0.5) * amp;
      g3.camera.position.y += (Math.random() - 0.5) * amp;
      g3.camera.position.z += (Math.random() - 0.5) * amp;
      fxState.shake *= Math.exp(-7 * dt);
      if (fxState.shake < 0.004) { fxState.shake = 0; }
    }
    g3.renderer.render(g3.scene, g3.camera);
  }

  fx.ensure = ensure3D;
  fx.build = function (type) { buildGenerator(type); };
  fx.wire = applyWireState;
  fx.state = update3DState;
  fx.resetWiring = function () {
    applyWireState('L', false);
    applyWireState('N', false);
  };
  fx.confetti = triggerConfetti3D;
  fx.sparks = triggerSparks3D;
  fx.clearFx = clearFx3D;
  fx.resize = function () { resize3D(); };
  fx.render = render3D;

/* ===== POWER LAB BOOT ===== */
  function plStudyActive() {
    var tab = document.getElementById('studyTab');
    if (!tab || !tab.classList.contains('active')) { return false; }
    var card = document.getElementById('power-lab-card');
    if (card && card.offsetParent === null) { return false; }
    return true;
  }

  var plActivateTimer = 0;
  function plActivate() {
    resize2D();
    if (typeof fx.ensure === 'function') { fx.ensure(); }
    if (threeReady) { resize3D(); }
    if (plActivateTimer) { window.clearTimeout(plActivateTimer); }
    plActivateTimer = window.setTimeout(function () {
      plActivateTimer = 0;
      if (!plStudyActive()) { return; }
      resize2D();
      if (typeof fx.ensure === 'function') { fx.ensure(); }
      if (threeReady) { resize3D(); }
    }, 90);
  }

  var plLoopRunning = false;
  var plFrame = 0;
  function plLoop(ts) {
    if (!plLoopRunning) { return; }
    /* 性能：离开学习中心 / 页面隐藏时停帧，回来再续跑（不再空转） */
    if (window.DuoBangPerf && !window.DuoBangPerf.allow('powerlab', 'study')) {
      plLoopRunning = false;
      window.DuoBangPerf.resume('powerlab', function () {
        if (plStudyActive()) { plActivate(); }
        plLoopRunning = true;
        window.requestAnimationFrame(plLoop);
      });
      return;
    }
    plFrame++;
    window.requestAnimationFrame(plLoop);
    if (!plStudyActive()) { return; }
    resize2D();
    draw2D(ts);
    if (threeReady) { fx.render(ts); }
  }

  function plBoot() {
    var tab = document.getElementById('studyTab');
    if (tab && typeof MutationObserver !== 'undefined') {
      var tabObserver = new MutationObserver(function () {
        if (plStudyActive()) { plActivate(); }
      });
      tabObserver.observe(tab, { attributes: true, attributeFilter: ['class', 'style'] });
    }

    var resizeQueued = false;
    window.addEventListener('resize', function () {
      if (resizeQueued) { return; }
      resizeQueued = true;
      window.requestAnimationFrame(function () {
        resizeQueued = false;
        plActivate();
      });
    });

    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () {
        if (!plStudyActive()) { return; }
        resize2D();
        if (threeReady) { resize3D(); }
      });
      if (els.lab2d) { ro.observe(els.lab2d); }
      if (els.lab3d) { ro.observe(els.lab3d); }
    }

    if (els.lab2d) { resize2D(); }

    window.requestAnimationFrame(function () {
      if (plStudyActive()) { plActivate(); }
    });
    window.setTimeout(function () {
      if (plStudyActive()) { plActivate(); }
    }, 260);

    if (!plLoopRunning) {
      plLoopRunning = true;
      window.requestAnimationFrame(plLoop);
    }
  }

  window.__powerLab = {
    version: '1.0.0',
    state: circuitState,
    ui: ui,
    setEnv: setEnv,
    setGenerator: setGenerator,
    connect: function (flag, on) { setConnected(flag, on); },
    test: runTest,
    overload: runOverload,
    reset: resetAll,
    redraw: function () {
      resize2D();
      draw2D(performance.now());
      if (threeReady) { fx.render(performance.now()); }
    },
    activate: plActivate,
    project: function (kind, flag) {
      if (!threeReady || !g3) { return null; }
      var target = null;
      if (kind === 'post' && posts[flag]) { target = posts[flag].top; }
      else if (kind === 'wire' && wireObjs[flag]) { target = wireObjs[flag].handle.position; }
      if (!target) { return null; }
      var v = target.clone().project(g3.camera);
      var rect = els.lab3d.getBoundingClientRect();
      return {
        x: rect.left + (v.x + 1) / 2 * rect.width,
        y: rect.top + (1 - v.y) / 2 * rect.height,
        nx: v.x, ny: v.y
      };
    },
    camera: function () {
      return threeReady ? { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius } : null;
    },
    wireInfo: function (flag) {
      if (!threeReady || !wireObjs[flag]) { return null; }
      var w = wireObjs[flag];
      var top = posts[flag] ? posts[flag].top : null;
      return {
        connected: !!w.connected,
        snap: !!w.snap,
        dist: top ? w.handle.position.distanceTo(top) : null
      };
    },
    snapshot: function () {
      return {
        connectedL: circuitState.connectedL,
        connectedN: circuitState.connectedN,
        voltage: circuitState.voltage,
        current: circuitState.current,
        generatorType: circuitState.generatorType,
        envPct: ui.envPct,
        mains: ui.mains,
        burnt: ui.bulbBurnt,
        win: ui.win,
        confetti: !!fxState.confetti,
        sparks: !!fxState.sparks,
        frames: plFrame,
        threeReady: threeReady,
        threeFailed: g3 === 'failed'
      };
    }
  };

  plBoot();

})();
