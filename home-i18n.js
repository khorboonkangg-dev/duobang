/* ============================================================
 * DuoBang · 新首页 / 引导 / 三语 i18n 核心
 * ------------------------------------------------------------
 * 支持语言：中文 (zh)、English (en)、Bahasa Melayu (ms)
 * 回退规则：当前语言缺失 -> 中文（zh）-> key 原样
 *
 * 对外 API（window.DuoBangI18n）：
 *   langs                支持的三种语言 [{id,label,sub}]
 *   normalize(value)     规范语言代码；不支持时返回 ''
 *   lang()               当前语言（读 localStorage duobang_lang，默认 zh）
 *   t(key, vars)         全局共享文案（任务名 / 项目名 / 说明 / 单位 / 倒计时）
 *   tr(dict, key, vars)  模块本地字典查找，缺失自动回退中文（再回退全局字典）
 *   set(lang)            切换语言（写 duobang_lang、同步 main.js 的 setLanguage、广播事件）
 *   onChange(fn)         监听 duobang:lang-changed
 *   questTitle(title)    已知示例关卡标题的本地化显示；自定义关卡原样返回
 *   projectLabel(id)     项目名称本地化
 *   projectBrief(id)     项目说明本地化
 *   unitLabel(unit)      单位本地化（秒 / 米 / kg）
 *   countdownTitle(title) 默认比赛倒计时标题本地化；自定义标题原样返回
 *   trackLabel(id)       体能 / 100m 本地化
 *
 * 事件：window CustomEvent('duobang:lang-changed', {detail:{lang}})
 * ============================================================ */
