/* ==========================================================================
 * DuoBang 首页 · 计划社区（官方计划 / 我的计划 / 社区计划）
 * --------------------------------------------------------------------------
 * 对外 API（window.DuoBangSocial）：
 *   open(opts)             打开弹窗；opts: { tab: 'official'|'mine'|'community',
 *                                          importText: '...' }
 *   close()                关闭弹窗
 *   isOpen()               当前是否打开
 *   getState()             返回 { myPlans, community, follows, publishes }
 *   shareCodeFor(plan)     由计划对象生成分享码 DB1-...
 *   decodeShareCode(text)  解析分享码为明文 payload（{t,p,pn,l,a}），失败返回 null
 *   followPlan(plan)       跟练计划：把关卡发布为自定义任务并 +15 金币
 *   deletePlan(planId)     删除「我的计划」中的计划（同时清理其跟练记录）
 *
 * 数据：localStorage['duobang_social_plans_v1'] =
 *   { version:1, myPlans:[plan], community:[plan], follows:[{planId,at,project}],
 *     publishes:[{planId,at}], updatedAt }
 *   plan = { id, title, project, projectName, levels:[{title,detail,difficulty}],
 *            author, source:'official'|'mine'|'community', createdAt, shareCode }
 *   （note 为可选字段）
 *
 * 本地模拟：不依赖任何服务端 / 外部资源；分享码、JSON 导入导出、图片均在本机完成。
 * 依赖（全部防御式调用，不存在也能工作）：
 *   window.DuoBangI18n     文案翻译
 *   window.DuoBangShare    生成分享图（openPlan）
 *   window.DuoBangTrack    publishQuest(title, 'custom', {...}) / addCoins(amount, meta)
 *   window.DuoBangHome     ensureProject(projectId) / refresh(true)
 * ========================================================================== */
