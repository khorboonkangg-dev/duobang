/* ============================================================
   DuoBang 多帮 · 移动端全屏滑动引擎 + 个性化布局
   源: index.html 第 28714-29136 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ==================== 多帮 · 移动端全屏滑动引擎 + 个性化布局（数据驱动） ====================
   1. 默认 4 大分类（兴趣 / 爱好 / 工作与学习 / 个人目标）完全由数据渲染，不写死 DOM；
   2. 登录用户若存在 duobang_custom_layout_<user> 或 duobang_custom_layout，移动端优先渲染其 JSON；
   3. 桌面端侧边栏「布局模式」：默认 -> 原四维度卡片；自定义 -> 用户布局（无布局时白纸空状态）；
   4. 手机端：上下滚动切分类、左右滚动切功能卡，红色 ＋ 直达创造模式；
   5. 本脚本只做 UI / 数据层，不接触任何 3D 物理逻辑。 */
(function () {
  'use strict';

  var LAYOUT_KEY = 'duobang_custom_layout';
  var MODE_KEY = 'duobang_layout_mode';
  var ACTIONS = { openSiteInfo: 1, openNotes: 1, openDataManager: 1, openCreatorModal: 1 };

  var ACCENTS = [
    { key: 'blue', emoji: '💙' },
    { key: 'red', emoji: '🏁' },
    { key: 'green', emoji: '💼' },
    { key: 'purple', emoji: '🎯' }
  ];

  var DEFAULT_PAGES = [
    {
      id: 'interest', accent: 'blue', emoji: '💙', title: '兴趣',
      desc: '探索社区、地图与创作者广场，先看看大家在玩什么',
      cards: [
        { emoji: '👥', title: '社区', desc: '帖子、问答与车友日常，随手聊两句', act: 'tab', val: 'community' },
        { emoji: '🗺️', title: '地图', desc: '附近修车厂、门店与同好，一键导航', act: 'tab', val: 'map' },
        { emoji: '🌐', title: '应用广场', desc: '发现其他创作者上架的小应用', act: 'tab', val: 'discover' },
        { emoji: '📁', title: '我的程序', desc: '你保存的作品，点开就能全屏运行', act: 'tab', val: 'library' }
      ]
    },
    {
      id: 'hobby', accent: 'red', emoji: '🏎️', title: '爱好',
      desc: '赛车、田径、电路沙盒 —— 3D 场景横屏玩更爽',
      cards: [
        { emoji: '🏁', title: '极速赛车', desc: '3D 赛道计时赛，记得把手机横过来', act: 'tab', val: 'game' },
        { emoji: '🏃', title: '田径', desc: '8 个项目 PB 相册，挑战自己的纪录', act: 'feature', val: 'study', anchor: '#trackCard' },
        { emoji: '🔌', title: '电路沙盒', desc: '拖一条导线，点亮自己的小电路', act: 'feature', val: 'study', anchor: '#circuitSandbox' },
        { emoji: '⚙️', title: '引擎模型', desc: '可拆解的 3D 引擎模型，看清每个零件', act: 'feature', val: 'study', anchor: '#engine-container' }
      ]
    },
    {
      id: 'work', accent: 'green', emoji: '💼', title: '工作与学习',
      desc: '维修档案、预约与学习中心，干活和充电都在这里',
      cards: [
        { emoji: '🧰', title: '维修档案', desc: '每台车的历史维修记录，登录后可查', act: 'tab', val: 'tech', auth: true },
        { emoji: '🛠️', title: '维修预约', desc: '挑个时间，把车交给靠谱的师傅', act: 'tab', val: 'booking' },
        { emoji: '📚', title: '学习中心', desc: '从零开始学修车，视频加图解', act: 'tab', val: 'study' },
        { emoji: '🔧', title: '汽车工具', desc: '常用换算、故障码和保养提醒', act: 'tab', val: 'news' }
      ]
    },
    {
      id: 'goal', accent: 'purple', emoji: '🎯', title: '个人目标',
      desc: '记录、画板与数据 —— 把想法沉淀成自己的东西',
      cards: [
        { emoji: '⏱️', title: '时间记录', desc: '记录今天在车上花了多少时间', act: 'action', val: 'openSiteInfo' },
        { emoji: '✍️', title: '个人画板', desc: '随手写两句，下次打开还能看到', act: 'action', val: 'openNotes' },
        { emoji: '📊', title: '我的仪表盘', desc: '总览你的数据与成就', act: 'tab', val: 'dashboard', auth: true },
        { emoji: '💾', title: '数据管理', desc: '备份或恢复本机全部数据', act: 'action', val: 'openDataManager' }
      ]
    }
  ];

  function $(id) { return document.getElementById(id); }
  function safeGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function safeSet(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }
  function safeRemove(key) { try { localStorage.removeItem(key); } catch (e) {} }
  function currentUser() {
    try {
      return (window.DuoBangAuth && window.DuoBangAuth.getCurrentUser && window.DuoBangAuth.getCurrentUser()) || '';
    } catch (e) { return ''; }
  }
  function isMobile() {
    return !!(window.matchMedia && window.matchMedia('(max-width: 767px)').matches);
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function localThrottle(fn, wait) {
    var timer = null;
    return function () {
      if (timer) return;
      timer = setTimeout(function () { timer = null; fn(); }, wait || 150);
    };
  }

  /* ---------- 自定义布局：读取 + 归一化（兼容多种 JSON 形状） ---------- */
  function normalizeCard(raw) {
    if (!raw) return null;
    if (typeof raw === 'string') return { emoji: '✨', title: raw, desc: '', act: 'none', val: '' };
    if (typeof raw !== 'object') return null;
    var title = raw.title || raw.name || raw.label || raw.text || '';
    if (!title) return null;
    var card = {
      emoji: raw.emoji || raw.icon || '✨',
      title: String(title),
      desc: raw.desc || raw.description || raw.subtitle || raw.note || '',
      act: 'none', val: '', anchor: '', auth: !!raw.auth
    };
    if (raw.url || raw.href || raw.link) {
      card.act = 'url'; card.val = raw.url || raw.href || raw.link;
    } else if (raw.tab) {
      card.act = 'tab'; card.val = raw.tab;
    } else if (raw.feature) {
      card.act = 'feature'; card.val = raw.feature; card.anchor = raw.anchor || raw.target || '';
    } else if (raw.action && ACTIONS[raw.action]) {
      card.act = 'action'; card.val = raw.action;
    } else if (raw.action && raw.target) {
      card.act = 'feature'; card.val = raw.action; card.anchor = raw.target;
    }
    return card;
  }

  function normalizeLayout(data) {
    if (!data) return null;
    var pages = data.pages || data.categories || data.groups || data.sections;
    if (!Array.isArray(pages)) {
      if (Array.isArray(data)) {
        /* 顶层数组：可能是「页面数组」，也可能是「单页卡片数组」 */
        var looksLikePages = data.some(function (item) {
          return item && typeof item === 'object' &&
            (Array.isArray(item.cards) || Array.isArray(item.items) || Array.isArray(item.links) || Array.isArray(item.apps));
        });
        pages = looksLikePages ? data : [{ title: '我的布局', cards: data }];
      } else if (Array.isArray(data.cards) || Array.isArray(data.items) || Array.isArray(data.links)) {
        pages = [{ title: data.title || '我的布局', cards: data.cards || data.items || data.links }];
      } else return null;
    }
    var out = [];
    pages.forEach(function (page, index) {
      if (!page || typeof page !== 'object') return;
      var rawCards = page.cards || page.items || page.links || page.apps || [];
      if (!Array.isArray(rawCards)) rawCards = [];
      var cards = [];
      rawCards.forEach(function (raw) {
        var card = normalizeCard(raw);
        if (card) cards.push(card);
      });
      if (!cards.length) return;
      var accent = String(page.accent || page.color || '').replace('#', '');
      if (accent !== 'blue' && accent !== 'red' && accent !== 'green' && accent !== 'purple') {
        accent = ACCENTS[index % ACCENTS.length].key;
      }
      out.push({
        id: page.id || page.key || ('custom' + index),
        accent: accent,
        emoji: page.emoji || page.icon || ACCENTS[index % ACCENTS.length].emoji,
        title: page.title || page.name || ('分类 ' + (index + 1)),
        desc: page.desc || page.description || page.subtitle || '',
        cards: cards
      });
    });
    return out.length ? out : null;
  }

  function readLayout() {
    var raw = null;
    var user = currentUser();
    if (user) raw = safeGet(LAYOUT_KEY + '_' + user);
    if (!raw) raw = safeGet(LAYOUT_KEY);
    if (!raw) return null;
    try {
      return normalizeLayout(JSON.parse(raw));
    } catch (e) {
      if (window.console && console.warn) console.warn('[DuoBangLayout] 自定义布局 JSON 解析失败，已回退默认布局', e);
      return null;
    }
  }

  /* ---------- 卡片动作分发 ---------- */
  function runCard(card) {
    if (!card) return;
    var val = card.val || '';
    var anchor = card.anchor || '';
    if (card.act === 'tab' && val) {
      var goTab = function () { if (typeof window.showTab === 'function') window.showTab(val); };
      if (card.auth && typeof window.requireAuth === 'function') window.requireAuth(goTab, '该功能需要登录后使用');
      else goTab();
    } else if (card.act === 'feature' && val) {
      if (typeof window.goFeature === 'function') window.goFeature(val, anchor || '');
    } else if (card.act === 'action' && val && typeof window[val] === 'function') {
      window[val]();
    } else if (card.act === 'url' && val) {
      try { window.open(val, '_blank', 'noopener'); } catch (e) { window.location.href = val; }
    }
  }

  function openCreator() {
    var open = function () {
      if (typeof window.openCreatorModal === 'function') window.openCreatorModal();
    };
    if (typeof window.requireAuth === 'function') window.requireAuth(open, '创造模式需要登录后使用');
    else open();
  }

  /* ---------- 移动端布局：全屏滑动 ---------- */
  var slider = $('mobileSlider');
  var track = $('msTrack');
  var dotsBox = $('msDots');
  var fab = $('msFabCreate');
  var customRoot = $('customLayoutRoot');
  var modeSelect = $('layoutModeSelect');
  var homeTab = $('homeTab');
  if (!slider || !track || !dotsBox || !homeTab) return;

  var currentIndex = 0;

  function updateDots(index) {
    currentIndex = index;
    var dots = dotsBox.querySelectorAll('.ms-dot');
    for (var i = 0; i < dots.length; i++) {
      if (i === index) dots[i].classList.add('active');
      else dots[i].classList.remove('active');
    }
  }

  function bindTrackScroll() {
    if (track.getAttribute('data-bound') === '1') return;
    track.setAttribute('data-bound', '1');
    var raf = 0;
    track.addEventListener('scroll', function () {
      if (raf) return;
      raf = window.requestAnimationFrame(function () {
        raf = 0;
        var pages = track.querySelectorAll('.ms-page');
        if (!pages.length) return;
        var h = pages[0].offsetHeight || track.clientHeight || 1;
        var idx = Math.round(track.scrollTop / h);
        if (idx < 0) idx = 0;
        if (idx > pages.length - 1) idx = pages.length - 1;
        updateDots(idx);
      });
    }, { passive: true });
  }

  function buildSlider(pages) {
    track.innerHTML = '';
    dotsBox.innerHTML = '';
    var total = pages.length;
    pages.forEach(function (page, index) {
      var accent = page.accent || ACCENTS[index % ACCENTS.length].key;
      var section = el('section', 'ms-page');
      section.setAttribute('data-accent', accent);
      section.setAttribute('data-page', page.id || ('page' + index));
      section.setAttribute('aria-label', page.title || ('分类 ' + (index + 1)));

      var head = el('div', 'ms-head');
      head.appendChild(el('p', 'ms-kicker', 'DUOBANG · ' + pad2(index + 1) + ' / ' + pad2(total)));
      var title = el('h2', 'ms-title');
      title.appendChild(el('span', 'ms-emoji', page.emoji || ACCENTS[index % ACCENTS.length].emoji));
      title.appendChild(document.createTextNode(page.title || ''));
      head.appendChild(title);
      if (page.desc) head.appendChild(el('p', 'ms-desc', page.desc));
      section.appendChild(head);

      var cardsBox = el('div', 'ms-cards');
      var cards = page.cards || [];
      cards.forEach(function (card) {
        var btn = el('button', 'ms-card');
        btn.type = 'button';
        var top = el('span', 'ms-card-top');
        top.appendChild(el('span', 'ms-card-emoji', card.emoji || '✨'));
        top.appendChild(el('span', 'ms-card-title', card.title || '未命名'));
        if (card.desc) top.appendChild(el('span', 'ms-card-desc', card.desc));
        btn.appendChild(top);
        btn.appendChild(el('span', 'ms-card-go', '立即进入 ›'));
        btn.addEventListener('click', function () { runCard(card); });
        cardsBox.appendChild(btn);
      });
      if (!cards.length) {
        cardsBox.appendChild(el('p', 'ms-empty', '这个分类还没有卡片 · 点右下角 ＋ 去创造模式添加吧'));
      }
      section.appendChild(cardsBox);
      track.appendChild(section);

      var dot = el('button', 'ms-dot' + (index === 0 ? ' active' : ''));
      dot.type = 'button';
      dot.setAttribute('aria-label', '第 ' + (index + 1) + ' 页：' + (page.title || ''));
      dot.addEventListener('click', function () {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      dotsBox.appendChild(dot);
    });
    track.scrollTop = 0;
    updateDots(0);
    bindTrackScroll();
  }

  function syncBodyClass() {
    var on = isMobile() && homeTab.classList.contains('active');
    if (on) document.body.classList.add('db-mobile-home');
    else document.body.classList.remove('db-mobile-home');
  }

  /* ---------- 桌面端：默认 / 自定义布局 ---------- */
  function getMode() { return safeGet(MODE_KEY) === 'custom' ? 'custom' : 'default'; }

  function renderDesktop(layout) {
    customRoot.innerHTML = '';
    layout.forEach(function (page) {
      var section = el('section', 'cl-section');
      var head = el('div', 'cl-section-head');
      head.appendChild(el('h3', 'cl-section-title', (page.emoji ? page.emoji + ' ' : '') + (page.title || '')));
      if (page.desc) head.appendChild(el('p', 'cl-section-desc', page.desc));
      section.appendChild(head);
      var grid = el('div', 'cl-cards');
      (page.cards || []).forEach(function (card) {
        var btn = el('button', 'cl-card');
        btn.type = 'button';
        btn.appendChild(el('span', 'cl-card-emoji', card.emoji || '✨'));
        btn.appendChild(el('span', 'cl-card-title', card.title || '未命名'));
        if (card.desc) btn.appendChild(el('span', 'cl-card-desc', card.desc));
        btn.addEventListener('click', function () { runCard(card); });
        grid.appendChild(btn);
      });
      section.appendChild(grid);
      customRoot.appendChild(section);
    });
  }

  function renderDesktopEmpty() {
    customRoot.innerHTML = '';
    var wrap = el('div', 'cl-empty');
    var paper = el('div', 'cl-paper');
    paper.appendChild(el('div', 'cl-paper-emoji', '🎨'));
    paper.appendChild(el('h3', null, '暂无自定义布局，去创造模式创建一个吧'));
    paper.appendChild(el('p', null, '当前是「自定义」布局模式，但这台设备上还没有保存个性化布局。打开创造模式，把你常用的功能摆成自己的首页。'));
    var btn = el('button', null, '去创造模式');
    btn.type = 'button';
    btn.addEventListener('click', openCreator);
    paper.appendChild(btn);
    wrap.appendChild(paper);
    customRoot.appendChild(wrap);
  }

  function applyMode() {
    var mode = getMode();
    if (modeSelect) modeSelect.value = mode;
    var custom = mode === 'custom';
    if (custom) homeTab.classList.add('is-custom-layout');
    else homeTab.classList.remove('is-custom-layout');
    if (custom) customRoot.classList.add('show');
    else customRoot.classList.remove('show');
    if (!custom) { customRoot.innerHTML = ''; return; }
    var layout = readLayout();
    if (layout && layout.length) renderDesktop(layout);
    else renderDesktopEmpty();
  }

  function setMode(mode) {
    safeSet(MODE_KEY, mode === 'custom' ? 'custom' : 'default');
    applyMode();
  }

  function refresh() {
    var layout = readLayout();
    buildSlider(layout && layout.length ? layout : DEFAULT_PAGES);
    applyMode();
    syncBodyClass();
  }

  /* ---------- 事件绑定 ---------- */
  if (fab) fab.addEventListener('click', openCreator);
  if (modeSelect) {
    modeSelect.value = getMode();
    modeSelect.addEventListener('change', function () { setMode(modeSelect.value); });
  }
  window.addEventListener('duobang:tab-changed', function () { syncBodyClass(); });
  window.addEventListener('duobang:auth-changed', function () { refresh(); });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { syncBodyClass(); }, 120);
  });
  var onResize = localThrottle(function () { syncBodyClass(); }, 180);
  window.addEventListener('resize', onResize);
  var mq = window.matchMedia ? window.matchMedia('(max-width: 767px)') : null;
  if (mq) {
    var onMq = function () {
      syncBodyClass();
      applyMode();
      var pages = track.querySelectorAll('.ms-page');
      if (pages.length) {
        var h = pages[0].offsetHeight || 1;
        var idx = Math.min(currentIndex, pages.length - 1);
        track.scrollTop = idx * h;
      }
    };
    if (mq.addEventListener) mq.addEventListener('change', onMq);
    else if (mq.addListener) mq.addListener(onMq);
  }

  /* ---------- 对外 API：供创造模式 / 其他脚本复用 ---------- */
  window.DuoBangLayout = {
    version: '1.0.0',
    KEY: LAYOUT_KEY,
    MODE_KEY: MODE_KEY,
    defaultPages: DEFAULT_PAGES,
    get: readLayout,
    getMode: getMode,
    setMode: setMode,
    save: function (layout) {
      var user = currentUser();
      var key = user ? (LAYOUT_KEY + '_' + user) : LAYOUT_KEY;
      safeSet(key, JSON.stringify(layout));
      refresh();
      return key;
    },
    clear: function () {
      var user = currentUser();
      if (user) safeRemove(LAYOUT_KEY + '_' + user);
      safeRemove(LAYOUT_KEY);
      refresh();
    },
    refresh: refresh
  };

  refresh();
})();
