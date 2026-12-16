/* ============================================================
   DuoBang 多帮 · 登录 / 游客模式 / 账号体系
   源: index.html 第 27975-28713 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
(function () {
  'use strict';

  /* ================= 配置与工具 ================= */
  var USERS_KEY = 'duobang_users';
  var CURRENT_KEY = 'duobang_current_user';
  var SESSION_KEY = 'duobang_session';

  var QUESTIONS = [
    { id: 'pet', text: '你小时候养的第一只宠物叫什么？' },
    { id: 'school', text: '你的小学名称是什么？' },
    { id: 'city', text: '你出生的城市是哪里？' },
    { id: 'friend', text: '你最好的朋友叫什么名字？' },
    { id: 'car', text: '你的第一辆车是什么型号？' }
  ];

  var resetCtx = { username: '' };
  var toastTimer = null;
  var listeners = [];
  /* 游客模式：requireAuth 触发登录后要自动继续的回调 */
  var pendingAuthCallback = null;

  function $(id) { return document.getElementById(id); }

  function safeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(key, value) {
    return safeSetItem(key, value);
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  /* 简单混淆（与旧版社区功能保持兼容） */
  function obfuscate(value) {
    try { return btoa(encodeURIComponent(String(value == null ? '' : value))); }
    catch (e) { return ''; }
  }

  function readUsers() {
    var raw = safeGet(USERS_KEY);
    if (!raw) return [];
    try {
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      return list.filter(function (u) {
        return u && typeof u.username === 'string' && u.username;
      });
    } catch (e) { return []; }
  }

  function writeUsers(list) {
    return safeSet(USERS_KEY, JSON.stringify(list));
  }

  function nameKey(name) {
    return String(name == null ? '' : name).trim().toLowerCase();
  }

  function findUser(name) {
    var key = nameKey(name);
    if (!key) return null;
    var list = readUsers();
    for (var i = 0; i < list.length; i++) {
      if (nameKey(list[i].username) === key) return list[i];
    }
    return null;
  }

  function questionText(id) {
    for (var i = 0; i < QUESTIONS.length; i++) {
      if (QUESTIONS[i].id === id) return QUESTIONS[i].text;
    }
    return '';
  }

  function userQuestionText(user) {
    if (!user) return '';
    return user.securityQuestionText || questionText(user.securityQuestion) || '（未设置密保问题）';
  }

  function normalizeAnswer(value) {
    return String(value == null ? '' : value).trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function setMsg(text, type) {
    var el = $('auth-msg');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'auth-status' + (type ? ' ' + type : '');
  }

  function toast(text) {
    var el = $('auth-toast');
    if (!el) return;
    el.textContent = text || '';
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
      toastTimer = null;
    }, 2200);
  }

  function emit(username) {
    var detail = { username: username || '', loggedIn: !!username };
    try {
      window.dispatchEvent(new CustomEvent('duobang:auth-changed', { detail: detail }));
    } catch (e) { /* ignore */ }
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](detail); } catch (e2) { /* ignore */ }
    }
  }

  function updateUserbar(username) {
    var bar = $('auth-userbar');
    if (!bar) return;
    if (username) {
      var nameEl = $('authUserbarName');
      if (nameEl) nameEl.textContent = '👤 ' + username;
      bar.classList.remove('auth-hidden');
    } else {
      bar.classList.add('auth-hidden');
    }
    updateAuthStatus(username);
  }

  /* 侧边栏登录状态按钮：游客显示「登录 / 注册」，已登录显示用户名 */
  function updateAuthStatus(username) {
    var label = $('authStatusLabel');
    var btn = $('authStatusBtn');
    var note = $('authStatusNote');
    if (label) label.textContent = username ? ('👤 ' + username) : '👤 登录 / 注册';
    if (btn) {
      btn.classList.toggle('is-logged-in', !!username);
      btn.setAttribute('title', username ? ('当前账号：' + username + ' · 点击退出登录') : '登录 / 注册');
    }
    if (note) note.textContent = username ? '已登录 · 数据保存在本机' : '游客模式 · 可自由试玩';
  }

  function setGateHint(text) {
    var el = $('authGateHint');
    if (!el) return;
    if (text) {
      el.textContent = text;
      el.classList.remove('auth-hidden');
    } else {
      el.textContent = '';
      el.classList.add('auth-hidden');
    }
  }

  /* ================= 界面控制 ================= */
  function showPane(name, focus) {
    var panes = { login: 'authPaneLogin', register: 'authPaneRegister', reset: 'authPaneReset' };
    Object.keys(panes).forEach(function (key) {
      var pane = $(panes[key]);
      if (pane) pane.classList.toggle('active', key === name);
    });

    var tabLogin = $('authTabLogin');
    var tabRegister = $('authTabRegister');
    if (tabLogin) {
      tabLogin.classList.toggle('active', name === 'login');
      tabLogin.setAttribute('aria-selected', name === 'login' ? 'true' : 'false');
    }
    if (tabRegister) {
      tabRegister.classList.toggle('active', name === 'register');
      tabRegister.setAttribute('aria-selected', name === 'register' ? 'true' : 'false');
    }

    setMsg('');

    if (focus) {
      var target = name === 'login' ? $('authLoginUser')
        : name === 'register' ? $('authRegUser')
        : $('authResetUser');
      if (target) {
        setTimeout(function () {
          try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
        }, 30);
      }
    }
  }

  function openReset() {
    resetCtx.username = '';
    var userInput = $('authResetUser');
    if (userInput) userInput.value = '';
    var answerInput = $('authResetAnswer');
    if (answerInput) answerInput.value = '';
    var questionEl = $('authResetQuestionText');
    if (questionEl) questionEl.textContent = '';
    var step1 = $('authResetStep1');
    var step2 = $('authResetStep2');
    var step3 = $('authResetStep3');
    if (step1) step1.classList.remove('auth-hidden');
    if (step2) step2.classList.add('auth-hidden');
    if (step3) step3.classList.add('auth-hidden');
    showPane('reset', true);
  }

  function showOverlay(focus) {
    var overlay = $('auth-overlay');
    if (!overlay) return;
    overlay.classList.remove('auth-hidden');
    overlay.setAttribute('aria-hidden', 'false');
    /* 登录提示必须盖住所有弹窗（含 UGC 全屏运行窗口） */
    overlay.style.zIndex = '100300';
    document.body.classList.add('auth-locked');
    if (focus) {
      setTimeout(function () {
        var target = $('authLoginUser');
        if (target) {
          try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
        }
      }, 60);
    }
  }

  function hideOverlay() {
    var overlay = $('auth-overlay');
    if (overlay) {
      overlay.classList.add('auth-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      overlay.style.zIndex = '';
    }
    document.body.classList.remove('auth-locked');
    ['authLoginPass', 'authRegPass', 'authRegPass2', 'authRegAnswer',
      'authResetAnswer', 'authNewPass', 'authNewPass2'].forEach(function (id) {
      var el = $(id);
      if (el) el.value = '';
    });
    setMsg('');
  }

  /* 打开登录弹窗（不强制回调），reason 显示在弹窗顶部提示条 */
  function openAuthModal(reason) {
    setGateHint(reason || '登录后可保存你的数据；继续以游客身份浏览也可以');
    showPane('login');
    showOverlay(true);
  }

  function closeAuthModal() {
    pendingAuthCallback = null;
    hideOverlay();
    setGateHint('');
  }

  /* 核心拦截：已登录直接执行，未登录先弹登录框、登录成功后自动继续 */
  function requireAuth(callback, reason) {
    var username = currentUsername();
    if (username) {
      if (typeof callback === 'function') {
        try { callback(username); } catch (e) { /* ignore */ }
      }
      return true;
    }
    pendingAuthCallback = typeof callback === 'function' ? callback : null;
    openAuthModal(reason || '请先登录以保存你的数据');
    return false;
  }

  /* ================= 登录状态 ================= */
  function currentUsername() {
    var saved = safeGet(CURRENT_KEY);
    if (!saved) return '';
    var user = findUser(saved);
    return user ? user.username : '';
  }

  function bridgeCommunity(username) {
    var bridged = false;
    try {
      if (typeof window.enterCommunity === 'function') {
        window.enterCommunity();
        bridged = true;
      }
    } catch (e) { /* 继续走 DOM 兜底 */ }
    if (bridged) return;
    try {
      var authBox = $('authBox');
      var communityBox = $('communityBox');
      var userEl = $('currentUser');
      if (authBox) authBox.style.display = 'none';
      if (communityBox) communityBox.style.display = 'block';
      if (userEl) userEl.textContent = username;
      var logoutBtn = communityBox ? communityBox.querySelector('button[onclick="logout()"]') : null;
      if (logoutBtn) logoutBtn.style.display = '';
      if (typeof window.renderFeed === 'function') window.renderFeed();
    } catch (e2) { /* ignore */ }
  }

  function applyLoggedIn(username, opts) {
    opts = opts || {};
    safeSet(CURRENT_KEY, username);
    safeSet(SESSION_KEY, username);

    /* 同步旧版社区模块的全局变量（若存在） */
    try { currentUser = username; } catch (e) {
      try { window.currentUser = username; } catch (e2) { /* ignore */ }
    }

    updateUserbar(username);
    hideOverlay();
    setGateHint('');
    bridgeCommunity(username);

    if (!opts.silent) {
      toast(opts.toastText || ('👋 欢迎回来，' + username));
    }
    emit(username);

    /* 登录前被拦截的操作：登录成功后自动继续 */
    var pending = pendingAuthCallback;
    pendingAuthCallback = null;
    if (typeof pending === 'function') {
      setTimeout(function () {
        try { pending(currentUsername()); } catch (e) { /* ignore */ }
      }, 80);
    }
  }

  function clearSessionState() {
    safeRemove(CURRENT_KEY);
    safeRemove(SESSION_KEY);
    try { currentUser = null; } catch (e) {
      try { window.currentUser = null; } catch (e2) { /* ignore */ }
    }
    updateUserbar('');
  }

  function authLogout() {
    clearSessionState();
    hideOverlay();
    setGateHint('');
    showPane('login');
    showGuestCommunity();
    toast('已退出登录 · 现在是游客模式');
    emit('');
  }

  /* 游客也能浏览社区：隐藏旧登录卡，直接展示动态流 */
  function showGuestCommunity() {
    try {
      var authBox = $('authBox');
      var communityBox = $('communityBox');
      var userEl = $('currentUser');
      if (authBox) authBox.style.display = 'none';
      if (communityBox) communityBox.style.display = 'block';
      if (userEl) userEl.textContent = '游客';
      var logoutBtn = communityBox ? communityBox.querySelector('button[onclick="logout()"]') : null;
      if (logoutBtn) logoutBtn.style.display = 'none';
      if (typeof window.renderFeed === 'function') window.renderFeed();
    } catch (e) { /* ignore */ }
  }

  /* 退出确认：已登录时点击状态按钮先确认 */
  function requestLogout() {
    var modal = $('authLogoutModal');
    if (modal) { modal.classList.remove('auth-hidden'); return; }
    authLogout();
  }

  function closeLogoutConfirm() {
    var modal = $('authLogoutModal');
    if (modal) modal.classList.add('auth-hidden');
  }

  function confirmLogout() {
    closeLogoutConfirm();
    authLogout();
  }

  function handleAuthStatusClick() {
    if (currentUsername()) { requestLogout(); return; }
    openAuthModal('登录后可保存维修档案、作品与打卡数据；现在也可以继续以游客身份浏览');
  }

  /* ================= 业务逻辑 ================= */
  function doLogin() {
    var userInput = $('authLoginUser');
    var passInput = $('authLoginPass');
    if (!userInput || !passInput) return;
    var username = userInput.value.trim();
    var password = passInput.value;

    if (!username || !password) {
      setMsg('请输入用户名和密码', 'error');
      return;
    }

    var user = findUser(username);
    if (!user || user.password !== obfuscate(password)) {
      setMsg('用户名或密码不正确', 'error');
      passInput.value = '';
      try { passInput.focus(); } catch (e) { /* ignore */ }
      return;
    }

    setMsg('');
    applyLoggedIn(user.username);
  }

  function doRegister() {
    var userInput = $('authRegUser');
    var passInput = $('authRegPass');
    var pass2Input = $('authRegPass2');
    var questionInput = $('authRegQuestion');
    var answerInput = $('authRegAnswer');
    if (!userInput || !passInput || !pass2Input || !questionInput || !answerInput) return;

    var username = userInput.value.trim();
    var password = passInput.value;
    var password2 = pass2Input.value;
    var questionId = questionInput.value;
    var answer = normalizeAnswer(answerInput.value);

    if (!username) { setMsg('请输入用户名', 'error'); return; }
    if (!/^[\w\u4e00-\u9fa5.\-]{2,20}$/.test(username)) {
      setMsg('用户名需 2–20 位，可用中文、字母、数字、_ . -', 'error');
      return;
    }
    if (findUser(username)) { setMsg('该用户名已被注册，请换一个', 'error'); return; }
    if (password.length < 4) { setMsg('密码至少 4 位', 'error'); return; }
    if (password !== password2) { setMsg('两次输入的密码不一致', 'error'); return; }
    if (!questionId) { setMsg('请选择密保问题', 'error'); return; }
    if (!answer) { setMsg('请填写密保答案', 'error'); return; }

    var list = readUsers();
    var now = new Date().toISOString();
    list.push({
      username: username,
      password: obfuscate(password),
      securityQuestion: questionId,
      securityQuestionText: questionText(questionId),
      securityAnswer: obfuscate(answer),
      createdAt: now,
      updatedAt: now
    });

    if (!writeUsers(list)) {
      setMsg('保存失败：浏览器本地存储不可用（可能处于隐私模式）', 'error');
      return;
    }

    /* 清理注册表单 */
    userInput.value = '';
    passInput.value = '';
    pass2Input.value = '';
    answerInput.value = '';
    try { questionInput.value = ''; } catch (e) { /* ignore */ }

    setMsg('');
    applyLoggedIn(username, { toastText: '🎉 注册成功，已自动登录' });
  }

  function resetNext() {
    var userInput = $('authResetUser');
    if (!userInput) return;
    var username = userInput.value.trim();
    if (!username) { setMsg('请输入用户名', 'error'); return; }

    var user = findUser(username);
    if (!user) { setMsg('该用户名不存在，请检查后重试', 'error'); return; }
    if (!user.securityQuestion || !user.securityAnswer) {
      setMsg('该账号未设置密保问题，无法自助找回，请联系管理员或重新注册', 'error');
      return;
    }

    resetCtx.username = user.username;
    var questionEl = $('authResetQuestionText');
    if (questionEl) questionEl.textContent = '密保问题：' + userQuestionText(user);
    var answerInput = $('authResetAnswer');
    if (answerInput) answerInput.value = '';
    var step1 = $('authResetStep1');
    var step2 = $('authResetStep2');
    if (step1) step1.classList.add('auth-hidden');
    if (step2) step2.classList.remove('auth-hidden');
    setMsg('');
    if (answerInput) setTimeout(function () { try { answerInput.focus(); } catch (e) { /* ignore */ } }, 30);
  }

  function resetVerify() {
    var user = findUser(resetCtx.username);
    if (!user) {
      showPane('reset');
      setMsg('账号状态异常，请返回第一步重新操作', 'error');
      return;
    }
    var answerInput = $('authResetAnswer');
    if (!answerInput) return;
    var answer = normalizeAnswer(answerInput.value);
    if (!answer) { setMsg('请输入密保答案', 'error'); return; }

    if (obfuscate(answer) !== user.securityAnswer) {
      setMsg('密保答案不正确，请重试', 'error');
      try { answerInput.select(); } catch (e) { /* ignore */ }
      return;
    }

    var step2 = $('authResetStep2');
    var step3 = $('authResetStep3');
    if (step2) step2.classList.add('auth-hidden');
    if (step3) step3.classList.remove('auth-hidden');
    var newPass = $('authNewPass');
    var newPass2 = $('authNewPass2');
    if (newPass) newPass.value = '';
    if (newPass2) newPass2.value = '';
    setMsg('答案验证通过，请设置新密码', 'ok');
    if (newPass) setTimeout(function () { try { newPass.focus(); } catch (e) { /* ignore */ } }, 30);
  }

  function resetSave() {
    var newPass = $('authNewPass');
    var newPass2 = $('authNewPass2');
    if (!newPass || !newPass2) return;
    var password = newPass.value;
    var password2 = newPass2.value;

    if (password.length < 4) { setMsg('密码至少 4 位', 'error'); return; }
    if (password !== password2) { setMsg('两次输入的密码不一致', 'error'); return; }

    var user = findUser(resetCtx.username);
    if (!user) {
      showPane('reset');
      setMsg('账号不存在，请重新操作', 'error');
      return;
    }

    var list = readUsers();
    var replaced = false;
    for (var i = 0; i < list.length; i++) {
      if (nameKey(list[i].username) === nameKey(user.username)) {
        list[i].password = obfuscate(password);
        list[i].updatedAt = new Date().toISOString();
        replaced = true;
        break;
      }
    }
    if (!replaced) { setMsg('重置失败：未找到该账号', 'error'); return; }
    if (!writeUsers(list)) {
      setMsg('保存失败：浏览器本地存储不可用', 'error');
      return;
    }

    var loginUser = $('authLoginUser');
    if (loginUser) loginUser.value = user.username;
    showPane('login');
    setMsg('密码已重置，请使用新密码登录', 'ok');
    toast('✅ 密码已重置');
    resetCtx.username = '';
    var passInput = $('authLoginPass');
    if (passInput) setTimeout(function () { try { passInput.focus(); } catch (e) { /* ignore */ } }, 30);
  }

  /* ================= 事件绑定与初始化 ================= */
  function onEnter(el, fn) {
    if (!el) return;
    el.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        fn();
      }
    });
  }

  function populateQuestions() {
    var select = $('authRegQuestion');
    if (!select) return;
    select.innerHTML = '';
    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '请选择密保问题…';
    select.appendChild(placeholder);
    QUESTIONS.forEach(function (question) {
      var option = document.createElement('option');
      option.value = question.id;
      option.textContent = question.text;
      select.appendChild(option);
    });
    select.value = '';
  }

  function patchLegacyLogout() {
    try {
      if (typeof window.logout === 'function' && !window.logout.__duobangAuthPatched) {
        var originalLogout = window.logout;
        var patched = function () {
          clearSessionState();
          try { return originalLogout.apply(this, arguments); } catch (e) { return undefined; }
        };
        patched.__duobangAuthPatched = true;
        window.logout = patched;
      }
    } catch (e) { /* ignore */ }
  }

  function bindEvents() {
    var tabLogin = $('authTabLogin');
    var tabRegister = $('authTabRegister');
    if (tabLogin) tabLogin.addEventListener('click', function () { showPane('login', true); });
    if (tabRegister) tabRegister.addEventListener('click', function () { showPane('register', true); });

    var loginBtn = $('authLoginBtn');
    var registerBtn = $('authRegisterBtn');
    var forgotBtn = $('authForgotBtn');
    var resetNextBtn = $('authResetNextBtn');
    var resetVerifyBtn = $('authResetVerifyBtn');
    var resetSaveBtn = $('authResetSaveBtn');
    if (loginBtn) loginBtn.addEventListener('click', doLogin);
    if (registerBtn) registerBtn.addEventListener('click', doRegister);
    if (forgotBtn) forgotBtn.addEventListener('click', openReset);
    if (resetNextBtn) resetNextBtn.addEventListener('click', resetNext);
    if (resetVerifyBtn) resetVerifyBtn.addEventListener('click', resetVerify);
    if (resetSaveBtn) resetSaveBtn.addEventListener('click', resetSave);

    Array.prototype.forEach.call(document.querySelectorAll('[data-auth-goto]'), function (button) {
      button.addEventListener('click', function () {
        showPane(button.getAttribute('data-auth-goto'), true);
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll('.auth-eye'), function (button) {
      button.addEventListener('click', function () {
        var target = $(button.getAttribute('data-eye'));
        if (!target) return;
        var reveal = target.type === 'password';
        target.type = reveal ? 'text' : 'password';
        button.textContent = reveal ? '🙈' : '👁';
        button.setAttribute('aria-label', reveal ? '隐藏密码' : '显示密码');
        try { target.focus(); } catch (e) { /* ignore */ }
      });
    });

    onEnter($('authLoginPass'), doLogin);
    onEnter($('authRegUser'), function () { var el = $('authRegPass'); if (el) el.focus(); });
    onEnter($('authRegPass'), function () { var el = $('authRegPass2'); if (el) el.focus(); });
    onEnter($('authRegPass2'), function () { var el = $('authRegQuestion'); if (el) el.focus(); });
    onEnter($('authRegAnswer'), doRegister);
    onEnter($('authResetUser'), resetNext);
    onEnter($('authResetAnswer'), resetVerify);
    onEnter($('authNewPass2'), resetSave);

    var userbar = $('auth-userbar');
    if (userbar) {
      userbar.addEventListener('click', function () {
        requestLogout();
      });
    }

    /* 游客模式：登录弹窗可关闭（✕ / 点遮罩 / 先逛逛 / Esc） */
    var closeBtn = $('authCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);
    var guestBtn = $('authGuestBtn');
    if (guestBtn) guestBtn.addEventListener('click', closeAuthModal);
    var overlay = $('auth-overlay');
    if (overlay) {
      overlay.addEventListener('click', function (event) {
        if (event.target === overlay) closeAuthModal();
      });
    }
    var logoutModal = $('authLogoutModal');
    if (logoutModal) {
      logoutModal.addEventListener('click', function (event) {
        if (event.target === logoutModal) closeLogoutConfirm();
      });
    }
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      var confirmBox = $('authLogoutModal');
      if (confirmBox && !confirmBox.classList.contains('auth-hidden')) { closeLogoutConfirm(); return; }
      var ov = $('auth-overlay');
      if (ov && !ov.classList.contains('auth-hidden')) closeAuthModal();
    });
  }

  function exposeApi() {
    window.DuoBangAuth = {
      version: '1.0.0',
      getCurrentUser: function () { return currentUsername(); },
      isLoggedIn: function () { return !!currentUsername(); },
      logout: function () { authLogout(); },
      requireLogin: function (reason) {
        if (currentUsername()) return true;
        openAuthModal(reason);
        return false;
      },
      userKey: function (suffix) {
        var username = currentUsername();
        if (!username) return null;
        return 'duobang_' + String(suffix) + '_' + username;
      },
      onChange: function (fn) {
        if (typeof fn !== 'function') return function () {};
        listeners.push(fn);
        return function () {
          var index = listeners.indexOf(fn);
          if (index >= 0) listeners.splice(index, 1);
        };
      }
    };
  }

  function boot() {
    populateQuestions();
    patchLegacyLogout();
    bindEvents();
    exposeApi();

    /* 游客模式：全局拦截函数与登录弹窗入口 */
    window.requireAuth = requireAuth;
    window.openAuthModal = openAuthModal;
    window.closeAuthModal = closeAuthModal;
    window.handleAuthStatusClick = handleAuthStatusClick;
    window.requestLogout = requestLogout;
    window.closeLogoutConfirm = closeLogoutConfirm;
    window.confirmLogout = confirmLogout;

    var saved = safeGet(CURRENT_KEY);
    var savedUser = saved ? findUser(saved) : null;

    if (savedUser) {
      applyLoggedIn(savedUser.username, { silent: true });
    } else {
      if (saved) safeRemove(CURRENT_KEY);
      updateUserbar('');
      hideOverlay();
      setGateHint('');
      /* 不再强制登录：直接以游客身份浏览大厅与社区 */
      showGuestCommunity();
    }
  }

  boot();
})();
