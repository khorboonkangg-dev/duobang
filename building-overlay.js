/* ============================================================
   DuoBang 多帮 · 建筑悬浮层 BUILDING OVERLAY
   源: index.html 第 45641-46145 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
(function () {
  'use strict';

  var overlay = null;
  var grid = null;
  var feature = null;
  var featureBody = null;
  var featureTitle = null;
  var titleEl = null;
  var titleIcon = null;
  var subEl = null;
  var indexEl = null;
  var countEl = null;
  var sceneTag = null;
  var statusEl = null;
  var backBtn = null;
  var featureBackBtn = null;
  var pill = null;
  var currentBuilding = null;
  var moved = null;
  var featureApp = null;
  var tabReturn = null;
  var internalRecycleClick = false;
  var statusTimer = 0;
  var lastFocus = null;
  var ready = false;

  var ROLE_BUILDING = {
    owner: 'home',
    tech: 'garage',
    family: 'track',
    coach: 'track'
  };

  var BUILDINGS = {
    home: {
      title: '家',
      icon: '🏠',
      en: 'HOME',
      code: '02',
      sub: '家庭账单、时间、画板与语言学习，都在这间屋子里。',
      apps: [
        { id: 'dashboard', icon: '💰', title: '家庭账单', desc: '账本、每日打卡与家庭成就。', tag: '数据', type: 'tab', tab: 'dashboard' },
        { id: 'time', icon: '⏱️', title: '时间记录器', desc: '查看今天的专注时长与累计记录。', tag: '工具', type: 'modal', fn: 'openSiteInfo' },
        { id: 'notes', icon: '🎨', title: '个人画板', desc: '随手记录灵感，保存到本机。', tag: '创作', type: 'modal', fn: 'openNotes' },
        { id: 'language', icon: '🌍', title: '语言学习', desc: '进入 DuoBang 语言实验室。', tag: '学习', type: 'modal', fn: 'openDuoBangLanguageLab' }
      ]
    },
    track: {
      title: '田径场',
      icon: '🏟️',
      en: 'TRACK',
      code: '01',
      sub: 'PB、训练与双环竞技场，所有关于跑道的事。',
      apps: [
        { id: 'track', icon: '🏟️', title: '2D 田径场', desc: '记录 PB、冲刺、跳跃与投掷小游戏。', tag: '2D · PB', type: 'module', target: '#trackCard' },
        { id: 'arena', icon: '🏆', title: '双环联动竞技场', desc: '内场田径与外圈赛车同步联动。', tag: '2.5D · 竞技', type: 'module', target: '#dbArenaCard' }
      ]
    },
    garage: {
      title: '修车厂',
      icon: '🔧',
      en: 'GARAGE',
      code: '03',
      sub: '引擎、电路、底盘与速度，这里只保留与车有关的一切。',
      apps: [
        { id: 'circuit', icon: '⚡', title: '电路实验室', desc: '搭建电路，观察电压、电流与功率。', tag: '3D · 实验', type: 'module', target: '#circuitSandbox' },
        { id: 'power', icon: '🔋', title: '电力闯关', desc: '电路与发电双视图，完成电力挑战。', tag: '小游戏', type: 'module', target: '#power-lab-card' },
        { id: 'engine', icon: '⚙️', title: '3D 引擎拆解', desc: 'Perodua Axia V8 数字孪生与零件结构。', tag: '3D', type: 'module', target: '#engine-container' },
        { id: 'chassis', icon: '🛞', title: '底盘与悬挂', desc: '转向、悬挂与底盘结构的 3D 原理。', tag: '3D', type: 'module', target: '#chassis-card' },
        { id: 'plug', icon: '🔌', title: '英标插头接线', desc: '插头、端子与安全接线的实训。', tag: '实训', type: 'module', target: '#ukPlugCard' },
        { id: 'repair', icon: '🧰', title: '维修工作台', desc: '接车、诊断、维修的 2D 小游戏。', tag: '小游戏', type: 'module', target: '#carRepairWorkbench' },
        { id: 'racing', icon: '🏎️', title: '极速赛车', desc: '全屏 3D 赛车，刷新你的最快圈速。', tag: '全屏 · 3D', type: 'tab', tab: 'game' }
      ]
    },
    recycle: {
      title: '回收厂',
      icon: '♻️',
      en: 'RECYCLE',
      code: '04',
      sub: '行情、下单与回收订单，让每一件旧物回到循环。',
      apps: [
        { id: 'prices', icon: '📈', title: '行情看板', desc: '铜、铝、铁、纸皮的今日参考价。', tag: '数据', type: 'recycle', tab: 'prices' },
        { id: 'order', icon: '📝', title: '发起回收', desc: '填写需求，回收员会通过 WhatsApp 联系。', tag: '表单', type: 'recycle', tab: 'customer' },
        { id: 'orders', icon: '📦', title: '回收订单', desc: '厂方后台：查看本机收到的回收需求。', tag: '后台', type: 'recycle', tab: 'orders' }
      ]
    }
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function showStatus(message) {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.hidden = false;
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(function () {
      statusEl.hidden = true;
    }, 3600);
  }

  function focusSafe(el) {
    if (!el || typeof el.focus !== 'function') return;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { /* ignore */ } }
  }

  function forceResize() {
    try { window.dispatchEvent(new Event('resize')); } catch (e) { /* ignore */ }
  }

  function scheduleResize() {
    [0, 90, 260, 700].forEach(function (delay) {
      window.setTimeout(forceResize, delay);
    });
  }

  function syncRole(role) {
    var root = byId('dbIsland');
    if (root) root.dataset.role = role;
    var buttons = document.querySelectorAll('#dbIslandRoles .dbisland-role[data-role]');
    Array.prototype.forEach.call(buttons, function (button) {
      var active = button.dataset.role === role;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    try { window.localStorage.setItem('duobang_island_role', role); } catch (e) { /* ignore */ }
  }

  function restoreModule() {
    if (!moved) return;
    var record = moved;
    moved = null;
    var el = record.el;
    if (!el) return;
    el.classList.remove('building-moved');
    if (record.parent) {
      if (record.next && record.next.parentNode === record.parent) {
        record.parent.insertBefore(el, record.next);
      } else {
        record.parent.appendChild(el);
      }
    } else if (el.parentNode) {
      el.parentNode.removeChild(el);
    }
    scheduleResize();
  }

  function renderGrid(context) {
    if (!grid || !currentBuilding) return;
    var building = BUILDINGS[currentBuilding];
    if (!building) return;
    var targetId = null;
    if (context === 'factory') targetId = 'orders';
    else if (context === 'customer') targetId = 'order';

    grid.textContent = '';
    var frag = document.createDocumentFragment();
    building.apps.forEach(function (app) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'building-app';
      card.dataset.app = app.id;
      card.setAttribute('aria-label', building.title + ' · ' + app.title);
      if (app.id === targetId) card.classList.add('is-context');

      var icon = document.createElement('span');
      icon.className = 'building-app-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = app.icon;

      var name = document.createElement('strong');
      name.className = 'building-app-title';
      name.textContent = app.title;

      var desc = document.createElement('span');
      desc.className = 'building-app-desc';
      desc.textContent = app.desc;

      var meta = document.createElement('span');
      meta.className = 'building-app-meta';
      var tag = document.createElement('span');
      tag.className = 'building-app-tag';
      tag.textContent = app.tag;
      var arrow = document.createElement('span');
      arrow.className = 'building-app-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗';
      meta.appendChild(tag);
      meta.appendChild(arrow);

      card.appendChild(icon);
      card.appendChild(name);
      card.appendChild(desc);
      card.appendChild(meta);
      card.addEventListener('click', function () { launch(app); });
      frag.appendChild(card);
    });
    grid.appendChild(frag);
  }

  function open(buildingId, context) {
    if (!ready || !overlay) return false;
    var building = BUILDINGS[buildingId];
    if (!building) return false;

    var homeTab = byId('homeTab');
    if (homeTab && !homeTab.classList.contains('active') && typeof window.showTab === 'function') {
      try { window.showTab('home'); } catch (e) { /* ignore */ }
    }

    restoreModule();
    featureApp = null;
    currentBuilding = buildingId;
    overlay.dataset.building = buildingId;
    overlay.classList.remove('is-feature');
    feature.hidden = true;
    grid.hidden = false;
    titleEl.textContent = building.title;
    titleIcon.textContent = building.icon;
    subEl.textContent = building.sub;
    indexEl.textContent = building.code;
    sceneTag.textContent = 'BUILDING OS · ' + building.en + ' · ' + building.title;
    countEl.textContent = building.apps.length + ' 个应用';
    renderGrid(context);
    if (!overlay.hidden) {
      lastFocus = document.activeElement;
    } else {
      lastFocus = lastFocus || document.activeElement;
    }
    overlay.hidden = false;
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('building-open');
    pill.hidden = true;
    tabReturn = null;
    window.setTimeout(function () { focusSafe(backBtn); }, 40);
    return true;
  }

  function showGrid() {
    if (!overlay) return;
    restoreModule();
    featureApp = null;
    overlay.classList.remove('is-feature');
    feature.hidden = true;
    grid.hidden = false;
    renderGrid(currentBuilding);
    window.setTimeout(function () { focusSafe(backBtn); }, 30);
  }

  function close() {
    if (!overlay) return;
    restoreModule();
    featureApp = null;
    overlay.classList.remove('is-feature');
    feature.hidden = true;
    grid.hidden = false;
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('building-open');
    currentBuilding = null;
    tabReturn = null;
    if (pill) pill.hidden = true;
    var target = lastFocus;
    lastFocus = null;
    if (target) window.setTimeout(function () { focusSafe(target); }, 40);
  }

  function openModule(app) {
    var target = document.querySelector(app.target);
    if (!target) {
      showStatus('这个功能模块暂时找不到，请稍后再试。');
      return;
    }
    var el = target;
    if (!el.classList.contains('card') && !el.classList.contains('dba-card')) {
      el = target.closest('.card') || target.closest('.dba-card') || target;
    }
    if (!el) {
      showStatus('这个功能模块暂时找不到，请稍后再试。');
      return;
    }
    if (el.parentNode === featureBody) return;

    restoreModule();
    moved = { el: el, parent: el.parentNode, next: el.nextSibling };
    el.classList.add('building-moved');

    featureApp = app;
    featureBody.textContent = '';
    featureTitle.textContent = app.title;
    feature.hidden = false;
    grid.hidden = true;
    overlay.classList.add('is-feature');
    featureBody.appendChild(el);
    featureBody.scrollTop = 0;
    scheduleResize();
    window.setTimeout(function () { focusSafe(featureBackBtn); }, 60);
  }

  function openTabFeature(app) {
    var buildingId = currentBuilding;
    if (!buildingId || typeof window.showTab !== 'function') {
      showStatus('页面切换器暂时不可用，请刷新后再试。');
      return;
    }
    restoreModule();
    featureApp = null;
    tabReturn = { building: buildingId, tab: app.tab };
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('building-open');
    currentBuilding = null;
    if (pill) {
      pill.textContent = '⬅️ 返回「' + BUILDINGS[buildingId].title + '」面板';
      pill.hidden = false;
    }
    try {
      window.showTab(app.tab);
    } catch (e) {
      tabReturn = null;
      if (pill) pill.hidden = true;
      overlay.hidden = false;
      overlay.setAttribute('aria-hidden', 'false');
      document.body.classList.add('building-open');
      showStatus('这个全屏功能暂时打不开，请稍后再试。');
      return;
    }
  }

  function openModalApp(app) {
    var fn = window[app.fn];
    if (typeof fn !== 'function') {
      showStatus('这个工具暂时不可用，请刷新后再试。');
      return;
    }
    try { fn(); } catch (e) { showStatus('这个工具暂时打不开，请稍后再试。'); }
  }

  function openRecycleApp(tab) {
    var selector = tab === 'orders' ? '[data-recycle-role="factory"]' : '[data-recycle-role="customer"]';
    var button = document.querySelector(selector);
    if (!button) {
      showStatus('回收业务台暂时不可用，请刷新后再试。');
      return;
    }
    internalRecycleClick = true;
    try { button.click(); } catch (e) { /* ignore */ }
    internalRecycleClick = false;
    if (tab === 'prices') {
      window.setTimeout(function () {
        var priceTab = byId('dbRecycleTabPrices');
        if (priceTab) priceTab.click();
      }, 40);
    } else if (tab === 'customer') {
      window.setTimeout(function () {
        var formTab = byId('dbRecycleTabForm');
        if (formTab) formTab.click();
      }, 40);
    }
  }

  function launch(app) {
    if (!app) return;
    if (app.type === 'module') { openModule(app); return; }
    if (app.type === 'tab') { openTabFeature(app); return; }
    if (app.type === 'modal') { openModalApp(app); return; }
    if (app.type === 'recycle') { openRecycleApp(app.tab); return; }
  }

  function returnToBuilding() {
    if (!tabReturn) return;
    var buildingId = tabReturn.building;
    tabReturn = null;
    if (pill) pill.hidden = true;
    try { window.showTab('home'); } catch (e) { /* ignore */ }
    window.setTimeout(function () { open(buildingId); }, 80);
  }

  function anyModalOpen() {
    var selectors = ['.modal', '#dbRecycleModal', '#trackModal', '#dbaModal', '#dbtrkModal', '#siteInfoModal', '#noteModal', '#dataManagerModal', '#ugcViewerModal'];
    for (var i = 0; i < selectors.length; i++) {
      var nodes = document.querySelectorAll(selectors[i]);
      for (var j = 0; j < nodes.length; j++) {
        var node = nodes[j];
        if (node.hidden) continue;
        var style = window.getComputedStyle(node);
        if (style.display !== 'none' && style.visibility !== 'hidden') return true;
      }
    }
    return false;
  }

  function onBack() {
    if (featureApp) { showGrid(); return; }
    close();
  }

  function onCapture(event) {
    if (!ready || internalRecycleClick) return;
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    var roleButton = target.closest('#dbIslandRoles [data-role]');
    var recycleButton = target.closest('#dbIslandRecycleRoles [data-recycle-role]');
    if (!roleButton && !recycleButton) return;
    event.preventDefault();
    event.stopPropagation();
    if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
    lastFocus = roleButton || recycleButton;
    if (roleButton) {
      var role = roleButton.dataset.role;
      syncRole(role);
      open(ROLE_BUILDING[role] || 'home', role);
      return;
    }
    open('recycle', recycleButton.dataset.recycleRole);
  }

  function onKeyDown(event) {
    if (event.key !== 'Escape') return;
    if (anyModalOpen()) return;
    if (tabReturn) {
      event.preventDefault();
      returnToBuilding();
      return;
    }
    if (overlay && !overlay.hidden) {
      if (featureApp) {
        event.preventDefault();
        showGrid();
      } else {
        event.preventDefault();
        close();
      }
    }
  }

  function onTabChanged(event) {
    var tab = event && event.detail ? event.detail.tab : '';
    if (!tab) return;
    if (overlay && !overlay.hidden && !tabReturn && tab !== 'home') {
      close();
      return;
    }
    if (!tabReturn) return;
    if (tab !== tabReturn.tab) {
      tabReturn = null;
      if (pill) pill.hidden = true;
    }
  }

  function makePill() {
    pill = document.createElement('button');
    pill.id = 'buildingReturnPill';
    pill.className = 'building-return-pill';
    pill.type = 'button';
    pill.hidden = true;
    pill.textContent = '⬅️ 回到建筑面板';
    pill.addEventListener('click', returnToBuilding);
    document.body.appendChild(pill);
  }

  function init() {
    overlay = byId('building-overlay');
    if (!overlay) return;
    grid = byId('buildingGrid');
    feature = byId('buildingFeature');
    featureBody = byId('buildingFeatureBody');
    featureTitle = byId('buildingFeatureTitle');
    titleEl = byId('buildingTitle');
    titleIcon = byId('buildingTitleIcon');
    subEl = byId('buildingSub');
    indexEl = byId('buildingIndex');
    countEl = byId('buildingCount');
    sceneTag = byId('buildingSceneTag');
    statusEl = byId('buildingStatus');
    backBtn = byId('buildingBack');
    featureBackBtn = byId('buildingFeatureBack');
    if (!grid || !feature || !featureBody || !featureTitle || !titleEl || !titleIcon || !subEl || !indexEl || !countEl || !sceneTag || !backBtn || !featureBackBtn) return;

    backBtn.addEventListener('click', onBack);
    featureBackBtn.addEventListener('click', showGrid);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('click', onCapture, true);
    window.addEventListener('duobang:tab-changed', onTabChanged);
    makePill();
    ready = true;
    window.DuoBangBuildings = {
      open: open,
      close: close,
      showGrid: showGrid,
      get current() { return currentBuilding; }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
