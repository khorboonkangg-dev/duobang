/* ============================================================
   Duobang · 官方关卡练习流程（M3）
   ------------------------------------------------------------
   关卡卡片点击 → 本模块接管（非街机关卡）：
     1. 介绍：图文步骤 + 组次/距离 + 难度/奖励 + 外链视频占位 + PB
     2. 练习：计时 + 逐组勾选（组间逐项点击，完成即记录总用时）
     3. 成绩：成绩（可改）、可选心率与状态、可选备注
     4. 通关：写入 PB / 成绩本（100m）、金币、解锁下一关
   对外 API：window.DuoBangLesson = { open, close, isOpen, getState, getPB, listPB }
   数据：PB 存 localStorage `duobang_home_pb_v1`（上限 200 条）
   ============================================================ */
(function () {
  'use strict';

  var win = window;
  var doc = document;
  var PB_KEY = 'duobang_home_pb_v1';
  var PROFILE_KEY = 'duobang_home_profile_v1';
  var MAX_PB = 200;

  /* ---------- 文案 ---------- */
  var DICT = {
    zh: {
      'close': '关闭',
      'badge.official': '官方关卡',
      'badge.custom': '自定义关卡',
      'difficulty': '难度',
      'diff.easy': '简单',
      'diff.medium': '中等',
      'diff.hard': '困难',
      'reward': '奖励 +{n} 金币',
      'howTo': '怎么练',
      'video': '示范视频（外链）',
      'videoNote': '外链视频占位 · 可替换为 YouTube / Bilibili / 云盘链接',
      'tip': '小提示',
      'start': '开始练习',
      'again': '再练一次',
      'doneToday': '今日已通关',
      'pb': '个人最佳 PB',
      'noPB': '还没有 PB，完成一次练习即可记录。',
      'pbRecent': '最近记录',
      'practiceTitle': '练习中',
      'elapsed': '已用时',
      'groupsTip': '逐组完成，点一下勾选；全部勾选后结束练习。',
      'set': '第 {n} 组',
      'setDone': '已完成 {done}/{total} 组',
      'finish': '完成练习',
      'finishHint': '请先勾选全部组次',
      'pause': '暂停',
      'resume': '继续练习',
      'paused': '已暂停 · 计时已停',
      'resumeHint': '继续后接着计时，已勾选的组次会保留。',
      'draftRestored': '已恢复上次未完成的练习进度，点“继续练习”接着练。',
      'completeTitle': '记录成绩',
      'completeSub': '练完了，记下这次成绩吧。',
      'score': '成绩',
      'unitSec': '秒',
      'autoTime': '已自动计时 {sec} 秒，可手动修改。',
      'hr': '心率（可选）',
      'hrPlaceholder': '如 128',
      'hrLight': '轻松',
      'hrNormal': '正常',
      'hrHigh': '偏高',
      'hrNote': '仅作训练参考，非医疗建议。',
      'note': '备注（可选）',
      'notePlaceholder': '今天的状态、感受…',
      'save': '保存并通关',
      'back': '返回练习',
      'errScore': '请填写有效的成绩（大于 0）',
      'errHr': '心率请填 30–240 之间的数字（可不填）',
      'doneTitle': '通关成功！',
      'doneSub': '今日进度已更新，下一关已解锁。',
      'doneAgain': '再练一次',
      'backHome': '回到首页',
      'pbNew': '新 PB！',
      'pbBest': '个人最佳 {score} {unit}',
      'pbKeep': '个人最佳保持 {score} {unit}',
      'coinsAdded': '+{n} 金币已入账',
      'coinsNone': '今日已通关，本次不重复发金币',
      'recordSaved': '成绩已记入成绩本',
      'recordFailed': '成绩本写入失败，但关卡已通关',
      'records': '历史 PB',
      'emptyRecords': '还没有 PB 记录'
    },
    en: {
      'close': 'Close',
      'badge.official': 'Official level',
      'badge.custom': 'Custom level',
      'difficulty': 'Difficulty',
      'diff.easy': 'Easy',
      'diff.medium': 'Medium',
      'diff.hard': 'Hard',
      'reward': 'Reward +{n} coins',
      'howTo': 'How to train',
      'video': 'Demo video (external)',
      'videoNote': 'External video placeholder · replace with YouTube / Bilibili / cloud link',
      'tip': 'Coach tip',
      'start': 'Start practice',
      'again': 'Practice again',
      'doneToday': 'Cleared today',
      'pb': 'Personal best',
      'noPB': 'No PB yet — finish one practice to log it.',
      'pbRecent': 'Recent records',
      'practiceTitle': 'In progress',
      'elapsed': 'Elapsed',
      'groupsTip': 'Check each set as you finish it; finish practice after all sets are checked.',
      'set': 'Set {n}',
      'setDone': '{done}/{total} sets done',
      'finish': 'Finish practice',
      'finishHint': 'Check all sets first',
      'pause': 'Pause',
      'resume': 'Resume',
      'paused': 'Paused · timer stopped',
      'resumeHint': 'The timer continues from where you paused; checked sets are kept.',
      'draftRestored': 'Previous progress restored. Tap Resume to continue.',
      'completeTitle': 'Log your result',
      'completeSub': 'Nice work — log this session.',
      'score': 'Result',
      'unitSec': 'sec',
      'autoTime': 'Auto-timed at {sec}s — you can edit it.',
      'hr': 'Heart rate (optional)',
      'hrPlaceholder': 'e.g. 128',
      'hrLight': 'Light',
      'hrNormal': 'Normal',
      'hrHigh': 'High',
      'hrNote': 'For training reference only; not medical advice.',
      'note': 'Note (optional)',
      'notePlaceholder': 'How did it feel today…',
      'save': 'Save & complete',
      'back': 'Back to practice',
      'errScore': 'Enter a valid result (greater than 0)',
      'errHr': 'Heart rate must be between 30 and 240 (or leave empty)',
      'doneTitle': 'Level cleared!',
      'doneSub': 'Today\'s progress is updated and the next level is unlocked.',
      'doneAgain': 'Practice again',
      'backHome': 'Back to home',
      'pbNew': 'New PB!',
      'pbBest': 'Personal best {score} {unit}',
      'pbKeep': 'Personal best stays {score} {unit}',
      'coinsAdded': '+{n} coins added',
      'coinsNone': 'Already cleared today — no extra coins this time',
      'recordSaved': 'Result saved to scorebook',
      'recordFailed': 'Scorebook write failed, but the level is cleared',
      'records': 'PB history',
      'emptyRecords': 'No PB records yet'
    },
    ms: {
      'close': 'Tutup',
      'badge.official': 'Tahap rasmi',
      'badge.custom': 'Tahap tersuai',
      'difficulty': 'Kesukaran',
      'diff.easy': 'Mudah',
      'diff.medium': 'Sederhana',
      'diff.hard': 'Susah',
      'reward': 'Ganjaran +{n} syiling',
      'howTo': 'Cara latihan',
      'video': 'Video demo (pautan luar)',
      'videoNote': 'Ruang video luaran · boleh ganti dengan YouTube / Bilibili / pautan awan',
      'tip': 'Tip jurulatih',
      'start': 'Mula latihan',
      'again': 'Latih lagi',
      'doneToday': 'Sudah lulus hari ini',
      'pb': 'Rekod peribadi',
      'noPB': 'Belum ada PB — selesaikan satu latihan untuk merekodkannya.',
      'pbRecent': 'Rekod terkini',
      'practiceTitle': 'Sedang berlatih',
      'elapsed': 'Masa',
      'groupsTip': 'Tandai setiap set selepas siap; tamatkan latihan setelah semua ditanda.',
      'set': 'Set {n}',
      'setDone': '{done}/{total} set selesai',
      'finish': 'Selesai latihan',
      'finishHint': 'Tandai semua set dahulu',
      'pause': 'Jeda',
      'resume': 'Sambung latihan',
      'paused': 'Dijeda · pemasa berhenti',
      'resumeHint': 'Pemasa diteruskan dari titik jeda; set yang ditanda disimpan.',
      'draftRestored': 'Kemajuan sebelum ini dipulihkan. Tekan Sambung untuk teruskan.',
      'completeTitle': 'Catat keputusan',
      'completeSub': 'Bagus — catat sesi ini.',
      'score': 'Keputusan',
      'unitSec': 'saat',
      'autoTime': 'Dijimatkan automatik {sec}s — boleh ubah.',
      'hr': 'Kadar jantung (pilihan)',
      'hrPlaceholder': 'cth. 128',
      'hrLight': 'Ringan',
      'hrNormal': 'Normal',
      'hrHigh': 'Tinggi',
      'hrNote': 'Untuk rujukan latihan sahaja; bukan nasihat perubatan.',
      'note': 'Nota (pilihan)',
      'notePlaceholder': 'Bagaimana rasa hari ini…',
      'save': 'Simpan & lulus',
      'back': 'Kembali berlatih',
      'errScore': 'Masukkan keputusan yang sah (lebih daripada 0)',
      'errHr': 'Kadar jantung mesti antara 30–240 (atau biarkan kosong)',
      'doneTitle': 'Tahap lulus!',
      'doneSub': 'Kemajuan hari ini dikemas kini dan tahap seterusnya dibuka.',
      'doneAgain': 'Latih lagi',
      'backHome': 'Balik ke utama',
      'pbNew': 'PB baharu!',
      'pbBest': 'Rekod peribadi {score} {unit}',
      'pbKeep': 'Rekod peribadi kekal {score} {unit}',
      'coinsAdded': '+{n} syiling ditambah',
      'coinsNone': 'Sudah lulus hari ini — tiada syiling tambahan kali ini',
      'recordSaved': 'Keputusan disimpan ke buku skor',
      'recordFailed': 'Gagal simpan ke buku skor, tetapi tahap tetap lulus',
      'records': 'Sejarah PB',
      'emptyRecords': 'Belum ada rekod PB'
    }
  };

  function i18nApi() { return win.DuoBangI18n || null; }
  function currentLang() {
    var api = i18nApi();
    if (api && typeof api.lang === 'function') {
      var l = api.lang();
      if (l === 'en' || l === 'ms' || l === 'zh') return l;
    }
    try { return localStorage.getItem('duobang_lang') || 'zh'; } catch (e) { return 'zh'; }
  }
  function t(key, vars) {
    var api = i18nApi();
    if (api && typeof api.tr === 'function') return api.tr(DICT, key, vars);
    var table = DICT[currentLang()] || DICT.zh;
    var s = table[key] != null ? table[key] : DICT.zh[key];
    if (s == null) return key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, n) { return vars[n] != null ? String(vars[n]) : m; });
    return s;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function todayYMD() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function fmtDateTime(ts) {
    var d = new Date(ts);
    if (!isFinite(d.getTime())) return '';
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtClock(ms) {
    var sec = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return pad2(m) + ':' + pad2(s);
  }
  function round2(n) {
    var v = Math.round(Number(n) * 100) / 100;
    return isFinite(v) ? v : 0;
  }
  function readProfile() {
    try {
      var raw = localStorage.getItem(PROFILE_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p.name === 'string' && p.name) return p;
      }
    } catch (e) { /* ignore */ }
    return { name: '许文康', handle: 'khor' };
  }
  function questTitle(quest) {
    var api = i18nApi();
    if (api && typeof api.questTitle === 'function') {
      try { return api.questTitle(quest.title); } catch (e) { /* ignore */ }
    }
    return quest.title || '';
  }
  function trackApi() { return win.DuoBangTrack || null; }
  function difficultyOf(quest) {
    var d = quest && quest.difficulty;
    if (d === 'easy' || d === 'medium' || d === 'hard') return d;
    return 'easy';
  }
  function rewardOf(quest) {
    var n = quest && Number(quest.reward);
    if (isFinite(n) && n > 0) return n;
    var d = difficultyOf(quest);
    return d === 'hard' ? 30 : (d === 'medium' ? 20 : 10);
  }
  function unitText() { return t('unitSec'); }

  /* ---------- 官方关卡内容（说明文案允许缺失回退中文） ---------- */
  var LEVELS = {
    '起跑反应 6×20m': {
      visual: '🏃',
      visualCaption: '6 组 × 20m · 站立式起跑',
      intro: '练的是“听到信号立刻出发”的第一反应。',
      steps: [
        { icon: '🧍', title: '准备姿势', text: '双脚前后开立，重心放在前脚掌，膝盖微屈，手臂自然放松。' },
        { icon: '👂', title: '听信号出发', text: '听到信号后立刻蹬地向前，第一步要快，不要抢跑。' },
        { icon: '🔁', title: '6 组 × 20m', text: '每组 20 米，组间慢走 40 秒；每组结束点一下勾选。' }
      ],
      groups: 6,
      groupHint: '20m 起跑 · 组间慢走 40 秒',
      metric: 'totalTime',
      tip: '重点是“反应 + 第一步”，不必追求全程冲刺。',
      videoUrl: 'https://search.bilibili.com/all?keyword=%E8%B5%B7%E8%B7%91%E5%8F%8D%E5%BA%94%E8%AE%AD%E7%BB%83',
      videoLabel: '起跑反应训练 · 外链视频占位'
    },
    '核心力量 3 组': {
      visual: '🧱',
      visualCaption: '3 组循环 · 核心稳定',
      intro: '练核心稳定与躯干控制，动作慢而稳比数量更重要。',
      steps: [
        { icon: '🧘', title: '平板支撑 30 秒', text: '手肘在肩正下方，收紧腹部，臀部不要塌下去。' },
        { icon: '🪲', title: '死虫 10 次', text: '仰卧抬腿，对侧手脚慢慢伸展，腰部贴紧地面。' },
        { icon: '🌉', title: '臀桥 12 次', text: '脚跟发力抬起臀部，到最高点停 1 秒再放下。' }
      ],
      groups: 3,
      groupHint: '平板支撑 30s + 死虫 10 次 + 臀桥 12 次',
      metric: 'totalTime',
      tip: '一组动作之间可以休息 30–45 秒；不适就停。',
      videoUrl: 'https://search.bilibili.com/all?keyword=%E6%A0%B8%E5%BF%83%E5%8A%9B%E9%87%8F%E8%AE%AD%E7%BB%83',
      videoLabel: '核心力量训练 · 外链视频占位'
    },
    '起跑器反应 3×20m': {
      visual: '🏁',
      visualCaption: '3 组 × 20m · 起跑器',
      intro: '用起跑器练蹬伸和第一步，重点在听到信号后的快速启动。',
      steps: [
        { icon: '🦶', title: '调整起跑器', text: '前脚掌踩实踏板，后膝贴近地面，双手撑在起跑线后。' },
        { icon: '🔫', title: '听枪出发', text: '听到信号后后脚先蹬，前脚跟进，身体保持前倾。' },
        { icon: '🔁', title: '3 组 × 20m', text: '每组 20 米，组间走回起点，充分恢复再开始下一组。' }
      ],
      groups: 3,
      groupHint: '20m 起跑器起跑 · 组间走回恢复',
      metric: 'totalTime',
      tip: '起跑器角度先求舒适稳定，再求爆发；不要抢跑。',
      videoUrl: 'https://search.bilibili.com/all?keyword=%E8%B5%B7%E8%B7%91%E5%99%A8%E8%B5%B7%E8%B7%91%E6%95%99%E5%AD%A6',
      videoLabel: '起跑器起跑教学 · 外链视频占位'
    },
    '加速跑 3×60m': {
      visual: '💨',
      visualCaption: '3 组 × 60m · 加速跑',
      intro: '从静止开始，一步步把速度提起来，体会前倾和摆臂。',
      steps: [
        { icon: '⚡', title: '前 10 米', text: '身体前倾，小步幅快频率，手臂用力前后摆。' },
        { icon: '📐', title: '20–40 米', text: '随着速度起来，身体慢慢抬起，步幅逐渐拉大。' },
        { icon: '🔁', title: '3 组 × 60m', text: '每组 60 米，组间慢走 90 秒，保持动作质量。' }
      ],
      groups: 3,
      groupHint: '60m 加速跑 · 组间慢走 90 秒',
      metric: 'totalTime',
      tip: '加速跑不是全程冲刺，前 30 米把节奏做顺最重要。',
      videoUrl: 'https://search.bilibili.com/all?keyword=%E5%8A%A0%E9%80%9F%E8%B7%91%E8%AE%AD%E7%BB%83',
      videoLabel: '加速跑训练 · 外链视频占位'
    },
    '100 米全程计时': {
      visual: '⏱️',
      visualCaption: '1 次完整 100m · 计时',
      intro: '完整跑一次 100 米，把成绩记下来，看看离自己的目标还有多远。',
      steps: [
        { icon: '🚀', title: '起跑', text: '听到信号后从起跑器/站立式出发，前 10 米保持低重心。' },
        { icon: '🏃', title: '途中跑', text: '身体逐渐直立，高抬腿、快摆臂，保持放松。' },
        { icon: '🎯', title: '冲刺到线', text: '最后 10 米保持速度，冲过终点后再慢慢减速。' }
      ],
      groups: 1,
      groupHint: '完整 100m 计时 · 尽量在标准场地完成',
      metric: 'sprint100',
      tip: '成绩只作参考；不在标准场地时注意安全，量力而行。',
      videoUrl: 'https://search.bilibili.com/all?keyword=100%E7%B1%B3%E5%85%A8%E7%A8%8B%E6%8A%80%E6%9C%AF',
      videoLabel: '100 米全程技术 · 外链视频占位'
    }
  };

  function officialLesson(quest) {
    if (!quest) return null;
    var key = String(quest.title || '').trim();
    if (LEVELS[key]) return LEVELS[key];
    /* 兼容：按 project 给一个合理兜底 */
    return null;
  }

  function genericLesson(quest) {
    var api = trackApi();
    var detail = quest && quest.detail ? String(quest.detail) : '';
    var projectLabel = quest && quest.project ? String(quest.project) : '';
    if (api && typeof api.getEventById === 'function') {
      /* 保持轻量：不依赖内部映射；项目标签用原始值兜底 */
    }
    return {
      visual: '🎯',
      visualCaption: (quest && quest.title) || '',
      intro: detail || '按自己的节奏完成这关训练，练完记录成绩。',
      steps: [
        { icon: '📋', title: '本关内容', text: detail || ('项目：' + (projectLabel || '训练')) },
        { icon: '🔁', title: '逐组完成', text: '按自己的计划完成每一组，完成一组点一下勾选。' },
        { icon: '✅', title: '记录成绩', text: '全部完成后记录本次成绩，写入 PB。' }
      ],
      groups: 3,
      groupHint: '按自己的计划完成 3 组',
      metric: 'totalTime',
      tip: '自定义关卡不设硬性标准，安全、循序渐进最重要。',
      videoUrl: quest && quest.videoUrl ? quest.videoUrl : '',
      videoLabel: '外链视频占位'
    };
  }

  /* ---------- PB 存取 ---------- */
  function readPB() {
    try {
      var raw = localStorage.getItem(PB_KEY);
      if (!raw) return { version: 1, entries: [] };
      var p = JSON.parse(raw);
      if (!p || !Array.isArray(p.entries)) return { version: 1, entries: [] };
      return { version: 1, entries: p.entries.filter(function (e) { return e && typeof e.questId === 'string'; }) };
    } catch (e) {
      return { version: 1, entries: [] };
    }
  }
  function writePB(entries) {
    try {
      localStorage.setItem(PB_KEY, JSON.stringify({ version: 1, updatedAt: Date.now(), entries: entries.slice(-MAX_PB) }));
      return true;
    } catch (e) { return false; }
  }
  function listPB(questId) {
    var list = readPB().entries.filter(function (e) { return e.questId === questId; });
    list.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    return list;
  }
  function getPB(questId) {
    var list = listPB(questId);
    return list.length ? list[0] : null;
  }
  function addPB(entry) {
    var state = readPB();
    state.entries.push(entry);
    writePB(state.entries);
  }
  function isBetter(newScore, oldScore) {
    return oldScore == null || Number(newScore) < Number(oldScore);
  }

  /* ---------- 运行状态 ---------- */
  var DRAFT_KEY = 'duobang_home_lesson_draft_v1';
  var state = {
    open: false,
    quest: null,
    lesson: null,
    stage: 'intro',
    picked: {},
    startedAt: 0,
    elapsedMs: 0,
    accumMs: 0,
    paused: false,
    draftRestored: false,
    wakeLock: null,
    timer: 0,
    draftScore: '',
    draftHr: '',
    draftNote: '',
    result: null,
    wasDoneAtOpen: false
  };
  var overlay = null;
  var bound = false;

  function ensureOverlay() {
    if (overlay && overlay.parentNode) return overlay;
    overlay = doc.getElementById('dbLesson');
    if (!overlay) {
      overlay = doc.createElement('div');
      overlay.id = 'dbLesson';
      overlay.className = 'dbls-overlay';
      overlay.hidden = true;
      doc.body.appendChild(overlay);
    }
    if (!bound) {
      bound = true;
      overlay.addEventListener('click', onClick);
      overlay.addEventListener('input', onInput);
      doc.addEventListener('keydown', onKeyDown);
      win.addEventListener('duobang:lang-changed', function () {
        if (state.open && state.quest) {
          if (state.stage === 'intro') render();
          else if (state.stage === 'done') render();
        }
      });
      win.addEventListener('pagehide', function () {
        if (state.open && state.quest && state.stage === 'practice') persistDraft();
      });
      doc.addEventListener('visibilitychange', function () {
        if (!state.open || state.stage !== 'practice') return;
        if (doc.visibilityState === 'hidden') persistDraft();
        else if (!state.paused) acquireWakeLock();
      });
    }
    return overlay;
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && state.open) {
      event.preventDefault();
      close();
    }
  }

  function onInput(event) {
    var id = event.target && event.target.id;
    if (!id) return;
    if (id === 'dblsScore') state.draftScore = event.target.value;
    else if (id === 'dblsHr') {
      state.draftHr = event.target.value;
      updateHrStatus();
    } else if (id === 'dblsNote') state.draftNote = event.target.value;
  }

  function hrStatusOf(raw) {
    if (raw === '' || raw == null) return '';
    var n = Number(raw);
    if (!isFinite(n) || n <= 0) return '';
    if (n < 100) return 'light';
    if (n <= 150) return 'normal';
    return 'high';
  }
  function hrStatusText(status) {
    if (status === 'light') return t('hrLight');
    if (status === 'normal') return t('hrNormal');
    if (status === 'high') return t('hrHigh');
    return '';
  }
  function updateHrStatus() {
    var el = doc.getElementById('dblsHrStatus');
    if (!el) return;
    var st = hrStatusOf(state.draftHr);
    if (!st) { el.textContent = ''; el.className = 'dbls-hr-status'; return; }
    el.textContent = hrStatusText(st);
    el.className = 'dbls-hr-status is-' + st;
  }

  function groupCount() { return Math.max(1, Number(state.lesson && state.lesson.groups) || 1); }
  function pickedCount() {
    var n = 0;
    for (var i = 0; i < groupCount(); i++) if (state.picked[i]) n++;
    return n;
  }
  function allPicked() { return pickedCount() >= groupCount(); }

  function currentElapsed() {
    if (state.stage !== 'practice') return Math.max(0, Number(state.elapsedMs) || 0);
    var base = Math.max(0, Number(state.accumMs) || 0);
    if (state.paused || !state.startedAt) return base;
    return base + Math.max(0, Date.now() - state.startedAt);
  }

  function readDraft(questId) {
    try {
      var raw = win.localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || data.version !== 1 || data.questId !== questId) return null;
      return data;
    } catch (e) { return null; }
  }

  function persistDraft() {
    try {
      if (!state.quest || state.stage !== 'practice') return;
      var picked = {};
      for (var k in state.picked) if (state.picked[k]) picked[k] = true;
      win.localStorage.setItem(DRAFT_KEY, JSON.stringify({
        version: 1,
        questId: state.quest.id,
        picked: picked,
        accumMs: Math.round(currentElapsed()),
        updatedAt: Date.now()
      }));
    } catch (e) { /* ignore */ }
  }

  function clearDraft() {
    try { win.localStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ }
  }

  function acquireWakeLock() {
    try {
      if (!navigator.wakeLock || state.wakeLock) return;
      navigator.wakeLock.request('screen').then(function (lock) {
        state.wakeLock = lock;
        try {
          lock.addEventListener('release', function () {
            if (state.wakeLock === lock) state.wakeLock = null;
          });
        } catch (e) { /* ignore */ }
      }).catch(function () { /* ignore */ });
    } catch (e) { /* ignore */ }
  }

  function releaseWakeLock() {
    try {
      var lock = state.wakeLock;
      state.wakeLock = null;
      if (lock && lock.release) {
        var p = lock.release();
        if (p && p.catch) p.catch(function () { /* ignore */ });
      }
    } catch (e) { /* ignore */ }
  }

  function startTimer() {
    stopTimer();
    state.timer = win.setInterval(function () {
      var el = doc.getElementById('dblsClock');
      if (el) el.textContent = fmtClock(currentElapsed());
    }, 500);
  }
  function stopTimer() {
    if (state.timer) { win.clearInterval(state.timer); state.timer = 0; }
  }

  function open(quest, opts) {
    if (!quest || !quest.id) return false;
    /* 街机关卡保留旧流程（打开街机 + 已完成按钮） */
    if (quest.project === 'arcade') return false;
    var lesson = officialLesson(quest) || genericLesson(quest);
    state.open = true;
    state.quest = quest;
    state.lesson = lesson;
    state.stage = 'intro';
    state.picked = {};
    state.startedAt = 0;
    state.elapsedMs = 0;
    state.accumMs = 0;
    state.paused = false;
    state.draftRestored = false;
    state.wakeLock = null;
    state.draftScore = '';
    state.draftHr = '';
    state.draftNote = '';
    state.result = null;
    state.wasDoneAtOpen = quest.status === 'done';
    var draft = quest.status === 'done' ? null : readDraft(quest.id);
    if (draft && (Number(draft.accumMs) > 0 || (draft.picked && Object.keys(draft.picked).length))) {
      var restored = {};
      for (var rk in draft.picked) {
        var ri = Number(rk);
        if (draft.picked[rk] && isFinite(ri) && ri >= 0 && ri < groupCount()) restored[ri] = true;
      }
      state.stage = 'practice';
      state.picked = restored;
      state.accumMs = Math.max(0, Number(draft.accumMs) || 0);
      state.paused = true;
      state.startedAt = 0;
      state.draftRestored = true;
    }
    var el = ensureOverlay();
    el.hidden = false;
    doc.body.classList.add('dbls-open');
    render();
    return true;
  }

  function close() {
    if (!state.open) return;
    if (state.stage === 'practice' && state.quest) {
      if (!state.paused && state.startedAt) {
        state.accumMs = currentElapsed();
        state.startedAt = 0;
      }
      persistDraft();
    }
    stopTimer();
    releaseWakeLock();
    state.open = false;
    state.quest = null;
    state.lesson = null;
    state.stage = 'intro';
    state.picked = {};
    state.paused = false;
    state.accumMs = 0;
    state.draftRestored = false;
    state.startedAt = 0;
    state.timer = 0;
    if (overlay) overlay.hidden = true;
    if (overlay) overlay.innerHTML = '';
    doc.body.classList.remove('dbls-open');
  }

  function isOpen() { return state.open; }
  function getState() {
    return {
      open: state.open,
      stage: state.stage,
      paused: state.paused,
      questId: state.quest ? state.quest.id : '',
      elapsedMs: state.elapsedMs,
      accumMs: state.accumMs,
      picked: Object.keys(state.picked),
      result: state.result
    };
  }

  /* ---------- 渲染 ---------- */
  function headHtml(eyebrow, title, extra) {
    var q = state.quest;
    var lesson = state.lesson;
    var badges = '';
    badges += '<span class="dbls-badge">' + esc(q && q.custom ? t('badge.custom') : t('badge.official')) + '</span>';
    badges += '<span class="dbls-badge dbls-badge--diff is-' + difficultyOf(q) + '">' + esc(t('difficulty')) + ' ' + esc(t('diff.' + difficultyOf(q))) + '</span>';
    badges += '<span class="dbls-badge dbls-badge--reward">' + esc(t('reward', { n: rewardOf(q) })) + '</span>';
    if (state.wasDoneAtOpen) badges += '<span class="dbls-badge dbls-badge--done">✓ ' + esc(t('doneToday')) + '</span>';
    return '' +
      '<div class="dbls-head">' +
        '<div class="dbls-head-main">' +
          '<div class="dbls-eyebrow">' + esc(eyebrow) + '</div>' +
          '<h2 class="dbls-title" id="dblsTitle">' + esc(title) + '</h2>' +
          '<div class="dbls-badges">' + badges + '</div>' +
        '</div>' +
        '<button type="button" class="dbls-close" data-dbls-action="close" aria-label="' + esc(t('close')) + '">✕</button>' +
      '</div>' + (extra || '');
  }

  function pbListHtml(questId) {
    var list = listPB(questId);
    if (!list.length) return '';
    var html = '<div class="dbls-pb-list">';
    for (var i = 0; i < Math.min(list.length, 4); i++) {
      var e = list[i];
      var bits = [String(e.date || ''), fmtScore(e.score) + ' ' + unitText()];
      if (e.heartRate) bits.push(t('hr') + ' ' + e.heartRate + ' ' + hrStatusText(e.hrStatus));
      if (e.note) bits.push(e.note);
      html += '<div class="dbls-pb-row">' + esc(bits.join(' · ')) + '</div>';
    }
    html += '</div>';
    return html;
  }
  function fmtScore(n) {
    var v = Number(n);
    if (!isFinite(v)) return '';
    return String(Math.round(v * 100) / 100);
  }

  function introHtml() {
    var q = state.quest;
    var lesson = state.lesson;
    var title = questTitle(q);
    var html = headHtml('', title);
    html += '<div class="dbls-body">';
    html += '<div class="dbls-visual"><span class="dbls-visual-emoji" aria-hidden="true">' + esc(lesson.visual || '🎯') + '</span><span class="dbls-visual-caption">' + esc(lesson.visualCaption || '') + '</span></div>';
    if (lesson.intro) html += '<p class="dbls-intro">' + esc(lesson.intro) + '</p>';
    html += '<div class="dbls-section-title">' + esc(t('howTo')) + '</div>';
    html += '<ol class="dbls-steps">';
    for (var i = 0; i < lesson.steps.length; i++) {
      var s = lesson.steps[i];
      html += '<li class="dbls-step"><span class="dbls-step-ico" aria-hidden="true">' + esc(s.icon || '•') + '</span><span class="dbls-step-body"><strong>' + esc(s.title || '') + '</strong><span>' + esc(s.text || '') + '</span></span></li>';
    }
    html += '</ol>';
    if (lesson.videoUrl) {
      html += '<a class="dbls-video" href="' + esc(lesson.videoUrl) + '" target="_blank" rel="noopener noreferrer"><span class="dbls-video-ico" aria-hidden="true">▶</span><span class="dbls-video-body"><strong>' + esc(t('video')) + '</strong><span>' + esc(lesson.videoLabel || t('videoNote')) + '</span></span></a>';
    }
    if (lesson.tip) html += '<div class="dbls-tip"><span aria-hidden="true">💡</span><span><strong>' + esc(t('tip')) + '：</strong>' + esc(lesson.tip) + '</span></div>';
    var best = getPB(q.id);
    html += '<div class="dbls-pb">';
    html += '<div class="dbls-pb-head"><span>' + esc(t('pb')) + '</span>' + (best ? '<strong>' + esc(fmtScore(best.score) + ' ' + unitText()) + '</strong>' : '') + '</div>';
    if (!best) html += '<p class="dbls-pb-empty">' + esc(t('noPB')) + '</p>';
    else html += pbListHtml(q.id);
    html += '</div>';
    html += '</div>';
    var label = state.wasDoneAtOpen ? t('again') : t('start');
    html += '<div class="dbls-actions"><button type="button" class="dbls-btn dbls-btn--primary" data-dbls-action="start">' + esc(label) + ' <span aria-hidden="true">→</span></button></div>';
    return html;
  }

  function practiceHtml() {
    var q = state.quest;
    var lesson = state.lesson;
    var title = questTitle(q);
    var total = groupCount();
    var html = headHtml(t('practiceTitle'), title);
    html += '<div class="dbls-body">';
    html += '<div class="dbls-timer' + (state.paused ? ' is-paused' : '') + '"><span class="dbls-timer-label">' + esc(t('elapsed')) + '</span><strong class="dbls-timer-val" id="dblsClock">' + esc(fmtClock(currentElapsed())) + '</strong></div>';
    if (state.paused) html += '<div class="dbls-paused" id="dblsPaused" role="status">' + esc(t('paused')) + '</div>';
    html += '<p class="dbls-groups-tip">' + esc(t('groupsTip')) + '</p>';
    html += '<div class="dbls-groups">';
    for (var i = 0; i < total; i++) {
      var on = !!state.picked[i];
      html += '<button type="button" class="dbls-group' + (on ? ' is-done' : '') + '" data-dbls-action="toggle-group" data-index="' + i + '" aria-pressed="' + (on ? 'true' : 'false') + '">';
      html += '<span class="dbls-group-check" aria-hidden="true">' + (on ? '✓' : '') + '</span>';
      html += '<span class="dbls-group-body"><strong>' + esc(t('set', { n: i + 1 })) + '</strong><span>' + esc(lesson.groupHint || '') + '</span></span>';
      html += '</button>';
    }
    html += '</div>';
    html += '<div class="dbls-progress" id="dblsGroupCount">' + esc(t('setDone', { done: pickedCount(), total: total })) + '</div>';
    html += '</div>';
    var pauseBtn = state.paused
      ? '<button type="button" class="dbls-btn dbls-btn--primary" id="dblsResume" data-dbls-action="resume">' + esc(t('resume')) + '</button>'
      : '<button type="button" class="dbls-btn dbls-btn--ghost" data-dbls-action="pause">' + esc(t('pause')) + '</button>';
    var finishClass = state.paused ? 'dbls-btn dbls-btn--ghost' : 'dbls-btn dbls-btn--primary';
    html += '<div class="dbls-actions dbls-actions--practice">' + pauseBtn + '<button type="button" class="' + finishClass + '" id="dblsFinish" data-dbls-action="finish"' + (allPicked() ? '' : ' disabled') + '>' + esc(t('finish')) + '</button></div>';
    var hint = '';
    if (state.paused) hint = state.draftRestored ? t('draftRestored') : t('resumeHint');
    else if (!allPicked()) hint = t('finishHint');
    html += '<p class="dbls-actions-hint" id="dblsFinishHint">' + esc(hint) + '</p>';
    return html;
  }

  function completeHtml() {
    var q = state.quest;
    var lesson = state.lesson;
    var title = questTitle(q);
    var best = getPB(q.id);
    var elapsedSec = round2(state.elapsedMs / 1000);
    var autoVal = elapsedSec > 0 ? String(elapsedSec) : '';
    if (!state.draftScore) state.draftScore = autoVal;
    var html = headHtml(t('completeTitle'), title);
    html += '<div class="dbls-body">';
    html += '<p class="dbls-intro">' + esc(t('completeSub')) + '</p>';
    if (elapsedSec > 0) html += '<p class="dbls-auto-time">' + esc(t('autoTime', { sec: fmtScore(elapsedSec) })) + '</p>';
    html += '<label class="dbls-field"><span class="dbls-label">' + esc(t('score')) + ' <em>' + esc(t('metric.' + (lesson.metric || 'totalTime'))) + '</em></span>';
    html += '<span class="dbls-input-wrap"><input type="number" id="dblsScore" class="dbls-input" inputmode="decimal" step="0.01" min="0" value="' + esc(state.draftScore) + '" aria-label="' + esc(t('score')) + '"><span class="dbls-unit">' + esc(unitText()) + '</span></span>';
    html += '<span class="dbls-error" id="dblsScoreError" role="alert"></span></label>';
    html += '<label class="dbls-field"><span class="dbls-label">' + esc(t('hr')) + '</span>';
    html += '<span class="dbls-input-wrap dbls-input-wrap--hr"><input type="number" id="dblsHr" class="dbls-input" inputmode="numeric" step="1" min="30" max="240" value="' + esc(state.draftHr) + '" placeholder="' + esc(t('hrPlaceholder')) + '" aria-label="' + esc(t('hr')) + '"><span class="dbls-hr-status" id="dblsHrStatus"></span></span>';
    html += '<span class="dbls-field-note">' + esc(t('hrNote')) + '</span>';
    html += '<span class="dbls-error" id="dblsHrError" role="alert"></span></label>';
    html += '<label class="dbls-field"><span class="dbls-label">' + esc(t('note')) + '</span>';
    html += '<input type="text" id="dblsNote" class="dbls-input dbls-input--text" maxlength="80" value="' + esc(state.draftNote) + '" placeholder="' + esc(t('notePlaceholder')) + '" aria-label="' + esc(t('note')) + '"></label>';
    if (best) html += '<div class="dbls-pb dbls-pb--compact"><div class="dbls-pb-head"><span>' + esc(t('pb')) + '</span><strong>' + esc(fmtScore(best.score) + ' ' + unitText()) + '</strong></div></div>';
    html += '</div>';
    html += '<div class="dbls-actions"><button type="button" class="dbls-btn dbls-btn--ghost" data-dbls-action="back-practice">' + esc(t('back')) + '</button><button type="button" class="dbls-btn dbls-btn--primary" data-dbls-action="save">' + esc(t('save')) + '</button></div>';
    return html;
  }

  function doneHtml() {
    var q = state.quest;
    var r = state.result || {};
    var title = questTitle(q);
    var best = getPB(q.id);
    var html = headHtml(t('doneTitle'), title);
    html += '<div class="dbls-body dbls-done">';
    html += '<div class="dbls-done-ico" aria-hidden="true">🎉</div>';
    html += '<p class="dbls-done-sub">' + esc(t('doneSub')) + '</p>';
    html += '<div class="dbls-done-score">' + esc(fmtScore(r.score)) + ' <span>' + esc(unitText()) + '</span></div>';
    if (r.isPB) html += '<div class="dbls-pb-new">' + esc(t('pbNew')) + '</div>';
    if (best) html += '<div class="dbls-done-best">' + esc((r.isPB ? t('pbBest', { score: fmtScore(best.score), unit: unitText() }) : t('pbKeep', { score: fmtScore(best.score), unit: unitText() }))) + '</div>';
    html += '<div class="dbls-done-rows">';
    if (r.coins != null) html += '<div class="dbls-done-row"><span aria-hidden="true">🪙</span><span>' + esc(r.coins > 0 ? t('coinsAdded', { n: r.coins }) : t('coinsNone')) + '</span></div>';
    if (r.hr) html += '<div class="dbls-done-row"><span aria-hidden="true">❤️</span><span>' + esc(t('hr') + ' ' + r.hr + ' · ' + hrStatusText(r.hrStatus)) + '</span></div>';
    if (r.note) html += '<div class="dbls-done-row"><span aria-hidden="true">📝</span><span>' + esc(r.note) + '</span></div>';
    if (r.recordState === 'saved') html += '<div class="dbls-done-row"><span aria-hidden="true">📊</span><span>' + esc(t('recordSaved')) + '</span></div>';
    if (r.recordState === 'failed') html += '<div class="dbls-done-row"><span aria-hidden="true">📊</span><span>' + esc(t('recordFailed')) + '</span></div>';
    html += '</div>';
    html += '</div>';
    html += '<div class="dbls-actions"><button type="button" class="dbls-btn dbls-btn--ghost" data-dbls-action="again">' + esc(t('doneAgain')) + '</button><button type="button" class="dbls-btn dbls-btn--primary" data-dbls-action="close">' + esc(t('backHome')) + '</button></div>';
    return html;
  }

  function render() {
    var el = ensureOverlay();
    if (!state.open || !state.quest || !state.lesson) { el.innerHTML = ''; return; }
    var body = '';
    if (state.stage === 'intro') body = introHtml();
    else if (state.stage === 'practice') body = practiceHtml();
    else if (state.stage === 'complete') body = completeHtml();
    else body = doneHtml();
    el.innerHTML = '<div class="dbls-sheet" role="dialog" aria-modal="true" aria-labelledby="dblsTitle">' + body + '</div>';
    if (state.stage === 'complete') {
      var scoreEl = doc.getElementById('dblsScore');
      if (scoreEl) { try { scoreEl.focus(); scoreEl.select(); } catch (e) { /* ignore */ } }
      updateHrStatus();
    } else if (state.stage === 'intro') {
      var primary = el.querySelector('.dbls-btn--primary');
      if (primary) { try { primary.focus(); } catch (e) { /* ignore */ } }
    }
  }

  /* ---------- 交互 ---------- */
  function reRenderKeepFocus(action) {
    var active = doc.activeElement && doc.activeElement.id;
    render();
    if (active) { var n = doc.getElementById(active); if (n && n.focus) { try { n.focus(); } catch (e) { /* ignore */ } } }
  }

  function toggleGroup(index) {
    if (state.stage !== 'practice') return;
    var i = Number(index);
    if (!isFinite(i) || i < 0 || i >= groupCount()) return;
    if (state.picked[i]) delete state.picked[i]; else state.picked[i] = true;
    render();
    if (state.stage === 'practice' && !state.paused) persistDraft();
    /* 焦点回到当前组 */
    var btn = overlay.querySelector('[data-dbls-action="toggle-group"][data-index="' + i + '"]');
    if (btn && btn.focus) { try { btn.focus(); } catch (e) { /* ignore */ } }
  }

  function startPractice() {
    state.stage = 'practice';
    state.picked = {};
    state.elapsedMs = 0;
    state.accumMs = 0;
    state.paused = false;
    state.draftRestored = false;
    state.startedAt = Date.now();
    state.draftScore = '';
    state.draftHr = '';
    state.draftNote = '';
    clearDraft();
    startTimer();
    acquireWakeLock();
    render();
  }

  function finishPractice() {
    if (!allPicked()) return;
    state.elapsedMs = currentElapsed();
    stopTimer();
    releaseWakeLock();
    state.paused = false;
    state.startedAt = 0;
    state.accumMs = state.elapsedMs;
    state.stage = 'complete';
    state.draftScore = state.elapsedMs > 0 ? String(round2(state.elapsedMs / 1000)) : '';
    render();
  }

  function pausePractice() {
    if (state.stage !== 'practice' || state.paused) return;
    state.accumMs = currentElapsed();
    state.startedAt = 0;
    state.paused = true;
    stopTimer();
    releaseWakeLock();
    persistDraft();
    render();
  }

  function resumePractice() {
    if (state.stage !== 'practice' || !state.paused) return;
    state.paused = false;
    state.draftRestored = false;
    state.startedAt = Date.now();
    startTimer();
    acquireWakeLock();
    render();
  }

  function validateAndSave() {
    var q = state.quest;
    var scoreEl = doc.getElementById('dblsScore');
    var hrEl = doc.getElementById('dblsHr');
    var noteEl = doc.getElementById('dblsNote');
    var scoreErr = doc.getElementById('dblsScoreError');
    var hrErr = doc.getElementById('dblsHrError');
    var scoreRaw = scoreEl ? scoreEl.value : state.draftScore;
    var hrRaw = hrEl ? hrEl.value : state.draftHr;
    var note = noteEl ? String(noteEl.value || '').trim() : state.draftNote;
    var score = Number(scoreRaw);
    var hr = hrRaw === '' ? null : Number(hrRaw);
    if (scoreErr) scoreErr.textContent = '';
    if (hrErr) hrErr.textContent = '';
    if (!isFinite(score) || score <= 0) {
      if (scoreErr) scoreErr.textContent = t('errScore');
      if (scoreEl) { try { scoreEl.focus(); } catch (e) { /* ignore */ } }
      return;
    }
    if (hr !== null && (!isFinite(hr) || hr < 30 || hr > 240)) {
      if (hrErr) hrErr.textContent = t('errHr');
      if (hrEl) { try { hrEl.focus(); } catch (e) { /* ignore */ } }
      return;
    }
    state.draftScore = String(scoreRaw);
    state.draftHr = String(hrRaw == null ? '' : hrRaw);
    state.draftNote = note;
    score = round2(score);
    var hrStatus = hr === null ? '' : hrStatusOf(hr);
    var prev = getPB(q.id);
    var isPB = isBetter(score, prev ? prev.score : null);
    var date = todayYMD();
    var durationSec = round2(state.elapsedMs / 1000);
    var api = trackApi();
    var summary = fmtScore(score) + ' ' + unitText();
    var coins = null;
    if (!state.wasDoneAtOpen) coins = rewardOf(q);
    /* 先通关（发币/解锁/事件），避免成绩本保存触发自动同步导致不发币 */
    try {
      if (api && typeof api.completeQuest === 'function') api.completeQuest(q.id, summary);
    } catch (e) { /* ignore */ }
    var recordState = '';
    if (q.eventId || q.project === 'event_100m') {
      var eventId = q.eventId || '100m';
      try {
        if (api && typeof api.saveRecord === 'function') {
          var profile = readProfile();
          var saved = api.saveRecord({
            eventId: eventId,
            athlete: profile.name || '许文康',
            value: score,
            date: date,
            note: ('关卡 · ' + q.title + (note ? ' · ' + note : '')).slice(0, 80)
          });
          recordState = saved ? 'saved' : 'failed';
        } else {
          recordState = 'failed';
        }
      } catch (e2) { recordState = 'failed'; }
    }
    var entry = {
      id: 'pb_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      questId: q.id,
      title: q.title,
      project: q.project || '',
      track: q.track || '',
      score: score,
      unit: '秒',
      better: 'lower',
      durationSec: durationSec,
      date: date,
      heartRate: hr,
      hrStatus: hrStatus,
      note: note,
      createdAt: Date.now()
    };
    addPB(entry);
    state.result = {
      score: score,
      isPB: isPB,
      coins: coins,
      hr: hr,
      hrStatus: hrStatus,
      note: note,
      recordState: recordState
    };
    clearDraft();
    releaseWakeLock();
    state.paused = false;
    state.startedAt = 0;
    state.accumMs = 0;
    state.stage = 'done';
    render();
  }

  function onClick(event) {
    if (event.target === overlay) { close(); return; }
    var target = event.target && event.target.closest ? event.target.closest('[data-dbls-action]') : null;
    if (!target) return;
    var action = target.getAttribute('data-dbls-action');
    if (action === 'close') { close(); return; }
    if (action === 'start') { startPractice(); return; }
    if (action === 'toggle-group') { toggleGroup(target.getAttribute('data-index')); return; }
    if (action === 'finish') { finishPractice(); return; }
    if (action === 'pause') { pausePractice(); return; }
    if (action === 'resume') { resumePractice(); return; }
    if (action === 'back-practice') {
      state.stage = 'practice';
      state.paused = false;
      state.draftRestored = false;
      state.accumMs = state.elapsedMs;
      state.startedAt = Date.now();
      startTimer();
      acquireWakeLock();
      render();
      return;
    }
    if (action === 'save') { validateAndSave(); return; }
    if (action === 'again') {
      state.wasDoneAtOpen = true;
      state.stage = 'practice';
      state.picked = {};
      state.elapsedMs = 0;
      state.accumMs = 0;
      state.paused = false;
      state.draftRestored = false;
      state.startedAt = Date.now();
      state.draftScore = '';
      state.draftHr = '';
      state.draftNote = '';
      state.result = null;
      clearDraft();
      startTimer();
      acquireWakeLock();
      render();
      return;
    }
  }

  /* 新增文案 key：metric */
  DICT.zh['metric.totalTime'] = '总用时';
  DICT.zh['metric.sprint100'] = '100 米成绩';
  DICT.en['metric.totalTime'] = 'Total time';
  DICT.en['metric.sprint100'] = '100m result';
  DICT.ms['metric.totalTime'] = 'Jumlah masa';
  DICT.ms['metric.sprint100'] = 'Keputusan 100m';

  win.DuoBangLesson = {
    version: '1.0.0',
    open: open,
    close: close,
    isOpen: isOpen,
    getState: getState,
    getPB: getPB,
    listPB: listPB,
    getLesson: function (quest) { return (officialLesson(quest) || genericLesson(quest)); }
  };
})();
