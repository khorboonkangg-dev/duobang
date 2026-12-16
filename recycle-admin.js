/* ============================================================
   DuoBang 多帮 · 回收厂管理 RECYCLE ADMIN
   源: index.html 第 46146-46527 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
(function () {
  'use strict';

  var ORDER_KEY = 'duobang_recycle_orders';
  var AVERAGE_PRICE = {
    copper: 28.5,
    aluminium: 5,
    iron: 1,
    cardboard: 0.4,
    mixed: 4
  };
  var CATEGORY_LABELS = {
    copper: '废铜 / Copper',
    aluminium: '废铝 / Aluminium',
    iron: '废铁 / Iron',
    cardboard: '纸皮 / Cardboard',
    mixed: '混合废品 / Mixed'
  };
  var STATUS_FLOW = [
    { key: 'pending', label: '🟡 待处理' },
    { key: 'pickup', label: '🚚 上门中' },
    { key: 'weighed', label: '⚖️ 已称重' },
    { key: 'settled', label: '✅ 已结算' }
  ];
  var STATUS_BY_KEY = {};
  STATUS_FLOW.forEach(function (item) {
    STATUS_BY_KEY[item.key] = item;
  });

  var modal = null;
  var adminView = null;
  var listEl = null;
  var emptyEl = null;
  var pendingEl = null;
  var revenueEl = null;
  var refreshEl = null;
  var badgeEl = null;
  var customerTab = null;
  var adminTab = null;
  var customerPane = null;
  var factoryPane = null;
  var formEl = null;
  var view = 'customer';
  var initialized = false;

  function byId(id) {
    return document.getElementById(id);
  }

  function readOrders() {
    var raw;
    try {
      raw = window.localStorage.getItem(ORDER_KEY);
    } catch (error) {
      return [];
    }
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(function (item) {
          return item && typeof item === 'object';
        });
      }
      if (parsed && typeof parsed === 'object') return [parsed];
      return [];
    } catch (error) {
      return [];
    }
  }

  function normalizeStatus(value) {
    var text = String(value == null ? '' : value);
    if (/已结算|settled|done/i.test(text)) return 'settled';
    if (/已称重|weighed/i.test(text)) return 'weighed';
    if (/上门|pickup|picked/i.test(text)) return 'pickup';
    return 'pending';
  }

  function statusMeta(value) {
    return STATUS_BY_KEY[normalizeStatus(value)] || STATUS_BY_KEY.pending;
  }

  function categoryLabel(value) {
    return CATEGORY_LABELS[value] || CATEGORY_LABELS.mixed;
  }

  function parseDate(value) {
    var date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
  }

  function isToday(value) {
    var date = parseDate(value);
    return !!date && isSameDay(date, new Date());
  }

  function isThisMonth(value) {
    var date = parseDate(value);
    if (!date) return false;
    var now = new Date();
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }

  function pad(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function formatDate(value) {
    var date = parseDate(value);
    if (!date) return '时间未记录';
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
      ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
  }

  function formatWeight(value) {
    var weight = Number(value);
    if (!isFinite(weight) || weight <= 0) return '未填写';
    return (Math.round(weight * 10) / 10).toLocaleString('en-MY', {
      maximumFractionDigits: 1
    }) + ' kg';
  }

  function formatMoney(value) {
    var amount = Number(value);
    if (!isFinite(amount)) amount = 0;
    return 'RM ' + amount.toLocaleString('en-MY', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function totalRevenue(orders) {
    var total = 0;
    orders.forEach(function (order) {
      if (!isThisMonth(order.createdAt)) return;
      var weight = Number(order.weight);
      if (!isFinite(weight) || weight <= 0) return;
      var price = AVERAGE_PRICE[order.category];
      if (typeof price !== 'number') price = 4;
      total += weight * price;
    });
    return total;
  }

  function metaField(label, value) {
    var span = document.createElement('span');
    var labelEl = document.createElement('b');
    labelEl.textContent = label;
    span.appendChild(labelEl);
    span.appendChild(document.createTextNode(value));
    return span;
  }

  function buildOrderCard(order) {
    var card = document.createElement('article');
    card.className = 'db-recycle-admin-order';

    var head = document.createElement('div');
    head.className = 'db-recycle-admin-order-head';

    var titleWrap = document.createElement('div');
    var title = document.createElement('h4');
    title.textContent = order.name || '未命名顾客';
    var idEl = document.createElement('span');
    idEl.className = 'db-recycle-admin-order-id';
    idEl.textContent = order.id ? '#' + order.id : '本机订单';
    titleWrap.appendChild(title);
    titleWrap.appendChild(idEl);

    var status = statusMeta(order.status);
    var statusEl = document.createElement('span');
    statusEl.className = 'db-recycle-admin-status';
    statusEl.setAttribute('data-status', status.key);
    statusEl.textContent = status.label;
    head.appendChild(titleWrap);
    head.appendChild(statusEl);

    var meta = document.createElement('div');
    meta.className = 'db-recycle-admin-meta';
    meta.appendChild(metaField('电话', order.phone || '未填写'));
    meta.appendChild(metaField('品类', categoryLabel(order.category)));
    meta.appendChild(metaField('预估重量', formatWeight(order.weight)));
    meta.appendChild(metaField('提交时间', formatDate(order.createdAt)));
    meta.appendChild(metaField('地址区域', order.area || '未填写'));

    var actions = document.createElement('div');
    actions.className = 'db-recycle-admin-actions';
    var actionLabel = document.createElement('label');
    actionLabel.textContent = '更新状态';
    var select = document.createElement('select');
    select.setAttribute('data-recycle-status', String(order.id || ''));
    select.setAttribute('aria-label', '更新' + (order.name || '该') + '的订单状态');
    STATUS_FLOW.forEach(function (item) {
      var option = document.createElement('option');
      option.value = item.key;
      option.textContent = item.label;
      if (status.key === item.key) option.selected = true;
      select.appendChild(option);
    });
    actions.appendChild(actionLabel);
    actions.appendChild(select);

    card.appendChild(head);
    card.appendChild(meta);
    card.appendChild(actions);
    return card;
  }

  function updateStats(orders) {
    var pending = orders.filter(function (order) {
      return normalizeStatus(order.status) === 'pending' && isToday(order.createdAt);
    }).length;
    if (pendingEl) pendingEl.textContent = String(pending);
    if (revenueEl) revenueEl.textContent = formatMoney(totalRevenue(orders));
    if (badgeEl) badgeEl.textContent = String(orders.length);

    var legacyBadge = byId('dbRecycleOrdersBadge');
    if (legacyBadge) {
      legacyBadge.textContent = String(orders.length);
      legacyBadge.hidden = orders.length === 0;
    }
  }

  function renderOrders(orders) {
    if (!listEl) return;
    listEl.textContent = '';
    var hasOrders = orders.length > 0;
    if (emptyEl) emptyEl.hidden = hasOrders;
    listEl.hidden = !hasOrders;
    if (!hasOrders) return;

    orders.slice().sort(function (a, b) {
      var aTime = parseDate(a.createdAt);
      var bTime = parseDate(b.createdAt);
      return (bTime ? bTime.getTime() : 0) - (aTime ? aTime.getTime() : 0);
    }).forEach(function (order) {
      listEl.appendChild(buildOrderCard(order));
    });
  }

  function render() {
    var orders = readOrders();
    updateStats(orders);
    renderOrders(orders);
  }

  function setView(nextView) {
    view = nextView === 'admin' ? 'admin' : 'customer';
    if (modal) modal.classList.toggle('is-admin', view === 'admin');
    if (adminView) adminView.hidden = view !== 'admin';

    if (customerTab) {
      customerTab.classList.toggle('is-active', view === 'customer');
      customerTab.setAttribute('aria-selected', view === 'customer' ? 'true' : 'false');
    }
    if (adminTab) {
      adminTab.classList.toggle('is-active', view === 'admin');
      adminTab.setAttribute('aria-selected', view === 'admin' ? 'true' : 'false');
    }

    if (view === 'customer') {
      if (customerPane) customerPane.hidden = false;
      if (factoryPane) factoryPane.hidden = true;
    }
    render();
  }

  function syncViewFromModal() {
    if (!modal || modal.hidden) return;
    setView(modal.dataset.mode === 'factory' ? 'admin' : 'customer');
  }

  function handleStatusChange(event) {
    var select = event.target && event.target.closest
      ? event.target.closest('select[data-recycle-status]')
      : null;
    if (!select) return;

    var orderId = select.getAttribute('data-recycle-status');
    var nextStatus = statusMeta(select.value);
    var orders = readOrders();
    var changed = false;

    orders.forEach(function (order) {
      if (String(order.id || '') !== String(orderId)) return;
      order.status = nextStatus.label;
      order.statusUpdatedAt = new Date().toISOString();
      changed = true;
    });

    if (!changed) return;
    try {
      window.localStorage.setItem(ORDER_KEY, JSON.stringify(orders));
    } catch (error) {
      render();
      return;
    }
    render();
  }

  function init() {
    if (initialized) return;
    modal = byId('dbRecycleModal');
    adminView = byId('dbRecycleAdminView');
    if (!modal || !adminView) return;

    initialized = true;
    listEl = byId('dbRecycleAdminList');
    emptyEl = byId('dbRecycleAdminEmpty');
    pendingEl = byId('dbRecycleAdminPending');
    revenueEl = byId('dbRecycleAdminRevenue');
    refreshEl = byId('dbRecycleAdminRefresh');
    badgeEl = byId('dbRecycleAdminBadge');
    customerTab = byId('dbRecycleViewCustomer');
    adminTab = byId('dbRecycleViewAdmin');
    customerPane = byId('dbRecycleCustomerPane');
    factoryPane = byId('dbRecycleFactoryPane');
    formEl = byId('dbRecycleForm');

    if (customerTab) {
      customerTab.addEventListener('click', function () {
        setView('customer');
      });
    }
    if (adminTab) {
      adminTab.addEventListener('click', function () {
        setView('admin');
      });
    }
    if (refreshEl) {
      refreshEl.addEventListener('click', render);
    }
    if (listEl) {
      listEl.addEventListener('change', handleStatusChange);
    }
    if (formEl) {
      formEl.addEventListener('submit', function () {
        window.setTimeout(render, 40);
      });
    }
    window.addEventListener('storage', function (event) {
      if (!event || event.key === ORDER_KEY) render();
    });

    if (window.MutationObserver) {
      var observer = new MutationObserver(function () {
        syncViewFromModal();
      });
      observer.observe(modal, {
        attributes: true,
        attributeFilter: ['hidden', 'data-mode']
      });
    }

    setView('customer');
    syncViewFromModal();

    window.DuoBangRecycleAdmin = {
      render: render,
      setView: setView,
      readOrders: readOrders,
      getView: function () {
        return view;
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
