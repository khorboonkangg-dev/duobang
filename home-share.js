/* ==========================================================================
 * DuoBang 首页 · 训练成果 / 训练计划 分享图（纯本地 Canvas 生成，无外部依赖）
 * --------------------------------------------------------------------------
 * 对外 API（window.DuoBangShare）：
 *   openResult(opts)   生成并弹出「训练成果」分享图
 *                      opts: { title, projectLabel, score, date, note }
 *   openPlan(opts)     生成并弹出「训练计划」分享图
 *                      opts: { title, note, project, projectName, trackName,
 *                              date, levels:[{title,detail,difficulty}],
 *                              author, shareCode }
 *   close()            关闭分享弹窗
 *   isOpen()           当前是否打开
 *   getLastDataUrl()   最近一次生成的 PNG dataURL（供 QA / 调试）
 *   getLastFilename()  最近一次生成的文件名（如 duobang-result-20261216.png）
 *
 * 设计：
 *   - 1080 × 1350 竖版海报；品牌橙 #FF6A00 底 + 白色圆角卡片 + 大号白色圆体字标；
 *   - 所有文字排版（换行 / 截断 / 缩字号）均在 Canvas 内手工完成，不依赖字体加载；
 *   - 不引用任何外部图片 / 字体 / 网络资源，file:// 下可直接使用；
 *   - 支持 zh / en / ms，文案走 window.DuoBangI18n（缺失回退中文）。
 * 作用域：DOM 全部收敛在 #dbShare / .dbshare-* 下，不污染既有样式。
 * ========================================================================== */
