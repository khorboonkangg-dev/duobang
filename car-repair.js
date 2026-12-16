/* ============================================================
   DuoBang 多帮 · CAR REPAIR WORKBENCH 维修工作台
   源: index.html 第 32418-33890 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ===== CAR REPAIR WORKBENCH SCRIPT (start) ===== */
(function () {
  'use strict';

  if (window.__dbCarRepair) return;

  var MOUNT_ID = 'carRepairWorkbench';
  var SAVE_KEY = 'duobang_car_repair_v1';

  var root = document.getElementById(MOUNT_ID);
  if (!root) return;
  var crw = document.getElementById('crwRoot');
  if (!crw) return;

  function byId(id) { return document.getElementById(id); }

  var el = {
    avatar: byId('crwAvatar'),
    customer: byId('crwCustomer'),
    car: byId('crwCarName'),
    symptom: byId('crwSymptom'),
    timerWrap: byId('crwTimerWrap'),
    timerIcon: byId('crwTimerIcon'),
    timer: byId('crwTimer'),
    timerBar: byId('crwTimerBar'),
    reward: byId('crwReward'),
    wallet: byId('crwWallet'),
    trust: byId('crwTrust'),
    dots: byId('crwDots'),
    roundText: byId('crwRoundText'),
    stage: byId('crwStage'),
    canvas: byId('crwCanvas'),
    parts: byId('crwParts'),
    hint: byId('crwHint'),
    toolMeter: byId('crwToolMeter'),
    toolWrench: byId('crwToolWrench'),
    toolSpare: byId('crwToolSpare'),
    spareCount: byId('crwSpareCount'),
    meterMode: byId('crwMeterMode'),
    meterValue: byId('crwMeterValue'),
    meterStatus: byId('crwMeterStatus'),
    meterHint: byId('crwMeterHint'),
    stepDiag: byId('crwStepDiag'),
    stepFix: byId('crwStepFix'),
    stepTest: byId('crwStepTest'),
    log: byId('crwLog'),
    status: byId('crwStatus'),
    accept: byId('crwAccept'),
    test: byId('crwTest'),
    reset: byId('crwReset'),
    result: byId('crwResult'),
    resultIcon: byId('crwResultIcon'),
    resultTitle: byId('crwResultTitle'),
    resultDesc: byId('crwResultDesc'),
    resultStats: byId('crwResultStats'),
    resultNext: byId('crwResultNext'),
    toast: byId('crwToast')
  };

  if (!el.stage || !el.canvas || !el.parts || !el.accept || !el.test) return;

  var ctx = el.canvas.getContext('2d');
  if (!ctx) return;

  /* ---------------- data ---------------- */
  var PARTS = [
    {
      id: 'battery', name: '蓄电池', icon: '🔋', x: 0.17, y: 0.30, mode: '直流电压 · V',
      ok: '12.6V', okText: '电压正常', bad: '9.8V', badText: '电压过低，无法带动起动机',
      fix: 'replace', fixText: '更换蓄电池'
    },
    {
      id: 'fuse', name: '保险丝盒', icon: '🧰', x: 0.50, y: 0.26, mode: '通断档 · Ω',
      ok: '0.4Ω', okText: '保险丝导通正常', bad: '断路', badText: '主保险丝熔断，启动电路断路',
      fix: 'replace', fixText: '更换保险丝'
    },
    {
      id: 'spark', name: '火花塞', icon: '⚡', x: 0.83, y: 0.30, mode: '跳火测试',
      ok: '跳火正常', okText: '火花塞跳火正常', bad: '无跳火', badText: '电极积碳，无法点火',
      fix: 'replace', fixText: '更换火花塞'
    },
    {
      id: 'starter', name: '启动马达', icon: '⚙️', x: 0.32, y: 0.74, mode: '电阻档 · Ω',
      ok: '0.4Ω', okText: '线圈阻值正常', bad: '3.6Ω', badText: '接线柱松动，接触电阻过大',
      fix: 'tighten', fixText: '紧固接线柱'
    },
    {
      id: 'alternator', name: '发电机', icon: '🌀', x: 0.68, y: 0.74, mode: '直流电压 · V',
      ok: '14.2V', okText: '充电电压正常', bad: '11.8V', badText: '皮带张紧度不足，发电不稳',
      fix: 'tighten', fixText: '调整皮带并紧固'
    }
  ];
  var PART_MAP = {};
  PARTS.forEach(function (p) { PART_MAP[p.id] = p; });

  var ORDERS = [
    { customer: '顾客 A', initial: 'A', car: '2016 Perodua Myvi', symptom: '发动机无法启动，仪表盘灯光昏暗', fault: 'battery', time: 100, reward: 50 },
    { customer: '顾客 B', initial: 'B', car: '2018 Proton Saga', symptom: '拧钥匙只听见“咔哒”一声，起动机没反应', fault: 'starter', time: 90, reward: 60 },
    { customer: '顾客 C', initial: 'C', car: '2015 Honda City', symptom: '全车突然断电，启动电路没有电', fault: 'fuse', time: 90, reward: 75 },
    { customer: '顾客 D', initial: 'D', car: '2019 Toyota Vios', symptom: '怠速抖动，电瓶指示灯时亮时灭', fault: 'alternator', time: 85, reward: 80 },
    { customer: '顾客 E', initial: 'E', car: '2017 Mazda 2', symptom: '启动困难，发动机缺缸抖动', fault: 'spark', time: 80, reward: 100 }
  ];

  var state = {
    money: 0,
    trust: 100,
    round: 1,
    roundSuccess: 0,
    roundFail: 0,
    results: [],
    orderIndex: 0,
    currentOrder: null,
    active: false,
    finished: false,
    orderSolved: false,
    overlayMode: '',
    overlayPaused: false,
    docHidden: false,
    tabHidden: true,
    remaining: 0,
    total: 0,
    lastTick: 0,
    diagnosed: {},
    fixed: {},
    spare: 3,
    activeTool: 'meter',
    timerId: 0,
    toastTimer: 0,
    penaltyTimer: 0
  };

  var partEls = {};
  var geo = null;
  var layoutRaf = 0;

  /* ---------------- audio ---------------- */
  var audioCtx = null;

  function getAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended' && audioCtx.resume) {
        var p = audioCtx.resume();
        if (p && p.catch) p.catch(function () {});
      }
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    var c = getAudio();
    if (!c) return;
    try {
      var t0 = c.currentTime;
      var dur2 = dur || 0.08;
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slideTo) {
        try { osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur2); } catch (e1) {}
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.03), t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur2);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur2 + 0.04);
    } catch (e2) {}
  }

  function playBeep(freq, dur) { tone(freq || 760, dur || 0.07, 'square', 0.028); }
  function playProbe(isFault) {
    if (isFault) {
      tone(520, 0.09, 'square', 0.028);
      setTimeout(function () { tone(360, 0.12, 'square', 0.026); }, 110);
    } else {
      tone(880, 0.06, 'sine', 0.03);
    }
  }
  function playClank() {
    tone(170, 0.06, 'triangle', 0.05, 110);
    setTimeout(function () { tone(120, 0.09, 'triangle', 0.04, 90); }, 70);
  }
  function playFix() {
    tone(660, 0.08, 'triangle', 0.05);
    setTimeout(function () { tone(880, 0.1, 'triangle', 0.05); }, 90);
    setTimeout(function () { tone(1180, 0.14, 'triangle', 0.045); }, 190);
  }
  function playBuzz() {
    if (!getAudio()) return;
    tone(160, 0.18, 'sawtooth', 0.05);
    setTimeout(function () { tone(120, 0.22, 'sawtooth', 0.05); }, 160);
  }
  function playChime() {
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { tone(f, 0.22, 'sine', 0.05); }, i * 120);
    });
  }
  function playEngine() {
    var c = getAudio();
    if (!c) return;
    try {
      var t = c.currentTime;
      var starter = c.createOscillator();
      var sg = c.createGain();
      starter.type = 'sawtooth';
      starter.frequency.setValueAtTime(70, t);
      starter.frequency.linearRampToValueAtTime(180, t + 0.35);
      sg.gain.setValueAtTime(0.0001, t);
      sg.gain.linearRampToValueAtTime(0.05, t + 0.05);
      sg.gain.linearRampToValueAtTime(0.0001, t + 0.5);
      starter.connect(sg);
      sg.connect(c.destination);
      starter.start(t);
      starter.stop(t + 0.56);

      var rumble = c.createOscillator();
      var rumble2 = c.createOscillator();
      var rg = c.createGain();
      var filter = c.createBiquadFilter();
      rumble.type = 'sawtooth';
      rumble.frequency.setValueAtTime(46, t + 0.28);
      rumble2.type = 'square';
      rumble2.frequency.setValueAtTime(92, t + 0.28);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, t + 0.28);
      rg.gain.setValueAtTime(0.0001, t + 0.28);
      rg.gain.linearRampToValueAtTime(0.07, t + 0.45);
      rg.gain.setValueAtTime(0.07, t + 0.9);
      rg.gain.linearRampToValueAtTime(0.0001, t + 1.35);
      rumble.connect(filter);
      rumble2.connect(filter);
      filter.connect(rg);
      rg.connect(c.destination);
      rumble.start(t + 0.28);
      rumble.stop(t + 1.4);
      rumble2.start(t + 0.28);
      rumble2.stop(t + 1.4);

      var rev = c.createOscillator();
      var vg = c.createGain();
      rev.type = 'sawtooth';
      rev.frequency.setValueAtTime(60, t + 0.55);
      rev.frequency.linearRampToValueAtTime(140, t + 0.9);
      rev.frequency.linearRampToValueAtTime(70, t + 1.3);
      vg.gain.setValueAtTime(0.0001, t + 0.55);
      vg.gain.linearRampToValueAtTime(0.045, t + 0.62);
      vg.gain.linearRampToValueAtTime(0.0001, t + 1.35);
      rev.connect(vg);
      vg.connect(c.destination);
      rev.start(t + 0.55);
      rev.stop(t + 1.4);
    } catch (e) {}
  }

  /* ---------------- persistence / utils ---------------- */
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }

  function loadSave() {
    try {
      var raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return;
      state.money = Math.max(0, num(d.money, 0));
      state.trust = Math.min(100, Math.max(0, num(d.trust, 100)));
      state.round = Math.max(1, num(d.round, 1));
    } catch (e) {}
  }

  function persist() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify({
        version: 1,
        money: state.money,
        trust: state.trust,
        round: state.round,
        updated: Date.now()
      }));
    } catch (e) {}
  }

  function fmt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function setStatus(text, toneName) {
    el.status.textContent = text;
    el.status.className = 'crw-status' + (toneName ? ' is-' + toneName : '');
  }

  function setHint(text) {
    el.hint.textContent = text;
    el.hint.title = text;
  }

  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, 2200);
  }

  function addLog(icon, text) {
    var li = document.createElement('li');
    var ic = document.createElement('span');
    ic.className = 'crw-log-ico';
    ic.textContent = icon;
    var tx = document.createElement('span');
    tx.textContent = text;
    li.appendChild(ic);
    li.appendChild(tx);
    el.log.insertBefore(li, el.log.firstChild);
    while (el.log.children.length > 6) el.log.removeChild(el.log.lastChild);
  }

  function updateStats() {
    el.wallet.textContent = '$' + state.money;
    el.trust.textContent = String(state.trust);
  }

  function studyVisible() {
    var tab = document.getElementById('studyTab');
    return !!(tab && tab.classList.contains('active'));
  }

  function isPaused() {
    return state.docHidden || state.tabHidden || state.overlayPaused;
  }

  /* ---------------- parts ---------------- */
  function buildParts() {
    el.parts.innerHTML = '';
    PARTS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'crw-part';
      b.id = 'crwPart_' + p.id;
      b.setAttribute('data-part', p.id);
      b.setAttribute('aria-label', p.name + '，使用当前工具交互');
      b.title = p.name + ' · 点击使用当前工具';

      var ic = document.createElement('span');
      ic.className = 'crw-part-icon';
      ic.textContent = p.icon;
      var nm = document.createElement('span');
      nm.className = 'crw-part-name';
      nm.textContent = p.name;
      var flag = document.createElement('span');
      flag.className = 'crw-part-flag';
      flag.setAttribute('aria-hidden', 'true');

      b.appendChild(ic);
      b.appendChild(nm);
      b.appendChild(flag);
      b.addEventListener('click', function () { onPartClick(p.id); });
      b.addEventListener('dragover', function (e) {
        if (!state.active || state.finished) return;
        e.preventDefault();
        b.classList.add('is-drop');
        try { e.dataTransfer.dropEffect = 'copy'; } catch (err) {}
      });
      b.addEventListener('dragleave', function () { b.classList.remove('is-drop'); });
      b.addEventListener('drop', function (e) {
        e.preventDefault();
        b.classList.remove('is-drop');
        if (!state.active || state.finished) return;
        useSpare(p.id);
      });

      partEls[p.id] = b;
      el.parts.appendChild(b);
    });
  }

  function positionParts() {
    if (!geo) return;
    PARTS.forEach(function (p) {
      var b = partEls[p.id];
      var pos = geo.parts[p.id];
      if (!b || !pos) return;
      b.style.left = pos.x.toFixed(1) + 'px';
      b.style.top = pos.y.toFixed(1) + 'px';
    });
  }

  function updatePartUI(partId) {
    var b = partEls[partId];
    if (!b || !state.currentOrder) return;
    var fault = state.currentOrder.fault === partId;
    var diagnosed = !!state.diagnosed[partId];
    var fixed = !!state.fixed[partId];
    b.classList.toggle('is-fault', !fixed && diagnosed && fault);
    b.classList.toggle('is-fixed', fixed);
    b.classList.toggle('is-ok', !fixed && diagnosed && !fault);
    var flag = b.querySelector('.crw-part-flag');
    if (flag) {
      flag.className = 'crw-part-flag';
      flag.textContent = '';
      if (fixed) {
        flag.classList.add('is-ok');
        flag.textContent = '✓';
      } else if (diagnosed && fault) {
        flag.classList.add('is-fault');
        flag.textContent = '!';
      }
    }
  }

  function resetParts() {
    PARTS.forEach(function (p) {
      var b = partEls[p.id];
      if (!b) return;
      b.classList.remove('is-fault', 'is-fixed', 'is-ok', 'is-drop', 'is-wrong');
      var flag = b.querySelector('.crw-part-flag');
      if (flag) {
        flag.className = 'crw-part-flag';
        flag.textContent = '';
      }
    });
  }

  /* ---------------- meter / steps ---------------- */
  function resetMeter() {
    el.meterMode.textContent = '待检测';
    el.meterValue.textContent = '--';
    el.meterValue.className = 'crw-meter-value';
    el.meterStatus.textContent = '选择一个部件开始检测';
    el.meterStatus.className = 'crw-meter-status';
    el.meterHint.textContent = '提示：正常蓄电池电压约 12.6V；启动马达线圈约 0.4Ω';
  }

  function applyStep(li, done, next, n) {
    if (!li) return;
    li.classList.toggle('done', !!done);
    li.classList.toggle('is-next', !done && !!next);
    var i = li.querySelector('i');
    if (i) i.textContent = done ? '✓' : String(n);
  }

  function renderSteps() {
    if (!state.currentOrder) return;
    var o = state.currentOrder;
    var diag = !!state.diagnosed[o.fault];
    var fix = !!state.fixed[o.fault];
    var test = !!state.orderSolved;
    applyStep(el.stepDiag, diag, !diag, 1);
    applyStep(el.stepFix, fix, diag && !fix, 2);
    applyStep(el.stepTest, test, fix && !test, 3);
  }

  /* ---------------- timer ---------------- */
  function updateTimerUI() {
    if (!state.currentOrder) return;
    el.timer.textContent = fmt(state.remaining);
    var pct = state.total ? (state.remaining / state.total) * 100 : 0;
    el.timerBar.style.width = Math.max(0, Math.min(100, pct)) + '%';
    var running = state.active && !state.finished;
    el.timerWrap.classList.toggle('is-warn', running && pct <= 30 && pct > 10);
    el.timerWrap.classList.toggle('is-danger', running && pct <= 10);
    el.timerWrap.classList.toggle('is-paused', running && isPaused());
    el.timerIcon.textContent = running && isPaused() ? '⏸️' : '⏱️';
  }

  function startTimer() {
    stopTimer();
    state.lastTick = performance.now();
    state.timerId = window.setInterval(tick, 200);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = 0;
    }
  }

  function tick() {
    var now = performance.now();
    var dt = now - state.lastTick;
    state.lastTick = now;
    if (!state.active || state.finished) return;
    if (isPaused()) { updateTimerUI(); return; }
    if (dt > 1500) dt = 1500;
    if (dt < 0) dt = 0;
    state.remaining = Math.max(0, state.remaining - dt);
    updateTimerUI();
    if (state.remaining <= 0) timeoutOrder();
  }

  /* ---------------- tools ---------------- */
  function renderToolUI() {
    [[el.toolMeter, 'meter'], [el.toolWrench, 'wrench'], [el.toolSpare, 'spare']].forEach(function (pair) {
      var on = state.activeTool === pair[1];
      pair[0].classList.toggle('is-active', on);
      pair[0].setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    crw.setAttribute('data-tool', state.activeTool);
  }

  function updateToolDisabled() {
    var off = !state.active || state.finished;
    el.toolMeter.disabled = off;
    el.toolWrench.disabled = off;
    el.toolSpare.disabled = off || state.spare <= 0;
    el.toolSpare.setAttribute('draggable', !off && state.spare > 0 ? 'true' : 'false');
    el.spareCount.textContent = '×' + state.spare;
  }

  function selectTool(tool, silent) {
    if (!state.active || state.finished) {
      if (!silent) toast('先点「接单开工」开始这一单');
      return;
    }
    if (tool === 'spare' && state.spare <= 0) {
      if (!silent) toast('备用零件已经用完了');
      return;
    }
    state.activeTool = tool;
    renderToolUI();
  }

  function onPartClick(partId) {
    if (!state.currentOrder) return;
    if (!state.active) { toast('先点「接单开工」开始这一单'); return; }
    if (state.finished) return;
    if (state.fixed[partId]) { toast(PART_MAP[partId].name + ' 已经修好了'); return; }
    if (state.activeTool === 'meter') probe(partId);
    else if (state.activeTool === 'wrench') useWrench(partId);
    else useSpare(partId);
  }

  function probe(partId) {
    var o = state.currentOrder;
    if (!o) return;
    var p = PART_MAP[partId];
    var fault = o.fault === partId;
    state.diagnosed[partId] = true;

    el.meterMode.textContent = p.mode;
    el.meterValue.textContent = fault ? p.bad : p.ok;
    el.meterValue.className = 'crw-meter-value ' + (fault ? 'is-fault' : 'is-ok');
    el.meterStatus.textContent = fault ? p.badText : p.okText;
    el.meterStatus.className = 'crw-meter-status ' + (fault ? 'is-fault' : 'is-ok');

    if (fault) {
      el.meterHint.textContent = p.fix === 'replace'
        ? '→ 从工具箱拖拽「备用零件」到该部件上完成更换'
        : '→ 用「扳手」点击该部件，紧固/调整连接';
      setStatus('已定位故障：' + p.name + ' · ' + p.badText, 'warn');
      setHint('⚠️ 故障定位：' + p.name + ' · ' + (p.fix === 'replace' ? '更换零件' : '扳手紧固'));
      addLog('⚠️', p.name + '：' + p.bad + ' · ' + p.badText);
    } else {
      el.meterHint.textContent = '读数正常，继续检查其它部件';
      setStatus('万用表：' + p.name + ' 读数正常', 'ok');
      setHint(p.name + ' 读数正常 · 继续排查其它部件');
      addLog('📏', p.name + '：' + p.ok + ' · ' + p.okText);
    }
    updatePartUI(partId);
    renderSteps();
    playProbe(fault);
  }

  function useWrench(partId) {
    if (state.fixed[partId]) { toast('这个部件已经修好了'); return; }
    if (!state.diagnosed[partId]) { toast('先用万用表诊断，再动手维修'); return; }
    var o = state.currentOrder;
    var p = PART_MAP[partId];
    var fault = o.fault === partId;

    if (!fault) {
      setStatus('紧固检查完成：' + p.name + ' 没有故障', 'ok');
      addLog('🔧', p.name + '：紧固检查，未发现异常');
      toast('紧固完成，这个部件没有故障');
      playClank();
      return;
    }
    if (p.fix !== 'tighten') {
      setStatus(p.name + ' 需要更换零件，扳手解决不了', 'warn');
      addLog('🔧', p.name + '：需要更换，不是紧固问题');
      toast(p.name + ' 需要更换零件，请用备用零件');
      playClank();
      return;
    }
    fixPart(partId, 'wrench');
  }

  function useSpare(partId) {
    var o = state.currentOrder;
    if (!o) return;
    if (state.fixed[partId]) { toast('这个部件已经修好了'); return; }
    if (!state.diagnosed[partId]) { toast('先用万用表诊断，再更换零件'); return; }
    if (state.spare <= 0) { toast('备用零件已经用完了'); return; }
    var p = PART_MAP[partId];
    var fault = o.fault === partId;

    if (!fault) {
      state.spare = Math.max(0, state.spare - 1);
      state.money = Math.max(0, state.money - 5);
      updateStats();
      persist();
      updateToolDisabled();
      penaltyVisual();
      var b = partEls[partId];
      if (b) {
        b.classList.add('is-wrong');
        setTimeout(function () { b.classList.remove('is-wrong'); }, 700);
      }
      setStatus('误换正常零件：' + p.name + ' 是好的，-$5', 'bad');
      addLog('⚠️', '误换正常零件（' + p.name + '）-$5');
      toast('这是好零件！误换消耗 1 个备件，-$5');
      playBuzz();
      return;
    }
    if (p.fix !== 'replace') {
      setStatus(p.name + ' 是可修复件，用扳手紧固即可', 'warn');
      addLog('🔌', p.name + '：先尝试紧固，不要直接换件');
      toast('这个部件还能用，先用扳手紧固');
      return;
    }
    fixPart(partId, 'spare');
  }

  function fixPart(partId, how) {
    var p = PART_MAP[partId];
    state.fixed[partId] = true;
    if (how === 'spare') state.spare = Math.max(0, state.spare - 1);
    if (how === 'spare' && state.spare <= 0 && state.activeTool === 'spare') state.activeTool = 'wrench';

    updatePartUI(partId);
    updateToolDisabled();
    renderToolUI();
    renderSteps();

    el.meterMode.textContent = '维修完成';
    el.meterValue.textContent = '✅';
    el.meterValue.className = 'crw-meter-value is-ok';
    el.meterStatus.textContent = p.name + (how === 'spare' ? ' 已更换' : ' 已紧固');
    el.meterStatus.className = 'crw-meter-status is-ok';
    el.meterHint.textContent = '故障已排除，点击「🔑 启动测试」验证维修结果';

    setStatus('维修完成：' + p.name + ' 已' + (how === 'spare' ? '更换' : '紧固') + '，可以启动测试', 'ok');
    setHint('✅ ' + p.name + ' 已修复 · 点击「启动测试」点火');
    addLog(how === 'spare' ? '🔌' : '🔧', p.name + ' ' + (how === 'spare' ? '更换' : '紧固') + '完成');
    el.test.classList.add('is-ready');
    playFix();
  }

  /* ---------------- penalty / result overlay ---------------- */
  function penaltyVisual() {
    el.stage.classList.remove('is-penalty');
    void el.stage.offsetWidth;
    el.stage.classList.add('is-penalty');
    clearTimeout(state.penaltyTimer);
    state.penaltyTimer = setTimeout(function () { el.stage.classList.remove('is-penalty'); }, 760);
    if (navigator.vibrate) {
      try { navigator.vibrate([40, 60, 40]); } catch (e) {}
    }
  }

  function showResult(opt) {
    state.overlayMode = opt.mode;
    state.overlayPaused = opt.mode === 'failtest';
    el.resultIcon.textContent = opt.icon;
    el.resultTitle.textContent = opt.title;
    el.resultDesc.textContent = opt.desc;
    el.resultStats.innerHTML = '';
    (opt.stats || []).forEach(function (s) {
      var chip = document.createElement('span');
      chip.className = 'crw-chip ' + (s.cls || '');
      chip.textContent = s.t;
      el.resultStats.appendChild(chip);
    });
    el.resultNext.textContent = opt.button;
    el.result.hidden = false;
    el.result.classList.remove('is-open');
    void el.result.offsetWidth;
    el.result.classList.add('is-open');
    try { el.resultNext.focus({ preventScroll: true }); } catch (e) { try { el.resultNext.focus(); } catch (e2) {} }
    updateTimerUI();
  }

  function hideResult() {
    el.result.classList.remove('is-open');
    el.result.hidden = true;
    state.overlayMode = '';
    state.overlayPaused = false;
    state.lastTick = performance.now();
    updateTimerUI();
  }

  function advance() {
    var mode = state.overlayMode;
    hideResult();
    if (mode === 'failtest') {
      setStatus('继续排查故障：复检后用「启动测试」再次点火');
      setHint('先诊断 → 再修复 → 最后启动测试');
      return;
    }
    if (mode === 'success' || mode === 'timeout') {
      var next = state.orderIndex + 1;
      if (next >= ORDERS.length) { showRoundSummary(); return; }
      loadOrder(next, true);
      return;
    }
    if (mode === 'roundend') {
      state.round += 1;
      state.roundSuccess = 0;
      state.roundFail = 0;
      state.results = [];
      persist();
      loadOrder(0, false);
      addLog('🔄', '第 ' + state.round + ' 轮开工');
    }
  }

  /* ---------------- order flow ---------------- */
  function renderDots() {
    el.dots.innerHTML = '';
    for (var i = 0; i < ORDERS.length; i++) {
      var d = document.createElement('span');
      d.className = 'crw-dot';
      var res = state.results[i];
      if (res === 'success') d.className += ' is-done';
      else if (res === 'timeout') d.className += ' is-fail';
      else if (!state.finished && i === state.orderIndex) d.className += ' is-current';
      d.title = '第 ' + (i + 1) + ' 单' + (res === 'success' ? ' · 成功' : res === 'timeout' ? ' · 失败' : '');
      el.dots.appendChild(d);
    }
  }

  function loadOrder(index, autoAccept) {
    index = Math.max(0, Math.min(ORDERS.length - 1, index));
    state.orderIndex = index;
    state.currentOrder = ORDERS[index];
    state.diagnosed = {};
    state.fixed = {};
    state.spare = 3;
    state.orderSolved = false;
    state.active = false;
    state.finished = false;
    state.overlayMode = '';
    state.overlayPaused = false;
    state.activeTool = 'meter';
    state.total = state.currentOrder.time * 1000;
    state.remaining = state.total;
    state.lastTick = performance.now();
    stopTimer();

    el.result.classList.remove('is-open');
    el.result.hidden = true;

    el.avatar.textContent = state.currentOrder.initial;
    el.customer.textContent = state.currentOrder.customer;
    el.car.textContent = state.currentOrder.car;
    el.symptom.textContent = state.currentOrder.symptom;
    el.reward.textContent = '$' + state.currentOrder.reward;
    el.roundText.textContent = '第 ' + (index + 1) + ' 单 / 共 ' + ORDERS.length + ' 单';

    resetParts();
    resetMeter();
    updateStats();
    updateTimerUI();
    renderSteps();
    renderDots();
    updateToolDisabled();
    renderToolUI();
    el.accept.disabled = false;
    el.accept.textContent = '📋 接单开工';
    el.test.disabled = true;
    el.test.classList.remove('is-ready');
    el.stage.classList.remove('is-penalty', 'is-success');
    crw.setAttribute('data-state', 'idle');
    setStatus('订单已生成：点击「接单开工」开始计时');
    setHint('先接单开工，再用万用表逐一点击部件诊断');
    addLog('📋', '订单：' + state.currentOrder.customer + ' · ' + state.currentOrder.car);
    if (autoAccept) acceptOrder();
  }

  function acceptOrder() {
    if (!state.currentOrder || state.active || state.finished) return;
    state.active = true;
    state.orderSolved = false;
    state.remaining = state.total;
    state.lastTick = performance.now();
    state.docHidden = !!document.hidden;
    state.tabHidden = !studyVisible();
    startTimer();

    el.accept.disabled = true;
    el.accept.textContent = '⏳ 订单进行中';
    el.test.disabled = false;
    crw.setAttribute('data-state', 'active');
    updateToolDisabled();
    renderToolUI();
    updateTimerUI();

    setStatus('订单进行中 · 先用万用表诊断故障', 'warn');
    setHint('用「万用表」点击部件，读取诊断数据');
    addLog('⏱️', '接单开工：' + state.currentOrder.customer + ' · 限时 ' + fmt(state.total));
    playBeep(720, 0.08);
  }

  function updateUIIdle() {
    el.accept.disabled = true;
    el.accept.textContent = '📋 订单已结束';
    el.test.disabled = true;
    el.test.classList.remove('is-ready');
    updateToolDisabled();
    renderToolUI();
  }

  function runTest() {
    if (!state.active || state.finished || state.overlayMode) return;
    var o = state.currentOrder;
    if (!o) return;
    if (state.fixed[o.fault]) orderSuccess();
    else orderFailTest();
  }

  function orderSuccess() {
    var o = state.currentOrder;
    state.active = false;
    state.finished = true;
    state.orderSolved = true;
    state.overlayPaused = false;
    stopTimer();

    state.money += o.reward;
    var trustBefore = state.trust;
    state.trust = Math.min(100, state.trust + 2);
    var trustGain = state.trust - trustBefore;
    state.results[state.orderIndex] = 'success';
    state.roundSuccess += 1;
    updateStats();
    persist();
    renderSteps();
    renderDots();

    el.stage.classList.add('is-success');
    setTimeout(function () { el.stage.classList.remove('is-success'); }, 1250);
    playEngine();
    setTimeout(playChime, 900);
    var trustText = trustGain > 0 ? '信誉 +' + trustGain : '信誉已满';
    setStatus('✅ 维修成功：' + o.customer + ' 已取车，+$' + o.reward + ' · ' + trustText, 'ok');
    setHint('🏆 维修成功 · 引擎顺利启动');
    addLog('✅', o.customer + ' 维修成功 +$' + o.reward + ' · ' + trustText);
    updateUIIdle();
    showResult({
      mode: 'success',
      icon: '🏆',
      title: '✅ 维修成功！',
      desc: o.customer + ' 的 ' + o.car + ' 已能正常启动。报酬已到账。',
      stats: [
        { t: '+$' + o.reward, cls: 'is-ok' },
        { t: '剩余 ' + fmt(state.remaining), cls: '' },
        { t: trustText, cls: trustGain > 0 ? 'is-ok' : '' }
      ],
      button: state.orderIndex < ORDERS.length - 1 ? '下一位顾客 →' : '查看今日总结 →'
    });
  }

  function orderFailTest() {
    var o = state.currentOrder;
    state.money = Math.max(0, state.money - 10);
    state.trust = Math.max(0, state.trust - 5);
    updateStats();
    persist();
    penaltyVisual();
    playBuzz();
    setStatus('❌ 启动失败：故障还没排除，-$10 / 信誉 -5', 'bad');
    setHint('❌ 启动失败 · 继续用万用表复检故障');
    addLog('❌', o.customer + ' 启动测试失败 -$10 · 信誉 -5');
    el.meterMode.textContent = '启动测试';
    el.meterValue.textContent = '❌';
    el.meterValue.className = 'crw-meter-value is-fault';
    el.meterStatus.textContent = '发动机只发出“咔哒”声，故障未排除';
    el.meterStatus.className = 'crw-meter-status is-fault';
    el.meterHint.textContent = '继续用万用表复检，或检查已定位部件是否真的修好了';
    showResult({
      mode: 'failtest',
      icon: '❌',
      title: '启动失败',
      desc: '发动机只发出“咔哒”一声，故障还没排除。诊断费与工时费 -$10，信誉 -5。',
      stats: [
        { t: '-$10', cls: 'is-bad' },
        { t: '信誉 -5', cls: 'is-bad' }
      ],
      button: '继续维修'
    });
  }

  function timeoutOrder() {
    if (!state.active || state.finished) return;
    var o = state.currentOrder;
    state.active = false;
    state.finished = true;
    stopTimer();
    state.trust = Math.max(0, state.trust - 8);
    state.results[state.orderIndex] = 'timeout';
    state.roundFail += 1;
    updateStats();
    persist();
    renderDots();
    renderSteps();
    updateUIIdle();
    setStatus('⏰ 订单超时，顾客已离开 · 信誉 -8', 'bad');
    setHint('⏰ 订单超时 · 顾客离开了');
    addLog('⏰', o.customer + ' 订单超时 · 信誉 -8');
    showResult({
      mode: 'timeout',
      icon: '⏰',
      title: '订单超时',
      desc: '顾客等不及先离开了，这单没有收入。信誉 -8。',
      stats: [
        { t: '订单失败', cls: 'is-bad' },
        { t: '信誉 -8', cls: 'is-bad' }
      ],
      button: state.orderIndex < ORDERS.length - 1 ? '下一位顾客 →' : '查看今日总结 →'
    });
  }

  function showRoundSummary() {
    state.active = false;
    state.finished = true;
    stopTimer();
    updateUIIdle();
    setStatus('🏁 今日订单全部结束 · 成功 ' + state.roundSuccess + ' 单 / 失败 ' + state.roundFail + ' 单', state.roundFail ? 'warn' : 'ok');
    setHint('🏁 本轮结束 · 点击「再干一轮」继续');
    addLog('🏁', '本轮结束：成功 ' + state.roundSuccess + ' 单 / 失败 ' + state.roundFail + ' 单');
    renderDots();
    showResult({
      mode: 'roundend',
      icon: '🏁',
      title: '今日订单全部完成',
      desc: '成功 ' + state.roundSuccess + ' 单，失败 ' + state.roundFail + ' 单。钱包 $' + state.money + ' · 信誉 ' + state.trust + '。',
      stats: [
        { t: '钱包 $' + state.money, cls: 'is-ok' },
        { t: '信誉 ' + state.trust, cls: '' }
      ],
      button: '再干一轮 ↻'
    });
  }

  function resetAll() {
    state.money = 0;
    state.trust = 100;
    state.round = 1;
    state.roundSuccess = 0;
    state.roundFail = 0;
    state.results = [];
    state.active = false;
    state.finished = false;
    state.overlayPaused = false;
    state.overlayMode = '';
    stopTimer();
    try { window.localStorage.removeItem(SAVE_KEY); } catch (e) {}
    persist();
    el.log.innerHTML = '';
    el.result.classList.remove('is-open');
    el.result.hidden = true;
    loadOrder(0, false);
    addLog('↺', '已重置钱包、信誉与本轮订单');
    toast('已重置进度');
    layoutNow();
  }

  /* ---------------- canvas drawing ---------------- */
  function rr(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCable(a, b, color) {
    if (!a || !b) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    var mx = (a.x + b.x) / 2;
    var my = (a.y + b.y) / 2 + 8;
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawWheels(x0, y0, cw, ch) {
    var ww = cw * 0.135;
    var wh = ch * 0.16;
    var pos = [
      [x0 - ww * 0.52, y0 + ch * 0.14],
      [x0 + cw - ww * 0.48, y0 + ch * 0.14],
      [x0 - ww * 0.52, y0 + ch * 0.665],
      [x0 + cw - ww * 0.48, y0 + ch * 0.665]
    ];
    pos.forEach(function (p) {
      rr(p[0], p[1], ww, wh, Math.min(ww, wh) * 0.28);
      ctx.fillStyle = '#04070c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      for (var i = 1; i < 4; i++) {
        var yy = p[1] + wh * i / 4;
        ctx.beginPath();
        ctx.moveTo(p[0] + 3, yy);
        ctx.lineTo(p[0] + ww - 3, yy);
        ctx.stroke();
      }
    });
  }

  function drawSeat(x, y, w, h) {
    rr(x, y, w, h, Math.min(w, h) * 0.28);
    ctx.fillStyle = '#1b2a40';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    rr(x + w * 0.16, y + h * 0.12, w * 0.68, h * 0.76, Math.min(w, h) * 0.2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.stroke();
  }

  function drawCar() {
    if (!geo) return;
    var w = geo.w;
    var h = geo.h;
    var x0 = geo.x0;
    var y0 = geo.y0;
    var cw = geo.carW;
    var ch = geo.carH;
    var bay = geo.bay;
    var size = geo.size;

    ctx.clearRect(0, 0, w, h);

    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a111e');
    bg.addColorStop(1, '#060b13');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    var rg = ctx.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h * 0.5, Math.max(w, h) * 0.72);
    rg.addColorStop(0, 'rgba(56, 189, 248, 0.10)');
    rg.addColorStop(0.55, 'rgba(30, 64, 110, 0.06)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = 'rgba(94, 138, 190, 0.07)';
    ctx.lineWidth = 1;
    for (var gx = 0.5; gx < w; gx += 46) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (var gy = 0.5; gy < h; gy += 46) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.18)';
    ctx.setLineDash([8, 9]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0 - 18.5, y0 - 16.5, cw + 37, ch + 33);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x0 + cw / 2, y0 + ch * 0.985, cw * 0.56, Math.max(6, ch * 0.028), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawWheels(x0, y0, cw, ch);

    rr(x0, y0, cw, ch, Math.min(cw * 0.17, ch * 0.085));
    var bodyGrad = ctx.createLinearGradient(x0, y0, x0 + cw, y0 + ch);
    bodyGrad.addColorStop(0, '#2b3d59');
    bodyGrad.addColorStop(0.45, '#1a2739');
    bodyGrad.addColorStop(1, '#111a27');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    rr(x0 + 2.5, y0 + 2.5, cw - 5, ch - 5, Math.min(cw * 0.16, ch * 0.08));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    rr(x0 + cw * 0.10, y0 - 1, cw * 0.16, Math.max(4, ch * 0.008), 2);
    ctx.fillStyle = '#dbeafe';
    ctx.shadowColor = 'rgba(147, 197, 253, 0.9)';
    ctx.shadowBlur = 10;
    ctx.fill();
    rr(x0 + cw * 0.74, y0 - 1, cw * 0.16, Math.max(4, ch * 0.008), 2);
    ctx.fill();
    ctx.restore();

    rr(x0 + cw * 0.34, y0 + 1, cw * 0.32, Math.max(4, ch * 0.010), 2);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fill();

    ctx.save();
    rr(x0 + cw * 0.10, y0 + ch - Math.max(4, ch * 0.008) - 1, cw * 0.15, Math.max(4, ch * 0.008), 2);
    ctx.fillStyle = '#b91c1c';
    ctx.shadowColor = 'rgba(248, 113, 113, 0.8)';
    ctx.shadowBlur = 8;
    ctx.fill();
    rr(x0 + cw * 0.75, y0 + ch - Math.max(4, ch * 0.008) - 1, cw * 0.15, Math.max(4, ch * 0.008), 2);
    ctx.fill();
    ctx.restore();

    // side mirrors
    rr(x0 - cw * 0.045, y0 + ch * 0.468, cw * 0.05, ch * 0.022, 3);
    ctx.fillStyle = '#1a2739';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    rr(x0 + cw * 0.995, y0 + ch * 0.468, cw * 0.05, ch * 0.022, 3);
    ctx.fill();
    ctx.stroke();

    // open engine bay
    rr(bay.x, bay.y, bay.w, bay.h, 10);
    var bayGrad = ctx.createLinearGradient(bay.x, bay.y, bay.x, bay.y + bay.h);
    bayGrad.addColorStop(0, '#0a111c');
    bayGrad.addColorStop(1, '#0d1725');
    ctx.fillStyle = bayGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    rr(bay.x + 4, bay.y + 4, bay.w - 8, bay.h - 8, 8);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    var bayGlow = ctx.createRadialGradient(bay.x + bay.w / 2, bay.y + bay.h / 2, 4, bay.x + bay.w / 2, bay.y + bay.h / 2, Math.max(bay.w, bay.h) * 0.6);
    bayGlow.addColorStop(0, 'rgba(56, 189, 248, 0.10)');
    bayGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = bayGlow;
    ctx.fillRect(bay.x, bay.y, bay.w, bay.h);

    // component mounting plates
    PARTS.forEach(function (p) {
      var pt = geo.parts[p.id];
      if (!pt) return;
      rr(pt.x - size * 0.62, pt.y - size * 0.5, size * 1.24, size * 0.9, 6);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.arc(pt.x - size * 0.44, pt.y - size * 0.33, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pt.x + size * 0.44, pt.y - size * 0.33, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });

    drawCable(geo.parts.battery, geo.parts.fuse, 'rgba(248, 113, 113, 0.5)');
    drawCable(geo.parts.battery, geo.parts.starter, 'rgba(248, 113, 113, 0.4)');
    drawCable(geo.parts.fuse, geo.parts.alternator, 'rgba(250, 204, 21, 0.32)');
    drawCable(geo.parts.fuse, geo.parts.spark, 'rgba(148, 163, 184, 0.24)');
    drawCable(geo.parts.starter, geo.parts.alternator, 'rgba(148, 163, 184, 0.2)');

    // cutaway cabin
    var cab = { x: x0 + cw * 0.13, y: y0 + ch * 0.445, w: cw * 0.74, h: ch * 0.355 };
    rr(cab.x, cab.y, cab.w, cab.h, 8);
    ctx.fillStyle = '#0b1420';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    rr(x0 + cw * 0.19, cab.y, cw * 0.62, ch * 0.045, 4);
    var glass = ctx.createLinearGradient(0, cab.y, 0, cab.y + ch * 0.045);
    glass.addColorStop(0, 'rgba(125, 211, 252, 0.30)');
    glass.addColorStop(1, 'rgba(30, 64, 175, 0.12)');
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    rr(x0 + cw * 0.20, cab.y + cab.h - ch * 0.04, cw * 0.60, ch * 0.032, 4);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.22)';
    ctx.stroke();

    // steering wheel
    ctx.beginPath();
    ctx.arc(x0 + cw * 0.295, cab.y + ch * 0.062, cw * 0.043, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0 + cw * 0.295, cab.y + ch * 0.062, cw * 0.012, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.fill();

    drawSeat(x0 + cw * 0.195, cab.y + ch * 0.105, cw * 0.19, ch * 0.085);
    drawSeat(x0 + cw * 0.615, cab.y + ch * 0.105, cw * 0.19, ch * 0.085);

    rr(x0 + cw * 0.455, cab.y + ch * 0.095, cw * 0.09, ch * 0.185, 4);
    ctx.fillStyle = '#121e30';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0 + cw * 0.50, cab.y + ch * 0.155, cw * 0.012, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.fill();

    rr(x0 + cw * 0.245, cab.y + cab.h - ch * 0.072, cw * 0.51, ch * 0.055, 6);
    ctx.fillStyle = '#1b2a40';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // pillars
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    rr(cab.x - 2, cab.y - 2, 5, ch * 0.05, 2);
    ctx.fill();
    rr(cab.x + cab.w - 3, cab.y - 2, 5, ch * 0.05, 2);
    ctx.fill();
    rr(cab.x - 2, cab.y + cab.h - ch * 0.05 + 2, 5, ch * 0.05, 2);
    ctx.fill();
    rr(cab.x + cab.w - 3, cab.y + cab.h - ch * 0.05 + 2, 5, ch * 0.05, 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + cw * 0.12, y0 + ch * 0.885);
    ctx.lineTo(x0 + cw * 0.88, y0 + ch * 0.885);
    ctx.stroke();
  }

  function layoutNow() {
    if (!el.stage || !el.canvas) return;
    var w = el.stage.clientWidth;
    var h = el.stage.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    el.canvas.width = Math.max(1, Math.round(w * dpr));
    el.canvas.height = Math.max(1, Math.round(h * dpr));
    el.canvas.style.width = w + 'px';
    el.canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var carH = Math.min(h - 24, 470);
    var carW = Math.min(w - 64, carH / 1.55, 330);
    if (carW < 140) carW = Math.max(120, w - 64);
    carH = Math.min(carH, carW * 1.95);
    var x0 = (w - carW) / 2;
    var y0 = (h - carH) / 2;
    var bay = { x: x0 + carW * 0.055, y: y0 + carH * 0.035, w: carW * 0.89, h: carH * 0.40 };
    var size = Math.max(36, Math.min(54, carW * 0.19));
    crw.style.setProperty('--crw-part-size', size.toFixed(1) + 'px');

    var parts = {};
    PARTS.forEach(function (p) {
      parts[p.id] = { x: bay.x + bay.w * p.x, y: bay.y + bay.h * p.y };
    });

    geo = { w: w, h: h, carW: carW, carH: carH, x0: x0, y0: y0, bay: bay, size: size, parts: parts };
    positionParts();
    drawCar();
  }

  function queueLayout() {
    if (layoutRaf) return;
    layoutRaf = window.requestAnimationFrame(function () {
      layoutRaf = 0;
      layoutNow();
    });
  }

  /* ---------------- entries ---------------- */
  function openWorkbench() {
    if (typeof window.goFeature === 'function') {
      window.goFeature('study', '#' + MOUNT_ID);
      return;
    }
    if (typeof window.showTab === 'function') window.showTab('study');
    setTimeout(function () {
      try { root.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
      layoutNow();
    }, 160);
  }

  function injectDesktopEntry() {
    var links = document.querySelector('#homeTab .home-card--work .home-links');
    if (!links) return false;
    if (document.getElementById('crwEntryDesktop')) return true;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'home-link';
    btn.id = 'crwEntryDesktop';
    btn.title = '打开 2D 汽车维修小游戏';
    var emoji = document.createElement('span');
    emoji.className = 'home-link-emoji';
    emoji.setAttribute('aria-hidden', 'true');
    emoji.textContent = '🔧';
    var text = document.createElement('span');
    text.textContent = '汽车维修工作台';
    var arrow = document.createElement('span');
    arrow.className = 'home-link-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';
    btn.appendChild(emoji);
    btn.appendChild(text);
    btn.appendChild(arrow);
    btn.addEventListener('click', openWorkbench);
    links.appendChild(btn);
    return true;
  }

  function injectMobileEntry() {
    var api = window.DuoBangLayout;
    if (!api || !api.defaultPages || !api.refresh) return false;
    var pages = api.defaultPages;
    var page = null;
    for (var i = 0; i < pages.length; i++) {
      if (pages[i] && pages[i].id === 'work') { page = pages[i]; break; }
    }
    if (!page || !page.cards) return false;
    for (var j = 0; j < page.cards.length; j++) {
      if (page.cards[j] && page.cards[j].title === '汽车维修工作台') return true;
    }
    page.cards.push({
      emoji: '🔧',
      title: '汽车维修工作台',
      desc: '2D 汽修小游戏 · 诊断、换件、点火',
      act: 'feature',
      val: 'study',
      anchor: '#' + MOUNT_ID
    });
    try { api.refresh(); } catch (e) {}
    return true;
  }

  function bootEntries() {
    injectDesktopEntry();
    injectMobileEntry();
    var tries = 0;
    var timer = window.setInterval(function () {
      tries += 1;
      var a = injectDesktopEntry();
      var b = injectMobileEntry();
      if ((a && b) || tries >= 20) window.clearInterval(timer);
    }, 250);
  }

  /* ---------------- events ---------------- */
  el.toolMeter.addEventListener('click', function () { selectTool('meter'); });
  el.toolWrench.addEventListener('click', function () { selectTool('wrench'); });
  el.toolSpare.addEventListener('click', function () { selectTool('spare'); });
  el.toolSpare.addEventListener('dragstart', function (e) {
    if (!state.active || state.finished || state.spare <= 0) {
      e.preventDefault();
      return;
    }
    try {
      e.dataTransfer.setData('text/plain', 'crw-spare');
      e.dataTransfer.effectAllowed = 'copy';
    } catch (err) {}
    state.activeTool = 'spare';
    renderToolUI();
  });
  el.accept.addEventListener('click', acceptOrder);
  el.test.addEventListener('click', runTest);
  el.reset.addEventListener('click', resetAll);
  el.resultNext.addEventListener('click', advance);

  document.addEventListener('visibilitychange', function () {
    state.docHidden = !!document.hidden;
    updateTimerUI();
  });

  window.addEventListener('duobang:tab-changed', function (e) {
    var tab = e && e.detail ? e.detail.tab : '';
    state.tabHidden = tab !== 'study';
    if (tab === 'study') {
      layoutNow();
      queueLayout();
      setTimeout(layoutNow, 180);
    }
    updateTimerUI();
  });

  document.addEventListener('keydown', function (e) {
    if (!state.overlayMode) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      advance();
    }
  });

  /* ---------------- boot ---------------- */
  buildParts();
  loadSave();
  state.tabHidden = !studyVisible();
  loadOrder(0, false);
  layoutNow();
  queueLayout();
  updateToolDisabled();
  renderToolUI();
  updateStats();

  if (window.ResizeObserver) {
    try {
      var ro = new ResizeObserver(function () { queueLayout(); });
      ro.observe(el.stage);
    } catch (e) {}
  }
  window.addEventListener('resize', queueLayout);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootEntries);
  } else {
    bootEntries();
  }

  window.__dbCarRepair = {
    version: '1.0.0',
    root: root,
    state: state,
    layout: layoutNow,
    open: openWorkbench,
    parts: PARTS.map(function (p) { return p.id; }),
    orderCount: ORDERS.length
  };
})();
/* ===== CAR REPAIR WORKBENCH SCRIPT (end) ===== */
