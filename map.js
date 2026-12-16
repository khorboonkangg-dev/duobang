/* ============================================================
   DuoBang · 回收厂需求地图（Leaflet）
   全屏 OpenStreetMap + 3 个模拟需求 + Google Maps 一键导航
   ============================================================ */
(function () {
  'use strict';

  if (window.DuoBangDemandMap && window.DuoBangDemandMap.__version === 1) return;

  var IPOH = [4.5975, 101.0901];
  var ORDERS = [
    {
      id: 1,
      customer: '陈先生',
      waste: '废铁 50kg',
      amount: 60,
      icon: '🔩',
      lat: 4.6072,
      lng: 101.0814,
      distance: '2.1 km'
    },
    {
      id: 2,
      customer: '李女士',
      waste: '旧冰箱 1 台',
      amount: 45,
      icon: '🧊',
      lat: 4.5892,
      lng: 101.1038,
      distance: '1.8 km'
    },
    {
      id: 3,
      customer: '王先生',
      waste: '纸皮 30kg',
      amount: 18,
      icon: '📦',
      lat: 4.6124,
      lng: 101.0992,
      distance: '3.0 km'
    }
  ];

  var STYLE_ID = 'dbmap-styles';
  var state = {
    overlay: null,
    map: null,
    sheet: null,
    roleKey: 'boss',
    onClose: null,
    keyHandler: null,
    currentOrder: null
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      'body.dbmap-open{overflow:hidden!important;}',
      '.dbmap{position:fixed;inset:0;z-index:500000;background:#e8efe9;font-family:inherit;color:#0b1220;}',
      '.dbmap-canvas{position:absolute;inset:0;z-index:1;background:#dfe8df;}',
      '.dbmap-canvas .leaflet-container{background:#dfe8df;font-family:inherit;}',
      '.dbmap-back{position:absolute;left:18px;top:18px;z-index:1200;display:inline-flex;align-items:center;gap:10px;min-height:64px;padding:0 24px;border:4px solid #fff;border-radius:999px;background:#0f5132;color:#fff;font-family:inherit;font-size:22px;font-weight:900;line-height:1;box-shadow:0 10px 28px rgba(0,0,0,.28);cursor:pointer;-webkit-tap-highlight-color:transparent;}',
      '.dbmap-back:active{transform:scale(.94);}',
      '.dbmap-back:focus-visible{outline:4px solid #fde68a;outline-offset:4px;}',
      '.dbmap-hint{position:absolute;right:18px;top:22px;z-index:1100;padding:12px 18px;border-radius:999px;background:rgba(6,24,18,.82);color:#d1fae5;font-size:15px;font-weight:800;letter-spacing:.02em;box-shadow:0 8px 24px rgba(0,0,0,.22);pointer-events:none;}',
      '.dbmap-pin{width:62px;height:62px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#e11d48;color:#fff;border:6px solid #fff;font-size:26px;font-weight:900;box-shadow:0 10px 24px rgba(159,18,57,.45);animation:dbmapPulse 2.1s ease-in-out infinite;}',
      '.dbmap-marker-wrap{background:none!important;border:0!important;}',
      '@keyframes dbmapPulse{0%,100%{transform:scale(1);}50%{transform:scale(1.12);}}',
      '.dbmap-sheet{position:absolute;left:50%;bottom:0;z-index:1300;width:min(720px,100%);max-height:74vh;overflow:auto;transform:translate(-50%,110%);transition:transform .32s cubic-bezier(.2,.8,.2,1);padding:18px 22px max(24px,env(safe-area-inset-bottom));border-radius:30px 30px 0 0;background:#fffdf6;box-shadow:0 -24px 70px rgba(0,0,0,.32);}',
      '.dbmap-sheet.is-open{transform:translate(-50%,0);}',
      '.dbmap-sheet[hidden]{display:none!important;}',
      '.dbmap-sheet-handle{width:74px;height:8px;margin:0 auto 12px;border-radius:999px;background:#d6d3c8;}',
      '.dbmap-sheet-close{position:absolute;right:16px;top:14px;width:54px;height:54px;border:0;border-radius:50%;background:#efece2;color:#0b1220;font-size:25px;font-weight:900;cursor:pointer;}',
      '.dbmap-sheet-head{display:flex;align-items:center;gap:14px;padding-right:58px;margin-bottom:14px;}',
      '.dbmap-sheet-head>span{width:70px;height:70px;border-radius:22px;display:flex;align-items:center;justify-content:center;background:#e7f6ec;font-size:38px;flex:0 0 auto;}',
      '.dbmap-kicker{margin:0 0 2px;color:#0f766e;font-size:12px;font-weight:900;letter-spacing:.14em;}',
      '.dbmap-sheet h2{margin:0;font-size:clamp(30px,7vw,42px);line-height:1.1;font-weight:900;}',
      '.dbmap-rows{display:grid;gap:8px;margin:0 0 12px;}',
      '.dbmap-row{display:flex;align-items:baseline;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:2px solid #ece7d8;}',
      '.dbmap-row span{color:#6b7069;font-size:17px;font-weight:800;}',
      '.dbmap-row strong{font-size:clamp(23px,5.4vw,31px);font-weight:900;text-align:right;}',
      '.dbmap-amount{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:14px 0 18px;padding:16px 20px;border-radius:22px;background:#fff4cf;border:3px solid #f2c94c;}',
      '.dbmap-amount span{font-size:18px;font-weight:900;color:#7c5400;}',
      '.dbmap-amount strong{font-size:clamp(34px,9vw,52px);font-weight:900;color:#b45309;line-height:1;}',
      '.dbmap-nav{display:flex;width:100%;min-height:82px;align-items:center;justify-content:center;gap:12px;border:0;border-radius:24px;background:#0f766e;color:#fff;font-family:inherit;font-size:clamp(22px,5.6vw,30px);font-weight:900;letter-spacing:.02em;box-shadow:0 10px 0 #064e3b;cursor:pointer;-webkit-tap-highlight-color:transparent;}',
      '.dbmap-nav:active{transform:translateY(5px);box-shadow:0 5px 0 #064e3b;}',
      '.dbmap-nav:focus-visible{outline:4px solid #fde68a;outline-offset:4px;}',
      '.dbmap-fail{position:absolute;left:50%;top:50%;z-index:1400;width:min(520px,calc(100% - 36px));transform:translate(-50%,-50%);padding:26px;border-radius:26px;background:#fffdf6;box-shadow:0 24px 70px rgba(0,0,0,.3);text-align:center;}',
      '.dbmap-fail h2{margin:0 0 8px;font-size:28px;}',
      '.dbmap-fail p{margin:0 0 16px;font-size:17px;line-height:1.55;color:#4b5563;}',
      '.dbmap-fail-list{display:grid;gap:10px;}',
      '.dbmap-fail-list a{display:flex;min-height:58px;align-items:center;justify-content:space-between;padding:0 18px;border-radius:16px;background:#e7f6ec;color:#064e3b;font-size:18px;font-weight:900;text-decoration:none;}',
      '.dbmap .leaflet-control-zoom{border:0!important;box-shadow:0 8px 22px rgba(0,0,0,.22)!important;}',
      '.dbmap .leaflet-control-zoom a{width:56px!important;height:56px!important;line-height:56px!important;font-size:30px!important;color:#0b1220!important;}',
      '.dbmap .leaflet-control-attribution{font-size:11px!important;background:rgba(255,255,255,.82)!important;}',
      '@media (max-width:680px){.dbmap-hint{display:none;}.dbmap-back{left:12px;top:12px;min-height:60px;padding:0 18px;font-size:19px;}.dbmap-sheet{width:100%;max-height:76vh;padding-left:16px;padding-right:16px;border-radius:26px 26px 0 0;}.dbmap-sheet-head>span{width:62px;height:62px;font-size:33px;}.dbmap-row strong{font-size:24px;}}',
      '@media (prefers-reduced-motion:reduce){.dbmap-pin{animation:none;}.dbmap-sheet{transition:none;}}'
    ].join('');
    (document.head || document.documentElement).appendChild(style);
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function navUrl(order) {
    return 'https://www.google.com/maps/dir/?api=1&destination=' + order.lat + ',' + order.lng;
  }

  function buildOverlay() {
    var overlay = document.createElement('div');
    overlay.id = 'dbDemandLeaflet';
    overlay.className = 'dbmap';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '回收需求地图');
    overlay.innerHTML = [
      '<div class="dbmap-canvas" id="dbmapCanvas" aria-label="怡保需求地图"></div>',
      '<button type="button" class="dbmap-back" id="dbmapBack"><span aria-hidden="true">⬅️</span><span>返回工作台</span></button>',
      '<div class="dbmap-hint">👆 点击红点看需求</div>',
      '<section class="dbmap-sheet" id="dbmapSheet" hidden aria-label="需求详情">',
      '  <div class="dbmap-sheet-handle" aria-hidden="true"></div>',
      '  <button type="button" class="dbmap-sheet-close" id="dbmapSheetClose" aria-label="关闭详情">✕</button>',
      '  <div class="dbmap-sheet-head"><span id="dbmapSheetIcon">🗺️</span><div><p class="dbmap-kicker">IPOH · LIVE DEMAND</p><h2 id="dbmapSheetTitle">客户需求</h2></div></div>',
      '  <div class="dbmap-rows">',
      '    <div class="dbmap-row"><span>客户</span><strong id="dbmapCustomer">—</strong></div>',
      '    <div class="dbmap-row"><span>需求</span><strong id="dbmapWaste">—</strong></div>',
      '    <div class="dbmap-row"><span>距离</span><strong id="dbmapDistance">—</strong></div>',
      '  </div>',
      '  <div class="dbmap-amount"><span>预估金额</span><strong id="dbmapAmount">RM 0</strong></div>',
      '  <button type="button" class="dbmap-nav" id="dbmapNav">🚀 一键导航去这里</button>',
      '</section>',
      '<div class="dbmap-fail" id="dbmapFail" hidden>',
      '  <h2>🗺️ 地图暂时无法加载</h2>',
      '  <p>可先直接打开 Google Maps 导航到需求点。</p>',
      '  <div class="dbmap-fail-list" id="dbmapFailList"></div>',
      '</div>'
    ].join('');
    document.body.appendChild(overlay);
    return overlay;
  }

  function showOrder(order) {
    if (!state.overlay) return;
    state.currentOrder = order;
    var sheet = state.sheet;
    if (!sheet) return;
    var byId = function (id) { return state.overlay.querySelector('#' + id); };
    byId('dbmapSheetIcon').textContent = order.icon || '🗺️';
    byId('dbmapSheetTitle').textContent = '【客户：' + order.customer + '】';
    byId('dbmapCustomer').textContent = order.customer;
    byId('dbmapWaste').textContent = order.waste;
    byId('dbmapDistance').textContent = order.distance;
    byId('dbmapAmount').textContent = 'RM ' + order.amount;
    var nav = byId('dbmapNav');
    nav.setAttribute('data-url', navUrl(order));
    nav.setAttribute('aria-label', '一键导航到' + order.customer + '的' + order.waste);
    sheet.hidden = false;
    /* 强制一次重排，保证滑入动画每次都能触发 */
    void sheet.offsetHeight;
    sheet.classList.add('is-open');
    if (state.map) {
      try { state.map.panTo([order.lat, order.lng], { animate: true, duration: 0.35 }); } catch (e) { /* 忽略 */ }
    }
  }

  function hideSheet() {
    if (!state.sheet) return;
    state.sheet.classList.remove('is-open');
    state.sheet.hidden = true;
    state.currentOrder = null;
  }

  function close() {
    var overlay = state.overlay;
    var map = state.map;
    var keyHandler = state.keyHandler;
    var onClose = state.onClose;
    var roleKey = state.roleKey;
    state.overlay = null;
    state.map = null;
    state.sheet = null;
    state.onClose = null;
    state.keyHandler = null;
    state.currentOrder = null;
    document.body.classList.remove('dbmap-open');
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    if (map) {
      try { map.remove(); } catch (e) { /* 忽略 */ }
    }
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    window.setTimeout(function () {
      if (typeof onClose === 'function') {
        try { onClose(); } catch (e) { /* 忽略 */ }
      } else if (window.DuoBangIdentity && typeof window.DuoBangIdentity.openRole === 'function') {
        try { window.DuoBangIdentity.openRole(roleKey); } catch (e) { /* 忽略 */ }
      }
    }, 30);
  }

  function initMap() {
    var map = window.L.map('dbmapCanvas', {
      center: IPOH,
      zoom: 13,
      zoomControl: false,
      attributionControl: true
    });
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);
    window.L.control.zoom({ position: 'bottomright' }).addTo(map);

    ORDERS.forEach(function (order) {
      var icon = window.L.divIcon({
        className: 'dbmap-marker-wrap dbmap-marker--' + order.id,
        html: '<div class="dbmap-pin" aria-hidden="true">' + order.id + '</div>',
        iconSize: [62, 62],
        iconAnchor: [31, 31]
      });
      var marker = window.L.marker([order.lat, order.lng], {
        icon: icon,
        title: order.customer + ' · ' + order.waste,
        alt: '需求 ' + order.id + '：' + order.waste,
        keyboard: true
      }).addTo(map);
      marker.on('click', function () { showOrder(order); });
    });

    map.on('click', hideSheet);
    state.map = map;
    window.setTimeout(function () {
      try { map.invalidateSize(); } catch (e) { /* 忽略 */ }
    }, 160);
  }

  function renderFallback() {
    var fail = state.overlay && state.overlay.querySelector('#dbmapFail');
    if (!fail) return;
    var list = fail.querySelector('#dbmapFailList');
    list.innerHTML = ORDERS.map(function (order) {
      return '<a href="' + navUrl(order) + '" target="_blank" rel="noopener">' +
        '<span>' + esc(order.icon + ' ' + order.waste) + '</span><strong>导航 →</strong></a>';
    }).join('');
    fail.hidden = false;
  }

  function open(options) {
    options = options || {};
    if (state.overlay) close();
    injectStyles();
    state.roleKey = options.roleKey || 'boss';
    state.onClose = typeof options.onClose === 'function' ? options.onClose : null;
    state.overlay = buildOverlay();
    state.sheet = state.overlay.querySelector('#dbmapSheet');
    document.body.classList.add('dbmap-open');

    state.overlay.querySelector('#dbmapBack').addEventListener('click', close);
    state.overlay.querySelector('#dbmapSheetClose').addEventListener('click', hideSheet);
    state.overlay.querySelector('#dbmapNav').addEventListener('click', function () {
      if (!state.currentOrder) return;
      window.open(navUrl(state.currentOrder), '_blank', 'noopener');
    });

    state.keyHandler = function (event) {
      if (event.key === 'Escape') {
        if (state.sheet && !state.sheet.hidden) hideSheet();
        else close();
      }
    };
    document.addEventListener('keydown', state.keyHandler);

    if (!window.L) {
      renderFallback();
      return;
    }
    try {
      initMap();
    } catch (error) {
      renderFallback();
    }
  }

  window.DuoBangDemandMap = {
    __version: 1,
    open: open,
    close: close,
    orders: ORDERS.map(function (order) { return Object.assign({}, order); }),
    getMap: function () { return state.map; }
  };
})();