(function () {
  'use strict';

  var win = window;
  var doc = document;
  var LANG_KEY = 'duobang_lang';
  var DEFAULT_LANG = 'zh';

  var LANGS = [
    { id: 'zh', label: '中文', sub: 'Chinese' },
    { id: 'en', label: 'English', sub: 'English' },
    { id: 'ms', label: 'Bahasa Melayu', sub: 'Malay' }
  ];

  var GLOBAL = {
    zh: {
      'track.fitness': '体能',
      'track.sprint': '100m',
      'countdown.defaultTitle': '2027 全国独中田径赛',
      'project.strength': '力量训练',
      'project.pace': '配速训练',
      'project.video': '视频学习',
      'project.arcade': '实战演练',
      'project.event_100m': '100 米',
      'project.event_longjump': '跳远',
      'brief.strength': '深蹲 / 卧推 / 硬拉，记录今天的训练重量',
      'brief.pace': '400 米 / 800 米间歇，记录单组用时',
      'brief.video': '抖音式教学短片，刷完即可打卡',
      'brief.arcade': '跑完一圈，成绩自动写入 PB',
      'brief.event_100m': '计时跑，成绩自动进入 PB',
      'brief.event_longjump': '记录今日最好的一跳',
      'unit.seconds': '秒',
      'unit.meters': '米',
      'unit.kg': 'kg',
      'quest.reaction6x20': '起跑反应 6×20m',
      'quest.core3': '核心力量 3 组',
      'quest.arcade100': '100 米街机挑战',
      'quest.blocks3x20': '起跑器反应 3×20m',
      'quest.accel3x60': '加速跑 3×60m',
      'quest.full100': '100 米全程计时'
    },
    en: {
      'track.fitness': 'Fitness',
      'track.sprint': '100m',
      'countdown.defaultTitle': '2027 National Track & Field Championships',
      'project.strength': 'Strength Training',
      'project.pace': 'Pace Training',
      'project.video': 'Video Learning',
      'project.arcade': 'Match Drill',
      'project.event_100m': '100m',
      'project.event_longjump': 'Long Jump',
      'brief.strength': 'Squat / bench press / deadlift — log today’s training load',
      'brief.pace': '400m / 800m intervals — record one set time',
      'brief.video': 'Short tutorial clips — watch and check in',
      'brief.arcade': 'Run one lap — your score syncs to your PB automatically',
      'brief.event_100m': 'Timed run — your score goes straight into your PB',
      'brief.event_longjump': 'Log today’s best jump',
      'unit.seconds': 'sec',
      'unit.meters': 'm',
      'unit.kg': 'kg',
      'quest.reaction6x20': 'Start Reaction 6×20m',
      'quest.core3': 'Core Strength 3 sets',
      'quest.arcade100': '100m Arcade Challenge',
      'quest.blocks3x20': 'Block Start Reaction 3×20m',
      'quest.accel3x60': 'Acceleration Runs 3×60m',
      'quest.full100': '100m Full Timed Run'
    },
    ms: {
      'track.fitness': 'Kecergasan',
      'track.sprint': '100m',
      'countdown.defaultTitle': 'Kejohanan Olahraga Kebangsaan 2027',
      'project.strength': 'Latihan Kekuatan',
      'project.pace': 'Latihan Rentak',
      'project.video': 'Pembelajaran Video',
      'project.arcade': 'Latihan Amali',
      'project.event_100m': '100m',
      'project.event_longjump': 'Lompat Jauh',
      'brief.strength': 'Squat / bench press / deadlift — catat beban latihan hari ini',
      'brief.pace': 'Selang 400m / 800m — catat masa satu set',
      'brief.video': 'Klip tutorial pendek — tonton dan daftar hadir',
      'brief.arcade': 'Lari satu pusingan — markah disegerakkan ke PB secara automatik',
      'brief.event_100m': 'Larian berjam — markah terus masuk PB',
      'brief.event_longjump': 'Catat lompatan terbaik hari ini',
      'unit.seconds': 'saat',
      'unit.meters': 'm',
      'unit.kg': 'kg',
      'quest.reaction6x20': 'Reaksi Mula 6×20m',
      'quest.core3': 'Kekuatan Teras 3 set',
      'quest.arcade100': 'Cabaran Arked 100m',
      'quest.blocks3x20': 'Reaksi Blok Mula 3×20m',
      'quest.accel3x60': 'Larian Pecutan 3×60m',
      'quest.full100': 'Larian Penuh 100m Berjam'
    }
  };

  /* 已知示例关卡标题 -> 全局 key（仅用于显示；本地存储里的标题保持不变，兼容旧数据） */
  var QUEST_TITLE_KEYS = {
    '起跑反应 6×20m': 'quest.reaction6x20',
    '核心力量 3 组': 'quest.core3',
    '100 米街机挑战': 'quest.arcade100',
    '起跑器反应 3×20m': 'quest.blocks3x20',
    '加速跑 3×60m': 'quest.accel3x60',
    '100 米全程计时': 'quest.full100'
  };

  var DEFAULT_COUNTDOWN_TITLES = {};
  ['zh', 'en', 'ms'].forEach(function (code) {
    DEFAULT_COUNTDOWN_TITLES[GLOBAL[code]['countdown.defaultTitle']] = true;
  });

  var TITLES = {
    zh: 'DuoBang · 2027 冠军田径 Hub',
    en: 'DuoBang · 2027 Champion Track Hub',
    ms: 'DuoBang · Hab Sukan Juara 2027'
  };

  function normalize(value) {
    var v = String(value == null ? '' : value).toLowerCase();
    if (v.indexOf('zh') === 0) return 'zh';
    if (v.indexOf('ms') === 0 || v === 'my' || v.indexOf('malay') === 0) return 'ms';
    if (v.indexOf('en') === 0) return 'en';
    return '';
  }

  function lang() {
    try {
      var saved = win.localStorage.getItem(LANG_KEY);
      var n = normalize(saved);
      if (n) return n;
    } catch (err) {
      /* storage 不可用时回退默认中文 */
    }
    return DEFAULT_LANG;
  }

  function has(obj, key) {
    return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function inject(text, vars) {
    if (!vars || typeof text !== 'string') return text;
    return text.replace(/\{(\w+)\}/g, function (match, name) {
      return has(vars, name) ? String(vars[name]) : match;
    });
  }

  function lookupLocal(dict, code, key) {
    if (!dict) return undefined;
    if (has(dict[code], key)) return dict[code][key];
    if (has(dict.zh, key)) return dict.zh[key];
    return undefined;
  }

  function lookupGlobal(code, key) {
    if (has(GLOBAL[code], key)) return GLOBAL[code][key];
    if (has(GLOBAL.zh, key)) return GLOBAL.zh[key];
    return undefined;
  }

  /* 模块本地字典优先；本地缺失 → 本地中文 → 全局当前 → 全局中文 → key */
  function tr(dict, key, vars) {
    var code = lang();
    var value = lookupLocal(dict, code, key);
    if (value === undefined) value = lookupGlobal(code, key);
    if (value === undefined) value = key;
    return inject(value, vars);
  }

  function t(key, vars) {
    return tr(null, key, vars);
  }

  function emit(code) {
    try {
      win.dispatchEvent(new CustomEvent('duobang:lang-changed', { detail: { lang: code } }));
    } catch (err) {
      try {
        var evt = doc.createEvent('CustomEvent');
        evt.initCustomEvent('duobang:lang-changed', false, false, { lang: code });
        win.dispatchEvent(evt);
      } catch (err2) {
        /* 忽略：极旧浏览器无事件支持 */
      }
    }
  }

  /* 同步 <html lang> 与页面标题，让浏览器/读屏也跟随语言 */
  function syncDocument() {
    var code = lang();
    try {
      doc.documentElement.lang = code === 'zh' ? 'zh-CN' : code;
      if (doc.body) doc.body.setAttribute('lang', code);
      if (TITLES[code]) doc.title = TITLES[code];
    } catch (err) {
      /* ignore */
    }
  }

  /* 统一切换入口：优先走 main.js 的 setLanguage（同步 legacy 模块 + 写入 storage）；
     main.js 会在 setLanguage 末尾广播 duobang:lang-changed。若它不存在，这里兜底写入并广播。 */
  function set(value) {
    var code = normalize(value) || DEFAULT_LANG;
    var delegated = false;
    try {
      if (typeof win.setLanguage === 'function') {
        win.setLanguage(code);
        delegated = true;
      }
    } catch (err) {
      delegated = false;
    }
    try {
      doc.documentElement.lang = code === 'zh' ? 'zh-CN' : code;
      if (doc.body) doc.body.setAttribute('lang', code);
    } catch (err2) {
      /* ignore */
    }
    if (!delegated) {
      try {
        win.localStorage.setItem(LANG_KEY, code);
      } catch (err3) {
        /* ignore */
      }
      emit(code);
    }
    return code;
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    var handler = function (event) {
      fn((event && event.detail && event.detail.lang) || lang(), event);
    };
    win.addEventListener('duobang:lang-changed', handler);
    return function () {
      win.removeEventListener('duobang:lang-changed', handler);
    };
  }

  function questTitle(title) {
    var raw = String(title == null ? '' : title).trim();
    var key = QUEST_TITLE_KEYS[raw];
    if (!key) return raw;
    return t(key);
  }

  function projectLabel(id) {
    var key = 'project.' + String(id || '');
    var value = t(key);
    if (value === key) {
      /* 未知项目：回退原样 */
      return String(id || '');
    }
    return value;
  }

  function projectBrief(id) {
    var key = 'brief.' + String(id || '');
    var value = t(key);
    if (value === key) return '';
    return value;
  }

  function unitLabel(unit) {
    var raw = String(unit == null ? '' : unit).trim();
    if (raw === '秒') return t('unit.seconds');
    if (raw === '米') return t('unit.meters');
    if (raw === 'kg' || raw === 'KG') return t('unit.kg');
    return raw;
  }

  function countdownTitle(title) {
    var raw = String(title == null ? '' : title).trim();
    if (!raw || DEFAULT_COUNTDOWN_TITLES[raw]) return t('countdown.defaultTitle');
    return raw;
  }

  function trackLabel(id) {
    return id === 'sprint' ? t('track.sprint') : t('track.fitness');
  }

  win.DuoBangI18n = {
    version: '1.0.0',
    langKey: LANG_KEY,
    defaultLang: DEFAULT_LANG,
    fallbackLang: 'zh',
    langs: LANGS.map(function (item) { return { id: item.id, label: item.label, sub: item.sub }; }),
    normalize: normalize,
    lang: lang,
    t: t,
    tr: tr,
    set: set,
    onChange: onChange,
    emit: emit,
    questTitle: questTitle,
    projectLabel: projectLabel,
    projectBrief: projectBrief,
    unitLabel: unitLabel,
    countdownTitle: countdownTitle,
    trackLabel: trackLabel
  };

  win.addEventListener('duobang:lang-changed', syncDocument);
  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', syncDocument);
  } else {
    syncDocument();
  }
})();
