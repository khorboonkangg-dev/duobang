/* ============================================================
   DuoBang 多帮 · 电路沙盒 CIRCUIT SANDBOX
   源: index.html 第 22311-23373 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ===== CIRCUIT SANDBOX MODULE (start) ===== */
(function () {
  'use strict';

  var root = document.getElementById('circuitSandbox');
  if (!root || root.getAttribute('data-cs-ready') === '1') { return; }
  root.setAttribute('data-cs-ready', '1');

  var stage = document.getElementById('csStage');
  var svg = document.getElementById('csWires');
  var partsLayer = document.getElementById('csParts');
  var emptyEl = document.getElementById('csEmpty');
  var btnClear = document.getElementById('csClear');
  var elV = document.getElementById('csVoltageValue');
  var elA = document.getElementById('csCurrentValue');
  var elW = document.getElementById('csPowerValue');
  var elStatus = document.getElementById('csStatus');
  var elToast = document.getElementById('csToast');
  var palette = document.getElementById('csPalette');
  if (!stage || !svg || !partsLayer) { return; }

  /* ---------- 移动端触摸适配：拖拽不滚动页面；接线柱热区加大（防误触） ---------- */
  stage.style.touchAction = 'none';
  partsLayer.style.touchAction = 'none';
  if (('ontouchstart' in window) || (navigator.maxTouchPoints > 0)) {
    root.classList.add('db-cs-touch');
    var csTouchStyle = document.createElement('style');
    csTouchStyle.textContent = '#circuitSandbox.db-cs-touch .cs-term::after{inset:-12px;}';
    document.head.appendChild(csTouchStyle);
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var BULB_R = 5;
  var BULB_RATED_V = 12;
  var BURN_V = 18;
  var SHORT_I = 100;
  var GROUND_G = 1e6;

  /* 元件规格：12V 电瓶内阻 0.01Ω，220V 插座内阻 0.05Ω，灯泡 5Ω */
  var KINDS = {
    battery12: { title: '12V 汽车电瓶', emf: 12, rInt: 0.01, w: 142, h: 86 },
    socket220: { title: '220V 家用插座', emf: 220, rInt: 0.05, w: 142, h: 86 },
    bulb12: { title: '12V 灯泡', w: 96, h: 104 },
    wire: { title: '导线', w: 104, h: 46 },
    switch: { title: '开关', w: 110, h: 74 }
  };

  var parts = [];
  var wires = [];
  var uid = 0;
  var wid = 0;
  var selection = null;
  var metrics = { voltage: 0, current: 0, power: 0, status: 'idle', shorted: false, bulbs: [], sources: [] };
  var wasShort = false;
  var dirty = true;
  var rafRunning = false;
  var dragState = null;
  var suppressClick = false;
  var suppressTimer = 0;
  var toastTimer = 0;
  var alertTimer = 0;

  /* ---------- 小工具 ---------- */
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function fmtNum(v, digits) {
    if (typeof v !== 'number' || !isFinite(v)) { return '--'; }
    var a = Math.abs(v);
    if (a < 5e-3) { return (0).toFixed(digits); }
    if (a >= 1e6) { return (v / 1e6).toFixed(1) + 'M'; }
    if (a >= 1e4) { return Math.round(v / 1000) + 'k'; }
    if (a >= 1000) { return String(Math.round(v)); }
    if (a >= 100) { return v.toFixed(1); }
    return v.toFixed(digits);
  }

  function findPart(id) {
    for (var i = 0; i < parts.length; i++) { if (parts[i].id === id) { return parts[i]; } }
    return null;
  }

  function closestOf(el, selector) {
    if (!el) { return null; }
    if (el.nodeType !== 1) { el = el.parentNode; }
    if (!el || typeof el.closest !== 'function') { return null; }
    return el.closest(selector);
  }

  function termKey(partId, term) { return partId + ':' + term; }

  function stageSize() {
    return { w: stage.clientWidth || 0, h: stage.clientHeight || 0 };
  }

  /* ---------- 元件 DOM ---------- */
  function termMarkup() {
    return '<button type="button" class="cs-term cs-term--pos" data-term="pos" title="正极接线柱 (+)"></button>' +
      '<button type="button" class="cs-term cs-term--neg" data-term="neg" title="负极接线柱 (-)"></button>';
  }

  function partInner(kind) {
    if (kind === 'battery12') {
      return '<div class="cs-part-body">' +
        '<span class="cs-part-badge">🔋</span>' +
        '<span class="cs-part-title">12V 电瓶</span>' +
        '<span class="cs-part-sub">汽车电瓶 · 直流</span>' +
        '<span class="cs-part-readout">0.00 A</span>' +
        '<span class="cs-part-pol cs-part-pol--pos">+</span>' +
        '<span class="cs-part-pol cs-part-pol--neg">-</span>' +
        '</div>';
    }
    if (kind === 'socket220') {
      return '<div class="cs-part-body">' +
        '<span class="cs-part-badge">🔌</span>' +
        '<span class="cs-part-title">220V 插座</span>' +
        '<span class="cs-part-sub">市电 · 高压危险</span>' +
        '<span class="cs-part-readout">0.00 A</span>' +
        '<span class="cs-part-pol cs-part-pol--pos">+</span>' +
        '<span class="cs-part-pol cs-part-pol--neg">-</span>' +
        '</div>';
    }
    if (kind === 'bulb12') {
      return '<div class="cs-bulb">' +
        '<div class="cs-bulb-glow"></div>' +
        '<div class="cs-bulb-glass"><span class="cs-bulb-filament"></span></div>' +
        '</div>' +
        '<div class="cs-part-caption"><b>12V 灯泡</b><span class="cs-part-readout">0.00 A</span></div>';
    }
    if (kind === 'switch') {
      return '<div class="cs-part-body cs-part-body--switch">' +
        '<span class="cs-part-title">开关</span>' +
        '<button type="button" class="cs-switch-lever" data-closed="false" title="点击切换通路 / 断路"><span class="cs-switch-knob"></span></button>' +
        '<span class="cs-switch-state">断开</span>' +
        '</div>';
    }
    return '<div class="cs-wire-spool"></div>' +
      '<div class="cs-part-caption"><b>导线</b><span class="cs-part-sub">0 Ω</span></div>';
  }

  function place(p, x, y) {
    var s = stageSize();
    var maxX = Math.max(0, s.w - p.w);
    var maxY = Math.max(0, s.h - p.h);
    p.x = clamp(x, 0, maxX);
    p.y = clamp(y, 0, maxY);
    p.el.style.left = p.x + 'px';
    p.el.style.top = p.y + 'px';
  }

  function findFreeSpot(w, h) {
    var s = stageSize();
    var stepX = 152;
    var stepY = 118;
    for (var row = 0; row < 8; row++) {
      for (var col = 0; col < 6; col++) {
        var x = 20 + col * stepX;
        var y = 14 + row * stepY;
        if (x + w > s.w - 8) { continue; }
        if (y + h > s.h - 8) { continue; }
        var free = true;
        for (var i = 0; i < parts.length; i++) {
          var q = parts[i];
          if (x < q.x + q.w + 16 && x + w + 16 > q.x && y < q.y + q.h + 14 && y + h + 14 > q.y) { free = false; break; }
        }
        if (free) { return { x: x, y: y }; }
      }
    }
    return {
      x: clamp(20 + Math.random() * 200, 0, Math.max(0, s.w - w)),
      y: clamp(20 + Math.random() * 160, 0, Math.max(0, s.h - h))
    };
  }

  function addPart(kind, x, y, fromCenter) {
    var def = KINDS[kind];
    if (!def) { return null; }
    var p = {
      id: 'p' + (++uid),
      kind: kind,
      x: 0, y: 0,
      w: def.w, h: def.h,
      burnt: false,
      closed: false,
      _v: 0, _i: 0, _p: 0
    };
    var el = document.createElement('div');
    el.className = 'cs-part cs-part--' + kind;
    el.setAttribute('data-kind', kind);
    el.setAttribute('data-part-id', p.id);
    el.innerHTML = partInner(kind) + termMarkup();
    partsLayer.appendChild(el);
    p.el = el;
    p.terms = {
      pos: el.querySelector('.cs-term[data-term="pos"]'),
      neg: el.querySelector('.cs-term[data-term="neg"]')
    };
    p.readoutEl = el.querySelector('.cs-part-readout');
    p.w = el.offsetWidth || def.w;
    p.h = el.offsetHeight || def.h;
    parts.push(p);

    var pos;
    if (typeof x === 'number' && typeof y === 'number') {
      pos = fromCenter ? { x: x - p.w / 2, y: y - p.h / 2 } : { x: x, y: y };
    } else {
      pos = findFreeSpot(p.w, p.h);
    }
    place(p, pos.x, pos.y);
    if (emptyEl) { emptyEl.hidden = true; }
    requestSolve();
    solveNow();
    return p.id;
  }

  function removePart(p) {
    if (!p) { return; }
    for (var i = wires.length - 1; i >= 0; i--) {
      var w = wires[i];
      if (w.a.partId === p.id || w.b.partId === p.id) {
        detachWire(w);
        wires.splice(i, 1);
      }
    }
    if (p.el && p.el.parentNode) { p.el.parentNode.removeChild(p.el); }
    var idx = parts.indexOf(p);
    if (idx >= 0) { parts.splice(idx, 1); }
    if (selection && selection.partId === p.id) { clearSelection(); }
    if (emptyEl) { emptyEl.hidden = parts.length > 0; }
    requestSolve();
    solveNow();
  }

  /* ---------- 导线 ---------- */
  function makeSvgPath(cls) {
    var el = document.createElementNS(SVG_NS, 'path');
    el.setAttribute('class', cls);
    return el;
  }

  function updateWire(w) {
    if (!w.el) { return; }
    var pa = findPart(w.a.partId);
    var pb = findPart(w.b.partId);
    if (!pa || !pb || !pa.terms || !pb.terms) { return; }
    var ta = pa.terms[w.a.term];
    var tb = pb.terms[w.b.term];
    if (!ta || !tb) { return; }
    var sr = stage.getBoundingClientRect();
    var ar = ta.getBoundingClientRect();
    var br = tb.getBoundingClientRect();
    var x1 = ar.left + ar.width / 2 - sr.left;
    var y1 = ar.top + ar.height / 2 - sr.top;
    var x2 = br.left + br.width / 2 - sr.left;
    var y2 = br.top + br.height / 2 - sr.top;
    var d = 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1);
    w.glow.setAttribute('d', d);
    w.base.setAttribute('d', d);
    w.flow.setAttribute('d', d);
    w.hit.setAttribute('d', d);
  }

  function addWire(a, b) {
    var w = {
      id: 'w' + (++wid),
      a: { partId: a.partId, term: a.term },
      b: { partId: b.partId, term: b.term },
      _live: false
    };
    var g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'cs-wire-group');
    g.setAttribute('data-wire-id', w.id);
    w.glow = makeSvgPath('cs-wire-glow');
    w.base = makeSvgPath('cs-wire');
    w.flow = makeSvgPath('cs-wire-flow');
    w.hit = makeSvgPath('cs-wire-hit');
    w.hit.setAttribute('data-wire-id', w.id);
    w.hit.setAttribute('data-part-a', a.partId);
    w.hit.setAttribute('data-term-a', a.term);
    w.hit.setAttribute('data-part-b', b.partId);
    w.hit.setAttribute('data-term-b', b.term);
    g.appendChild(w.glow);
    g.appendChild(w.base);
    g.appendChild(w.flow);
    g.appendChild(w.hit);
    svg.appendChild(g);
    w.el = g;
    wires.push(w);
    updateWire(w);
    return w;
  }

  function detachWire(w) {
    if (w.el && w.el.parentNode) { w.el.parentNode.removeChild(w.el); }
    w.el = null;
  }

  function wireExists(a, b) {
    for (var i = 0; i < wires.length; i++) {
      var w = wires[i];
      if (w.a.partId === a.partId && w.a.term === a.term && w.b.partId === b.partId && w.b.term === b.term) { return true; }
      if (w.a.partId === b.partId && w.a.term === b.term && w.b.partId === a.partId && w.b.term === a.term) { return true; }
    }
    return false;
  }

  function deleteWireById(id) {
    for (var i = 0; i < wires.length; i++) {
      if (wires[i].id === id) {
        detachWire(wires[i]);
        wires.splice(i, 1);
        requestSolve();
        solveNow();
        toast('导线已删除', 'ok');
        return;
      }
    }
  }

  /* ---------- 高斯消元求解线性方程组 ---------- */
  function gauss(A, b) {
    var n = b.length;
    var M = [];
    var i, j, c, r, k, piv, tmp, d, f, x;
    for (i = 0; i < n; i++) {
      var row = new Float64Array(n + 1);
      for (j = 0; j < n; j++) { row[j] = A[i][j]; }
      row[n] = b[i];
      M.push(row);
    }
    for (c = 0; c < n; c++) {
      piv = c;
      for (r = c + 1; r < n; r++) {
        if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) { piv = r; }
      }
      if (Math.abs(M[piv][c]) < 1e-12) { continue; }
      if (piv !== c) { tmp = M[c]; M[c] = M[piv]; M[piv] = tmp; }
      d = M[c][c];
      for (k = c; k <= n; k++) { M[c][k] = M[c][k] / d; }
      for (r = 0; r < n; r++) {
        if (r === c) { continue; }
        f = M[r][c];
        if (!f) { continue; }
        for (k = c; k <= n; k++) { M[r][k] = M[r][k] - f * M[c][k]; }
      }
    }
    x = new Float64Array(n);
    for (i = 0; i < n; i++) { x[i] = M[i][n] || 0; }
    return x;
  }

  /* ---------- 电路求解（节点并查集 + 诺顿等效 + 节点电压法） ---------- */
  function solve(depth) {
    depth = depth || 0;
    var i, p, w;

    if (!parts.length) {
      metrics = { voltage: 0, current: 0, power: 0, status: 'idle', shorted: false, bulbs: [], sources: [] };
      wasShort = false;
      stage.classList.remove('cs-short', 'cs-shake');
      applyMetrics();
      return;
    }

    /* 清理失效导线，避免脏引用 */
    for (i = wires.length - 1; i >= 0; i--) {
      if (!findPart(wires[i].a.partId) || !findPart(wires[i].b.partId)) {
        detachWire(wires[i]);
        wires.splice(i, 1);
      }
    }

    var parent = {};
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      parent[termKey(p.id, 'pos')] = termKey(p.id, 'pos');
      parent[termKey(p.id, 'neg')] = termKey(p.id, 'neg');
    }

    function find(k) {
      if (parent[k] === undefined) { parent[k] = k; return k; }
      var r = k;
      while (parent[r] !== r) { r = parent[r]; }
      while (parent[k] !== r) { var nx = parent[k]; parent[k] = r; k = nx; }
      return r;
    }
    function union(a, b) { var ra = find(a), rb = find(b); if (ra !== rb) { parent[rb] = ra; } }

    /* 理想导线 / 闭合开关 / 导线元件 → 合并节点 */
    for (i = 0; i < wires.length; i++) {
      w = wires[i];
      union(termKey(w.a.partId, w.a.term), termKey(w.b.partId, w.b.term));
    }
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      if ((p.kind === 'switch' && p.closed) || p.kind === 'wire') {
        union(termKey(p.id, 'pos'), termKey(p.id, 'neg'));
      }
    }

    var rowOf = {};
    var rows = [];
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      var rp = find(termKey(p.id, 'pos'));
      var rn = find(termKey(p.id, 'neg'));
      if (rowOf[rp] === undefined) { rowOf[rp] = rows.length; rows.push(rp); }
      if (rowOf[rn] === undefined) { rowOf[rn] = rows.length; rows.push(rn); }
    }
    var n = rows.length;
    var G = [];
    var B = [];
    for (i = 0; i < n; i++) { G.push(new Float64Array(n)); B.push(0); }

    function rowIdx(k) { return rowOf[find(k)]; }
    function addG(ka, kb, g) {
      var ia = rowIdx(ka), ib = rowIdx(kb);
      if (ia === ib) { return; }
      G[ia][ia] += g;
      G[ib][ib] += g;
      G[ia][ib] -= g;
      G[ib][ia] -= g;
    }
    function inject(ka, amp) { B[rowIdx(ka)] += amp; }

    var sources = [];
    var bulbs = [];
    var branchPairs = [];

    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      if (p.kind === 'battery12' || p.kind === 'socket220') {
        var emf = KINDS[p.kind].emf;
        var rint = KINDS[p.kind].rInt;
        var kpos = termKey(p.id, 'pos');
        var kneg = termKey(p.id, 'neg');
        if (find(kpos) === find(kneg)) {
          /* 正负极被导线直接连通 → 短路，电流 = 电动势 / 内阻 */
          sources.push({ part: p, emf: emf, rInt: rint, shorted: true, current: emf / rint, vTerm: 0 });
        } else {
          addG(kpos, kneg, 1 / rint);
          inject(kpos, emf / rint);
          inject(kneg, -emf / rint);
          branchPairs.push([rowIdx(kpos), rowIdx(kneg)]);
          sources.push({ part: p, emf: emf, rInt: rint, shorted: false, kpos: kpos, kneg: kneg, current: 0, vTerm: 0 });
        }
      } else if (p.kind === 'bulb12' && !p.burnt) {
        bulbs.push({ part: p, kpos: termKey(p.id, 'pos'), kneg: termKey(p.id, 'neg'), v: 0, i: 0, pw: 0 });
        addG(termKey(p.id, 'pos'), termKey(p.id, 'neg'), 1 / BULB_R);
        branchPairs.push([rowIdx(termKey(p.id, 'pos')), rowIdx(termKey(p.id, 'neg'))]);
      }
    }

    /* 每个连通子电路选一个参考节点接地，保证矩阵可解 */
    var compParent = [];
    for (i = 0; i < n; i++) { compParent.push(i); }
    function cfind(x) {
      while (compParent[x] !== x) { compParent[x] = compParent[compParent[x]]; x = compParent[x]; }
      return x;
    }
    for (i = 0; i < branchPairs.length; i++) {
      var a0 = cfind(branchPairs[i][0]);
      var b0 = cfind(branchPairs[i][1]);
      if (a0 !== b0) { compParent[b0] = a0; }
    }
    var grounded = {};
    for (i = 0; i < n; i++) {
      var cr = cfind(i);
      if (grounded[cr] === undefined) { grounded[cr] = i; G[i][i] += GROUND_G; }
    }

    var V = gauss(G, B);
    function vAt(k) { return V[rowOf[find(k)]] || 0; }

    for (i = 0; i < parts.length; i++) {
      parts[i]._v = 0;
      parts[i]._i = 0;
      parts[i]._p = 0;
    }

    for (i = 0; i < sources.length; i++) {
      var s = sources[i];
      if (!s.shorted) {
        s.vTerm = vAt(s.kpos) - vAt(s.kneg);
        s.current = (s.emf - s.vTerm) / s.rInt;
      }
      s.part._i = s.current;
      s.part._v = s.emf;
    }

    for (i = 0; i < bulbs.length; i++) {
      var b = bulbs[i];
      b.v = vAt(b.kpos) - vAt(b.kneg);
      b.i = b.v / BULB_R;
      b.pw = b.v * b.v / BULB_R;
      b.part._v = b.v;
      b.part._i = b.i;
      b.part._p = b.pw;
    }

    /* 过载烧毁判定（电压超过额定值 1.5 倍） */
    var burnNow = [];
    for (i = 0; i < bulbs.length; i++) {
      if (Math.abs(bulbs[i].v) > BURN_V) { burnNow.push(bulbs[i].part); }
    }
    if (burnNow.length && depth < 2) {
      for (i = 0; i < burnNow.length; i++) { triggerBurn(burnNow[i]); }
      solve(depth + 1);
      return;
    }

    /* 短路判定：电源两端被直连，或干路电流爆表 */
    var shorted = false;
    for (i = 0; i < sources.length; i++) {
      if (sources[i].shorted || Math.abs(sources[i].current) > SHORT_I) { shorted = true; }
    }

    /* 仪表读数：电压取参与供电的电源电动势（同节点对去重），电流取最大干路电流 */
    var pairSeen = {};
    var voltSum = 0;
    var totalCurrent = 0;
    for (i = 0; i < sources.length; i++) {
      var s2 = sources[i];
      totalCurrent = Math.max(totalCurrent, Math.abs(s2.current));
      if (Math.abs(s2.current) > 0.02) {
        var kp = find(s2.part.id + ':pos');
        var kn = find(s2.part.id + ':neg');
        var pair = kp < kn ? kp + '|' + kn : kn + '|' + kp;
        if (!pairSeen[pair]) {
          pairSeen[pair] = true;
          voltSum += s2.emf * (s2.current >= 0 ? 1 : -1);
        }
      }
    }

    var powerSum = 0;
    var lit = false;
    for (i = 0; i < bulbs.length; i++) {
      powerSum += Math.abs(bulbs[i].pw);
      if (Math.abs(bulbs[i].v) > 0.5) { lit = true; }
    }

    var anyBurnt = false;
    for (i = 0; i < parts.length; i++) { if (parts[i].burnt) { anyBurnt = true; } }

    var status;
    if (shorted) { status = 'short'; }
    else if (anyBurnt) { status = 'burnt'; }
    else if (lit) { status = 'on'; }
    else if (sources.length && totalCurrent < 0.02) { status = 'open'; }
    else { status = 'idle'; }

    /* 判断哪些导线通电（用于流动光点） */
    var liveRoots = {};
    for (i = 0; i < bulbs.length; i++) {
      if (Math.abs(bulbs[i].i) > 0.01) {
        liveRoots[find(bulbs[i].kpos)] = 1;
        liveRoots[find(bulbs[i].kneg)] = 1;
      }
    }
    for (i = 0; i < sources.length; i++) {
      if (sources[i].shorted || Math.abs(sources[i].current) > 0.05) {
        liveRoots[find(termKey(sources[i].part.id, 'pos'))] = 1;
        liveRoots[find(termKey(sources[i].part.id, 'neg'))] = 1;
      }
    }
    for (i = 0; i < wires.length; i++) {
      w = wires[i];
      w._live = !!liveRoots[find(termKey(w.a.partId, w.a.term))];
    }

    metrics = {
      voltage: voltSum,
      current: totalCurrent,
      power: powerSum,
      status: status,
      shorted: shorted,
      bulbs: [],
      sources: []
    };
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      if (p.kind === 'bulb12') {
        metrics.bulbs.push({
          partId: p.id, v: p._v, i: p._i, p: p._p,
          burnt: !!p.burnt, lit: !p.burnt && Math.abs(p._v) > 0.5
        });
      }
      if (p.kind === 'battery12' || p.kind === 'socket220') {
        for (var si = 0; si < sources.length; si++) {
          if (sources[si].part === p) {
            metrics.sources.push({
              partId: p.id, kind: p.kind, emf: sources[si].emf,
              current: sources[si].current, vTerm: sources[si].vTerm,
              shorted: !!sources[si].shorted
            });
          }
        }
      }
    }

    applyMetrics();

    /* 短路 / 过载的告警反馈（只在状态变化时触发一次） */
    if (shorted) {
      if (!wasShort) {
        wasShort = true;
        shake();
        toast('⚡ 短路！电流爆表，导线过热', 'danger');
      }
    } else if (wasShort) {
      wasShort = false;
      stage.classList.remove('cs-shake');
    }
  }

  function statusText(state) {
    if (state === 'short') { return '⚠ 短路 · 电流爆表'; }
    if (state === 'burnt') { return '💥 灯泡烧毁'; }
    if (state === 'on') { return '通路 · 电流正常'; }
    if (state === 'open') { return '断路 · 检查开关与接线'; }
    return parts.length ? '待接入电源' : '空载 · 从左侧拖入元件';
  }

  function applyMetrics() {
    var m = metrics;
    if (elV) { elV.textContent = fmtNum(m.voltage, 2); }
    if (elA) { elA.textContent = fmtNum(m.current, 2); }
    if (elW) { elW.textContent = fmtNum(m.power, 1); }
    if (elStatus) {
      elStatus.setAttribute('data-state', m.status);
      elStatus.textContent = statusText(m.status);
    }
    stage.classList.toggle('cs-short', !!m.shorted);

    var i, p, w;
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      if (p.kind === 'bulb12') {
        var amp = Math.abs(p._i || 0);
        var lit = clamp(Math.abs(p._v || 0) / BULB_RATED_V, 0, 1.35);
        p.el.style.setProperty('--cs-lit', (0.55 + lit * 0.85).toFixed(3));
        p.el.style.setProperty('--cs-glow', (p.burnt ? 0 : clamp(lit * 1.05, 0, 1)).toFixed(3));
        p.el.classList.toggle('cs-part--on', !p.burnt && lit > 0.08);
        if (p.readoutEl) {
          p.readoutEl.textContent = p.burnt ? '已烧毁' : (amp < 0.005 ? '0.00 A' : amp.toFixed(2) + ' A');
        }
      } else if (p.kind === 'battery12' || p.kind === 'socket220') {
        var sAmp = Math.abs(p._i || 0);
        if (p.readoutEl) {
          p.readoutEl.textContent = sAmp < 0.005 ? '0.00 A' : (sAmp >= 1000 ? fmtNum(sAmp, 0) + ' A' : sAmp.toFixed(2) + ' A');
        }
        p.el.classList.toggle('cs-part--alarm', !!(m.shorted && sAmp > SHORT_I));
      }
    }

    var flowSpeed = clamp(0.95 - Math.min(Math.abs(m.current), 20) * 0.055, 0.16, 0.95);
    for (i = 0; i < wires.length; i++) {
      w = wires[i];
      if (!w.el) { continue; }
      w.el.classList.toggle('is-live', !!w._live);
      w.el.classList.toggle('is-hot', !!w._live && !!m.shorted);
      w.el.style.setProperty('--csrf', flowSpeed.toFixed(2) + 's');
    }
  }

  function solveNow() {
    dirty = false;
    try {
      solve(0);
    } catch (err) {
      console.error('[circuit-sandbox] solve failed:', err);
    }
  }

  function requestSolve() {
    dirty = true;
    startLoop();
  }

  function startLoop() {
    if (rafRunning) { return; }
    rafRunning = true;
    requestAnimationFrame(tick);
  }

  function tick() {
    if (!rafRunning) { return; }
    /* 性能：离开学习中心时停掉空转的 rAF，回来再续跑 */
    if (window.DuoBangPerf && !window.DuoBangPerf.allow('circuit', 'study')) {
      rafRunning = false;
      window.DuoBangPerf.resume('circuit', startLoop);
      return;
    }
    if (dirty) { solveNow(); }
    requestAnimationFrame(tick);
  }

  /* ---------- 动效 ---------- */
  function toast(msg, kind) {
    if (!elToast) { return; }
    elToast.textContent = msg;
    elToast.setAttribute('data-kind', kind || 'info');
    elToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { elToast.classList.remove('show'); }, 2800);
  }

  function shake() {
    stage.classList.remove('cs-shake');
    void stage.offsetWidth;
    stage.classList.add('cs-shake');
    root.classList.remove('cs-alert');
    void root.offsetWidth;
    root.classList.add('cs-alert');
    clearTimeout(alertTimer);
    alertTimer = setTimeout(function () { root.classList.remove('cs-alert'); }, 1200);
  }

  function triggerBurn(p) {
    if (p.burnt) { return; }
    p.burnt = true;
    p.el.classList.remove('cs-part--on');
    p.el.classList.add('cs-part--flash');
    if (p.readoutEl) { p.readoutEl.textContent = '烧毁'; }
    toast('💥 灯泡烧毁！电压超过额定值，灯丝已熔断', 'danger');
    shake();
    setTimeout(function () {
      if (!p.el || !p.el.parentNode) { return; }
      p.el.classList.remove('cs-part--flash');
      p.el.classList.add('cs-part--burnt');
    }, 520);
  }

  function repairBulb(p) {
    p.burnt = false;
    p.el.classList.remove('cs-part--burnt', 'cs-part--flash', 'cs-part--on');
    p.el.style.setProperty('--cs-glow', '0');
    requestSolve();
    solveNow();
    toast('🔧 已更换新灯泡', 'ok');
  }

  function toggleSwitch(p) {
    p.closed = !p.closed;
    var lever = p.el.querySelector('.cs-switch-lever');
    if (lever) { lever.setAttribute('data-closed', p.closed ? 'true' : 'false'); }
    var st = p.el.querySelector('.cs-switch-state');
    if (st) { st.textContent = p.closed ? '闭合' : '断开'; }
    p.el.classList.toggle('cs-part--closed', p.closed);
    requestSolve();
    solveNow();
    toast(p.closed ? '开关闭合 · 通路' : '开关断开 · 断路', 'ok');
  }

  /* ---------- 接线交互 ---------- */
  function clearSelection() {
    if (selection) {
      var p = findPart(selection.partId);
      if (p && p.el) {
        var t = p.el.querySelector('.cs-term[data-term="' + selection.term + '"]');
        if (t) { t.classList.remove('is-selected'); }
      }
    }
    selection = null;
  }

  function handleTerminalClick(p, term, termEl) {
    if (!p || !termEl) { return; }
    if (!selection) {
      selection = { partId: p.id, term: term };
      termEl.classList.add('is-selected');
      return;
    }
    if (selection.partId === p.id && selection.term === term) {
      clearSelection();
      return;
    }
    var from = selection;
    var target = { partId: p.id, term: term };
    clearSelection();
    if (wireExists(from, target)) {
      toast('这两个接线柱已经连好了', 'warn');
      return;
    }
    addWire(from, target);
    requestSolve();
    solveNow();
    toast('导线已连接', 'ok');
  }

  /* ---------- 拖拽 ---------- */
  function markMoved() {
    suppressClick = true;
    clearTimeout(suppressTimer);
    suppressTimer = setTimeout(function () { suppressClick = false; }, 320);
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') { return; }
    var partEl = closestOf(e.target, '.cs-part');
    if (!partEl) { return; }
    if (closestOf(e.target, '.cs-term') || closestOf(e.target, '.cs-switch-lever')) { return; }
    var p = findPart(partEl.getAttribute('data-part-id'));
    if (!p) { return; }
    e.preventDefault();
    var sr = stage.getBoundingClientRect();
    dragState = {
      part: p,
      ox: (e.clientX - sr.left) - p.x,
      oy: (e.clientY - sr.top) - p.y,
      sx: e.clientX,
      sy: e.clientY,
      pointerId: e.pointerId
    };
    p.el.classList.add('is-dragging');
    try { p.el.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
  }

  function onPointerMove(e) {
    if (!dragState) { return; }
    var d = dragState;
    if (!d.part.el || !d.part.el.parentNode) { dragState = null; return; }
    if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4) { markMoved(); }
    var sr = stage.getBoundingClientRect();
    place(d.part, e.clientX - sr.left - d.ox, e.clientY - sr.top - d.oy);
    for (var i = 0; i < wires.length; i++) {
      var w = wires[i];
      if (w.a.partId === d.part.id || w.b.partId === d.part.id) { updateWire(w); }
    }
  }

  function onPointerUp() {
    if (!dragState) { return; }
    var d = dragState;
    if (d.part.el) {
      d.part.el.classList.remove('is-dragging');
      try { d.part.el.releasePointerCapture(d.pointerId); } catch (err) { /* noop */ }
    }
    dragState = null;
  }

  /* ---------- 清空 ---------- */
  function clearAll() {
    while (wires.length) {
      var w = wires.pop();
      detachWire(w);
    }
    while (parts.length) {
      var p = parts.pop();
      if (p.el && p.el.parentNode) { p.el.parentNode.removeChild(p.el); }
    }
    selection = null;
    wasShort = false;
    stage.classList.remove('cs-shake', 'cs-short');
    root.classList.remove('cs-alert');
    if (emptyEl) { emptyEl.hidden = false; }
    var i;
    for (i = 0; i < parts.length; i++) { /* noop */ }
    metrics = { voltage: 0, current: 0, power: 0, status: 'idle', shorted: false, bulbs: [], sources: [] };
    applyMetrics();
    toast('🧹 画布已清空', 'ok');
  }

  /* ---------- 布局 ---------- */
  function relayout() {
    var s = stageSize();
    if (s.w < 40 || s.h < 40) { return; }
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.w = p.el.offsetWidth || p.w;
      p.h = p.el.offsetHeight || p.h;
      p.x = clamp(p.x, 0, Math.max(0, s.w - p.w));
      p.y = clamp(p.y, 0, Math.max(0, s.h - p.h));
      p.el.style.left = p.x + 'px';
      p.el.style.top = p.y + 'px';
    }
    for (var j = 0; j < wires.length; j++) {
      var w = wires[j];
      if (w.el) { updateWire(w); }
    }
  }

  /* ---------- 事件绑定 ---------- */
  partsLayer.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  partsLayer.addEventListener('click', function (e) {
    if (suppressClick) { return; }
    var termEl = closestOf(e.target, '.cs-term');
    if (termEl) {
      var host = closestOf(termEl, '.cs-part');
      if (!host) { return; }
      var p = findPart(host.getAttribute('data-part-id'));
      handleTerminalClick(p, termEl.getAttribute('data-term'), termEl);
      return;
    }
    var lever = closestOf(e.target, '.cs-switch-lever');
    if (lever) {
      var host2 = closestOf(lever, '.cs-part');
      if (!host2) { return; }
      var sp = findPart(host2.getAttribute('data-part-id'));
      if (sp && sp.kind === 'switch') { toggleSwitch(sp); }
    }
  });

  partsLayer.addEventListener('dblclick', function (e) {
    var host = closestOf(e.target, '.cs-part');
    if (!host) { return; }
    var p = findPart(host.getAttribute('data-part-id'));
    if (p && p.kind === 'bulb12' && p.burnt) {
      e.preventDefault();
      repairBulb(p);
    }
  });

  partsLayer.addEventListener('contextmenu', function (e) {
    var host = closestOf(e.target, '.cs-part');
    if (!host) { return; }
    e.preventDefault();
    var p = findPart(host.getAttribute('data-part-id'));
    if (!p) { return; }
    removePart(p);
    toast('已移除元件', 'ok');
  });

  svg.addEventListener('dblclick', function (e) {
    var hit = closestOf(e.target, '.cs-wire-hit');
    if (!hit) { return; }
    e.preventDefault();
    deleteWireById(hit.getAttribute('data-wire-id'));
  });

  svg.addEventListener('contextmenu', function (e) {
    var hit = closestOf(e.target, '.cs-wire-hit');
    if (!hit) { return; }
    e.preventDefault();
    deleteWireById(hit.getAttribute('data-wire-id'));
  });

  if (btnClear) {
    btnClear.addEventListener('click', function (e) {
      e.preventDefault();
      clearAll();
    });
  }

  if (palette) {
    palette.addEventListener('click', function (e) {
      var item = closestOf(e.target, '.cs-palette-item');
      if (!item) { return; }
      addPart(item.getAttribute('data-kind'));
    });
    palette.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') { return; }
      var item = closestOf(e.target, '.cs-palette-item');
      if (!item) { return; }
      e.preventDefault();
      addPart(item.getAttribute('data-kind'));
    });
    palette.addEventListener('dragstart', function (e) {
      var item = closestOf(e.target, '.cs-palette-item');
      if (!item) { return; }
      try {
        e.dataTransfer.setData('text/plain', item.getAttribute('data-kind'));
        e.dataTransfer.effectAllowed = 'copy';
      } catch (err) { /* noop */ }
    });
  }

  stage.addEventListener('dragover', function (e) {
    e.preventDefault();
    try { e.dataTransfer.dropEffect = 'copy'; } catch (err) { /* noop */ }
    stage.classList.add('cs-dragover');
  });

  stage.addEventListener('dragleave', function (e) {
    if (!stage.contains(e.relatedTarget)) { stage.classList.remove('cs-dragover'); }
  });

  stage.addEventListener('drop', function (e) {
    e.preventDefault();
    stage.classList.remove('cs-dragover');
    var kind = '';
    try { kind = e.dataTransfer.getData('text/plain'); } catch (err) { kind = ''; }
    if (!KINDS[kind]) { return; }
    var sr = stage.getBoundingClientRect();
    addPart(kind, e.clientX - sr.left, e.clientY - sr.top, true);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && selection) { clearSelection(); }
  });

  window.addEventListener('resize', duobangThrottle(function () { relayout(); }, 200));

  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { relayout(); });
    ro.observe(stage);
  }

  var studyTab = document.getElementById('studyTab');
  function ensureLayout() {
    relayout();
    requestSolve();
    startLoop();
  }
  if (studyTab && window.MutationObserver) {
    var tabObserver = new MutationObserver(function () {
      if (studyTab.classList.contains('active')) {
        setTimeout(ensureLayout, 60);
        setTimeout(ensureLayout, 320);
      }
    });
    tabObserver.observe(studyTab, { attributes: true, attributeFilter: ['class'] });
  }
  if (studyTab && studyTab.classList.contains('active')) { setTimeout(ensureLayout, 60); }
  window.addEventListener('load', function () { setTimeout(ensureLayout, 120); });
  setTimeout(ensureLayout, 200);

  /* ---------- 对外调试 API（也便于自动化验收） ---------- */
  window.__circuitSandbox = {
    version: 1,
    addPart: function (kind, x, y) { return addPart(kind, x, y, false); },
    connect: function (partIdA, termA, partIdB, termB) {
      var idA = (partIdA && typeof partIdA === 'object') ? partIdA.id : partIdA;
      var idB = (partIdB && typeof partIdB === 'object') ? partIdB.id : partIdB;
      if (!findPart(idA) || !findPart(idB)) { return null; }
      var w = addWire(
        { partId: idA, term: termA || 'pos' },
        { partId: idB, term: termB || 'neg' }
      );
      requestSolve();
      solveNow();
      return w.id;
    },
    toggleSwitch: function (partId) {
      var p = findPart(partId);
      if (!p || p.kind !== 'switch') { return false; }
      toggleSwitch(p);
      return true;
    },
    clear: function () { clearAll(); },
    solve: function () { requestSolve(); solveNow(); },
    metrics: function () { return JSON.parse(JSON.stringify(metrics)); },
    parts: function () {
      return parts.map(function (p) {
        return { id: p.id, kind: p.kind, x: p.x, y: p.y, w: p.w, h: p.h, burnt: !!p.burnt, closed: !!p.closed };
      });
    },
    wires: function () {
      return wires.map(function (w) {
        return { id: w.id, a: { partId: w.a.partId, term: w.a.term }, b: { partId: w.b.partId, term: w.b.term } };
      });
    }
  };

  startLoop();
})();
/* ===== CIRCUIT SANDBOX MODULE (end) ===== */