(function (window, document) {
  'use strict';

  /* ------------------------------ 常量 ------------------------------ */
  var W = 1080;
  var H = 1350;
  var FONT_STACK = '"Arial Rounded MT Bold", "Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif';
  var MONO_STACK = '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace';

  var BRAND = '#FF6A00';
  var ORANGE_SOFT = '#FFF1E8';
  var INK = '#111111';
  var BODY = '#374151';
  var MUTED = '#6B7280';
  var SOFT = '#F7F7F8';
  var CARD_RADIUS = 52;

  var DIFF_STYLES = {
    easy: { bg: '#E8F7EE', fg: '#15803D' },
    medium: { bg: '#FFF4E0', fg: '#B45309' },
    hard: { bg: '#FEEBEB', fg: '#B91C1C' }
  };
  var REWARDS = { easy: 10, medium: 20, hard: 30 };

  /* 训练项目（id → 中文 / English / Bahasa Melayu）。
     与首页 / 社交模块保持同一套 id 与中文标签。 */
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

  /* ------------------------------ 文案字典 ------------------------------ */
  var DICT = {
    zh: {
      'share.modal.titleResult': '分享成果',
      'share.modal.titlePlan': '分享计划',
      'share.modal.subResult': '保存图片，分享你的训练成果',
      'share.modal.subPlan': '保存图片，分享这份训练计划',
      'share.download': '下载图片',
      'share.close': '关闭',
      'share.copyText': '复制文案',
      'share.copied': '已复制',
      'share.copyFailed': '复制失败',
      'share.imgAlt': '分享图片预览',
      'share.errTitle': '图片生成失败',
      'share.errHint': '请使用最新版 Chrome / Edge / Safari 打开本页后重试。',
      'share.defaultProject': '综合训练',
      'share.defaultResultTitle': '今日训练',
      'share.defaultPlanTitle': '训练计划',
      'share.resultTag': '训练记录',
      'share.planTag': '训练计划',
      'share.scoreLabel': '成绩',
      'share.defaultTagline': '每一步，都算数。',
      'share.footer': 'DuoBang · 记录每一次训练',
      'share.authorLine': '作者：{author}',
      'share.levelsHeader': '训练关卡 · {n} 关',
      'share.moreLevels': '+{n} 更多关卡',
      'share.shareCode': '分享码',
      'share.reward': '+{n} 金币',
      'share.diff.easy': '简单',
      'share.diff.medium': '中等',
      'share.diff.hard': '困难',
      'share.text.resultScore': '我在 DuoBang 完成了「{title}」，成绩 {score}。一起训练吧！',
      'share.text.result': '我在 DuoBang 记录了「{title}」。一起训练吧！',
      'share.text.plan': '给你分享一份训练计划「{title}」，一起练起来！'
    },
    en: {
      'share.modal.titleResult': 'Share Result',
      'share.modal.titlePlan': 'Share Plan',
      'share.modal.subResult': 'Save the image and share your training result',
      'share.modal.subPlan': 'Save the image and share this training plan',
      'share.download': 'Download image',
      'share.close': 'Close',
      'share.copyText': 'Copy text',
      'share.copied': 'Copied',
      'share.copyFailed': 'Copy failed',
      'share.imgAlt': 'Share image preview',
      'share.errTitle': 'Could not generate the image',
      'share.errHint': 'Please open this page in a recent Chrome / Edge / Safari and try again.',
      'share.defaultProject': 'General Training',
      'share.defaultResultTitle': 'Today\'s Training',
      'share.defaultPlanTitle': 'Training Plan',
      'share.resultTag': 'Training Record',
      'share.planTag': 'Training Plan',
      'share.scoreLabel': 'SCORE',
      'share.defaultTagline': 'Every step counts.',
      'share.footer': 'DuoBang · Every session counts',
      'share.authorLine': 'By {author}',
      'share.levelsHeader': 'Workouts · {n} levels',
      'share.moreLevels': '+{n} more levels',
      'share.shareCode': 'Share code',
      'share.reward': '+{n} coins',
      'share.diff.easy': 'Easy',
      'share.diff.medium': 'Medium',
      'share.diff.hard': 'Hard',
      'share.text.resultScore': 'I finished "{title}" on DuoBang with {score}. Train with me!',
      'share.text.result': 'I logged "{title}" on DuoBang. Train with me!',
      'share.text.plan': 'Sharing a training plan "{title}" with you — let\'s train together!'
    },
    ms: {
      'share.modal.titleResult': 'Kongsi Hasil',
      'share.modal.titlePlan': 'Kongsi Pelan',
      'share.modal.subResult': 'Simpan imej dan kongsi hasil latihan anda',
      'share.modal.subPlan': 'Simpan imej dan kongsi pelan latihan ini',
      'share.download': 'Muat turun imej',
      'share.close': 'Tutup',
      'share.copyText': 'Salin teks',
      'share.copied': 'Disalin',
      'share.copyFailed': 'Gagal menyalin',
      'share.imgAlt': 'Pratonton imej kongsi',
      'share.errTitle': 'Gagal menjana imej',
      'share.errHint': 'Sila buka halaman ini dalam Chrome / Edge / Safari terkini dan cuba lagi.',
      'share.defaultProject': 'Latihan Umum',
      'share.defaultResultTitle': 'Latihan Hari Ini',
      'share.defaultPlanTitle': 'Pelan Latihan',
      'share.resultTag': 'Rekod Latihan',
      'share.planTag': 'Pelan Latihan',
      'share.scoreLabel': 'KEPUTUSAN',
      'share.defaultTagline': 'Setiap langkah bermakna.',
      'share.footer': 'DuoBang · Setiap latihan bermakna',
      'share.authorLine': 'Oleh {author}',
      'share.levelsHeader': 'Latihan · {n} peringkat',
      'share.moreLevels': '+{n} peringkat lagi',
      'share.shareCode': 'Kod kongsi',
      'share.reward': '+{n} syiling',
      'share.diff.easy': 'Mudah',
      'share.diff.medium': 'Sederhana',
      'share.diff.hard': 'Susah',
      'share.text.resultScore': 'Saya menamatkan "{title}" di DuoBang dengan {score}. Jom berlatih bersama!',
      'share.text.result': 'Saya merekodkan "{title}" di DuoBang. Jom berlatih bersama!',
      'share.text.plan': 'Berkongsi pelan latihan "{title}" dengan anda — jom berlatih bersama!'
    }
  };

  /* 项目名并入本地字典（share.project.<id>） */
  (function () {
    var i;
    for (i = 0; i < PROJECTS.length; i++) {
      var p = PROJECTS[i];
      var key = 'share.project.' + p.id;
      DICT.zh[key] = p.zh;
      DICT.en[key] = p.en;
      DICT.ms[key] = p.ms;
    }
  })();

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

  function projectLabelFor(projectId) {
    var id = cleanProjectId(projectId);
    if (!id) return '';
    var label = t('share.project.' + id);
    if (label && label !== 'share.project.' + id) return label;
    return '';
  }

  /* ------------------------------ 小工具：字符串 / 数值 ------------------------------ */
  function cleanProjectId(value) {
    if (typeof value !== 'string') return '';
    var s = value.replace(/[^a-zA-Z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');
    if (!s || s.length > 32) return '';
    return s;
  }

  function normalizeDifficulty(value) {
    var s = typeof value === 'string' ? value.toLowerCase() : '';
    if (s === 'medium' || s === 'hard' || s === 'easy') return s;
    return 'easy';
  }

  function rewardFor(value) {
    return REWARDS[normalizeDifficulty(value)] || 10;
  }

  function cleanText(value, maxLen) {
    if (value === undefined || value === null) return '';
    var s = String(value).replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (maxLen && s.length > maxLen) s = s.substring(0, maxLen);
    return s;
  }

  function singleLine(value, maxLen) {
    if (value === undefined || value === null) return '';
    var s = String(value).replace(/\s+/g, ' ').trim();
    if (maxLen && s.length > maxLen) s = s.substring(0, maxLen);
    return s;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  /* 从 date 字符串 / 今天 解析出用于文件名的 YYYYMMDD */
  function fileStamp(dateText) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateText || ''));
    if (m) return m[1] + m[2] + m[3];
    var d = new Date();
    return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
  }

  /* 日期显示：YYYY-MM-DD → 本地化格式；其余文本原样返回 */
  function formatDate(value) {
    var s = singleLine(value, 40);
    if (!s) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return s;
    var y = parseInt(m[1], 10);
    var mo = parseInt(m[2], 10);
    var d = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return s;
    var lang = currentLang();
    if (lang === 'en') {
      var enMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return enMonths[mo - 1] + ' ' + d + ', ' + y;
    }
    if (lang === 'ms') {
      var msMonths = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
      return d + ' ' + msMonths[mo - 1] + ' ' + y;
    }
    return y + '年' + mo + '月' + d + '日';
  }

  /* ------------------------------ 小工具：Canvas 文字排版 ------------------------------ */
  function isWideChar(ch) {
    var c = ch.charCodeAt(0);
    if (c >= 0xd800 && c <= 0xdbff) return true; /* 代理对（emoji 等）按宽字符处理 */
    return (
      (c >= 0x1100 && c <= 0x115f) ||
      c === 0x2329 || c === 0x232a ||
      (c >= 0x2e80 && c <= 0xa4cf) ||
      (c >= 0xac00 && c <= 0xd7a3) ||
      (c >= 0xf900 && c <= 0xfaff) ||
      (c >= 0xfe30 && c <= 0xfe6f) ||
      (c >= 0xff00 && c <= 0xff60) ||
      (c >= 0xffe0 && c <= 0xffe6) ||
      (c >= 0x20000 && c <= 0x3fffd)
    );
  }

  function isHighSurrogate(ch) {
    var c = ch.charCodeAt(0);
    return c >= 0xd800 && c <= 0xdbff;
  }

  function isSpaceChar(ch) {
    var c = ch.charCodeAt(0);
    return c === 32 || c === 9 || c === 0xa0 || c === 0x3000;
  }

  /* 把一段无换行文本切成可断行的 token：CJK 单字、拉丁单词、空白、emoji 代理对 */
  function tokenizePara(para) {
    var tokens = [];
    var i = 0;
    var n = para.length;
    while (i < n) {
      var ch = para.charAt(i);
      if (isSpaceChar(ch)) {
        var sp = '';
        while (i < n && isSpaceChar(para.charAt(i))) { sp += para.charAt(i); i++; }
        tokens.push({ text: sp, space: true });
        continue;
      }
      if (isHighSurrogate(ch)) {
        tokens.push({ text: para.substr(i, 2), space: false });
        i += 2;
        continue;
      }
      if (isWideChar(ch)) {
        tokens.push({ text: ch, space: false });
        i++;
        continue;
      }
      var word = '';
      while (i < n) {
        var c = para.charAt(i);
        if (isSpaceChar(c)) break;
        if (isHighSurrogate(c)) break;
        if (isWideChar(c)) break;
        word += c;
        i++;
      }
      tokens.push({ text: word || ch, space: false });
      if (!word) i++;
    }
    return tokens;
  }

  function textWidth(ctx, text) {
    try { return ctx.measureText(text).width || 0; } catch (e) { return 0; }
  }

  /* 截断到指定宽度并追加省略号（已合法则原样返回） */
  function ellipsize(ctx, text, maxWidth) {
    var s = text === undefined || text === null ? '' : String(text);
    if (maxWidth <= 0) return '';
    if (textWidth(ctx, s) <= maxWidth) return s;
    while (s.length > 0 && textWidth(ctx, s + '…') > maxWidth) {
      s = s.substring(0, s.length - 1);
      if (s.length && isHighSurrogate(s.charAt(s.length - 1))) s = s.substring(0, s.length - 1);
    }
    return s + '…';
  }

  /* 把一段文本按宽度拆成多行（保留显式换行；CJK 可逐字断行；超长英文单词强制断行） */
  function wrapText(ctx, text, maxWidth) {
    var raw = text === undefined || text === null ? '' : String(text);
    raw = raw.replace(/\r\n?/g, '\n');
    var paras = raw.split('\n');
    var lines = [];
    for (var p = 0; p < paras.length; p++) {
      var para = paras[p];
      if (para === '') {
        lines.push('');
        continue;
      }
      var tokens = tokenizePara(para);
      var line = '';
      for (var i = 0; i < tokens.length; i++) {
        var tk = tokens[i];
        if (line === '' && tk.space) continue; /* 行首空白丢弃 */
        var candidate = line + tk.text;
        if (line === '' || textWidth(ctx, candidate) <= maxWidth) {
          if (line === '' && !tk.space && textWidth(ctx, tk.text) > maxWidth) {
            /* 单个 token 就超宽：按字符硬断 */
            var rest = tk.text;
            line = '';
            while (rest.length > 0) {
              var take = 1;
              for (var k = rest.length; k >= 1; k--) {
                if (textWidth(ctx, rest.substr(0, k)) <= maxWidth) { take = k; break; }
              }
              if (take >= rest.length) { line = rest; rest = ''; break; }
              if (take > 1 && isHighSurrogate(rest.charAt(take - 1))) take -= 1;
              lines.push(rest.substr(0, take));
              rest = rest.substr(take);
            }
          } else {
            line = candidate;
          }
        } else {
          lines.push(line.replace(/[ \t\u00a0\u3000]+$/, ''));
          if (tk.space) {
            line = '';
          } else {
            line = tk.text;
            if (textWidth(ctx, line) > maxWidth) {
              var rest2 = line;
              line = '';
              while (rest2.length > 0) {
                var take2 = 1;
                for (var k2 = rest2.length; k2 >= 1; k2--) {
                  if (textWidth(ctx, rest2.substr(0, k2)) <= maxWidth) { take2 = k2; break; }
                }
                if (take2 >= rest2.length) { line = rest2; rest2 = ''; break; }
                if (take2 > 1 && isHighSurrogate(rest2.charAt(take2 - 1))) take2 -= 1;
                lines.push(rest2.substr(0, take2));
                rest2 = rest2.substr(take2);
              }
            }
          }
        }
      }
      lines.push(line.replace(/[ \t\u00a0\u3000]+$/, ''));
    }
    return lines;
  }

  function clampLines(ctx, lines, maxLines, maxWidth) {
    if (maxLines <= 0) return [];
    if (lines.length <= maxLines) return lines.slice();
    var kept = lines.slice(0, maxLines);
    var last = kept[maxLines - 1] || '';
    kept[maxLines - 1] = ellipsize(ctx, last + '…', maxWidth);
    return kept;
  }

  /* ------------------------------ 小工具：Canvas 绘图原语 ------------------------------ */
  function roundRectPath(ctx, x, y, w, h, r) {
    var rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    if (typeof ctx.arcTo === 'function') {
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    } else if (typeof ctx.rect === 'function') {
      ctx.rect(x, y, w, h);
    }
  }

  function fillRoundRect(ctx, x, y, w, h, r, color) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function dot(ctx, x, y, r) {
    if (typeof ctx.arc !== 'function') return;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function setFont(ctx, weight, px, family) {
    ctx.font = weight + ' ' + px + 'px ' + (family || FONT_STACK);
  }

  /* 自动缩小字号以放进 maxWidth；仍放不下则省略号截断 */
  function fitText(ctx, text, x, y, maxWidth, basePx, minPx, weight, color, baseline) {
    var s = text === undefined || text === null ? '' : String(text);
    var px = basePx;
    setFont(ctx, weight, px);
    while (px > minPx && textWidth(ctx, s) > maxWidth) {
      px -= 2;
      setFont(ctx, weight, px);
    }
    if (textWidth(ctx, s) > maxWidth) s = ellipsize(ctx, s, maxWidth);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = baseline || 'top';
    ctx.fillText(s, x, y);
    return px;
  }

  /* ------------------------------ 海报：背景 / 字标 / 卡片 / 页脚 ------------------------------ */
  function drawBackdrop(ctx) {
    ctx.fillStyle = BRAND;
    ctx.fillRect(0, 0, W, H);
    /* 轻微渐变让品牌橙更有层次（不支持渐变时保持纯色） */
    try {
      if (typeof ctx.createLinearGradient === 'function') {
        var g = ctx.createLinearGradient(0, 0, W, H);
        if (g && typeof g.addColorStop === 'function') {
          g.addColorStop(0, '#FF7D1C');
          g.addColorStop(0.5, '#FF6A00');
          g.addColorStop(1, '#F25C00');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        }
      }
    } catch (e) { /* ignore */ }
    /* 背景装饰：右上 / 左下大圆环 + 右上三点 */
    ctx.save();
    try {
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.lineWidth = 26;
      if (typeof ctx.arc === 'function') {
        ctx.beginPath();
        ctx.arc(1010, 34, 200, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(28, 1338, 172, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      dot(ctx, 912, 98, 11);
      dot(ctx, 950, 98, 7);
      dot(ctx, 980, 98, 4);
    } catch (e2) { /* ignore */ }
    ctx.restore();
  }

  function drawWordmark(ctx) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    setFont(ctx, '900', 86);
    try {
      ctx.shadowColor = 'rgba(112, 40, 0, 0.35)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
    } catch (e) { /* ignore */ }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('duobang', 68, 134);
    ctx.restore();
  }

  function drawCard(ctx) {
    ctx.save();
    try {
      ctx.shadowColor = 'rgba(96, 36, 0, 0.30)';
      ctx.shadowBlur = 56;
      ctx.shadowOffsetY = 20;
    } catch (e) { /* ignore */ }
    fillRoundRect(ctx, 60, 150, 960, 1110, CARD_RADIUS, '#FFFFFF');
    ctx.restore();
    /* 卡片内水印：右下角柔和橙色圆环与圆点，让留白更耐看 */
    ctx.save();
    try {
      ctx.strokeStyle = 'rgba(255,106,0,0.07)';
      ctx.lineWidth = 42;
      if (typeof ctx.arc === 'function') {
        ctx.beginPath();
        ctx.arc(948, 1246, 156, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(948, 1246, 92, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,106,0,0.085)';
      dot(ctx, 160, 1226, 16);
      dot(ctx, 196, 1226, 8);
      dot(ctx, 220, 1226, 4);
    } catch (e2) { /* ignore */ }
    ctx.restore();
  }

  function drawFooter(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    var text = t('share.footer');
    var px = 34;
    setFont(ctx, '800', px);
    while (px > 22 && textWidth(ctx, text) > 860) {
      px -= 2;
      setFont(ctx, '800', px);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.97)';
    ctx.fillText(text, W / 2, 1322);
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    setFont(ctx, '700', 20);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillText('duobang', W / 2, 1344);
    ctx.restore();
  }

  /* 项目胶囊 + 右上角标签（返回胶囊宽度） */
  function drawPillRow(ctx, pillText, tagText, y, pillH, pillSize) {
    var left = 120;
    var right = 960;
    var innerW = right - left;
    var tagW = 0;
    if (tagText) {
      ctx.save();
      setFont(ctx, '700', 26);
      tagW = textWidth(ctx, tagText);
      ctx.restore();
    }
    var maxPillW = Math.max(160, innerW - tagW - 24);
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    setFont(ctx, '800', pillSize);
    var label = ellipsize(ctx, pillText, maxPillW - 56);
    var w = Math.min(maxPillW, Math.round(textWidth(ctx, label)) + 56);
    fillRoundRect(ctx, left, y, w, pillH, pillH / 2, ORANGE_SOFT);
    ctx.fillStyle = BRAND;
    ctx.fillText(label, left + 28, y + pillH / 2 + 1);
    ctx.restore();
    if (tagText) {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      setFont(ctx, '700', 26);
      ctx.fillStyle = '#8A8F98';
      ctx.fillText(tagText, right, y + pillH / 2 + 1);
      ctx.restore();
    }
    return w;
  }

  /* 底部品牌条：标语 + duobang，用于内容较少时自然填补留白 */
  function drawBrandStrip(ctx, top, left, innerW) {
    var h = 116;
    fillRoundRect(ctx, left, top, innerW, h, 30, '#FFF6F0');
    ctx.save();
    fillRoundRect(ctx, left + 34, top + 38, 8, h - 76, 4, BRAND);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    setFont(ctx, '800', 34);
    ctx.fillStyle = BRAND;
    var tagline = ellipsize(ctx, t('share.defaultTagline'), innerW - 250);
    ctx.fillText(tagline, left + 60, top + h / 2 + 2);
    ctx.textAlign = 'right';
    setFont(ctx, '800', 30);
    ctx.fillStyle = '#F0A27B';
    ctx.fillText('duobang', left + innerW - 34, top + h / 2 + 2);
    ctx.restore();
  }

  /* 通用「软色块」：左侧橙条 + 主文案 */
  function drawSoftBlock(ctx, top, left, innerW, height, label, value, valueBasePx) {
    fillRoundRect(ctx, left, top, innerW, height, 32, SOFT);
    ctx.save();
    fillRoundRect(ctx, left + 30, top + 34, 8, height - 68, 4, BRAND);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    setFont(ctx, '800', 28);
    ctx.fillStyle = BRAND;
    ctx.fillText(label, left + 58, top + 30);
    var valueTop = top + 74;
    var maxW = innerW - 58 - 44;
    fitText(ctx, value, left + 56, valueTop, maxW, valueBasePx || 96, 42, '900', INK, 'top');
    ctx.restore();
  }

  /* ------------------------------ 海报：训练成果 ------------------------------ */
  function drawResult(ctx, o) {
    drawBackdrop(ctx);
    drawWordmark(ctx);
    drawCard(ctx);

    var left = 120;
    var innerW = 840;

    /* 项目胶囊 + 右上角「训练记录」 */
    drawPillRow(ctx, o.projectLabel || t('share.defaultProject'), t('share.resultTag'), 218, 58, 30);

    /* 标题（72px，最多 3 行） */
    var y = 304;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    setFont(ctx, '800', 72);
    var titleLines = clampLines(ctx, wrapText(ctx, o.title || t('share.defaultResultTitle'), innerW), 3, innerW);
    ctx.fillStyle = INK;
    var titleLineH = 86;
    for (var i = 0; i < titleLines.length; i++) {
      ctx.fillText(titleLines[i], left, y + i * titleLineH);
    }
    ctx.restore();
    y += titleLines.length * titleLineH;

    /* 橙色短强调线 */
    y += 24;
    fillRoundRect(ctx, left, y, 96, 10, 5, BRAND);
    y += 10;

    /* 成绩块 / 无成绩时的标语块 */
    if (o.score) {
      y += 30;
      drawSoftBlock(ctx, y, left, innerW, 210, t('share.scoreLabel'), o.score, 96);
      y += 210;
    } else {
      y += 30;
      fillRoundRect(ctx, left, y, innerW, 132, 32, SOFT);
      ctx.save();
      fillRoundRect(ctx, left + 30, y + 28, 8, 76, 4, BRAND);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      setFont(ctx, '800', 38);
      ctx.fillStyle = BRAND;
      ctx.fillText(ellipsize(ctx, t('share.defaultTagline'), innerW - 116), left + 58, y + 68);
      ctx.restore();
      y += 132;
    }

    /* 日期 */
    if (o.dateText) {
      y += 28;
      ctx.save();
      ctx.fillStyle = BRAND;
      dot(ctx, left + 10, y + 23, 8);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      setFont(ctx, '600', 32);
      ctx.fillStyle = MUTED;
      ctx.fillText(ellipsize(ctx, o.dateText, innerW - 40), left + 34, y + 24);
      ctx.restore();
      y += 46;
    }

    /* 备注（左侧橙色竖条，最多 4 行） */
    var bottomLimit = 1204;
    if (o.note) {
      var noteTop = y + 30;
      var noteLineH = 50;
      var noteW = innerW - 34;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      setFont(ctx, '500', 34);
      var rawLines = wrapText(ctx, o.note, noteW);
      var maxLines = Math.floor((bottomLimit - noteTop) / noteLineH);
      if (maxLines > 4) maxLines = 4;
      if (maxLines >= 1) {
        var lines = clampLines(ctx, rawLines, maxLines, noteW);
        var barH = lines.length * noteLineH - 8;
        fillRoundRect(ctx, left, noteTop + 6, 6, Math.max(18, barH), 3, BRAND);
        ctx.fillStyle = BODY;
        for (var j = 0; j < lines.length; j++) {
          ctx.fillText(lines[j], left + 28, noteTop + j * noteLineH);
        }
        y = noteTop + lines.length * noteLineH;
      }
      ctx.restore();
    }

    /* 内容较少时：在卡片底部放品牌条，避免下半部分大片空白 */
    if (!o.note && y + 170 <= bottomLimit) {
      drawBrandStrip(ctx, bottomLimit - 116, left, innerW);
    }

    drawFooter(ctx);
  }

  /* ------------------------------ 海报：训练计划 ------------------------------ */
  function drawLevelRow(ctx, lv, x, top, w, rowH, index) {
    var diff = normalizeDifficulty(lv.difficulty);
    var style = DIFF_STYLES[diff] || DIFF_STYLES.easy;
    var titleSize = rowH >= 90 ? 32 : (rowH >= 84 ? 30 : 28);
    var detailSize = rowH >= 90 ? 24 : 22;
    var hasDetail = !!lv.detail;

    ctx.save();
    /* 行间分隔线 */
    if (index > 0) {
      ctx.strokeStyle = '#F0F0F2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + w, top);
      ctx.stroke();
    }

    /* 序号圆 */
    var cx = x + 26;
    var cy = top + rowH / 2;
    if (typeof ctx.arc === 'function') {
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fillStyle = ORANGE_SOFT;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      setFont(ctx, '800', 23);
      ctx.fillStyle = BRAND;
      ctx.fillText(String(index + 1), cx, cy + 1);
    }

    /* 右侧难度徽章 + 奖励（宽度先量出来，左侧文字避让） */
    var badgeText = t('share.diff.' + diff);
    setFont(ctx, '800', 21);
    var badgeW = Math.round(textWidth(ctx, badgeText)) + 32;
    var rewardText = t('share.reward', { n: rewardFor(diff) });
    setFont(ctx, '700', 18);
    var rewardW = Math.round(textWidth(ctx, rewardText));
    var sideW = Math.max(badgeW, rewardW);
    var textX = x + 64;
    var textMax = w - 64 - sideW - 20;

    var titleLineH = Math.round(titleSize * 1.25);
    var detailLineH = Math.round(detailSize * 1.35);
    var total = hasDetail ? titleLineH + detailLineH : titleLineH;
    var ty = top + (rowH - total) / 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    setFont(ctx, '700', titleSize);
    ctx.fillStyle = INK;
    ctx.fillText(ellipsize(ctx, lv.title || '', textMax), textX, ty);
    if (hasDetail) {
      setFont(ctx, '500', detailSize);
      ctx.fillStyle = MUTED;
      ctx.fillText(ellipsize(ctx, lv.detail, textMax), textX, ty + titleLineH);
    }

    /* 徽章与奖励右对齐、整体垂直居中 */
    var sideTop = top + (rowH - 64) / 2;
    fillRoundRect(ctx, x + w - badgeW, sideTop, badgeW, 34, 17, style.bg);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    setFont(ctx, '800', 21);
    ctx.fillStyle = style.fg;
    ctx.fillText(badgeText, x + w - badgeW / 2, sideTop + 18);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    setFont(ctx, '700', 18);
    ctx.fillStyle = '#8A8F98';
    ctx.fillText(rewardText, x + w, sideTop + 42);
    ctx.restore();
  }

  function drawShareCode(ctx, code, top, left, innerW) {
    var h = 48;
    fillRoundRect(ctx, left, top, innerW, h, 14, SOFT);
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    setFont(ctx, '800', 21);
    ctx.fillStyle = BRAND;
    var label = t('share.shareCode');
    ctx.fillText(label, left + 20, top + h / 2 + 1);
    var labelW = textWidth(ctx, label);
    var codeX = left + 20 + labelW + 12;
    var maxW = left + innerW - 20 - codeX;
    setFont(ctx, '600', 19, MONO_STACK);
    ctx.fillStyle = '#4B5563';
    ctx.fillText(ellipsize(ctx, code, maxW), codeX, top + h / 2 + 1);
    ctx.restore();
  }

  function drawPlan(ctx, o) {
    drawBackdrop(ctx);
    drawWordmark(ctx);
    drawCard(ctx);

    var left = 120;
    var innerW = 840;
    var contentBottom = 1210;
    var levels = o.levels || [];
    var count = levels.length;

    /* 项目胶囊 + 右上角「训练计划」 */
    drawPillRow(ctx, o.projectLabel || t('share.defaultProject'), t('share.planTag'), 218, 56, 30);

    var y;
    if (count > 0) {
      /* 标题：58px，最多 2 行 */
      y = 300;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      setFont(ctx, '800', 58);
      var titleLines = clampLines(ctx, wrapText(ctx, o.title || t('share.defaultPlanTitle'), innerW), 2, innerW);
      ctx.fillStyle = INK;
      for (var i = 0; i < titleLines.length; i++) {
        ctx.fillText(titleLines[i], left, y + i * 66);
      }
      ctx.restore();
      y += titleLines.length * 66;

      /* 作者 / 日期 */
      var metaParts = [];
      if (o.author) metaParts.push(t('share.authorLine', { author: o.author }));
      if (o.dateText) metaParts.push(o.dateText);
      if (metaParts.length) {
        y += 12;
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        setFont(ctx, '600', 28);
        ctx.fillStyle = MUTED;
        ctx.fillText(ellipsize(ctx, metaParts.join('  ·  '), innerW), left, y);
        ctx.restore();
        y += 38;
      }

      /* 关卡标题 */
      y += 12;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      setFont(ctx, '800', 26);
      ctx.fillStyle = MUTED;
      ctx.fillText(t('share.levelsHeader', { n: count }), left, y + 2);
      ctx.restore();
      y += 40;

      /* 关卡列表：最多 6 关；6 关时压缩行高，给备注 / 分享码留空间 */
      var shown = levels.slice(0, 6);
      var rowH = shown.length <= 4 ? 96 : (shown.length === 5 ? 88 : 80);
      for (var r = 0; r < shown.length; r++) {
        drawLevelRow(ctx, shown[r], left, y + r * rowH, innerW, rowH, r + 1);
      }
      y += shown.length * rowH;
      if (count > 6) {
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        setFont(ctx, '700', 26);
        ctx.fillStyle = MUTED;
        ctx.fillText(t('share.moreLevels', { n: count - 6 }), left + 64, y + 6);
        ctx.restore();
        y += 34;
      }
    } else {
      /* 没有关卡（例如从训练计划弹窗直接分享）：标题放大，加橙色强调线 */
      y = 300;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      setFont(ctx, '800', 66);
      var titleLines2 = clampLines(ctx, wrapText(ctx, o.title || t('share.defaultPlanTitle'), innerW), 3, innerW);
      ctx.fillStyle = INK;
      for (var t2 = 0; t2 < titleLines2.length; t2++) {
        ctx.fillText(titleLines2[t2], left, y + t2 * 78);
      }
      ctx.restore();
      y += titleLines2.length * 78;

      var metaParts2 = [];
      if (o.author) metaParts2.push(t('share.authorLine', { author: o.author }));
      if (o.dateText) metaParts2.push(o.dateText);
      if (metaParts2.length) {
        y += 16;
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        setFont(ctx, '600', 30);
        ctx.fillStyle = MUTED;
        ctx.fillText(ellipsize(ctx, metaParts2.join('  ·  '), innerW), left, y);
        ctx.restore();
        y += 42;
      }

      y += 24;
      fillRoundRect(ctx, left, y, 96, 10, 5, BRAND);
      y += 10;
    }

    /* 底部区域：分享码贴底；备注贴底（有空间时）或紧跟内容；中间空隙放品牌条 */
    var shareH = o.shareCode ? 48 : 0;
    var shareTop = contentBottom - shareH;
    var noteLimit = o.shareCode ? shareTop - 20 : contentBottom;
    var bottomBlockTop = o.shareCode ? shareTop : contentBottom;

    /* 备注 */
    var noteTop = 0;
    var noteEnd = 0;
    var noteDrawn = false;
    if (o.note) {
      var noteLineH = 38;
      var noteFont = 29;
      var noteW = innerW - 26;
      var flowTop = y + 24;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      setFont(ctx, '500', noteFont);
      var rawLines = wrapText(ctx, o.note, noteW);
      var cap = count > 0 ? 3 : 6;
      var maxLines = Math.floor((noteLimit - flowTop) / noteLineH);
      if (maxLines > cap) maxLines = cap;
      if (maxLines >= 1) {
        var lines = clampLines(ctx, rawLines, maxLines, noteW);
        var anchorTop = noteLimit - lines.length * noteLineH;
        noteTop = anchorTop > flowTop + 44 && count > 0 ? anchorTop : flowTop;
        var barH = lines.length * noteLineH - 8;
        fillRoundRect(ctx, left, noteTop + 7, 6, Math.max(18, barH), 3, BRAND);
        ctx.fillStyle = BODY;
        for (var j = 0; j < lines.length; j++) {
          ctx.fillText(lines[j], left + 26, noteTop + j * noteLineH);
        }
        noteEnd = noteTop + lines.length * noteLineH;
        noteDrawn = true;
      }
      ctx.restore();
    }

    if (noteDrawn) {
      /* 内容结束于备注处 */
      if (noteTop > y + 150) {
        drawBrandStrip(ctx, noteTop - 22 - 116, left, innerW);
      }
    } else {
      /* 没有备注：内容结束于 y；分享码贴底时检查中间空隙 */
      var gapBottom = o.shareCode ? shareTop - 14 : contentBottom;
      if (gapBottom - y >= 150) {
        drawBrandStrip(ctx, gapBottom - 116, left, innerW);
      }
    }

    if (o.shareCode) {
      drawShareCode(ctx, o.shareCode, shareTop, left, innerW);
    }

    drawFooter(ctx);
  }

  /* ------------------------------ 数据规范化 ------------------------------ */
  function normalizeLevels(list) {
    var out = [];
    if (!list || Object.prototype.toString.call(list) !== '[object Array]') return out;
    for (var i = 0; i < list.length && out.length < 12; i++) {
      var lv = list[i];
      if (!lv || typeof lv !== 'object') continue;
      var title = singleLine(lv.title, 60);
      if (!title) continue;
      out.push({
        title: title,
        detail: singleLine(lv.detail, 120),
        difficulty: normalizeDifficulty(lv.difficulty)
      });
    }
    return out;
  }

  /* ------------------------------ 分享弹窗 DOM ------------------------------ */
  var overlay = null;
  var dialog = null;
  var imgEl = null;
  var titleEl = null;
  var subEl = null;
  var downloadBtn = null;
  var closeBtn = null;
  var closeBtn2 = null;
  var copyBtn = null;
  var shareTextEl = null;
  var shareRowEl = null;
  var frameEl = null;
  var errorEl = null;
  var errorTitleEl = null;
  var errorHintEl = null;

  var isOpenFlag = false;
  var previousFocus = null;
  var lastDataUrl = '';
  var lastFilename = '';
  var lastCanvas = null;
  var lastShareText = '';
  var copyTimer = null;

  function injectCss() {
    try {
      if (document.querySelector('link[href*="home-share.css"]')) return;
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'css/home-share.css';
      (document.head || document.documentElement).appendChild(link);
    } catch (e) { /* ignore */ }
  }

  function svgClose() {
    return '<span class="dbshare-x" aria-hidden="true">×</span>';
  }

  function buildOverlayHtml() {
    return (
      '<div class="dbshare-overlay" id="dbShare" hidden>' +
        '<div class="dbshare-dialog" id="dbshareDialog" role="dialog" aria-modal="true" aria-labelledby="dbshareTitle" tabindex="-1">' +
          '<div class="dbshare-head">' +
            '<div class="dbshare-head-text">' +
              '<h2 class="dbshare-title" id="dbshareTitle"></h2>' +
              '<p class="dbshare-sub" id="dbshareSub"></p>' +
            '</div>' +
            '<button type="button" class="dbshare-iconbtn" id="dbshareClose" aria-label="">' + svgClose() + '</button>' +
          '</div>' +
          '<div class="dbshare-stage">' +
            '<div class="dbshare-frame" id="dbshareFrame">' +
              '<img class="dbshare-img" id="dbshareImg" alt="" draggable="false">' +
            '</div>' +
            '<div class="dbshare-error" id="dbshareError" hidden>' +
              '<p class="dbshare-error-title" id="dbshareErrorTitle"></p>' +
              '<p class="dbshare-error-hint" id="dbshareErrorHint"></p>' +
            '</div>' +
          '</div>' +
          '<div class="dbshare-share" id="dbshareShareRow">' +
            '<p class="dbshare-share-text" id="dbshareShareText"></p>' +
            '<button type="button" class="dbshare-copy" id="dbshareCopyText"></button>' +
          '</div>' +
          '<div class="dbshare-actions">' +
            '<button type="button" class="dbshare-btn dbshare-btn--primary" id="dbshareDownload"></button>' +
            '<button type="button" class="dbshare-btn dbshare-btn--ghost" id="dbshareCloseBtn"></button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function ensureMounted() {
    if (overlay && overlay.parentNode) return overlay;
    if (!document.body) return null;
    var existing = document.getElementById('dbShare');
    if (existing) {
      overlay = existing;
    } else {
      var host = document.createElement('div');
      host.innerHTML = buildOverlayHtml();
      overlay = host.firstChild;
      document.body.appendChild(overlay);
    }
    dialog = overlay.querySelector('#dbshareDialog');
    imgEl = overlay.querySelector('#dbshareImg');
    titleEl = overlay.querySelector('#dbshareTitle');
    subEl = overlay.querySelector('#dbshareSub');
    downloadBtn = overlay.querySelector('#dbshareDownload');
    closeBtn = overlay.querySelector('#dbshareClose');
    closeBtn2 = overlay.querySelector('#dbshareCloseBtn');
    copyBtn = overlay.querySelector('#dbshareCopyText');
    shareTextEl = overlay.querySelector('#dbshareShareText');
    shareRowEl = overlay.querySelector('#dbshareShareRow');
    frameEl = overlay.querySelector('#dbshareFrame');
    errorEl = overlay.querySelector('#dbshareError');
    errorTitleEl = overlay.querySelector('#dbshareErrorTitle');
    errorHintEl = overlay.querySelector('#dbshareErrorHint');

    if (closeBtn) closeBtn.addEventListener('click', close);
    if (closeBtn2) closeBtn2.addEventListener('click', close);
    if (downloadBtn) downloadBtn.addEventListener('click', onDownloadClick);
    if (copyBtn) copyBtn.addEventListener('click', onCopyClick);
    overlay.addEventListener('click', function (ev) {
      var tgt = ev.target;
      if (tgt === overlay) close();
    });
    overlay.addEventListener('mousedown', function (ev) {
      /* 点击遮罩空白（按下即落在 overlay 上）时关闭 */
      if (ev.target === overlay) close();
    });
    return overlay;
  }

  function applyChrome() {
    if (!overlay) return;
    var isPlan = overlay.getAttribute('data-kind') === 'plan';
    var titleText = isPlan ? t('share.modal.titlePlan') : t('share.modal.titleResult');
    var subText = isPlan ? t('share.modal.subPlan') : t('share.modal.subResult');
    if (titleEl) titleEl.textContent = titleText;
    if (subEl) subEl.textContent = subText;
    if (closeBtn) closeBtn.setAttribute('aria-label', t('share.close'));
    if (closeBtn2) closeBtn2.textContent = t('share.close');
    if (downloadBtn) downloadBtn.textContent = t('share.download');
    if (copyBtn) copyBtn.textContent = t('share.copyText');
    if (copyBtn) copyBtn.setAttribute('aria-label', t('share.copyText'));
    if (imgEl) imgEl.setAttribute('alt', t('share.imgAlt'));
    if (errorTitleEl) errorTitleEl.textContent = t('share.errTitle');
    if (errorHintEl) errorHintEl.textContent = t('share.errHint');
  }

  function resetCopyBtn() {
    if (copyTimer) {
      try { clearTimeout(copyTimer); } catch (e) { /* ignore */ }
      copyTimer = null;
    }
    if (copyBtn) copyBtn.textContent = t('share.copyText');
  }

  /* 打开弹窗并填充内容 */
  function present(kind, result, filename, shareText) {
    injectCss();
    var root = ensureMounted();
    if (!root) return false;
    resetCopyBtn();
    overlay.setAttribute('data-kind', kind);

    var ok = !!(result && result.dataUrl);
    lastDataUrl = ok ? result.dataUrl : '';
    lastCanvas = ok ? result.canvas : null;
    lastFilename = filename;
    lastShareText = shareText || '';

    applyChrome();

    if (frameEl) frameEl.hidden = !ok;
    if (errorEl) errorEl.hidden = ok;
    if (downloadBtn) {
      downloadBtn.disabled = !ok;
      downloadBtn.setAttribute('aria-disabled', ok ? 'false' : 'true');
    }
    if (imgEl) {
      if (ok) {
        imgEl.src = result.dataUrl;
      } else {
        try { imgEl.removeAttribute('src'); } catch (e) { /* ignore */ }
      }
    }
    if (shareRowEl) shareRowEl.hidden = !ok || !shareText;
    if (shareTextEl) shareTextEl.textContent = shareText || '';
    if (copyBtn) copyBtn.hidden = !ok || !shareText;

    if (!isOpenFlag) previousFocus = document.activeElement;
    overlay.hidden = false;
    overlay.classList.add('is-open');
    isOpenFlag = true;
    try {
      if (dialog && typeof dialog.focus === 'function') dialog.focus();
    } catch (e2) { /* ignore */ }
    return ok;
  }

  function close() {
    if (!isOpenFlag) return;
    isOpenFlag = false;
    if (overlay) {
      overlay.classList.remove('is-open');
      overlay.hidden = true;
    }
    resetCopyBtn();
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

  function getLastDataUrl() {
    return lastDataUrl;
  }

  function getLastFilename() {
    return lastFilename;
  }

  /* ------------------------------ 下载 / 复制 ------------------------------ */
  function removeNode(node) {
    try {
      if (node && node.parentNode) node.parentNode.removeChild(node);
      else if (node && typeof node.remove === 'function') node.remove();
    } catch (e) { /* ignore */ }
  }

  function triggerAnchorDownload(href, filename) {
    try {
      var a = document.createElement('a');
      a.href = href;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      try { a.click(); } catch (e) { /* ignore */ }
      setTimeout(function () { removeNode(a); }, 80);
      return true;
    } catch (e2) {
      return false;
    }
  }

  function onDownloadClick() {
    if (!lastCanvas || !lastFilename) {
      if (lastDataUrl && lastFilename) triggerAnchorDownload(lastDataUrl, lastFilename);
      return;
    }
    var filename = lastFilename;
    var canvas = lastCanvas;
    var dataUrl = lastDataUrl;
    var fallback = function () {
      if (dataUrl) triggerAnchorDownload(dataUrl, filename);
    };
    try {
      if (typeof canvas.toBlob === 'function') {
        var finished = false;
        canvas.toBlob(function (blob) {
          if (finished) return;
          finished = true;
          if (!blob) { fallback(); return; }
          var url = '';
          try {
            var URLRef = window.URL || window.webkitURL;
            if (URLRef && typeof URLRef.createObjectURL === 'function') {
              url = URLRef.createObjectURL(blob);
              var anchorOk = triggerAnchorDownload(url, filename);
              if (!anchorOk) fallback();
              setTimeout(function () {
                try {
                  if (url && URLRef && typeof URLRef.revokeObjectURL === 'function') URLRef.revokeObjectURL(url);
                } catch (e) { /* ignore */ }
              }, 2000);
            } else {
              fallback();
            }
          } catch (e) {
            fallback();
          }
        }, 'image/png');
      } else {
        fallback();
      }
    } catch (e2) {
      fallback();
    }
  }

  function fallbackCopy(text, done) {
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
      removeNode(ta);
      done(ok);
    } catch (e5) {
      removeNode(ta);
      done(false);
    }
  }

  function copyText(text, done) {
    var finished = false;
    function finish(ok) {
      if (finished) return;
      finished = true;
      done(!!ok);
    }
    try {
      var nav = window.navigator;
      if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
        var p = nav.clipboard.writeText(text);
        if (p && typeof p.then === 'function') {
          p.then(function () { finish(true); }, function () { fallbackCopy(text, finish); });
          return;
        }
        finish(true);
        return;
      }
    } catch (e) { /* ignore */ }
    fallbackCopy(text, finish);
  }

  function onCopyClick() {
    if (!lastShareText || !copyBtn) return;
    var timer = null;
    copyText(lastShareText, function (ok) {
      if (!copyBtn) return;
      copyBtn.textContent = ok ? t('share.copied') : t('share.copyFailed');
      if (copyTimer) {
        try { clearTimeout(copyTimer); } catch (e) { /* ignore */ }
      }
      copyTimer = setTimeout(function () {
        copyTimer = null;
        resetCopyBtn();
      }, 1800);
    });
  }

  /* ------------------------------ 键盘 / 焦点 ------------------------------ */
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
      ev.preventDefault();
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
        ev.preventDefault();
        try { last.focus(); } catch (e3) { /* ignore */ }
      }
    } else {
      if (!inside || active === last) {
        ev.preventDefault();
        try { first.focus(); } catch (e4) { /* ignore */ }
      }
    }
  }

  function onKeydown(ev) {
    if (!isOpenFlag || !overlay) return;
    var key = ev.key || '';
    var code = ev.keyCode || ev.which || 0;
    if (key === 'Escape' || key === 'Esc' || code === 27) {
      ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
      close();
      return;
    }
    if (key === 'Tab' || code === 9) {
      trapFocus(ev);
    }
  }

  /* ------------------------------ 对外：openResult / openPlan ------------------------------ */
  function renderCanvas(drawFn) {
    try {
      var canvas = document.createElement('canvas');
      if (!canvas) return null;
      canvas.width = W;
      canvas.height = H;
      var ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
      if (!ctx) return null;
      try {
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
      } catch (e) { /* ignore */ }
      drawFn(ctx);
      var dataUrl = '';
      try { dataUrl = canvas.toDataURL('image/png'); } catch (e2) { dataUrl = ''; }
      if (!dataUrl) return null;
      return { canvas: canvas, dataUrl: dataUrl };
    } catch (e3) {
      return null;
    }
  }

  function openResult(opts) {
    opts = opts || {};
    var title = singleLine(opts.title, 80) || t('share.defaultResultTitle');
    var projectLabel = singleLine(opts.projectLabel, 40) || t('share.defaultProject');
    var score = singleLine(opts.score, 40);
    var dateRaw = singleLine(opts.date, 40);
    var note = cleanText(opts.note, 400);
    var dateText = formatDate(dateRaw);

    var drawOpts = {
      title: title,
      projectLabel: projectLabel,
      score: score,
      dateText: dateText,
      note: note
    };
    var rendered = renderCanvas(function (ctx) { drawResult(ctx, drawOpts); });
    var filename = 'duobang-result-' + fileStamp(dateRaw) + '.png';
    var shareText = score
      ? t('share.text.resultScore', { title: title, score: score })
      : t('share.text.result', { title: title });
    return present('result', rendered, filename, shareText);
  }

  function normalizePlanOpts(opts) {
    opts = opts || {};
    var title = singleLine(opts.title, 80) || t('share.defaultPlanTitle');
    var project = cleanProjectId(opts.project);
    var explicitName = singleLine(opts.projectName, 40) || singleLine(opts.trackName, 40) || singleLine(opts.projectLabel, 40);
    var projectLabel = explicitName || projectLabelFor(project) || t('share.defaultProject');
    var dateRaw = singleLine(opts.date, 40);
    var levels = normalizeLevels(opts.levels);
    var shareCode = singleLine(opts.shareCode, 6000);
    return {
      title: title,
      project: project,
      projectLabel: projectLabel,
      dateText: formatDate(dateRaw),
      dateRaw: dateRaw,
      levels: levels,
      author: singleLine(opts.author, 40),
      note: cleanText(opts.note, 400),
      shareCode: shareCode
    };
  }

  function openPlan(opts) {
    var o = normalizePlanOpts(opts);
    var rendered = renderCanvas(function (ctx) { drawPlan(ctx, o); });
    var filename = 'duobang-plan-' + fileStamp(o.dateRaw) + '.png';
    var shareText = t('share.text.plan', { title: o.title });
    return present('plan', rendered, filename, shareText);
  }

  /* ------------------------------ 初始化 ------------------------------ */
  try {
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', onKeydown, true);
    }
    injectCss();
    /* 预挂载隐藏的弹窗骨架：脚本加载后 #dbShare 即可被 QA / 样式选择器找到 */
    if (document.body) ensureMounted();
  } catch (e) { /* ignore */ }

  window.DuoBangShare = {
    openResult: openResult,
    openPlan: openPlan,
    close: close,
    isOpen: isOpen,
    getLastDataUrl: getLastDataUrl,
    getLastFilename: getLastFilename
  };
})(window, document);