(function (window, document) {
  'use strict';

  /* ------------------------------ 常量 ------------------------------ */
  var STORAGE_KEY = 'duobang_social_plans_v1';
  var MAX_LEVELS = 8;
  var MAX_IMPORT_LEVELS = 12;
  var REWARDS = { easy: 10, medium: 20, hard: 30 };
  var PUBLISH_REWARD = 10;
  var FOLLOW_REWARD = 15;

  /* 训练项目：id → 中文 / English / Bahasa Melayu */
  var PROJECTS = [
    { id: 'fitness', zh: '体能', en: 'Fitness', ms: 'Kecergasan' },
    { id: 'sprint', zh: '100m', en: '100m', ms: '100m' },
    { id: 'p_200m', zh: '200m', en: '200m', ms: '200m' },
    { id: 'p_400m', zh: '400m', en: '400m', ms: '400m' },
    { id: 'p_800m', zh: '800m', en: '800m', ms: '800m' },
    { id: 'p_1500m', zh: '1500m', en: '1500m', ms: '1500m' },
    { id: 'p_3000m', zh: '3000m', en: '3000m', ms: '3000m' },
    { id: 'p_hurdles', zh: '跨栏', en: 'Hurdles', ms: 'Lari berpagar' },
    { id: 'p_relay', zh: '接力', en: 'Relay', ms: 'Larian berganti' },
    { id: 'p_longjump', zh: '跳远', en: 'Long Jump', ms: 'Lompat jauh' },
    { id: 'p_triplejump', zh: '三级跳远', en: 'Triple Jump', ms: 'Lompat tiga' },
    { id: 'p_highjump', zh: '跳高', en: 'High Jump', ms: 'Lompat tinggi' },
    { id: 'p_polevault', zh: '撑杆跳高', en: 'Pole Vault', ms: 'Lompat galah' },
    { id: 'p_shotput', zh: '铅球', en: 'Shot Put', ms: 'Lontar peluru' },
    { id: 'p_discus', zh: '铁饼', en: 'Discus', ms: 'Cakera' },
    { id: 'p_javelin', zh: '标枪', en: 'Javelin', ms: 'Rejam lembing' },
    { id: 'p_walk', zh: '竞走', en: 'Race Walk', ms: 'Lumba jalan' },
    { id: 'p_combined', zh: '全能/十项', en: 'Combined / Decathlon', ms: 'Gabungan / Dekatlon' },
    { id: 'p_core', zh: '核心力量', en: 'Core Strength', ms: 'Kekuatan teras' },
    { id: 'p_start', zh: '起跑反应', en: 'Start Reaction', ms: 'Reaksi permulaan' }
  ];
  var PROJECT_MAP = {};
  (function () {
    for (var i = 0; i < PROJECTS.length; i++) PROJECT_MAP[PROJECTS[i].id] = PROJECTS[i];
  })();

  /* ------------------------------ 文案字典 ------------------------------ */
  var DICT = {
    zh: {
      'social.title': '计划社区',
      'social.sub': '跟练官方计划，或把训练计划分享给好友',
      'social.close': '关闭',
      'social.tabsLabel': '计划分类',
      'social.tab.official': '官方计划',
      'social.tab.mine': '我的计划',
      'social.tab.community': '社区计划',
      'social.officialAuthor': 'DuoBang 官方',
      'social.defaultProject': '综合训练',
      'social.unknownProject': '自定义项目',
      'social.defaultAuthor': '好友',
      'social.authorMe': '我',
      'social.byAuthor': '作者：{author}',
      'social.levelsCount': '{n} 关',
      'social.diffLabel': '难度',
      'social.diff.easy': '简单',
      'social.diff.medium': '中等',
      'social.diff.hard': '困难',
      'social.rewardHint': '+{n} 金币',
      'social.badge.official': '官方',
      'social.badge.mine': '我的',
      'social.badge.community': '社区',
      'social.shareCode': '分享码',
      'social.noLevels': '暂无关卡',
      'social.unknownPlan': '未命名计划',
      'social.btn.follow': '跟练',
      'social.btn.followed': '已跟练',
      'social.btn.share': '生成分享图',
      'social.btn.copy': '复制',
      'social.btn.export': '导出 JSON',
      'social.btn.delete': '删除',
      'social.btn.newPlan': '+ 新建计划',
      'social.btn.save': '保存并发布',
      'social.btn.cancel': '取消',
      'social.btn.addLevel': '+ 添加关卡',
      'social.btn.import': '导入计划',
      'social.empty.mineTitle': '还没有自己的计划',
      'social.empty.mineHint': '点击「新建计划」，创建你的第一份训练计划。',
      'social.empty.communityTitle': '还没有社区计划',
      'social.empty.communityHint': '粘贴好友的分享码或计划 JSON，导入后即可跟练。',
      'social.editor.title': '新建计划',
      'social.editor.tip': '发布后 +10 金币，还可生成分享图发给好友',
      'social.editor.planTitle': '计划名称',
      'social.editor.planTitlePh': '例如：周末速度训练',
      'social.editor.project': '训练项目',
      'social.editor.note': '备注（可选）',
      'social.editor.notePh': '可选，例如：每周三、周五训练',
      'social.editor.levels': '训练关卡',
      'social.editor.levelCount': '1–8 关',
      'social.editor.levelTitle': '关卡名称',
      'social.editor.levelDetail': '训练说明（可选）',
      'social.editor.removeLevel': '删除关卡',
      'social.editor.required': '请填写计划名称',
      'social.editor.levelsRequired': '请至少填写一个关卡名称',
      'social.editor.maxLevels': '最多添加 8 个关卡',
      'social.import.title': '导入社区计划',
      'social.import.hint': '粘贴分享码（DB1-…）或计划 JSON',
      'social.import.placeholder': 'DB1-… 或 {"title":"…","levels":[…]}',
      'social.import.empty': '请先粘贴分享码或 JSON',
      'social.import.invalid': '无法识别该分享码或 JSON',
      'social.import.needTitle': '分享内容缺少计划名称',
      'social.import.needLevels': '分享内容缺少训练关卡',
      'social.import.duplicate': '该计划已导入',
      'social.toast.imported': '已导入计划',
      'social.toast.publishedCoins': '已发布 · +10 金币',
      'social.toast.publishedNoCoins': '已发布',
      'social.toast.followedCoins': '已跟练 · 已添加到项目 +15 金币',
      'social.toast.followedNoCoins': '已跟练 · 已添加到项目',
      'social.toast.followedAlready': '已跟练',
      'social.toast.trackMissing': '训练模块未就绪，请刷新页面后重试',
      'social.toast.noLevels': '该计划没有可跟练的关卡',
      'social.toast.followFailed': '跟练失败，请稍后重试',
      'social.toast.shareMissing': '分享模块未就绪，请刷新页面后重试',
      'social.toast.copied': '分享码已复制',
      'social.toast.copyFailed': '复制失败，请手动选择分享码复制',
      'social.toast.exported': '已导出 JSON',
      'social.toast.exportFailed': '导出失败，请稍后重试',
      'social.toast.deleted': '已删除计划'
    },
    en: {
      'social.title': 'Plan Community',
      'social.sub': 'Follow official plans or share your own with friends',
      'social.close': 'Close',
      'social.tabsLabel': 'Plan categories',
      'social.tab.official': 'Official',
      'social.tab.mine': 'My Plans',
      'social.tab.community': 'Community',
      'social.officialAuthor': 'DuoBang Official',
      'social.defaultProject': 'General Training',
      'social.unknownProject': 'Custom project',
      'social.defaultAuthor': 'Friend',
      'social.authorMe': 'Me',
      'social.byAuthor': 'By {author}',
      'social.levelsCount': '{n} levels',
      'social.diffLabel': 'Difficulty',
      'social.diff.easy': 'Easy',
      'social.diff.medium': 'Medium',
      'social.diff.hard': 'Hard',
      'social.rewardHint': '+{n} coins',
      'social.badge.official': 'Official',
      'social.badge.mine': 'Mine',
      'social.badge.community': 'Community',
      'social.shareCode': 'Share code',
      'social.noLevels': 'No levels yet',
      'social.unknownPlan': 'Untitled plan',
      'social.btn.follow': 'Follow',
      'social.btn.followed': 'Following',
      'social.btn.share': 'Share image',
      'social.btn.copy': 'Copy',
      'social.btn.export': 'Export JSON',
      'social.btn.delete': 'Delete',
      'social.btn.newPlan': '+ New plan',
      'social.btn.save': 'Save & publish',
      'social.btn.cancel': 'Cancel',
      'social.btn.addLevel': '+ Add level',
      'social.btn.import': 'Import plan',
      'social.empty.mineTitle': 'No plans yet',
      'social.empty.mineHint': 'Tap "New plan" to create your first training plan.',
      'social.empty.communityTitle': 'No community plans yet',
      'social.empty.communityHint': 'Paste a friend\'s share code or plan JSON to import and follow it.',
      'social.editor.title': 'New plan',
      'social.editor.tip': '+10 coins when published; share it as an image with friends',
      'social.editor.planTitle': 'Plan title',
      'social.editor.planTitlePh': 'e.g. Weekend speed session',
      'social.editor.project': 'Project',
      'social.editor.note': 'Note (optional)',
      'social.editor.notePh': 'Optional, e.g. train on Wed & Fri',
      'social.editor.levels': 'Levels',
      'social.editor.levelCount': '1–8 levels',
      'social.editor.levelTitle': 'Level title',
      'social.editor.levelDetail': 'Details (optional)',
      'social.editor.removeLevel': 'Remove level',
      'social.editor.required': 'Please enter a plan title',
      'social.editor.levelsRequired': 'Please enter at least one level title',
      'social.editor.maxLevels': 'Up to 8 levels',
      'social.import.title': 'Import a community plan',
      'social.import.hint': 'Paste a share code (DB1-…) or plan JSON',
      'social.import.placeholder': 'DB1-… or {"title":"…","levels":[…]}',
      'social.import.empty': 'Please paste a share code or JSON first',
      'social.import.invalid': 'Could not recognize that share code or JSON',
      'social.import.needTitle': 'The shared plan has no title',
      'social.import.needLevels': 'The shared plan has no levels',
      'social.import.duplicate': 'This plan has already been imported',
      'social.toast.imported': 'Plan imported',
      'social.toast.publishedCoins': 'Published · +10 coins',
      'social.toast.publishedNoCoins': 'Published',
      'social.toast.followedCoins': 'Following · added to project, +15 coins',
      'social.toast.followedNoCoins': 'Following · added to project',
      'social.toast.followedAlready': 'Already following',
      'social.toast.trackMissing': 'Training module is not ready. Please refresh and try again.',
      'social.toast.noLevels': 'This plan has no levels to follow',
      'social.toast.followFailed': 'Could not follow the plan. Please try again.',
      'social.toast.shareMissing': 'Share module is not ready. Please refresh and try again.',
      'social.toast.copied': 'Share code copied',
      'social.toast.copyFailed': 'Copy failed. Please select the code and copy it manually.',
      'social.toast.exported': 'JSON exported',
      'social.toast.exportFailed': 'Export failed. Please try again.',
      'social.toast.deleted': 'Plan deleted'
    },
    ms: {
      'social.title': 'Komuniti Pelan',
      'social.sub': 'Ikuti pelan rasmi atau kongsi pelan latihan anda dengan rakan',
      'social.close': 'Tutup',
      'social.tabsLabel': 'Kategori pelan',
      'social.tab.official': 'Rasmi',
      'social.tab.mine': 'Pelan Saya',
      'social.tab.community': 'Komuniti',
      'social.officialAuthor': 'DuoBang Rasmi',
      'social.defaultProject': 'Latihan Umum',
      'social.unknownProject': 'Projek tersuai',
      'social.defaultAuthor': 'Rakan',
      'social.authorMe': 'Saya',
      'social.byAuthor': 'Oleh {author}',
      'social.levelsCount': '{n} peringkat',
      'social.diffLabel': 'Kesukaran',
      'social.diff.easy': 'Mudah',
      'social.diff.medium': 'Sederhana',
      'social.diff.hard': 'Susah',
      'social.rewardHint': '+{n} syiling',
      'social.badge.official': 'Rasmi',
      'social.badge.mine': 'Saya',
      'social.badge.community': 'Komuniti',
      'social.shareCode': 'Kod kongsi',
      'social.noLevels': 'Tiada peringkat lagi',
      'social.unknownPlan': 'Pelan tanpa tajuk',
      'social.btn.follow': 'Ikut',
      'social.btn.followed': 'Diikuti',
      'social.btn.share': 'Jana imej kongsi',
      'social.btn.copy': 'Salin',
      'social.btn.export': 'Eksport JSON',
      'social.btn.delete': 'Padam',
      'social.btn.newPlan': '+ Pelan baharu',
      'social.btn.save': 'Simpan & terbitkan',
      'social.btn.cancel': 'Batal',
      'social.btn.addLevel': '+ Tambah peringkat',
      'social.btn.import': 'Import pelan',
      'social.empty.mineTitle': 'Belum ada pelan',
      'social.empty.mineHint': 'Tekan "Pelan baharu" untuk mencipta pelan latihan pertama anda.',
      'social.empty.communityTitle': 'Belum ada pelan komuniti',
      'social.empty.communityHint': 'Tampal kod kongsi atau JSON pelan rakan untuk import dan ikuti.',
      'social.editor.title': 'Pelan baharu',
      'social.editor.tip': '+10 syiling selepas diterbitkan; boleh dijana sebagai imej untuk rakan',
      'social.editor.planTitle': 'Tajuk pelan',
      'social.editor.planTitlePh': 'cth. Latihan kelajuan hujung minggu',
      'social.editor.project': 'Projek',
      'social.editor.note': 'Nota (pilihan)',
      'social.editor.notePh': 'Pilihan, cth. latihan setiap Rabu & Jumaat',
      'social.editor.levels': 'Peringkat latihan',
      'social.editor.levelCount': '1–8 peringkat',
      'social.editor.levelTitle': 'Tajuk peringkat',
      'social.editor.levelDetail': 'Butiran (pilihan)',
      'social.editor.removeLevel': 'Buang peringkat',
      'social.editor.required': 'Sila isi tajuk pelan',
      'social.editor.levelsRequired': 'Sila isi sekurang-kurangnya satu tajuk peringkat',
      'social.editor.maxLevels': 'Maksimum 8 peringkat',
      'social.import.title': 'Import pelan komuniti',
      'social.import.hint': 'Tampal kod kongsi (DB1-…) atau JSON pelan',
      'social.import.placeholder': 'DB1-… atau {"title":"…","levels":[…]}',
      'social.import.empty': 'Sila tampal kod kongsi atau JSON dahulu',
      'social.import.invalid': 'Kod kongsi atau JSON tidak dapat dikenali',
      'social.import.needTitle': 'Pelan yang dikongsi tiada tajuk',
      'social.import.needLevels': 'Pelan yang dikongsi tiada peringkat',
      'social.import.duplicate': 'Pelan ini sudah diimport',
      'social.toast.imported': 'Pelan diimport',
      'social.toast.publishedCoins': 'Diterbitkan · +10 syiling',
      'social.toast.publishedNoCoins': 'Diterbitkan',
      'social.toast.followedCoins': 'Diikuti · ditambah ke projek, +15 syiling',
      'social.toast.followedNoCoins': 'Diikuti · ditambah ke projek',
      'social.toast.followedAlready': 'Sudah diikuti',
      'social.toast.trackMissing': 'Modul latihan belum sedia. Sila muat semula dan cuba lagi.',
      'social.toast.noLevels': 'Pelan ini tiada peringkat untuk diikuti',
      'social.toast.followFailed': 'Gagal mengikuti pelan. Sila cuba lagi.',
      'social.toast.shareMissing': 'Modul kongsi belum sedia. Sila muat semula dan cuba lagi.',
      'social.toast.copied': 'Kod kongsi disalin',
      'social.toast.copyFailed': 'Gagal menyalin. Sila pilih kod dan salin secara manual.',
      'social.toast.exported': 'JSON dieksport',
      'social.toast.exportFailed': 'Eksport gagal. Sila cuba lagi.',
      'social.toast.deleted': 'Pelan dipadam'
    }
  };

  /* 官方计划内容（三语言完整翻译；zh 为默认回退） */
  var OFFICIAL_CONTENT = {
    p1: {
      zh: {
        title: '100m 爆发力入门',
        levels: [
          { title: '起跑反应 3×20m', detail: '听信号起跑，专注第一步爆发', difficulty: 'easy' },
          { title: '加速跑 3×60m', detail: '前 30 米逐步抬高重心，保持放松', difficulty: 'medium' },
          { title: '100 米全程计时', detail: '记录全程成绩，检验本次训练效果', difficulty: 'hard' }
        ]
      },
      en: {
        title: '100m Power Basics',
        levels: [
          { title: 'Start reaction 3×20m', detail: 'React to the signal and focus on your first explosive step', difficulty: 'easy' },
          { title: 'Acceleration 3×60m', detail: 'Raise your hips gradually over the first 30m and stay relaxed', difficulty: 'medium' },
          { title: '100m full timed run', detail: 'Record your full-sprint time to check today\'s session', difficulty: 'hard' }
        ]
      },
      ms: {
        title: 'Asas Kuasa 100m',
        levels: [
          { title: 'Reaksi permulaan 3×20m', detail: 'Bertindak balas pada isyarat dan fokus pada langkah pertama', difficulty: 'easy' },
          { title: 'Pecutan 3×60m', detail: 'Naikkan pusat graviti secara beransur pada 30m pertama dan kekal relaks', difficulty: 'medium' },
          { title: 'Larian penuh 100m', detail: 'Catat masa larian penuh untuk menilai sesi hari ini', difficulty: 'hard' }
        ]
      }
    },
    p2: {
      zh: {
        title: '200m 速度耐力',
        levels: [
          { title: '直道加速 4×60m', detail: '弯道进直道，体会加速节奏', difficulty: 'easy' },
          { title: '弯道跑 3×120m', detail: '身体内倾，控制步频与摆臂', difficulty: 'medium' },
          { title: '200 米全程计时', detail: '按目标配速跑完，记录成绩', difficulty: 'hard' }
        ]
      },
      en: {
        title: '200m Speed Endurance',
        levels: [
          { title: 'Straight acceleration 4×60m', detail: 'Exit the curve into the straight and feel the acceleration rhythm', difficulty: 'easy' },
          { title: 'Curve running 3×120m', detail: 'Lean into the curve and control your cadence and arm swing', difficulty: 'medium' },
          { title: '200m full timed run', detail: 'Run at your target pace and record the time', difficulty: 'hard' }
        ]
      },
      ms: {
        title: 'Daya Tahan Laju 200m',
        levels: [
          { title: 'Pecutan lurus 4×60m', detail: 'Keluar dari selekoh ke lurus dan rasai irama pecutan', difficulty: 'easy' },
          { title: 'Larian selekoh 3×120m', detail: 'Condong ke dalam selekoh dan kawal kadens serta ayunan tangan', difficulty: 'medium' },
          { title: 'Larian penuh 200m', detail: 'Berlari pada rentak sasaran dan catat masa', difficulty: 'hard' }
        ]
      }
    },
    p3: {
      zh: {
        title: '核心力量基础',
        levels: [
          { title: '平板支撑 3×30 秒', detail: '收紧腹部与臀部，保持身体成一条直线', difficulty: 'easy' },
          { title: '卷腹 3×15 次', detail: '下放缓慢，避免颈部发力', difficulty: 'medium' },
          { title: '侧桥 + 臀桥 3×20 秒', detail: '左右各 3 组，保持呼吸均匀', difficulty: 'hard' }
        ]
      },
      en: {
        title: 'Core Strength Basics',
        levels: [
          { title: 'Plank 3×30s', detail: 'Brace your abs and glutes, keep your body in one straight line', difficulty: 'easy' },
          { title: 'Crunches 3×15 reps', detail: 'Lower slowly and avoid pulling with your neck', difficulty: 'medium' },
          { title: 'Side plank + glute bridge 3×20s', detail: '3 sets each side, keep breathing steadily', difficulty: 'hard' }
        ]
      },
      ms: {
        title: 'Asas Kekuatan Teras',
        levels: [
          { title: 'Plank 3×30 saat', detail: 'Ketatkan perut dan punggung, pastikan badan lurus', difficulty: 'easy' },
          { title: 'Crunches 3×15 ulangan', detail: 'Turun perlahan dan elak menarik dengan leher', difficulty: 'medium' },
          { title: 'Side plank + glute bridge 3×20 saat', detail: '3 set setiap sisi, kekalkan pernafasan sekata', difficulty: 'hard' }
        ]
      }
    }
  };

  /* ------------------------------ 小工具：语言 / 文案 ------------------------------ */
  function currentLang() {
    try {
      if (window.DuoBangI18n && typeof window.DuoBangI18n.lang === 'function') {
        var l = window.DuoBangI18n.lang();
        if (l === 'zh' || l === 'en' || l === 'ms') return l;
      }
    } catch (e) { /* ignore */ }
    try {
      var stored = window.localStorage ? window.localStorage.getItem('duobang_lang') : '';
      if (stored === 'zh' || stored === 'en' || stored === 'ms') return stored;
    } catch (e2) { /* ignore */ }
    return 'zh';
  }

  function interpolateLocal(text, vars) {
    if (!vars) return text;
    return String(text).replace(/\{(\w+)\}/g, function (m, name) {
      return vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : m;
    });
  }

  function t(key, vars) {
    var lang = currentLang();
    var langDict = DICT[lang] || {};
    var zhDict = DICT.zh || {};
    /* 本地兜底：当前语言 → 中文 → key（即使全局 i18n 缺席也能显示中文） */
    var localText = langDict[key] || zhDict[key] || '';
    try {
      if (window.DuoBangI18n && typeof window.DuoBangI18n.tr === 'function') {
        var v = window.DuoBangI18n.tr(DICT, key, vars);
        if (v !== undefined && v !== null && v !== '') {
          if (v !== key) return v;
          if (localText) return interpolateLocal(localText, vars);
          return key;
        }
      }
    } catch (e) { /* ignore */ }
    if (localText) return interpolateLocal(localText, vars);
    return key;
  }

  /* ------------------------------ 小工具：字符串 / 数值 ------------------------------ */
  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function singleLine(value, maxLen) {
    if (value === undefined || value === null) return '';
    var s = String(value).replace(/\s+/g, ' ').trim();
    if (maxLen && s.length > maxLen) s = s.substring(0, maxLen);
    return s;
  }

  function cleanText(value, maxLen) {
    if (value === undefined || value === null) return '';
    var s = String(value).replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (maxLen && s.length > maxLen) s = s.substring(0, maxLen);
    return s;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function cleanProjectId(value) {
    if (typeof value !== 'string' && typeof value !== 'number') return '';
    var s = String(value).replace(/[^a-zA-Z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
    if (!s || s.length > 32) return '';
    return s;
  }

  function normalizeDifficulty(value) {
    var s = typeof value === 'string' ? value.toLowerCase() : '';
    if (s === 'medium' || s === 'hard' || s === 'easy') return s;
    return 'easy';
  }

  function rewardFor(difficulty) {
    return REWARDS[normalizeDifficulty(difficulty)] || REWARDS.easy;
  }

  function projectLabel(id) {
    var p = PROJECT_MAP[id];
    if (!p) return '';
    var lang = currentLang();
    return p[lang] || p.zh || '';
  }

  function labelForPlan(plan) {
    if (!plan) return '';
    var known = projectLabel(plan.project);
    if (known) return known;
    return singleLine(plan.projectName || '', 40);
  }

  function dateOnly(value) {
    var s = singleLine(value, 40);
    if (!s) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    var d = new Date(s);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function fileStamp(value) {
    var s = singleLine(value, 40);
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return m[1] + m[2] + m[3];
    return dateOnly(new Date().toISOString()).replace(/-/g, '') || '';
  }

  function makeId(prefix) {
    return (prefix || 'plan') + '_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 46656).toString(36);
  }

  /* ------------------------------ Base64 / 分享码 ------------------------------ */
  var B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  function base64EncodeAscii(str) {
    try {
      if (typeof window.btoa === 'function') return window.btoa(str);
    } catch (e) { /* fall through */ }
    var out = '';
    for (var i = 0; i < str.length; i += 3) {
      var c1 = str.charCodeAt(i);
      var c2 = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      var c3 = i + 2 < str.length ? str.charCodeAt(i + 2) : 0;
      var e1 = c1 >> 2;
      var e2 = ((c1 & 3) << 4) | (c2 >> 4);
      var e3 = ((c2 & 15) << 2) | (c3 >> 6);
      var e4 = c3 & 63;
      out += B64_CHARS.charAt(e1) + B64_CHARS.charAt(e2) +
        (i + 1 < str.length ? B64_CHARS.charAt(e3) : '=') +
        (i + 2 < str.length ? B64_CHARS.charAt(e4) : '=');
    }
    return out;
  }

  function base64Decode(b64) {
    var clean = String(b64 === undefined || b64 === null ? '' : b64).replace(/[^A-Za-z0-9+/=]/g, '');
    try {
      if (typeof window.atob === 'function') return window.atob(clean);
    } catch (e) { /* fall through */ }
    var out = '';
    for (var i = 0; i < clean.length; i += 4) {
      var e1 = B64_CHARS.indexOf(clean.charAt(i));
      var e2 = B64_CHARS.indexOf(clean.charAt(i + 1));
      var e3 = B64_CHARS.indexOf(clean.charAt(i + 2));
      var e4 = B64_CHARS.indexOf(clean.charAt(i + 3));
      if (e1 < 0 || e2 < 0) break;
      out += String.fromCharCode((e1 << 2) | (e2 >> 4));
      if (e3 >= 0) {
        out += String.fromCharCode(((e2 & 15) << 4) | (e3 >> 2));
        if (e4 >= 0) out += String.fromCharCode(((e3 & 3) << 6) | e4);
      }
    }
    return out;
  }

  function utf8Decode(binary) {
    try { return decodeURIComponent(escape(binary)); } catch (e) { /* fall through */ }
    return binary;
  }

  function toBase64Url(b64) {
    return String(b64).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(text) {
    var s = String(text).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return s;
  }

  /* 分享码：DB1- + base64url(encodeURIComponent(JSON.stringify({t,p,pn,l,a}))) */
  function shareCodeFor(plan) {
    plan = plan || {};
    var project = cleanProjectId(plan.project) || 'fitness';
    var levels = normalizeStoredLevels(plan.levels);
    var payload = {
      t: cleanText(plan.title, 80),
      p: project,
      pn: singleLine(plan.projectName || plan.trackName || '', 40) || projectLabel(project) || '',
      l: levels,
      a: singleLine(plan.author, 40)
    };
    var json;
    try { json = JSON.stringify(payload); } catch (e) { json = '{}'; }
    var encoded;
    try { encoded = encodeURIComponent(json); } catch (e2) { encoded = json; }
    return 'DB1-' + toBase64Url(base64EncodeAscii(encoded));
  }

  /* 解析分享码 → payload 对象；同时兼容未做 URI 编码的纯 UTF-8 base64 */
  function decodeShareCode(text) {
    var raw = String(text === undefined || text === null ? '' : text).trim();
    if (!raw) return null;
    var match = /DB1-[A-Za-z0-9_-]+/i.exec(raw);
    var body = '';
    if (match) {
      body = match[0].replace(/^DB1-/i, '');
    } else if (/^[A-Za-z0-9+/=_-]{16,}$/.test(raw)) {
      body = raw;
    } else {
      return null;
    }
    body = body.replace(/\s+/g, '');
    var bin = '';
    try { bin = base64Decode(fromBase64Url(body)); } catch (e) { bin = ''; }
    if (!bin) return null;

    var order;
    if (/^%7B|^%5B/i.test(bin)) order = ['uri', 'utf8', 'raw'];
    else order = ['utf8', 'raw', 'uri'];

    for (var oi = 0; oi < order.length; oi++) {
      var kind = order[oi];
      var candidate = '';
      try {
        if (kind === 'uri') {
          candidate = decodeURIComponent(bin);
        } else if (kind === 'utf8') {
          candidate = utf8Decode(bin);
        } else {
          candidate = bin;
        }
      } catch (e2) {
        candidate = '';
      }
      if (!candidate) continue;
      var s = String(candidate).replace(/^\uFEFF/, '').trim();
      if (!s) continue;
      try {
        var obj = JSON.parse(s);
        if (obj && typeof obj === 'object') return obj;
      } catch (e3) { /* try next */ }
    }
    return null;
  }

  /* ------------------------------ 数据规范化 ------------------------------ */
  function normalizeStoredLevels(list) {
    var out = [];
    if (!list || Object.prototype.toString.call(list) !== '[object Array]') return out;
    for (var i = 0; i < list.length && out.length < MAX_IMPORT_LEVELS; i++) {
      var raw = list[i];
      var lv = null;
      if (typeof raw === 'string' || typeof raw === 'number') {
        lv = { title: raw, detail: '', difficulty: 'easy' };
      } else if (Object.prototype.toString.call(raw) === '[object Array]') {
        lv = { title: raw[0], detail: raw[1] || '', difficulty: raw[2] || 'easy' };
      } else if (raw && typeof raw === 'object') {
        lv = raw;
      }
      if (!lv) continue;
      var tRaw = lv.title !== undefined ? lv.title : (lv.t !== undefined ? lv.t : (lv.name !== undefined ? lv.name : ''));
      var title = singleLine(tRaw, 80);
      if (!title) continue;
      var dRaw = lv.detail !== undefined ? lv.detail : (lv.d !== undefined ? lv.d : (lv.desc !== undefined ? lv.desc : ''));
      var detail = singleLine(dRaw, 120);
      var diffRaw = lv.difficulty !== undefined ? lv.difficulty : (lv.diff !== undefined ? lv.diff : 'easy');
      out.push({ title: title, detail: detail, difficulty: normalizeDifficulty(diffRaw) });
    }
    return out;
  }

  function normalizeStoredPlan(raw, fallbackSource) {
    if (!raw || typeof raw !== 'object') return null;
    if (Object.prototype.toString.call(raw) === '[object Array]') return null;
    var title = singleLine(raw.title !== undefined ? raw.title : raw.t, 80);
    if (!title) return null;
    var project = cleanProjectId(raw.project !== undefined ? raw.project : raw.p) || 'fitness';
    var levels = normalizeStoredLevels(raw.levels !== undefined ? raw.levels : raw.l);
    var projectName = singleLine(raw.projectName || raw.pn || raw.trackName || '', 40) || projectLabel(project) || '';
    var author = singleLine(raw.author !== undefined ? raw.author : raw.a, 40) || '';
    var source = (raw.source === 'mine' || raw.source === 'community' || raw.source === 'official') ? raw.source : (fallbackSource || 'mine');
    var createdAt = typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : '';
    var id = singleLine(raw.id, 64) || makeId(source === 'community' ? 'com' : 'mine');
    var note = cleanText(raw.note, 200);
    var plan = {
      id: id,
      title: title,
      project: project,
      projectName: projectName,
      levels: levels,
      author: author,
      source: source,
      createdAt: createdAt,
      shareCode: singleLine(raw.shareCode, 8000)
    };
    if (note) plan.note = note;
    if (!plan.shareCode) plan.shareCode = shareCodeFor(plan);
    return plan;
  }

  function sanitizeState(raw) {
    var out = { version: 1, myPlans: [], community: [], follows: [], publishes: [], updatedAt: '' };
    if (!raw || typeof raw !== 'object') return out;
    var i, p;

    if (Object.prototype.toString.call(raw.myPlans) === '[object Array]') {
      for (i = 0; i < raw.myPlans.length; i++) {
        p = normalizeStoredPlan(raw.myPlans[i], 'mine');
        if (p) { p.source = 'mine'; out.myPlans.push(p); }
      }
    }
    if (Object.prototype.toString.call(raw.community) === '[object Array]') {
      for (i = 0; i < raw.community.length; i++) {
        p = normalizeStoredPlan(raw.community[i], 'community');
        if (p) { p.source = 'community'; out.community.push(p); }
      }
    }

    var seen = {};
    if (Object.prototype.toString.call(raw.follows) === '[object Array]') {
      for (i = 0; i < raw.follows.length; i++) {
        var f = raw.follows[i];
        if (!f || typeof f !== 'object') continue;
        var fid = singleLine(f.planId, 64);
        if (!fid || seen['f:' + fid]) continue;
        seen['f:' + fid] = true;
        out.follows.push({
          planId: fid,
          at: typeof f.at === 'string' ? f.at : '',
          project: cleanProjectId(f.project) || ''
        });
      }
    }
    if (Object.prototype.toString.call(raw.publishes) === '[object Array]') {
      for (i = 0; i < raw.publishes.length; i++) {
        var pub = raw.publishes[i];
        if (!pub || typeof pub !== 'object') continue;
        var pid = singleLine(pub.planId, 64);
        if (!pid || seen['p:' + pid]) continue;
        seen['p:' + pid] = true;
        out.publishes.push({ planId: pid, at: typeof pub.at === 'string' ? pub.at : '' });
      }
    }
    if (typeof raw.updatedAt === 'string') out.updatedAt = raw.updatedAt;
    return out;
  }

  var state = { version: 1, myPlans: [], community: [], follows: [], publishes: [], updatedAt: '' };

  function loadState() {
    var raw = null;
    try {
      raw = window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : null;
    } catch (e) {
      raw = null;
    }
    var parsed = null;
    if (raw) {
      try { parsed = JSON.parse(raw); } catch (e2) { parsed = null; }
    }
    state = sanitizeState(parsed);
    return state;
  }

  function saveState() {
    state.version = 1;
    state.updatedAt = new Date().toISOString();
    var payload = {
      version: 1,
      myPlans: state.myPlans,
      community: state.community,
      follows: state.follows,
      publishes: state.publishes,
      updatedAt: state.updatedAt
    };
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        return true;
      }
    } catch (e) { /* ignore */ }
    return false;
  }

  /* ------------------------------ 官方计划 ------------------------------ */
  function buildOfficialPlans() {
    var lang = currentLang();
    var meta = [
      { id: 'official_100m_burst', project: 'sprint', content: OFFICIAL_CONTENT.p1 },
      { id: 'official_200m_speed', project: 'p_200m', content: OFFICIAL_CONTENT.p2 },
      { id: 'official_core_base', project: 'p_core', content: OFFICIAL_CONTENT.p3 }
    ];
    var plans = [];
    for (var i = 0; i < meta.length; i++) {
      var m = meta[i];
      var c = (m.content[lang] || m.content.zh);
      var plan = {
        id: m.id,
        title: c.title,
        project: m.project,
        projectName: projectLabel(m.project),
        levels: normalizeStoredLevels(c.levels),
        author: t('social.officialAuthor'),
        source: 'official',
        createdAt: '',
        shareCode: '',
        note: ''
      };
      plan.shareCode = shareCodeFor(plan);
      plans.push(plan);
    }
    return plans;
  }

  /* ------------------------------ 依赖模块（全部防御式） ------------------------------ */
  function safeEnsureProject(projectId) {
    try {
      var home = window.DuoBangHome;
      if (home && typeof home.ensureProject === 'function') home.ensureProject(projectId);
    } catch (e) { /* ignore */ }
  }

  function safeRefresh() {
    try {
      var home = window.DuoBangHome;
      if (home && typeof home.refresh === 'function') home.refresh(true);
    } catch (e) { /* ignore */ }
  }

  function safeAddCoins(amount, meta) {
    try {
      var track = window.DuoBangTrack;
      if (!track || typeof track.addCoins !== 'function') return false;
      var res = track.addCoins(amount, meta);
      return res !== false;
    } catch (e) {
      return false;
    }
  }

  function dispatchQuestUpdated() {
    try {
      var ev = null;
      if (typeof window.CustomEvent === 'function') {
        ev = new window.CustomEvent('duobang:quest-updated', { detail: { source: 'social' } });
      } else if (document.createEvent) {
        ev = document.createEvent('CustomEvent');
        if (ev.initCustomEvent) ev.initCustomEvent('duobang:quest-updated', false, false, { source: 'social' });
      }
      if (ev && typeof window.dispatchEvent === 'function') window.dispatchEvent(ev);
    } catch (e) { /* ignore */ }
  }

  function shareIsOpen() {
    try {
      if (window.DuoBangShare && typeof window.DuoBangShare.isOpen === 'function' && window.DuoBangShare.isOpen()) return true;
      if (window.DuoBangShare && typeof window.DuoBangShare.isOpen !== 'function' && document.getElementById('dbShare')) {
        var sh = document.getElementById('dbShare');
        if (sh && !sh.hidden) return true;
      }
    } catch (e) { /* ignore */ }
    return false;
  }

  /* ------------------------------ 弹窗 DOM ------------------------------ */
  var overlay = null;
  var dialog = null;
  var panelEl = null;
  var toastEl = null;
  var isOpenFlag = false;
  var previousFocus = null;
  var activeTab = 'official';
  var editorOpen = false;
  var editorDraft = null;
  var editorErrorKey = '';
  var importDraft = '';
  var importErrorKey = '';
  var pendingFocus = null;
  var toastTimer = null;
  var mountQueued = false;

  function injectCss() {
    try {
      if (document.querySelector('link[href*="home-social.css"]')) return;
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'css/home-social.css';
      (document.head || document.documentElement).appendChild(link);
    } catch (e) { /* ignore */ }
  }

  function buildOverlayHtml() {
    return (
      '<div class="dbs-overlay" id="dbSocial" hidden>' +
        '<div class="dbs-dialog" id="dbsDialog" role="dialog" aria-modal="true" aria-labelledby="dbsTitle" tabindex="-1">' +
          '<div class="dbs-head">' +
            '<div class="dbs-head-text">' +
              '<h2 class="dbs-title" id="dbsTitle"></h2>' +
              '<p class="dbs-sub" id="dbsSub"></p>' +
            '</div>' +
            '<button type="button" class="dbs-iconbtn" id="dbsClose" aria-label=""><span class="dbs-x" aria-hidden="true">×</span></button>' +
          '</div>' +
          '<div class="dbs-tabs" id="dbsTabs" role="tablist">' +
            '<button type="button" class="dbs-tab" data-dstab="official" role="tab" aria-selected="true" aria-controls="dbsPanel" tabindex="0"></button>' +
            '<button type="button" class="dbs-tab" data-dstab="mine" role="tab" aria-selected="false" aria-controls="dbsPanel" tabindex="-1"></button>' +
            '<button type="button" class="dbs-tab" data-dstab="community" role="tab" aria-selected="false" aria-controls="dbsPanel" tabindex="-1"></button>' +
          '</div>' +
          '<div class="dbs-panel" id="dbsPanel" role="tabpanel" tabindex="-1"></div>' +
        '</div>' +
        '<div class="dbs-toast" id="dbsToast" role="status" aria-live="polite"></div>' +
      '</div>'
    );
  }

  function ensureMounted() {
    if (overlay && overlay.parentNode) return overlay;
    if (!document.body) {
      if (!mountQueued) {
        mountQueued = true;
        try {
          document.addEventListener('DOMContentLoaded', function () {
            mountQueued = false;
            try {
              if (ensureMounted() && overlay) render();
            } catch (e) { /* ignore */ }
          });
        } catch (e2) { /* ignore */ }
      }
      return null;
    }
    var existing = document.getElementById('dbSocial');
    if (existing) {
      overlay = existing;
    } else {
      var host = document.createElement('div');
      host.innerHTML = buildOverlayHtml();
      overlay = host.firstChild;
      document.body.appendChild(overlay);
    }
    dialog = overlay.querySelector('#dbsDialog');
    panelEl = overlay.querySelector('#dbsPanel');
    toastEl = overlay.querySelector('#dbsToast');

    overlay.addEventListener('click', onOverlayClick);
    overlay.addEventListener('submit', onOverlaySubmit);
    overlay.addEventListener('input', onOverlayInput);
    overlay.addEventListener('change', onOverlayInput);
    return overlay;
  }

  /* ------------------------------ 渲染：头部 / 标签页 ------------------------------ */
  function applyChrome() {
    if (!overlay) return;
    var titleEl = overlay.querySelector('#dbsTitle');
    var subEl = overlay.querySelector('#dbsSub');
    var closeBtn = overlay.querySelector('#dbsClose');
    var tabsEl = overlay.querySelector('#dbsTabs');
    if (titleEl) titleEl.textContent = t('social.title');
    if (subEl) subEl.textContent = t('social.sub');
    if (closeBtn) closeBtn.setAttribute('aria-label', t('social.close'));
    if (tabsEl) tabsEl.setAttribute('aria-label', t('social.tabsLabel'));
  }

  function renderTabs() {
    if (!overlay) return;
    var tabs = overlay.querySelectorAll('[data-dstab]');
    for (var i = 0; i < tabs.length; i++) {
      var tab = tabs[i];
      var name = tab.getAttribute('data-dstab');
      tab.textContent = t('social.tab.' + name);
      var active = name === activeTab;
      if (active) {
        tab.classList.add('is-active');
        tab.setAttribute('aria-selected', 'true');
        tab.setAttribute('tabindex', '0');
      } else {
        tab.classList.remove('is-active');
        tab.setAttribute('aria-selected', 'false');
        tab.setAttribute('tabindex', '-1');
      }
    }
  }

  /* ------------------------------ 渲染：卡片 ------------------------------ */
  function isFollowed(planId) {
    for (var i = 0; i < state.follows.length; i++) {
      if (state.follows[i].planId === planId) return true;
    }
    return false;
  }

  function levelsListHtml(levels) {
    if (!levels || !levels.length) {
      return '<p class="dbs-nolevels">' + esc(t('social.noLevels')) + '</p>';
    }
    var html = '<ol class="dbs-levels">';
    for (var i = 0; i < levels.length; i++) {
      var lv = levels[i];
      var diff = normalizeDifficulty(lv.difficulty);
      html += '<li class="dbs-level">' +
        '<span class="dbs-level-num" aria-hidden="true">' + (i + 1) + '</span>' +
        '<span class="dbs-level-main">' +
          '<span class="dbs-level-title">' + esc(lv.title) + '</span>' +
          (lv.detail ? '<span class="dbs-level-detail">' + esc(lv.detail) + '</span>' : '') +
        '</span>' +
        '<span class="dbs-level-side">' +
          '<span class="dbs-diff dbs-diff--' + diff + '">' + esc(t('social.diff.' + diff)) + '</span>' +
          '<span class="dbs-reward">' + esc(t('social.rewardHint', { n: rewardFor(diff) })) + '</span>' +
        '</span>' +
      '</li>';
    }
    html += '</ol>';
    return html;
  }

  function planCardHtml(plan, kind) {
    var id = plan.id;
    var followed = isFollowed(id);
    var levels = plan.levels || [];
    var label = labelForPlan(plan) || t('social.unknownProject');

    var meta = '<span class="dbs-pill">' + esc(label) + '</span>' +
      '<span class="dbs-meta-text">' + esc(t('social.levelsCount', { n: levels.length })) + '</span>';
    if (kind === 'community' && plan.author) {
      meta += '<span class="dbs-meta-text">' + esc(t('social.byAuthor', { author: plan.author })) + '</span>';
    }
    var dateTxt = dateOnly(plan.createdAt);
    if (dateTxt && kind === 'mine') {
      meta += '<span class="dbs-meta-text">' + esc(dateTxt) + '</span>';
    }

    var actions = '';
    if (kind === 'official' || kind === 'community') {
      actions += '<button type="button" class="dbs-btn dbs-btn--primary' + (followed ? ' is-followed' : '') + '" data-dbs-action="follow" data-plan-kind="' + kind + '" data-plan-id="' + esc(id) + '" aria-pressed="' + (followed ? 'true' : 'false') + '">' +
        esc(followed ? t('social.btn.followed') : t('social.btn.follow')) + '</button>';
      actions += '<button type="button" class="dbs-btn dbs-btn--ghost" data-dbs-action="share" data-plan-kind="' + kind + '" data-plan-id="' + esc(id) + '">' +
        esc(t('social.btn.share')) + '</button>';
    } else {
      actions += '<button type="button" class="dbs-btn dbs-btn--primary" data-dbs-action="share" data-plan-kind="mine" data-plan-id="' + esc(id) + '">' +
        esc(t('social.btn.share')) + '</button>';
      actions += '<button type="button" class="dbs-btn dbs-btn--ghost" data-dbs-action="export" data-plan-kind="mine" data-plan-id="' + esc(id) + '">' +
        esc(t('social.btn.export')) + '</button>';
      actions += '<button type="button" class="dbs-btn dbs-btn--danger" data-dbs-action="delete" data-plan-kind="mine" data-plan-id="' + esc(id) + '">' +
        esc(t('social.btn.delete')) + '</button>';
    }

    var codeRow = '';
    if (plan.shareCode) {
      codeRow = '<div class="dbs-code-row">' +
        '<span class="dbs-code-label">' + esc(t('social.shareCode')) + '</span>' +
        '<code class="dbs-code" title="' + esc(plan.shareCode) + '">' + esc(plan.shareCode) + '</code>' +
        (kind === 'mine'
          ? '<button type="button" class="dbs-mini" data-dbs-action="copy" data-plan-kind="mine" data-plan-id="' + esc(id) + '">' + esc(t('social.btn.copy')) + '</button>'
          : '') +
      '</div>';
    }

    return '<article class="dbs-card dbs-card--' + kind + '" data-plan-card="' + esc(id) + '">' +
      '<div class="dbs-card-top">' +
        '<h3 class="dbs-card-title">' + esc(plan.title) + '</h3>' +
        '<span class="dbs-badge dbs-badge--' + kind + '">' + esc(t('social.badge.' + kind)) + '</span>' +
      '</div>' +
      '<div class="dbs-card-meta">' + meta + '</div>' +
      levelsListHtml(levels) +
      (plan.note ? '<p class="dbs-note">' + esc(plan.note) + '</p>' : '') +
      codeRow +
      '<div class="dbs-card-actions">' + actions + '</div>' +
    '</article>';
  }

  function renderOfficialHtml() {
    var plans = buildOfficialPlans();
    var html = '<div class="dbs-plans">';
    for (var i = 0; i < plans.length; i++) html += planCardHtml(plans[i], 'official');
    html += '</div>';
    return html;
  }

  /* ------------------------------ 渲染：我的计划 + 编辑器 ------------------------------ */
  function defaultDraft() {
    return {
      title: '',
      project: 'fitness',
      note: '',
      levels: [{ title: '', detail: '', difficulty: 'easy' }]
    };
  }

  function levelEditorRowHtml(lv, idx, total) {
    var diff = normalizeDifficulty(lv.difficulty);
    var diffOpts = '';
    var diffs = ['easy', 'medium', 'hard'];
    for (var i = 0; i < diffs.length; i++) {
      var d = diffs[i];
      diffOpts += '<option value="' + d + '"' + (d === diff ? ' selected' : '') + '>' +
        esc(t('social.diff.' + d)) + ' · ' + esc(t('social.rewardHint', { n: rewardFor(d) })) + '</option>';
    }
    var removeDisabled = total <= 1 ? ' disabled aria-disabled="true"' : '';
    return '<div class="dbs-lvrow" data-lvrow="' + idx + '">' +
      '<div class="dbs-lvrow-main">' +
        '<span class="dbs-lvrow-num" aria-hidden="true">' + (idx + 1) + '</span>' +
        '<input type="text" class="dbs-input dbs-lv-title" data-lv-field="title" value="' + esc(lv.title || '') + '" maxlength="60" autocomplete="off" placeholder="' + esc(t('social.editor.levelTitle')) + '" aria-label="' + esc(t('social.editor.levelTitle')) + '">' +
        '<button type="button" class="dbs-lvremove" data-dbs-action="remove-level" data-lv-index="' + idx + '" aria-label="' + esc(t('social.editor.removeLevel')) + '"' + removeDisabled + '>×</button>' +
      '</div>' +
      '<div class="dbs-lvrow-sub">' +
        '<input type="text" class="dbs-input dbs-lv-detail" data-lv-field="detail" value="' + esc(lv.detail || '') + '" maxlength="120" autocomplete="off" placeholder="' + esc(t('social.editor.levelDetail')) + '" aria-label="' + esc(t('social.editor.levelDetail')) + '">' +
        '<select class="dbs-select dbs-lv-diff" data-lv-field="difficulty" aria-label="' + esc(t('social.diffLabel')) + '">' + diffOpts + '</select>' +
      '</div>' +
    '</div>';
  }

  function editorHtml() {
    var d = editorDraft || defaultDraft();
    if (!d.levels || !d.levels.length) d.levels = [{ title: '', detail: '', difficulty: 'easy' }];
    var projOpts = '';
    for (var i = 0; i < PROJECTS.length; i++) {
      var p = PROJECTS[i];
      projOpts += '<option value="' + esc(p.id) + '"' + (p.id === d.project ? ' selected' : '') + '>' + esc(projectLabel(p.id)) + '</option>';
    }
    var levelRows = '';
    for (var j = 0; j < d.levels.length; j++) levelRows += levelEditorRowHtml(d.levels[j], j, d.levels.length);
    var err = editorErrorKey ? t(editorErrorKey) : '';
    var addDisabled = d.levels.length >= MAX_LEVELS ? ' disabled aria-disabled="true"' : '';
    return '<div class="dbs-editor" id="dbsEditor" role="region" aria-label="' + esc(t('social.editor.title')) + '">' +
      '<div class="dbs-editor-head">' +
        '<h3 class="dbs-section-title">' + esc(t('social.editor.title')) + '</h3>' +
        '<span class="dbs-editor-tip">' + esc(t('social.editor.tip')) + '</span>' +
      '</div>' +
      '<form class="dbs-editor-form" id="dbsEditorForm" novalidate>' +
        '<div class="dbs-field">' +
          '<label class="dbs-label" for="dbsPlanTitle">' + esc(t('social.editor.planTitle')) + ' <span class="dbs-req" aria-hidden="true">*</span></label>' +
          '<input type="text" class="dbs-input" id="dbsPlanTitle" name="title" maxlength="60" autocomplete="off" placeholder="' + esc(t('social.editor.planTitlePh')) + '" value="' + esc(d.title || '') + '">' +
        '</div>' +
        '<div class="dbs-field-row">' +
          '<div class="dbs-field">' +
            '<label class="dbs-label" for="dbsPlanProject">' + esc(t('social.editor.project')) + '</label>' +
            '<select class="dbs-select" id="dbsPlanProject" name="project">' + projOpts + '</select>' +
          '</div>' +
          '<div class="dbs-field">' +
            '<label class="dbs-label" for="dbsPlanNote">' + esc(t('social.editor.note')) + '</label>' +
            '<input type="text" class="dbs-input" id="dbsPlanNote" name="note" maxlength="200" autocomplete="off" placeholder="' + esc(t('social.editor.notePh')) + '" value="' + esc(d.note || '') + '">' +
          '</div>' +
        '</div>' +
        '<div class="dbs-levels-head">' +
          '<span class="dbs-label">' + esc(t('social.editor.levels')) + '</span>' +
          '<span class="dbs-editor-tip">' + esc(t('social.editor.levelCount')) + '</span>' +
        '</div>' +
        '<div class="dbs-lvrows" id="dbsLevels">' + levelRows + '</div>' +
        '<button type="button" class="dbs-addlevel" id="dbsAddLevel" data-dbs-action="add-level"' + addDisabled + '>' + esc(t('social.btn.addLevel')) + '</button>' +
        '<p class="dbs-error" id="dbsEditorError" role="alert" tabindex="-1"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p>' +
        '<div class="dbs-editor-actions">' +
          '<button type="submit" class="dbs-btn dbs-btn--primary" id="dbsSavePlan" data-dbs-action="save">' + esc(t('social.btn.save')) + '</button>' +
          '<button type="button" class="dbs-btn dbs-btn--ghost" id="dbsCancelPlan" data-dbs-action="cancel-plan">' + esc(t('social.btn.cancel')) + '</button>' +
        '</div>' +
      '</form>' +
    '</div>';
  }

  function renderMineHtml() {
    var html = '<div class="dbs-panel-head">' +
      '<button type="button" class="dbs-btn dbs-btn--primary dbs-newplan" id="dbsNewPlan" data-dbs-action="new-plan"' + (editorOpen ? ' hidden' : '') + '>' + esc(t('social.btn.newPlan')) + '</button>' +
      '</div>';
    if (editorOpen) html += editorHtml();
    if (!state.myPlans.length) {
      html += '<div class="dbs-empty">' +
        '<p class="dbs-empty-title">' + esc(t('social.empty.mineTitle')) + '</p>' +
        '<p class="dbs-empty-hint">' + esc(t('social.empty.mineHint')) + '</p>' +
        '</div>';
    } else {
      html += '<div class="dbs-plans">';
      for (var i = 0; i < state.myPlans.length; i++) html += planCardHtml(state.myPlans[i], 'mine');
      html += '</div>';
    }
    return html;
  }

  /* ------------------------------ 渲染：社区计划 + 导入 ------------------------------ */
  function renderCommunityHtml() {
    var err = importErrorKey ? t(importErrorKey) : '';
    var html = '<div class="dbs-import">' +
      '<div class="dbs-import-head">' +
        '<h3 class="dbs-section-title">' + esc(t('social.import.title')) + '</h3>' +
        '<span class="dbs-editor-tip">' + esc(t('social.import.hint')) + '</span>' +
      '</div>' +
      '<textarea class="dbs-textarea" id="dbsImport" rows="3" spellcheck="false" placeholder="' + esc(t('social.import.placeholder')) + '" aria-label="' + esc(t('social.import.title')) + '">' + esc(importDraft || '') + '</textarea>' +
      '<p class="dbs-error" id="dbsImportError" role="alert"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p>' +
      '<div class="dbs-import-actions">' +
        '<button type="button" class="dbs-btn dbs-btn--primary" id="dbsImportBtn" data-dbs-action="import">' + esc(t('social.btn.import')) + '</button>' +
      '</div>' +
      '</div>';
    if (!state.community.length) {
      html += '<div class="dbs-empty">' +
        '<p class="dbs-empty-title">' + esc(t('social.empty.communityTitle')) + '</p>' +
        '<p class="dbs-empty-hint">' + esc(t('social.empty.communityHint')) + '</p>' +
        '</div>';
    } else {
      html += '<div class="dbs-plans">';
      for (var i = 0; i < state.community.length; i++) html += planCardHtml(state.community[i], 'community');
      html += '</div>';
    }
    return html;
  }

  /* ------------------------------ 渲染：面板 / 焦点 ------------------------------ */
  function focusTarget(which) {
    try {
      var target = null;
      if (which === 'title') target = document.getElementById('dbsPlanTitle');
      else if (which === 'error') target = document.getElementById('dbsEditorError');
      else if (which === 'dialog') target = dialog;
      else if (which === 'import') target = document.getElementById('dbsImport');
      else if (which === 'newLevel') {
        var rows = overlay ? overlay.querySelectorAll('#dbsLevels .dbs-lvrow') : [];
        if (rows && rows.length) target = rows[rows.length - 1].querySelector('[data-lv-field="title"]');
      } else if (which === 'newPlan') target = document.getElementById('dbsNewPlan');
      if (target && typeof target.focus === 'function') target.focus();
    } catch (e) { /* ignore */ }
  }

  function renderPanel() {
    if (!overlay || !panelEl) return;
    var html;
    if (activeTab === 'mine') html = renderMineHtml();
    else if (activeTab === 'community') html = renderCommunityHtml();
    else html = renderOfficialHtml();
    panelEl.innerHTML = html;
    panelEl.setAttribute('data-tab', activeTab);
    if (pendingFocus) {
      var which = pendingFocus;
      pendingFocus = null;
      focusTarget(which);
    }
  }

  function render() {
    if (!overlay) return;
    readEditorFromDom();
    applyChrome();
    renderTabs();
    renderPanel();
    overlay.setAttribute('data-tab', activeTab);
  }

  /* 草稿已被代码修改（增删训练关卡）后重绘：不再从旧 DOM 覆盖草稿 */
  function renderFromDraft() {
    if (!overlay) return;
    applyChrome();
    renderTabs();
    renderPanel();
    overlay.setAttribute('data-tab', activeTab);
  }

  /* ------------------------------ 编辑器：DOM ↔ 草稿 ------------------------------ */
  function readEditorFromDom() {
    if (!editorOpen) return;
    var form = document.getElementById('dbsEditor');
    if (!form) return;
    if (!editorDraft) editorDraft = defaultDraft();
    var titleEl = document.getElementById('dbsPlanTitle');
    if (titleEl) editorDraft.title = titleEl.value || '';
    var projEl = document.getElementById('dbsPlanProject');
    if (projEl) editorDraft.project = projEl.value || editorDraft.project || 'fitness';
    var noteEl = document.getElementById('dbsPlanNote');
    if (noteEl) editorDraft.note = noteEl.value || '';
    var rows = form.querySelectorAll('.dbs-lvrow');
    if (rows && rows.length) {
      var levels = [];
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var ti = row.querySelector('[data-lv-field="title"]');
        var de = row.querySelector('[data-lv-field="detail"]');
        var df = row.querySelector('[data-lv-field="difficulty"]');
        levels.push({
          title: ti ? ti.value : '',
          detail: de ? de.value : '',
          difficulty: normalizeDifficulty(df ? df.value : 'easy')
        });
      }
      if (levels.length) editorDraft.levels = levels;
    }
  }

  function clearEditorError() {
    if (!editorErrorKey) return;
    editorErrorKey = '';
    var el = document.getElementById('dbsEditorError');
    if (el) { el.hidden = true; el.textContent = ''; }
  }

  function showEditorError(key) {
    editorErrorKey = key || '';
    var el = document.getElementById('dbsEditorError');
    if (!el) return;
    if (key) {
      el.textContent = t(key);
      el.hidden = false;
    } else {
      el.textContent = '';
      el.hidden = true;
    }
  }

  function clearImportError() {
    if (!importErrorKey) return;
    importErrorKey = '';
    var el = document.getElementById('dbsImportError');
    if (el) { el.hidden = true; el.textContent = ''; }
  }

  function showImportError(key) {
    importErrorKey = key || '';
    var el = document.getElementById('dbsImportError');
    if (!el) return;
    if (key) {
      el.textContent = t(key);
      el.hidden = false;
    } else {
      el.textContent = '';
      el.hidden = true;
    }
  }

  /* ------------------------------ Toast ------------------------------ */
  function hideToast() {
    if (toastTimer) {
      try { clearTimeout(toastTimer); } catch (e) { /* ignore */ }
      toastTimer = null;
    }
    if (toastEl) toastEl.className = 'dbs-toast';
  }

  function toast(message, type) {
    if (!toastEl) {
      try { toastEl = overlay ? overlay.querySelector('#dbsToast') : null; } catch (e) { toastEl = null; }
    }
    if (!toastEl) return;
    toastEl.textContent = message || '';
    toastEl.className = 'dbs-toast is-show' + (type === 'error' ? ' is-error' : '');
    if (toastTimer) {
      try { clearTimeout(toastTimer); } catch (e2) { /* ignore */ }
    }
    toastTimer = setTimeout(function () {
      toastTimer = null;
      if (toastEl) toastEl.className = 'dbs-toast';
    }, 2400);
  }

  /* ------------------------------ 查找计划 ------------------------------ */
  function findPlan(kind, id) {
    if (!id) return null;
    var i;
    if (kind === 'official') {
      var list = buildOfficialPlans();
      for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    }
    var arr = kind === 'community' ? state.community : (kind === 'mine' ? state.myPlans : []);
    for (i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }

  /* ------------------------------ 操作：编辑器 ------------------------------ */
  function openEditor() {
    activeTab = 'mine';
    editorOpen = true;
    editorDraft = defaultDraft();
    editorErrorKey = '';
    pendingFocus = 'title';
    render();
  }

  function closeEditor() {
    editorOpen = false;
    editorDraft = defaultDraft();
    editorErrorKey = '';
    pendingFocus = 'dialog';
    render();
  }

  function addEditorLevel() {
    readEditorFromDom();
    if (!editorDraft) editorDraft = defaultDraft();
    if (!editorDraft.levels) editorDraft.levels = [];
    if (editorDraft.levels.length >= MAX_LEVELS) {
      toast(t('social.editor.maxLevels'));
      return;
    }
    editorDraft.levels.push({ title: '', detail: '', difficulty: 'easy' });
    pendingFocus = 'newLevel';
    renderFromDraft();
  }

  function removeEditorLevel(idx) {
    readEditorFromDom();
    if (!editorDraft || !editorDraft.levels || editorDraft.levels.length <= 1) return;
    if (isNaN(idx) || idx < 0 || idx >= editorDraft.levels.length) return;
    editorDraft.levels.splice(idx, 1);
    pendingFocus = null;
    renderFromDraft();
  }

  /* 保存并发布：计划入 myPlans、记录 publishes、+10 金币（每个计划只发一次） */
  function savePlan() {
    readEditorFromDom();
    if (!editorDraft) editorDraft = defaultDraft();
    var title = singleLine(editorDraft.title, 80);
    if (!title) {
      showEditorError('social.editor.required');
      focusTarget('title');
      return null;
    }
    var rawLevels = editorDraft.levels || [];
    var levels = [];
    for (var i = 0; i < rawLevels.length; i++) {
      var lv = rawLevels[i] || {};
      var lt = singleLine(lv.title, 60);
      if (!lt) continue;
      levels.push({
        title: lt,
        detail: singleLine(lv.detail, 120),
        difficulty: normalizeDifficulty(lv.difficulty)
      });
    }
    if (!levels.length) {
      showEditorError('social.editor.levelsRequired');
      try {
        var first = overlay ? overlay.querySelector('#dbsLevels .dbs-lvrow [data-lv-field="title"]') : null;
        if (first && typeof first.focus === 'function') first.focus();
      } catch (e) { /* ignore */ }
      return null;
    }
    if (levels.length > MAX_LEVELS) levels = levels.slice(0, MAX_LEVELS);

    var project = cleanProjectId(editorDraft.project) || 'fitness';
    if (!PROJECT_MAP[project]) project = 'fitness';
    var note = cleanText(editorDraft.note, 200);

    loadState();
    var now = new Date();
    var plan = {
      id: makeId('mine'),
      title: title,
      project: project,
      projectName: projectLabel(project) || t('social.defaultProject'),
      levels: levels,
      author: t('social.authorMe'),
      source: 'mine',
      createdAt: now.toISOString(),
      shareCode: ''
    };
    if (note) plan.note = note;
    plan.shareCode = shareCodeFor(plan);

    state.myPlans.push(plan);
    var alreadyPublished = false;
    for (var j = 0; j < state.publishes.length; j++) {
      if (state.publishes[j].planId === plan.id) { alreadyPublished = true; break; }
    }
    if (!alreadyPublished) state.publishes.push({ planId: plan.id, at: now.toISOString() });
    saveState();

    var rewarded = false;
    if (!alreadyPublished) {
      rewarded = safeAddCoins(PUBLISH_REWARD, { kind: 'publish', title: plan.title, track: plan.project });
    }

    editorOpen = false;
    editorDraft = defaultDraft();
    editorErrorKey = '';
    pendingFocus = 'dialog';
    dispatchQuestUpdated();
    safeRefresh();
    render();
    toast(t(rewarded ? 'social.toast.publishedCoins' : 'social.toast.publishedNoCoins'));
    return plan;
  }

  /* ------------------------------ 操作：跟练 ------------------------------ */
  function followPlan(plan) {
    if (!plan || typeof plan !== 'object') return false;
    loadState();
    var id = singleLine(plan.id, 64);
    if (!id) return false;
    var levels = normalizeStoredLevels(plan.levels);
    var project = cleanProjectId(plan.project) || 'fitness';
    var title = singleLine(plan.title, 80) || t('social.unknownPlan');

    if (isFollowed(id)) {
      toast(t('social.toast.followedAlready'));
      return false;
    }

    var track = null;
    try { track = window.DuoBangTrack; } catch (e) { track = null; }
    if (!track || typeof track.publishQuest !== 'function') {
      toast(t('social.toast.trackMissing'), 'error');
      return false;
    }
    if (!levels.length) {
      toast(t('social.toast.noLevels'), 'error');
      return false;
    }

    /* 先把项目准备好，再逐关发布为自定义任务 */
    safeEnsureProject(project);

    var succeeded = 0;
    var failed = false;
    for (var i = 0; i < levels.length; i++) {
      var lv = levels[i];
      try {
        track.publishQuest(lv.title, 'custom', {
          track: project,
          custom: true,
          detail: lv.detail || '',
          difficulty: lv.difficulty || 'easy',
          unit: '次'
        });
        succeeded++;
      } catch (e2) {
        failed = true;
        break;
      }
    }

    if (failed) {
      if (succeeded > 0) {
        dispatchQuestUpdated();
        safeRefresh();
      }
      toast(t('social.toast.followFailed'), 'error');
      return false;
    }

    state.follows.push({ planId: id, at: new Date().toISOString(), project: project });
    var rewarded = safeAddCoins(FOLLOW_REWARD, { kind: 'follow', title: title, track: project });
    saveState();
    dispatchQuestUpdated();
    safeRefresh();
    render();
    toast(t(rewarded ? 'social.toast.followedCoins' : 'social.toast.followedNoCoins'));
    return true;
  }

  /* ------------------------------ 操作：删除 / 导出 / 复制 / 分享 ------------------------------ */
  function deletePlan(planId) {
    if (!planId) return false;
    loadState();
    var idx = -1;
    for (var i = 0; i < state.myPlans.length; i++) {
      if (state.myPlans[i].id === planId) { idx = i; break; }
    }
    if (idx < 0) return false;
    state.myPlans.splice(idx, 1);
    var restFollows = [];
    for (var j = 0; j < state.follows.length; j++) {
      if (state.follows[j].planId !== planId) restFollows.push(state.follows[j]);
    }
    state.follows = restFollows;
    saveState();
    render();
    toast(t('social.toast.deleted'));
    return true;
  }

  function triggerDownload(href, filename) {
    try {
      var a = document.createElement('a');
      a.href = href;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      try { a.click(); } catch (e) { /* ignore */ }
      setTimeout(function () {
        try {
          if (a.parentNode) a.parentNode.removeChild(a);
        } catch (e2) { /* ignore */ }
      }, 80);
      return true;
    } catch (e3) {
      return false;
    }
  }

  function downloadTextFile(filename, text, mime) {
    var type = mime || 'application/json';
    try {
      var URLRef = window.URL || window.webkitURL;
      if (typeof window.Blob === 'function' && URLRef && typeof URLRef.createObjectURL === 'function') {
        var blob = new window.Blob([text], { type: type });
        var url = URLRef.createObjectURL(blob);
        var ok = triggerDownload(url, filename);
        setTimeout(function () {
          try { if (url && URLRef && typeof URLRef.revokeObjectURL === 'function') URLRef.revokeObjectURL(url); } catch (e) { /* ignore */ }
        }, 2000);
        if (ok) return true;
      }
    } catch (e2) { /* fall through */ }
    try {
      return triggerDownload('data:' + type + ';charset=utf-8,' + encodeURIComponent(text), filename);
    } catch (e3) {
      return false;
    }
  }

  function exportPlan(plan) {
    if (!plan) return false;
    var out = {
      id: plan.id,
      title: plan.title,
      project: plan.project,
      projectName: plan.projectName,
      levels: normalizeStoredLevels(plan.levels),
      author: plan.author,
      source: plan.source,
      createdAt: plan.createdAt,
      shareCode: plan.shareCode
    };
    if (plan.note) out.note = plan.note;
    var json;
    try { json = JSON.stringify(out, null, 2); } catch (e) { json = ''; }
    var filename = 'duobang-plan-' + (fileStamp(plan.createdAt) || fileStamp(new Date().toISOString())) + '.json';
    var ok = !!json && downloadTextFile(filename, json, 'application/json');
    toast(t(ok ? 'social.toast.exported' : 'social.toast.exportFailed'), ok ? 'ok' : 'error');
    return ok;
  }

  function fallbackCopyText(text, done) {
    var ta = null;
    try {
      ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.left = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      try { ta.focus(); } catch (e) { /* ignore */ }
      try { ta.select(); } catch (e2) { /* ignore */ }
      try { if (typeof ta.setSelectionRange === 'function') ta.setSelectionRange(0, text.length); } catch (e3) { /* ignore */ }
      var ok = false;
      try { ok = !!(document.execCommand && document.execCommand('copy')); } catch (e4) { ok = false; }
      if (ta.parentNode) ta.parentNode.removeChild(ta);
      done(ok);
    } catch (e5) {
      try { if (ta && ta.parentNode) ta.parentNode.removeChild(ta); } catch (e6) { /* ignore */ }
      done(false);
    }
  }

  function copyToClipboard(text, done) {
    var finished = false;
    function finish(ok) {
      if (finished) return;
      finished = true;
      if (done) done(!!ok);
    }
    try {
      var nav = window.navigator;
      if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
        var p = nav.clipboard.writeText(text);
        if (p && typeof p.then === 'function') {
          p.then(function () { finish(true); }, function () { fallbackCopyText(text, finish); });
          return;
        }
        finish(true);
        return;
      }
    } catch (e) { /* ignore */ }
    fallbackCopyText(text, finish);
  }

  function copyPlanCode(plan) {
    if (!plan || !plan.shareCode) return;
    var code = plan.shareCode;
    copyToClipboard(code, function (ok) {
      toast(t(ok ? 'social.toast.copied' : 'social.toast.copyFailed'), ok ? 'ok' : 'error');
    });
  }

  function openShareForPlan(plan) {
    if (!plan) return;
    var Share = null;
    try { Share = window.DuoBangShare; } catch (e) { Share = null; }
    if (!Share || typeof Share.openPlan !== 'function') {
      toast(t('social.toast.shareMissing'), 'error');
      return;
    }
    try {
      Share.openPlan({
        title: plan.title,
        note: plan.note || '',
        project: plan.project,
        projectName: labelForPlan(plan) || t('social.defaultProject'),
        date: dateOnly(plan.createdAt),
        levels: plan.levels,
        author: plan.author,
        shareCode: plan.shareCode
      });
    } catch (e2) {
      toast(t('social.toast.shareMissing'), 'error');
    }
  }

  /* ------------------------------ 操作：导入 ------------------------------ */
  function pick(obj, keys) {
    for (var i = 0; i < keys.length; i++) {
      var v = obj[keys[i]];
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return '';
  }

  function normalizeImportPayload(input) {
    var obj = input;
    if (Object.prototype.toString.call(obj) === '[object Array]') {
      if (!obj.length) return { ok: false, errorKey: 'social.import.invalid' };
      obj = obj[0];
    }
    if (!obj || typeof obj !== 'object') return { ok: false, errorKey: 'social.import.invalid' };
    if (obj.plan && typeof obj.plan === 'object') obj = obj.plan;

    var title = singleLine(pick(obj, ['title', 't', 'name']), 80);
    if (!title) return { ok: false, errorKey: 'social.import.needTitle' };

    var rawLevels = obj.levels !== undefined ? obj.levels : obj.l;
    var levels = normalizeStoredLevels(rawLevels);
    if (!levels.length) return { ok: false, errorKey: 'social.import.needLevels' };

    var project = cleanProjectId(pick(obj, ['project', 'p'])) || 'fitness';
    var pn = singleLine(pick(obj, ['projectName', 'pn', 'trackName']), 40);
    var projectName = pn || projectLabel(project) || '';
    var author = singleLine(pick(obj, ['author', 'a']), 40) || t('social.defaultAuthor');
    var note = cleanText(obj.note, 200);
    return {
      ok: true,
      plan: {
        title: title,
        project: project,
        projectName: projectName,
        levels: levels,
        author: author,
        note: note
      }
    };
  }

  /* 解析输入文本 → {ok:true, plan, code} 或 {ok:false, errorKey} */
  function parseImportText(text) {
    var raw = String(text === undefined || text === null ? '' : text).trim();
    if (!raw) return { ok: false, errorKey: 'social.import.empty' };

    var obj = null;
    if (raw.charAt(0) === '{' || raw.charAt(0) === '[') {
      try { obj = JSON.parse(raw); } catch (e) { obj = null; }
      if (!obj) return { ok: false, errorKey: 'social.import.invalid' };
    } else {
      obj = decodeShareCode(raw);
      if (!obj) return { ok: false, errorKey: 'social.import.invalid' };
    }

    var normalized = normalizeImportPayload(obj);
    if (!normalized.ok) return normalized;

    /* 分享码优先取输入里的 DB1-…；否则尝试 JSON 自带的 shareCode；再否则按内容生成 */
    var code = '';
    var m = /DB1-[A-Za-z0-9_-]+/i.exec(raw);
    if (m) code = 'DB1-' + m[0].slice(4);
    if (!code && obj && typeof obj === 'object' && !Object.prototype.toString.call(obj) !== '[object Array]') {
      var rawCode = obj.plan && typeof obj.plan === 'object' ? obj.plan.shareCode : obj.shareCode;
      if (typeof rawCode === 'string' && /^DB1-[A-Za-z0-9_-]+$/i.test(rawCode.trim())) {
        code = 'DB1-' + rawCode.trim().slice(4);
      }
    }
    if (!code) code = shareCodeFor(normalized.plan);

    return { ok: true, plan: normalized.plan, code: code };
  }

  function planCodeMatches(plan, code, canon) {
    if (!plan) return false;
    if (plan.shareCode && (plan.shareCode === code || plan.shareCode === canon)) return true;
    try {
      var c = shareCodeFor(plan);
      return c === code || c === canon;
    } catch (e) {
      return false;
    }
  }

  function importFromText() {
    var ta = document.getElementById('dbsImport');
    var raw = ta ? ta.value : importDraft;
    importDraft = raw || '';
    var parsed = parseImportText(raw);
    if (!parsed.ok) {
      var errKey = parsed.errorKey || 'social.import.invalid';
      showImportError(errKey);
      toast(t(errKey), 'error');
      return null;
    }
    loadState();
    var code = parsed.code;
    var canon = shareCodeFor(parsed.plan);
    var dup = false;
    var i;
    for (i = 0; i < state.community.length; i++) {
      if (planCodeMatches(state.community[i], code, canon)) { dup = true; break; }
    }
    if (!dup) {
      for (i = 0; i < state.myPlans.length; i++) {
        if (planCodeMatches(state.myPlans[i], code, canon)) { dup = true; break; }
      }
    }
    if (dup) {
      showImportError('social.import.duplicate');
      toast(t('social.import.duplicate'), 'error');
      return null;
    }

    var now = new Date();
    var plan = {
      id: makeId('com'),
      title: parsed.plan.title,
      project: parsed.plan.project,
      projectName: parsed.plan.projectName || projectLabel(parsed.plan.project) || '',
      levels: parsed.plan.levels,
      author: parsed.plan.author || t('social.defaultAuthor'),
      source: 'community',
      createdAt: now.toISOString(),
      shareCode: code
    };
    if (parsed.plan.note) plan.note = parsed.plan.note;
    state.community.unshift(plan);
    saveState();
    importDraft = '';
    importErrorKey = '';
    render();
    toast(t('social.toast.imported'));
    return plan;
  }

  /* ------------------------------ 事件处理 ------------------------------ */
  function handleAction(action, el) {
    var kind = el.getAttribute('data-plan-kind') || '';
    var planId = el.getAttribute('data-plan-id') || '';

    if (action === 'save') {
      savePlan();
      return;
    }
    if (action === 'new-plan') {
      openEditor();
      return;
    }
    if (action === 'cancel-plan') {
      closeEditor();
      return;
    }
    if (action === 'add-level') {
      addEditorLevel();
      return;
    }
    if (action === 'remove-level') {
      removeEditorLevel(parseInt(el.getAttribute('data-lv-index'), 10));
      return;
    }
    if (action === 'import') {
      importFromText();
      return;
    }
    if (action === 'follow') {
      loadState();
      var planF = findPlan(kind, planId);
      if (planF) followPlan(planF);
      return;
    }
    if (action === 'share') {
      var planS = findPlan(kind, planId);
      if (planS) openShareForPlan(planS);
      return;
    }
    if (action === 'copy') {
      var planC = findPlan(kind || 'mine', planId);
      if (planC) copyPlanCode(planC);
      return;
    }
    if (action === 'export') {
      var planE = findPlan(kind || 'mine', planId);
      if (planE) exportPlan(planE);
      return;
    }
    if (action === 'delete') {
      deletePlan(planId);
      return;
    }
  }

  function onOverlayClick(ev) {
    var target = ev.target;
    if (!target) return;
    if (target === overlay) {
      close();
      return;
    }
    var node = target;
    while (node && node !== overlay) {
      if (node.getAttribute) {
        if (node.id === 'dbsClose') {
          close();
          return;
        }
        var tabName = node.getAttribute('data-dstab');
        if (tabName) {
          switchTab(tabName);
          return;
        }
        var action = node.getAttribute('data-dbs-action');
        if (action) {
          if (action === 'save' && typeof ev.preventDefault === 'function') ev.preventDefault();
          handleAction(action, node);
          return;
        }
      }
      node = node.parentNode;
    }
  }

  function onOverlaySubmit(ev) {
    var target = ev.target;
    if (target && target.id === 'dbsEditorForm') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      savePlan();
    }
  }

  function onOverlayInput(ev) {
    var target = ev.target;
    if (!target) return;
    var id = target.id || '';
    if (id === 'dbsImport') {
      importDraft = target.value || '';
      clearImportError();
      return;
    }
    /* 编辑器内任意输入：清掉旧的校验错误 */
    if (editorErrorKey) {
      var node = target;
      while (node && node !== overlay) {
        if (node.id === 'dbsEditor') {
          clearEditorError();
          break;
        }
        node = node.parentNode;
      }
    }
  }

  function switchTab(tab) {
    if (tab !== 'official' && tab !== 'mine' && tab !== 'community') return;
    if (tab === activeTab) {
      render();
      return;
    }
    readEditorFromDom();
    activeTab = tab;
    if (overlay) overlay.setAttribute('data-tab', activeTab);
    render();
  }

  /* ------------------------------ 打开 / 关闭 / 焦点 ------------------------------ */
  function open(opts) {
    opts = opts || {};
    injectCss();
    var root = ensureMounted();
    if (!root) return false;
    loadState();
    if (opts.tab === 'official' || opts.tab === 'mine' || opts.tab === 'community') activeTab = opts.tab;
    if (typeof opts.importText === 'string') importDraft = opts.importText;
    if (!isOpenFlag) previousFocus = document.activeElement;
    isOpenFlag = true;
    overlay.hidden = false;
    overlay.classList.add('is-open');
    overlay.setAttribute('data-tab', activeTab);
    render();
    try { if (dialog && typeof dialog.focus === 'function') dialog.focus(); } catch (e) { /* ignore */ }
    return true;
  }

  function close() {
    if (!isOpenFlag) return;
    isOpenFlag = false;
    if (overlay) {
      overlay.classList.remove('is-open');
      overlay.hidden = true;
    }
    hideToast();
    var target = previousFocus;
    previousFocus = null;
    try {
      if (target && typeof target.focus === 'function' && document.documentElement && document.documentElement.contains(target)) {
        target.focus();
      }
    } catch (e) { /* ignore */ }
  }

  function isOpen() {
    return isOpenFlag;
  }

  function getState() {
    loadState();
    var out = { myPlans: [], community: [], follows: [], publishes: [] };
    try {
      out.myPlans = JSON.parse(JSON.stringify(state.myPlans));
      out.community = JSON.parse(JSON.stringify(state.community));
      out.follows = JSON.parse(JSON.stringify(state.follows));
      out.publishes = JSON.parse(JSON.stringify(state.publishes));
    } catch (e) {
      out.myPlans = state.myPlans.slice();
      out.community = state.community.slice();
      out.follows = state.follows.slice();
      out.publishes = state.publishes.slice();
    }
    return out;
  }

  function collectFocusable(root) {
    var out = [];
    if (!root || typeof root.querySelectorAll !== 'function') return out;
    var nodes = root.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (isHiddenByAttr(el, root)) continue;
      out.push(el);
    }
    return out;
  }

  function isHiddenByAttr(el, stopAt) {
    var cur = el;
    while (cur && cur !== stopAt) {
      if (cur.hasAttribute && cur.hasAttribute('hidden')) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  function trapFocus(ev) {
    if (!dialog) return;
    var items = collectFocusable(dialog);
    if (!items.length) {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      try { dialog.focus(); } catch (e) { /* ignore */ }
      return;
    }
    var first = items[0];
    var last = items[items.length - 1];
    var active = document.activeElement;
    var inside = false;
    try { inside = !!(active && dialog.contains && dialog.contains(active)); } catch (e2) { inside = false; }
    if (ev.shiftKey) {
      if (!inside || active === first) {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        try { last.focus(); } catch (e3) { /* ignore */ }
      }
    } else if (!inside || active === last) {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      try { first.focus(); } catch (e4) { /* ignore */ }
    }
  }

  function onKeydown(ev) {
    if (!isOpenFlag || !overlay) return;
    if (shareIsOpen()) return; /* 分享弹窗在上层，键盘交给它处理 */
    var key = ev.key || '';
    var code = ev.keyCode || ev.which || 0;
    if (key === 'Escape' || key === 'Esc' || code === 27) {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
      close();
      return;
    }
    if (key === 'Tab' || code === 9) {
      trapFocus(ev);
    }
  }

  function onLanguageChanged() {
    try {
      if (overlay) render();
    } catch (e) { /* ignore */ }
  }

  function onStorage(ev) {
    try {
      if (ev && ev.key && ev.key !== STORAGE_KEY) return;
      loadState();
      if (overlay) render();
    } catch (e) { /* ignore */ }
  }

  /* ------------------------------ 初始化 ------------------------------ */
  try {
    loadState();
    injectCss();
    if (document.body) {
      ensureMounted();
      if (overlay) render();
    }
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', onKeydown, true);
      window.addEventListener('storage', onStorage);
      window.addEventListener('duobang:lang-changed', onLanguageChanged);
    }
  } catch (e) { /* ignore */ }

  window.DuoBangSocial = {
    open: open,
    close: close,
    isOpen: isOpen,
    getState: getState,
    shareCodeFor: shareCodeFor,
    decodeShareCode: decodeShareCode,
    followPlan: followPlan,
    deletePlan: deletePlan
  };
})(window, document);
