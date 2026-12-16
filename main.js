/* ============================================================
   DuoBang 多帮 · 主逻辑：翻译 / 路由 / 业务核心 / UGC / 启动初始化
   源: index.html 第 11344-14748 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
/* ================= 公网安全 / 容错加固（全局工具） ================= */
(function () {
  'use strict';
  if (window.__duobangHardened) return;
  window.__duobangHardened = true;

  var lastBannerAt = 0;
  function makeBanner(kind, text) {
    try {
      var id = kind === 'network' ? 'duobang-net-banner' : 'duobang-storage-banner';
      var el = document.getElementById(id);
      if (!el) {
        el = document.createElement('div');
        el.id = id;
        el.setAttribute('role', 'alert');
        el.style.cssText = [
          'position:fixed', 'top:14px', 'left:50%', 'transform:translateX(-50%)',
          'z-index:200000', 'max-width:min(680px,calc(100vw - 32px))',
          'padding:12px 16px', 'border-radius:12px', 'font-size:13px', 'line-height:1.6',
          'color:#fff', 'box-shadow:0 12px 34px rgba(0,0,0,.42)',
          'border:1px solid rgba(255,255,255,.18)', 'display:flex', 'align-items:center', 'gap:12px'
        ].join(';');
        el.style.background = kind === 'network'
          ? 'linear-gradient(135deg,rgba(185,28,28,.97),rgba(127,29,29,.97))'
          : 'linear-gradient(135deg,rgba(146,64,14,.97),rgba(120,53,15,.97))';
        var msg = document.createElement('span');
        msg.className = 'duobang-banner-text';
        msg.style.cssText = 'flex:1;min-width:0;';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = '知道了';
        btn.style.cssText = [
          'flex:none', 'padding:6px 12px', 'border-radius:8px', 'cursor:pointer',
          'border:1px solid rgba(255,255,255,.35)', 'background:rgba(255,255,255,.14)',
          'color:#fff', 'font-size:12px', 'font-weight:700'
        ].join(';');
        btn.onclick = function () { el.remove(); };
        el.appendChild(msg);
        el.appendChild(btn);
        (document.body || document.documentElement).appendChild(el);
      }
      var textEl = el.querySelector('.duobang-banner-text');
      if (textEl && text) textEl.textContent = text;
    } catch (e) { /* 横幅失败不影响主流程 */ }
  }
  window.duobangShowBanner = makeBanner;

  /* ---- 存储安全：配额溢出 / 隐私模式 ---- */
  window.safeSetItem = function (key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (err) {
      try {
        var isQuota = err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22 || err.code === 1014);
        var now = Date.now();
        if (now - lastBannerAt > 4000) {
          lastBannerAt = now;
          makeBanner('storage', isQuota
            ? '⚠️ 本地存储空间已满，请去「数据管理」导出备份后清理旧数据'
            : '⚠️ 浏览器本地存储不可用（可能处于无痕/隐私模式），本次修改可能无法保存');
        }
      } catch (e2) { /* 提示失败可忽略 */ }
      return false;
    }
  };

  window.safeGetItem = function (key, fallback) {
    try {
      var v = window.localStorage.getItem(key);
      return v == null ? (fallback === undefined ? null : fallback) : v;
    } catch (e) {
      return fallback === undefined ? null : fallback;
    }
  };

  window.safeJsonParse = function (raw, fallback) {
    if (raw == null || raw === '') return fallback;
    try {
      var v = JSON.parse(raw);
      return (v == null) ? fallback : v;
    } catch (e) { return fallback; }
  };

  window.safeReadJson = function (key, fallback) {
    return window.safeJsonParse(window.safeGetItem(key, ''), fallback);
  };

  window.safeReadArray = function (key) {
    var v = window.safeReadJson(key, []);
    return Array.isArray(v) ? v : [];
  };

  /* ---- 资源加载容错：CDN / 3D / 编辑器 ---- */
  var netWarned = false;
  function warnNetwork(detail) {
    if (netWarned) return;
    netWarned = true;
    makeBanner('network', '⚠️ 网络异常，部分 3D 或代码功能无法加载，请检查网络' + (detail ? '（' + detail + '）' : ''));
  }
  window.duobangWarnNetwork = warnNetwork;

  window.addEventListener('error', function (event) {
    try {
      var t = event && event.target;
      if (t && t !== window && (t.tagName === 'SCRIPT' || t.tagName === 'LINK')) {
        var url = String(t.src || t.href || '');
        if (/three(\.min)?\.js|GLTFLoader|codemirror|cdnjs|jsdelivr|cdn\./i.test(url)) {
          warnNetwork(t.tagName === 'SCRIPT' ? '脚本未加载' : '样式未加载');
        }
      }
    } catch (e) { /* 监听器失败不影响页面 */ }
  }, true);

  window.addEventListener('unhandledrejection', function () {
    try { console.warn('[DuoBang] 捕获到未处理的异步异常（已拦截，页面继续运行）'); } catch (e) { /* 忽略 */ }
  });

  window.addEventListener('load', function () {
    setTimeout(function () {
      try {
        if (!window.THREE) warnNetwork('Three.js 未加载');
        else if (!window.CodeMirror) warnNetwork('代码编辑器组件未加载');
      } catch (e) { /* 忽略 */ }
    }, 2500);
  });

  /* ---- 页面隐藏 / 卸载：暂停所有 rAF 循环，防后台耗电 ---- */
  function haltLoops() {
    try { if (window.DuoBangPerf && window.DuoBangPerf.haltAll) window.DuoBangPerf.haltAll(); } catch (e) { /* 忽略 */ }
  }
  function resumeLoops() {
    try { if (window.DuoBangPerf && window.DuoBangPerf.resumeAll) window.DuoBangPerf.resumeAll(); } catch (e) { /* 忽略 */ }
  }
  window.addEventListener('pagehide', haltLoops);
  window.addEventListener('beforeunload', haltLoops);
  window.addEventListener('pageshow', function (event) { if (event && event.persisted) resumeLoops(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) haltLoops();
    else resumeLoops();
  });
})();

/* ========== 1. 翻译数据 ========== */
const translations = {
  ms: {
    tagline: "Temui. Cari. Selesaikan.", brand: "DuoBang", slogan: "Servis kereta, kongsi pengalaman, alat pembelajaran", 
    tabBooking: "Tempahan", tabCommunity: "Komuniti", tabStudy: "Pembelajaran", tabNews: "Alat Kereta", tabGame: "Main Game", tabTech: "Meja Teknisi", tabMap: "Bengkel Berdekatan",
    carHint: "👆 Ketik titik merah tayar", bookingTitle: "🔍 Terangkan masalah", bookingDesc: "Pilih gejala untuk jana laporan.", cartTitle: "📋 Senarai Diagnostik Anda", carPlate: "Nombor Plat", phone: "Nombor Telefon", generateReportBtn: "📄 Jana Laporan",
    cancelBtn: "Batal", closeBtn: "Tutup", downloadBtn: "⬇️ Muat Turun", reportPreview: "Pratonton Laporan",
    downloadDesktopBtn: "Muat Turun Desktop",
    tireFL: "Depan Kiri", tireFR: "Depan Kanan", tireRL: "Belakang Kiri", tireRR: "Belakang Kanan",
    symShaking: "Bergetar / Goyang", symVibration: "Getaran", symUneven: "Haus Tidak Sekata", symLeak: "Bocor", symPuncture: "Tercucuk Paku",
    repTitle: "Laporan Diagnostik", repPlate: "Plat", repPhone: "Telefon", repDate: "Tarikh", repIssues: "Isu Dilaporkan", repLoc: "Lokasi", repSym: "Gejala",
    communityTitle: "👋 Sertai Komuniti", communityDesc: "Kongsi pengalaman.", usernamePh: "Nama pengguna", passwordPh: "Kata laluan", loginBtn: "Log Masuk", registerBtn: "Daftar", welcomeBack: "Selamat kembali, ", logoutBtn: "Log Keluar", postPh: "Kongsi pengalaman...", publishBtn: "Hantar",
    studyTitle: "📚 Ulang Kaji SPM", car3DTitle: "🚗 Struktur Kereta 3D (Interaktif)", car3DDesc: "Tarik untuk putar, tatal untuk zum.", daysLeftPrefix: "Tinggal", daysLeftSuffix: "hari", skmTitle: "🛠️ Peperiksaan SKM Automotif", skmDesc: "Sijil Kemahiran Malaysia (Tahap 2/3)", skmL1: "Tahap 2: Enjin & Casis", skmL2: "Tahap 3: Diagnostik & Overhaul", skmCountdownPrefix: "Baki hari SKM:", dailyTitle: "🎯 Soalan Harian", loading: "Memuatkan...", changeBtn: "🔄 Tukar", practiceTitle: "📝 Latihan", practiceDesc: "Soalan rawak.", startPractice: "Mula",
    recallTitle: "📰 Semak Rekall", recallDesc: "Semak rekod rekall.", recallSource: "Sumber: NHTSA", brandEnLabel: "Jenama", modelEnLabel: "Model", yearLabel: "Tahun", queryRecall: "Semak", locationTitle: "📍 Lokasi", locationDesc: "Kesan dari IP.", detectLocation: "Kesan", weatherTitle: "🌤️ Cuaca", weatherDesc: "Cuaca + tip memandu.", checkWeather: "Lihat", rateTitle: "💱 Kadar", rateDesc: "Kadar mata wang.", checkRate: "Lihat",
    gameTitle: "🚚 Cabaran", gameDesc: "Hantar alat ganti. ↑ gas　↓ brek　← → stereng", startPoint: "Mula", progressLabel: "Kemajuan", destinationLabel: "Destinasi", gearHint: "Gear tinggi, laju tinggi", startTask: "🚚 Mula", stopTask: "⏸ Berhenti", quizTitle: "⚠️ Tersasar", quizDesc: "Jawab untuk teruskan.", winTitle: "🎉 Selesai", playAgain: "Main Lagi", footer: "DuoBang", winText: "Dihantar!", winScore: "Skor", winLives: "Nyawa",
    tabMapLabel: "Bengkel Berdekatan", mapTitle: "📍 Bengkel Rakan Berdekatan", mapDesc: "Menunjukkan mekanik rakan terdekat berdasarkan lokasi anda.", towTitle: "🚨 Tunda Kecemasan", towDesc: "Perkhidmatan tunda 24 jam. Ketik untuk hubungi.", towBtn: "📞 Panggil Tunda Sekarang",
    pdfLibTitle: "📖 Pustaka PDF", pdfLibDesc: "Letak fail PDF dalam folder pdfs/ atau edit array PDF_BOOKS untuk baca dalam talian.", pdfSearchPh: "🔍 Cari tajuk atau penerangan...", pdfAll: "Semua", pdfRead: "Baca", pdfPrev: "◀ Sebelum", pdfNext: "Seterusnya ▶",
    obdLiveTitle: "📡 Data Langsung OBD-II (Bluetooth)", obdLiveDesc: "Memerlukan penyesuai OBD Bluetooth ELM327 + pelayar Chrome/Edge.", obdConnectBtn: "🔗 Sambung OBD", obdNotConnected: "Tidak disambungkan",
    techSyncStatus: "Storan: Setempat (localStorage). Segerak awan akan datang.", techSearchPh: "Cari plat (cth. W 1234 A)", techServicePh: "cth. Tukar minyak hitam...", techTitle: "🔧 Rekod Kenderaan (DMS)", techSearchBtn: "Cari", techNewRecord: "📝 Tambah Rekod Servis", techPlate: "Nombor Plat", techMileage: "Milej Semasa (KM)", techServiceItem: "Item Servis", techSaveBtn: "Simpan Rekod", techNoRecord: "Tiada rekod dijumpai",
    obdTitle: "🔍 Carian Kod Kerosakan OBD-II", obdDesc: "Masukkan kod (cth. P0420).", obdSearchBtn: "Cari", modelOvium: "Model Lalai (@ovium/models)", modelKhronos: "GLB Sumber Terbuka: Khronos ToyCar",
    siteInfoTitle: "📖 Maklumat Laman", siteInfoLaunch: "🚀 Tarikh Lancar", siteInfoRunning: "📅 Beroperasi", siteInfoToday: "⏱️ Hari Ini", siteInfoTotal: "📊 Jumlah",
    trackTitle: "🏟️ PB Larian Saya", tabHome: "Utama", tabDashboard: "Papan Pemuka", tabLibrary: "Program Saya", tabDiscover: "Teroka",
    langSubtitle: "Pilih bahasa anda", layoutModeLabel: "Mod Susun Atur", layoutModeDefault: "Lalai", layoutModeCustom: "Tersuai", layoutModeNote: "Lalai: kad empat dimensi terbina dalam. Tersuai: utamakan susun atur peribadi yang disimpan dalam Mod Pencipta.", dataManagerBtn: "⚙️ Pengurus Data",
    homeEyebrow: "DUOBANG · CREATOR HALL", homeTitle: "Dewan Pencipta DuoBang", homeSubtitle: "Minat · Hobi · Kerja & Belajar · Matlamat Peribadi", shareBtn: "🚀 Kongsi Ruang Saya", creatorBtn: "🧩 Mod Pencipta · Kod Segerak", homeBadge: "4 Dimensi · 8 Pintu · Data Setempat",
    interestTitle: "Minat", interestDesc: "Komuniti · Peta", communityLink: "Komuniti", mapLink: "Peta", hobbyTitle: "Hobi", hobbyDesc: "Lumba · Olahraga", gameLink: "Permainan Lumba", trackLink: "PB Larian", workTitle: "Kerja & Belajar", workDesc: "Rekod · Litar", recordsLink: "Rekod", circuitLink: "Makmal Litar", goalTitle: "Matlamat Peribadi", goalDesc: "Masa · Kanvas", timeLink: "Log Masa", notesLink: "Kanvas",
    homeFooter: "Ketik mana-mana pintu untuk masuk · Kongsi pautan supaya rakan nampak data setempat anda", myAppsTitle: "🧩 Aplikasi Saya", myAppsEmpty: "Belum ada aplikasi tersuai — buka Mod Pencipta untuk buat satu, simpan dan ia akan muncul di sini. Ketik ikon untuk jalankan skrin penuh.", ugcBack: "← Kembali ke Desktop", forkBannerText: "✨ Anda sedang pratonton konfigurasi kongsi orang lain!", forkSave: "💾 Simpan ke Perpustakaan Saya",
    ideTemplateLabel: "💡 Muat Templat", ideTemplatePh: "Pilih templat…", ideNamePh: "Nama aplikasi, cth: Jam randik saya", ideImport: "📂 Import Fail", ideInsertImage: "🖼️ Sisip Gambar", ideInsertAudio: "🎵 Sisip Audio", ideSaveApp: "💾 Simpan Aplikasi", ideClear: "↺ Kosongkan", idePreview: "Pratonton Langsung", ideRefresh: "↻ Muat Semula", ideEditorPh: "Tulis HTML / JS di sini …"
  },
  en: {
    tagline: "Discover. Find. Solve.", brand: "DuoBang", slogan: "Car service, experience sharing, learning tools",
    tabBooking: "Booking", tabCommunity: "Community", tabStudy: "Learning", tabNews: "Car Tools", tabGame: "Play Game", tabTech: "Tech Dashboard", tabMap: "Nearby Workshops",
    carHint: "👆 Tap the red dots", bookingTitle: "🔍 Describe the problem", bookingDesc: "Select symptoms to generate a report.", cartTitle: "📋 Your Diagnosis List", carPlate: "Car Plate", phone: "Phone Number", generateReportBtn: "📄 Generate PDF Report",
    cancelBtn: "Cancel", closeBtn: "Close", downloadBtn: "⬇️ Download", reportPreview: "Report Preview",
    downloadDesktopBtn: "Download Desktop",
    tireFL: "Front Left", tireFR: "Front Right", tireRL: "Rear Left", tireRR: "Rear Right",
    symShaking: "Shaking", symVibration: "Vibration", symUneven: "Uneven Wear", symLeak: "Leaking", symPuncture: "Puncture",
    repTitle: "Diagnostic Report", repPlate: "Plate", repPhone: "Phone", repDate: "Date", repIssues: "Reported Issues", repLoc: "Location", repSym: "Symptom",
    communityTitle: "👋 Join Community", communityDesc: "Share experiences.", usernamePh: "Username", passwordPh: "Password", loginBtn: "Login", registerBtn: "Register", welcomeBack: "Welcome back, ", logoutBtn: "Logout", postPh: "Share...", publishBtn: "Publish",
    studyTitle: "📚 SPM Revision", car3DTitle: "🚗 3D Car Structure", car3DDesc: "Drag to rotate, scroll to zoom.", daysLeftPrefix: "Days left:", daysLeftSuffix: "days", skmTitle: "🛠️ SKM Automotive Exam", skmDesc: "Malaysian Skills Certificate (Level 2/3)", skmL1: "Level 2: Engine & Chassis", skmL2: "Level 3: Diagnostic & Overhaul", skmCountdownPrefix: "Days left for SKM:", dailyTitle: "🎯 Daily Question", loading: "Loading...", changeBtn: "🔄 Change", practiceTitle: "📝 Practice", practiceDesc: "Random questions.", startPractice: "Start",
    recallTitle: "📰 Vehicle Recall", recallDesc: "Check recall records.", recallSource: "Source: NHTSA", brandEnLabel: "Brand", modelEnLabel: "Model", yearLabel: "Year", queryRecall: "Query", locationTitle: "📍 My Location", locationDesc: "Detect from your IP.", detectLocation: "Detect", weatherTitle: "🌤️ Weather", weatherDesc: "Weather + driving tips.", checkWeather: "Check", rateTitle: "💱 Exchange Rates", rateDesc: "Latest currency rates.", checkRate: "Check",
    gameTitle: "🚚 Delivery Challenge", gameDesc: "Deliver parts safely. ↑ gas　↓ brake　← → steer", startPoint: "Start", progressLabel: "Progress", destinationLabel: "Destination", gearHint: "Higher gear, higher speed", startTask: "🚚 Start", stopTask: "⏸ Stop", quizTitle: "⚠️ Off Track", quizDesc: "Answer to continue.", winTitle: "🎉 Done", playAgain: "Play Again", footer: "DuoBang", winText: "Delivered!", winScore: "Score", winLives: "Lives",
    tabMapLabel: "Nearby Workshops", mapTitle: "📍 Nearby Partner Workshops", mapDesc: "Showing nearest partner mechanics based on your location.", towTitle: "🚨 Emergency Towing", towDesc: "24-hour towing service. Tap to call.", towBtn: "📞 Call Towing Now",
    pdfLibTitle: "📖 PDF Library", pdfLibDesc: "Put PDF files in pdfs/ folder or edit PDF_BOOKS array to read online.", pdfSearchPh: "🔍 Search title or description...", pdfAll: "All", pdfRead: "Read", pdfPrev: "◀ Prev", pdfNext: "Next ▶",
    obdLiveTitle: "📡 OBD-II Live Data (Bluetooth)", obdLiveDesc: "Requires ELM327 Bluetooth OBD adapter + Chrome/Edge browser.", obdConnectBtn: "🔗 Connect OBD", obdNotConnected: "Not connected",
    techSyncStatus: "Storage: Local (localStorage). Cloud sync coming soon.", techSearchPh: "Search plate (e.g. W 1234 A)", techServicePh: "e.g. Oil change, brake pads...", techTitle: "🔧 Vehicle Records (DMS)", techSearchBtn: "Search", techNewRecord: "📝 Add Service Record", techPlate: "Plate Number", techMileage: "Current Mileage (KM)", techServiceItem: "Service Items", techSaveBtn: "Save Record", techNoRecord: "No record found",
    obdTitle: "🔍 OBD-II Fault Code Lookup", obdDesc: "Enter a code (e.g. P0420).", obdSearchBtn: "Search", modelOvium: "Default Model (@ovium/models)", modelKhronos: "Open Source GLB: Khronos ToyCar",
    siteInfoTitle: "📖 Site Info", siteInfoLaunch: "🚀 Launched", siteInfoRunning: "📅 Running", siteInfoToday: "⏱️ Today", siteInfoTotal: "📊 Total",
    trackTitle: "🏟️ My Track PB", tabHome: "Home", tabDashboard: "Dashboard", tabLibrary: "My Apps", tabDiscover: "Discover",
    langSubtitle: "Choose your language", layoutModeLabel: "Layout Mode", layoutModeDefault: "Default", layoutModeCustom: "Custom", layoutModeNote: "Default: built-in four-dimension cards. Custom: prefer your personalized layout saved in Creator Mode.", dataManagerBtn: "⚙️ Data Manager",
    homeEyebrow: "DUOBANG · CREATOR HALL", homeTitle: "DuoBang Creator Hall", homeSubtitle: "Interest · Hobby · Work & Study · Personal Goals", shareBtn: "🚀 Share My Space", creatorBtn: "🧩 Creator Mode · Sync Code", homeBadge: "4 Dimensions · 8 Entries · Local Data",
    interestTitle: "Interest", interestDesc: "Community · Map", communityLink: "Community", mapLink: "Map", hobbyTitle: "Hobby", hobbyDesc: "Racing · Athletics", gameLink: "Racing Game", trackLink: "Track PB", workTitle: "Work & Study", workDesc: "Records · Circuit", recordsLink: "Records", circuitLink: "Circuit Lab", goalTitle: "Personal Goals", goalDesc: "Time · Canvas", timeLink: "Time Log", notesLink: "Canvas",
    homeFooter: "Tap any entry to open · Share the link so friends can see your same local data", myAppsTitle: "🧩 My Apps", myAppsEmpty: "No custom apps yet — open Creator Mode to make one, save it and it will appear here. Tap the icon to run fullscreen.", ugcBack: "← Back to Desktop", forkBannerText: "✨ You're previewing someone's shared config!", forkSave: "💾 Save to My Library",
    ideTemplateLabel: "💡 Load Template", ideTemplatePh: "Choose template…", ideNamePh: "App name, e.g. My Stopwatch", ideImport: "📂 Import File", ideInsertImage: "🖼️ Insert Image", ideInsertAudio: "🎵 Insert Audio", ideSaveApp: "💾 Save App", ideClear: "↺ Clear", idePreview: "Live Preview", ideRefresh: "↻ Refresh", ideEditorPh: "Write HTML / JS here …"
  },
  zh: {
    tagline: "发现，寻找，解决问题", brand: "多帮 DuoBang", slogan: "汽车服务、经验分享、学习工具",
    tabBooking: "维修预约", tabCommunity: "社区", tabStudy: "学习中心", tabNews: "汽车工具", tabGame: "游戏", tabTech: "技师工作台", tabMap: "附近修车厂",
    carHint: "👆 点击红色圆点", bookingTitle: "🔍 描述你的问题", bookingDesc: "选择症状，生成检测报告。", cartTitle: "📋 您的诊断清单", carPlate: "车牌号码", phone: "手机号码", generateReportBtn: "📄 生成报告",
    cancelBtn: "取消", closeBtn: "关闭", downloadBtn: "⬇️ 下载图片", reportPreview: "报告预览",
    downloadDesktopBtn: "下载桌面版",
    tireFL: "左前轮", tireFR: "右前轮", tireRL: "左后轮", tireRR: "右后轮",
    symShaking: "抖动 / 摆动", symVibration: "振动", symUneven: "磨损不均匀", symLeak: "漏气", symPuncture: "扎钉",
    repTitle: "检测报告", repPlate: "车牌", repPhone: "手机", repDate: "日期", repIssues: "问题明细", repLoc: "位置", repSym: "症状",
    communityTitle: "👋 加入社区", communityDesc: "分享经验，互帮互助。", usernamePh: "用户名", passwordPh: "密码", loginBtn: "登录", registerBtn: "注册", welcomeBack: "欢迎回来，", logoutBtn: "退出登录", postPh: "分享你的经验...", publishBtn: "发布",
    studyTitle: "📚 SPM 备考", car3DTitle: "🚗 3D 汽车结构（可交互）", car3DDesc: "拖动旋转，滚轮缩放。", daysLeftPrefix: "剩余", daysLeftSuffix: "天", skmTitle: "🛠️ SKM 汽车技师考试", skmDesc: "马来西亚技能证书（2/3 级）", skmL1: "二级：发动机与底盘", skmL2: "三级：诊断与大修", skmCountdownPrefix: "距 SKM 考试还有：", dailyTitle: "🎯 每日一题", loading: "加载中...", changeBtn: "🔄 换一题", practiceTitle: "📝 练习题", practiceDesc: "随机题目，检测基础知识。", startPractice: "开始练习",
    recallTitle: "📰 车辆召回查询", recallDesc: "查询车辆召回记录。", recallSource: "数据来源：NHTSA", brandEnLabel: "品牌（英文）", modelEnLabel: "车型（英文）", yearLabel: "年份", queryRecall: "查询", locationTitle: "📍 我的位置", locationDesc: "通过 IP 定位。", detectLocation: "定位", weatherTitle: "🌤️ 天气查询", weatherDesc: "天气与驾驶建议。", checkWeather: "查询", rateTitle: "💱 汇率查询", rateDesc: "最新货币汇率。", checkRate: "查询",
    gameTitle: "🚚 3D 送货挑战", gameDesc: "安全送达零件。↑ 油门　↓ 刹车　← → 转向", startPoint: "起点", progressLabel: "进度", destinationLabel: "终点", gearHint: "档位越高速度越快", startTask: "🚚 开始", stopTask: "⏸ 停止", quizTitle: "⚠️ 偏离路线", quizDesc: "答对才能继续。", winTitle: "🎉 完成", playAgain: "再来一次", footer: "DuoBang", winText: "已送达！", winScore: "得分", winLives: "剩余生命",
    tabMapLabel: "附近修车厂", mapTitle: "📍 附近合作修车厂", mapDesc: "根据你的位置显示最近的合作技师。", towTitle: "🚨 紧急拖车服务", towDesc: "24 小时拖车救援，一键拨号。", towBtn: "📞 立即呼叫拖车",
    pdfLibTitle: "📖 维修资料库（PDF）", pdfLibDesc: "把 PDF 放到 pdfs/ 文件夹，或修改 PDF_BOOKS 数组即可在线阅读。", pdfSearchPh: "🔍 搜索资料标题...", pdfAll: "全部", pdfRead: "阅读", pdfPrev: "◀ 上一页", pdfNext: "下一页 ▶",
    obdLiveTitle: "📡 OBD-II 实时数据（蓝牙）", obdLiveDesc: "需要 ELM327 蓝牙 OBD 适配器 + Chrome/Edge 浏览器。", obdConnectBtn: "🔗 连接 OBD 适配器", obdNotConnected: "未连接",
    techSyncStatus: "存储：本地（localStorage）。配置云端后自动多端同步。", techSearchPh: "输入车牌号查找 (例如: W 1234 A)", techServicePh: "例如: 更换机油、刹车片...", techTitle: "🔧 技师车辆档案 (DMS)", techSearchBtn: "查找", techNewRecord: "📝 新增维修记录", techPlate: "车牌号码", techMileage: "当前里程数 (KM)", techServiceItem: "本次服务项目", techSaveBtn: "保存维修记录", techNoRecord: "未找到记录",
    obdTitle: "🔍 OBD-II 故障码查询", obdDesc: "输入故障码（如 P0420）查询含义。", obdSearchBtn: "查询", modelOvium: "默认模型（@ovium/models）", modelKhronos: "开源 GLB：Khronos ToyCar",
    siteInfoTitle: "📖 网站资料", siteInfoLaunch: "🚀 上线日期", siteInfoRunning: "📅 已运行", siteInfoToday: "⏱️ 今日在线", siteInfoTotal: "📊 累计在线",
    trackTitle: "🏟️ 我的田径 PB", tabHome: "首页", tabDashboard: "我的仪表盘", tabLibrary: "我的程序", tabDiscover: "应用广场",
    langSubtitle: "选择语言", layoutModeLabel: "布局模式", layoutModeDefault: "默认", layoutModeCustom: "自定义", layoutModeNote: "默认：内置四维度卡片。自定义：优先渲染你在创造模式里保存的个性化布局。", dataManagerBtn: "⚙️ 数据管理",
    homeEyebrow: "DUOBANG · CREATOR HALL", homeTitle: "DuoBang 创造者大厅", homeSubtitle: "兴趣 · 爱好 · 工作与学习 · 个人目标", shareBtn: "🚀 分享我的硬核空间", creatorBtn: "🧩 创造模式 · 生成同步码", homeBadge: "4 个维度 · 8 个入口 · 本地数据",
    interestTitle: "兴趣", interestDesc: "社区 · 地图", communityLink: "社区交流", mapLink: "地图探索", hobbyTitle: "爱好", hobbyDesc: "赛车 · 田径", gameLink: "赛车游戏", trackLink: "田径 PB", workTitle: "工作与学习", workDesc: "档案 · 电路", recordsLink: "维修档案", circuitLink: "电路实验室", goalTitle: "个人目标", goalDesc: "时间 · 画板", timeLink: "时间记录", notesLink: "个人画板",
    homeFooter: "点击任意入口即可进入对应功能 · 分享链接可让朋友看到你的同款本地数据", myAppsTitle: "🧩 我的应用", myAppsEmpty: "还没有自定义应用 —— 点「创造模式」写一个，保存后会出现在这里，点图标即可全屏运行。", ugcBack: "← 返回桌面", forkBannerText: "✨ 你正在预览他人分享的配置！", forkSave: "💾 保存到我的作品库",
    ideTemplateLabel: "💡 载入模板", ideTemplatePh: "选择模板…", ideNamePh: "应用名称，例如：我的秒表", ideImport: "📂 导入文件", ideInsertImage: "🖼️ 插入图片", ideInsertAudio: "🎵 插入音频", ideSaveApp: "💾 保存应用", ideClear: "↺ 清空", idePreview: "实时预览", ideRefresh: "↻ 刷新", ideEditorPh: "在这里写 HTML / JS …"
  },
  ta: {
    tagline: "கண்டுபிடி. தேடு. தீர்.", brand: "DuoBang", slogan: "கார் சேவை, அனுபவப் பகிர்வு, கற்றல் கருவிகள்",
    tabBooking: "முன்பதிவு", tabCommunity: "சமூகம்", tabStudy: "கற்றல்", tabNews: "கார் கருவிகள்", tabGame: "விளையாடு", tabTech: "தொழில்நுட்ப பலகை", tabMap: "அருகிலுள்ள பட்டறைகள்",
    carHint: "👆 சிவப்பு புள்ளிகளைத் தொடவும்", bookingTitle: "🔍 பிரச்சனையை விவரிக்கவும்", bookingDesc: "அறிக்கை உருவாக்க அறிகுறிகளைத் தேர்ந்தெடுக்கவும்.", cartTitle: "📋 உங்கள் கண்டறியும் பட்டியல்", carPlate: "கார் தட்டு", phone: "தொலைபேசி எண்", generateReportBtn: "📄 PDF அறிக்கை உருவாக்கு",
    cancelBtn: "ரத்து", closeBtn: "மூடு", downloadBtn: "⬇️ பதிவிறக்கு", reportPreview: "அறிக்கை முன்னோட்டம்",
    downloadDesktopBtn: "டெஸ்க்டாப் பதிவிறக்கு",
    tireFL: "முன் இடது", tireFR: "முன் வலது", tireRL: "பின் இடது", tireRR: "பின் வலது",
    symShaking: "அதிர்வு / ஆட்டம்", symVibration: "அதிர்வு", symUneven: "சீரற்ற தேய்மானம்", symLeak: "கசிவு", symPuncture: "துளை",
    repTitle: "கண்டறியும் அறிக்கை", repPlate: "தட்டு", repPhone: "தொலைபேசி", repDate: "தேதி", repIssues: "அறிக்கையிடப்பட்ட சிக்கல்கள்", repLoc: "இடம்", repSym: "அறிகுறி",
    communityTitle: "👋 சமூகத்தில் சேர்", communityDesc: "அனுபவங்களைப் பகிரவும்.", usernamePh: "பயனர்பெயர்", passwordPh: "கடவுச்சொல்", loginBtn: "உள்நுழை", registerBtn: "பதிவு செய்", welcomeBack: "மீண்டும் வரவேற்கிறோம், ", logoutBtn: "வெளியேறு", postPh: "பகிரவும்...", publishBtn: "வெளியிடு",
    studyTitle: "📚 SPM மீள்பார்வை", car3DTitle: "🚗 3D கார் அமைப்பு", car3DDesc: "சுழற்ற இழுக்கவும், பெரிதாக்க ஸ்க்ரோல் செய்யவும்.", daysLeftPrefix: "மீதமுள்ள நாட்கள்:", daysLeftSuffix: "நாட்கள்", skmTitle: "🛠️ SKM வாகனத் தேர்வு", skmDesc: "மலேசிய திறன் சான்றிதழ் (நிலை 2/3)", skmL1: "நிலை 2: எஞ்சின் & சேஸ்", skmL2: "நிலை 3: கண்டறிதல் & முழு பராமரிப்பு", skmCountdownPrefix: "SKM-க்கு மீதமுள்ள நாட்கள்:", dailyTitle: "🎯 தினசரி கேள்வி", loading: "ஏற்றுகிறது...", changeBtn: "🔄 மாற்று", practiceTitle: "📝 பயிற்சி", practiceDesc: "அடிப்படைகளைச் சோதிக்க சீரற்ற கேள்விகள்.", startPractice: "தொடங்கு",
    recallTitle: "📰 வாகன மீள் அழைப்பு", recallDesc: "மீள் அழைப்பு பதிவுகளைச் சரிபார்க்கவும்.", recallSource: "ஆதாரம்: NHTSA", brandEnLabel: "பிராண்ட்", modelEnLabel: "மாடல்", yearLabel: "ஆண்டு", queryRecall: "வினவு", locationTitle: "📍 என் இருப்பிடம்", locationDesc: "உங்கள் IP-லிருந்து கண்டறியவும்.", detectLocation: "கண்டறி", weatherTitle: "🌤️ வானிலை", weatherDesc: "வானிலை + வாகன ஓட்ட குறிப்புகள்.", checkWeather: "சரிபார்", rateTitle: "💱 பரிவர்த்தனை விகிதம்", rateDesc: "சமீபத்திய நாணய விகிதங்கள்.", checkRate: "சரிபார்",
    gameTitle: "🚚 விநியோக சவால்", gameDesc: "பாகங்களை பாதுகாப்பாக வழங்கவும். ↑ வாயு　↓ பிரேக்　← → திசை", startPoint: "தொடக்கம்", progressLabel: "முன்னேற்றம்", destinationLabel: "இலக்கு", gearHint: "அதிக கியர், அதிக வேகம்", startTask: "🚚 தொடங்கு", stopTask: "⏸ நிறுத்து", quizTitle: "⚠️ பாதையை விட்டு", quizDesc: "தொடர பதிலளிக்கவும்.", winTitle: "🎉 முடிந்தது", playAgain: "மீண்டும் விளையாடு", footer: "DuoBang", winText: "வழங்கப்பட்டது!", winScore: "மதிப்பெண்", winLives: "உயிர்கள்",
    tabMapLabel: "அருகிலுள்ள பட்டறைகள்", mapTitle: "📍 அருகிலுள்ள கூட்டாளர் பட்டறைகள்", mapDesc: "உங்கள் இருப்பிடத்தின் அடிப்படையில் அருகிலுள்ள கூட்டாளர் மெக்கானிக்குகளைக் காட்டுகிறது.", towTitle: "🚨 அவசர இழுவை", towDesc: "24 மணிநேர இழுவை சேவை. அழைக்க தொடவும்.", towBtn: "📞 இப்போது இழுவையை அழைக்கவும்",
    pdfLibTitle: "📖 PDF நூலகம்", pdfLibDesc: "PDF கோப்புகளை pdfs/ கோப்புறையில் வைக்கவும் அல்லது PDF_BOOKS வரிசையைத் திருத்தவும்.", pdfSearchPh: "🔍 தலைப்பு அல்லது விளக்கத்தைத் தேடு...", pdfAll: "அனைத்தும்", pdfRead: "படி", pdfPrev: "◀ முந்தைய", pdfNext: "அடுத்தது ▶",
    obdLiveTitle: "📡 OBD-II நேரடி தரவு (Bluetooth)", obdLiveDesc: "ELM327 Bluetooth OBD அடாப்டர் + Chrome/Edge உலாவி தேவை.", obdConnectBtn: "🔗 OBD இணை", obdNotConnected: "இணைக்கப்படவில்லை",
    techSyncStatus: "சேமிப்பு: உள்ளூர் (localStorage). கிளவுட் ஒத்திசைவு விரைவில்.", techSearchPh: "தட்டைத் தேடு (எ.கா. W 1234 A)", techServicePh: "எ.கா. எண்ணெய் மாற்றம், பிரேக் பேடுகள்...", techTitle: "🔧 வாகன பதிவுகள் (DMS)", techSearchBtn: "தேடு", techNewRecord: "📝 சேவை பதிவைச் சேர்", techPlate: "தட்டு எண்", techMileage: "தற்போதைய மைலேஜ் (KM)", techServiceItem: "சேவை உருப்படிகள்", techSaveBtn: "பதிவைச் சேமி", techNoRecord: "பதிவு எதுவும் கிடைக்கவில்லை",
    obdTitle: "🔍 OBD-II பிழை குறியீடு தேடல்", obdDesc: "குறியீட்டை உள்ளிடவும் (எ.கா. P0420).", obdSearchBtn: "தேடு", modelOvium: "இயல்புநிலை மாடல் (@ovium/models)", modelKhronos: "திறந்த மூல GLB: Khronos ToyCar",
    siteInfoTitle: "📖 தள தகவல்", siteInfoLaunch: "🚀 தொடங்கியது", siteInfoRunning: "📅 இயங்குகிறது", siteInfoToday: "⏱️ இன்று", siteInfoTotal: "📊 மொத்தம்",
    trackTitle: "🏟️ என் டிராக் PB", tabHome: "முகப்பு", tabDashboard: "டாஷ்போர்டு", tabLibrary: "என் நிரல்கள்", tabDiscover: "கண்டறி",
    langSubtitle: "உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்", layoutModeLabel: "தளவமைப்பு முறை", layoutModeDefault: "இயல்புநிலை", layoutModeCustom: "தனிப்பயன்", layoutModeNote: "இயல்புநிலை: உள்ளமைந்த நான்கு பரிமாண அட்டைகள். தனிப்பயன்: உருவாக்கும் முறையில் சேமித்த தளவமைப்பை முன்னுரிமைப்படுத்தும்.", dataManagerBtn: "⚙️ தரவு மேலாளர்",
    homeEyebrow: "DUOBANG · CREATOR HALL", homeTitle: "DuoBang உருவாக்கியோர் மண்டபம்", homeSubtitle: "ஆர்வம் · பொழுதுபோக்கு · வேலை & கற்றல் · தனிப்பட்ட இலக்குகள்", shareBtn: "🚀 என் இடத்தைப் பகிர்", creatorBtn: "🧩 உருவாக்கும் முறை · ஒத்திசைவு குறியீடு", homeBadge: "4 பரிமாணங்கள் · 8 நுழைவுகள் · உள்ளூர் தரவு",
    interestTitle: "ஆர்வம்", interestDesc: "சமூகம் · வரைபடம்", communityLink: "சமூகம்", mapLink: "வரைபடம்", hobbyTitle: "பொழுதுபோக்கு", hobbyDesc: "பந்தயம் · தடகளம்", gameLink: "பந்தய விளையாட்டு", trackLink: "டிராக் PB", workTitle: "வேலை & கற்றல்", workDesc: "பதிவுகள் · சுற்று", recordsLink: "பதிவுகள்", circuitLink: "சுற்று ஆய்வகம்", goalTitle: "தனிப்பட்ட இலக்குகள்", goalDesc: "நேரம் · கேன்வாஸ்", timeLink: "நேர பதிவு", notesLink: "கேன்வாஸ்",
    homeFooter: "எந்த நுழைவையும் தொட்டு திறக்கவும் · நண்பர்கள் உங்கள் உள்ளூர் தரவைப் பார்க்க இணைப்பைப் பகிரவும்", myAppsTitle: "🧩 என் பயன்பாடுகள்", myAppsEmpty: "தனிப்பயன் பயன்பாடுகள் இல்லை — உருவாக்கும் முறையைத் திறந்து ஒன்றை உருவாக்கி சேமித்தால் இங்கே தோன்றும். முழுத்திரையில் இயக்க ஐகானைத் தொடவும்.", ugcBack: "← டெஸ்க்டாப்புக்குத் திரும்பு", forkBannerText: "✨ நீங்கள் பிறர் பகிர்ந்த கட்டமைப்பை முன்னோட்டமிடுகிறீர்கள்!", forkSave: "💾 என் நூலகத்தில் சேமி",
    ideTemplateLabel: "💡 வார்ப்புருவை ஏற்று", ideTemplatePh: "வார்ப்புருவைத் தேர்வு…", ideNamePh: "பயன்பாட்டு பெயர், எ.கா. என் ஸ்டாப்வாட்ச்", ideImport: "📂 கோப்பை இறக்குமதி", ideInsertImage: "🖼️ படத்தைச் செருகு", ideInsertAudio: "🎵 ஆடியோவைச் செருகு", ideSaveApp: "💾 பயன்பாட்டைச் சேமி", ideClear: "↺ அழி", idePreview: "நேரடி முன்னோட்டம்", ideRefresh: "↻ புதுப்பி", ideEditorPh: "இங்கே HTML / JS எழுதவும் …"
  },
  th: {
    tagline: "ค้นพบ. ค้นหา. แก้ไข.", brand: "DuoBang", slogan: "บริการรถ, แชร์ประสบการณ์, เครื่องมือเรียนรู้",
    tabBooking: "จอง", tabCommunity: "ชุมชน", tabStudy: "การเรียนรู้", tabNews: "เครื่องมือรถ", tabGame: "เล่นเกม", tabTech: "แดชบอร์ดช่าง", tabMap: "อู่ใกล้เคียง",
    carHint: "👆 แตะจุดสีแดง", bookingTitle: "🔍 อธิบายปัญหา", bookingDesc: "เลือกอาการเพื่อสร้างรายงาน.", cartTitle: "📋 รายการวินิจฉัยของคุณ", carPlate: "ป้ายทะเบียน", phone: "เบอร์โทรศัพท์", generateReportBtn: "📄 สร้างรายงาน PDF",
    cancelBtn: "ยกเลิก", closeBtn: "ปิด", downloadBtn: "⬇️ ดาวน์โหลด", reportPreview: "ตัวอย่างรายงาน",
    downloadDesktopBtn: "ดาวน์โหลดเดสก์ท็อป",
    tireFL: "หน้าซ้าย", tireFR: "หน้าขวา", tireRL: "หลังซ้าย", tireRR: "หลังขวา",
    symShaking: "สั่น / ส่าย", symVibration: "สั่นสะเทือน", symUneven: "สึกไม่เท่ากัน", symLeak: "รั่ว", symPuncture: "ถูกตะปูตำ",
    repTitle: "รายงานวินิจฉัย", repPlate: "ทะเบียน", repPhone: "โทรศัพท์", repDate: "วันที่", repIssues: "ปัญหาที่รายงาน", repLoc: "ตำแหน่ง", repSym: "อาการ",
    communityTitle: "👋 เข้าร่วมชุมชน", communityDesc: "แชร์ประสบการณ์.", usernamePh: "ชื่อผู้ใช้", passwordPh: "รหัสผ่าน", loginBtn: "เข้าสู่ระบบ", registerBtn: "สมัครสมาชิก", welcomeBack: "ยินดีต้อนรับกลับ, ", logoutBtn: "ออกจากระบบ", postPh: "แชร์...", publishBtn: "เผยแพร่",
    studyTitle: "📚 ทบทวน SPM", car3DTitle: "🚗 โครงสร้างรถ 3D", car3DDesc: "ลากเพื่อหมุน, เลื่อนเพื่อซูม.", daysLeftPrefix: "เหลืออีก", daysLeftSuffix: "วัน", skmTitle: "🛠️ ข้อสอบ SKM ยานยนต์", skmDesc: "ใบรับรองทักษะมาเลเซีย (ระดับ 2/3)", skmL1: "ระดับ 2: เครื่องยนต์ & แชสซี", skmL2: "ระดับ 3: การวินิจฉัย & ยกเครื่อง", skmCountdownPrefix: "เหลืออีกกี่วันถึง SKM:", dailyTitle: "🎯 คำถามประจำวัน", loading: "กำลังโหลด...", changeBtn: "🔄 เปลี่ยน", practiceTitle: "📝 ฝึกฝน", practiceDesc: "คำถามสุ่มเพื่อทดสอบพื้นฐาน.", startPractice: "เริ่ม",
    recallTitle: "📰 เรียกคืนรถ", recallDesc: "ตรวจสอบบันทึกการเรียกคืน.", recallSource: "แหล่งที่มา: NHTSA", brandEnLabel: "ยี่ห้อ", modelEnLabel: "รุ่น", yearLabel: "ปี", queryRecall: "ค้นหา", locationTitle: "📍 ตำแหน่งของฉัน", locationDesc: "ตรวจหาจาก IP ของคุณ.", detectLocation: "ตรวจหา", weatherTitle: "🌤️ สภาพอากาศ", weatherDesc: "อากาศ + เคล็ดลับการขับขี่.", checkWeather: "ตรวจสอบ", rateTitle: "💱 อัตราแลกเปลี่ยน", rateDesc: "อัตราเงินตราล่าสุด.", checkRate: "ตรวจสอบ",
    gameTitle: "🚚 ความท้าทายส่งของ", gameDesc: "ส่งอะไหล่อย่างปลอดภัย. ↑ คันเร่ง　↓ เบรก　← → เลี้ยว", startPoint: "เริ่ม", progressLabel: "ความคืบหน้า", destinationLabel: "ปลายทาง", gearHint: "เกียร์สูง ความเร็วสูง", startTask: "🚚 เริ่ม", stopTask: "⏸ หยุด", quizTitle: "⚠️ ออกนอกเส้นทาง", quizDesc: "ตอบเพื่อไปต่อ.", winTitle: "🎉 เสร็จสิ้น", playAgain: "เล่นอีกครั้ง", footer: "DuoBang", winText: "จัดส่งแล้ว!", winScore: "คะแนน", winLives: "ชีวิต",
    tabMapLabel: "อู่ใกล้เคียง", mapTitle: "📍 อู่พันธมิตรใกล้เคียง", mapDesc: "แสดงช่างพันธมิตรที่ใกล้ที่สุดตามตำแหน่งของคุณ.", towTitle: "🚨 รถยกฉุกเฉิน", towDesc: "บริการรถยก 24 ชม. แตะเพื่อโทร.", towBtn: "📞 โทรเรียกรถยกตอนนี้",
    pdfLibTitle: "📖 คลัง PDF", pdfLibDesc: "วางไฟล์ PDF ในโฟลเดอร์ pdfs/ หรือแก้ไขอาร์เรย์ PDF_BOOKS.", pdfSearchPh: "🔍 ค้นหาชื่อหรือคำอธิบาย...", pdfAll: "ทั้งหมด", pdfRead: "อ่าน", pdfPrev: "◀ ก่อนหน้า", pdfNext: "ถัดไป ▶",
    obdLiveTitle: "📡 ข้อมูลสด OBD-II (Bluetooth)", obdLiveDesc: "ต้องใช้อะแดปเตอร์ OBD Bluetooth ELM327 + เบราว์เซอร์ Chrome/Edge.", obdConnectBtn: "🔗 เชื่อมต่อ OBD", obdNotConnected: "ยังไม่เชื่อมต่อ",
    techSyncStatus: "พื้นที่เก็บ: ในเครื่อง (localStorage). ซิงค์คลาวด์เร็วๆ นี้.", techSearchPh: "ค้นหาทะเบียน (เช่น W 1234 A)", techServicePh: "เช่น เปลี่ยนน้ำมันเครื่อง, ผ้าเบรก...", techTitle: "🔧 บันทึกรถ (DMS)", techSearchBtn: "ค้นหา", techNewRecord: "📝 เพิ่มบันทึกบริการ", techPlate: "เลขทะเบียน", techMileage: "ไมล์ปัจจุบัน (KM)", techServiceItem: "รายการบริการ", techSaveBtn: "บันทึก", techNoRecord: "ไม่พบบันทึก",
    obdTitle: "🔍 ค้นหารหัสข้อผิดพลาด OBD-II", obdDesc: "ป้อนรหัส (เช่น P0420).", obdSearchBtn: "ค้นหา", modelOvium: "โมเดลเริ่มต้น (@ovium/models)", modelKhronos: "GLB โอเพนซอร์ส: Khronos ToyCar",
    siteInfoTitle: "📖 ข้อมูลเว็บไซต์", siteInfoLaunch: "🚀 เปิดตัว", siteInfoRunning: "📅 ทำงาน", siteInfoToday: "⏱️ วันนี้", siteInfoTotal: "📊 รวม",
    trackTitle: "🏟️ PB ลู่วิ่งของฉัน", tabHome: "หน้าแรก", tabDashboard: "แดชบอร์ด", tabLibrary: "โปรแกรมของฉัน", tabDiscover: "ค้นพบ",
    langSubtitle: "เลือกภาษาของคุณ", layoutModeLabel: "โหมดเลย์เอาต์", layoutModeDefault: "ค่าเริ่มต้น", layoutModeCustom: "กำหนดเอง", layoutModeNote: "ค่าเริ่มต้น: การ์ดสี่มิติในตัว. กำหนดเอง: จัดลำดับความสำคัญเลย์เอาต์ส่วนตัวที่บันทึกในโหมดผู้สร้าง.", dataManagerBtn: "⚙️ จัดการข้อมูล",
    homeEyebrow: "DUOBANG · CREATOR HALL", homeTitle: "หอผู้สร้าง DuoBang", homeSubtitle: "ความสนใจ · งานอดิเรก · งาน & การเรียน · เป้าหมายส่วนตัว", shareBtn: "🚀 แชร์พื้นที่ของฉัน", creatorBtn: "🧩 โหมดผู้สร้าง · รหัสซิงค์", homeBadge: "4 มิติ · 8 ทางเข้า · ข้อมูลในเครื่อง",
    interestTitle: "ความสนใจ", interestDesc: "ชุมชน · แผนที่", communityLink: "ชุมชน", mapLink: "แผนที่", hobbyTitle: "งานอดิเรก", hobbyDesc: "แข่งรถ · กรีฑา", gameLink: "เกมแข่งรถ", trackLink: "PB ลู่วิ่ง", workTitle: "งาน & การเรียน", workDesc: "บันทึก · วงจร", recordsLink: "บันทึก", circuitLink: "แล็บวงจร", goalTitle: "เป้าหมายส่วนตัว", goalDesc: "เวลา · ผ้าใบ", timeLink: "บันทึกเวลา", notesLink: "ผ้าใบ",
    homeFooter: "แตะทางเข้าใดก็ได้เพื่อเปิด · แชร์ลิงก์ให้เพื่อนเห็นข้อมูลในเครื่องของคุณ", myAppsTitle: "🧩 แอปของฉัน", myAppsEmpty: "ยังไม่มีแอปกำหนดเอง — เปิดโหมดผู้สร้างเพื่อสร้าง, บันทึกแล้วจะปรากฏที่นี่, แตะไอคอนเพื่อรันเต็มจอ.", ugcBack: "← กลับเดสก์ท็อป", forkBannerText: "✨ คุณกำลังดูตัวอย่างการตั้งค่าที่คนอื่นแชร์!", forkSave: "💾 บันทึกไปยังคลังของฉัน",
    ideTemplateLabel: "💡 โหลดเทมเพลต", ideTemplatePh: "เลือกเทมเพลต…", ideNamePh: "ชื่อแอป เช่น นาฬิกาจับเวลาของฉัน", ideImport: "📂 นำเข้าไฟล์", ideInsertImage: "🖼️ แทรกรูปภาพ", ideInsertAudio: "🎵 แทรกเสียง", ideSaveApp: "💾 บันทึกแอป", ideClear: "↺ ล้าง", idePreview: "ตัวอย่างสด", ideRefresh: "↻ รีเฟรช", ideEditorPh: "เขียน HTML / JS ที่นี่ …"
  },
  pt: {
    tagline: "Descubra. Encontre. Resolva.", brand: "DuoBang", slogan: "Serviço automóvel, partilha de experiências, ferramentas de aprendizagem",
    tabBooking: "Marcação", tabCommunity: "Comunidade", tabStudy: "Aprendizagem", tabNews: "Ferramentas Auto", tabGame: "Jogar", tabTech: "Painel do Técnico", tabMap: "Oficinas Próximas",
    carHint: "👆 Toque nos pontos vermelhos", bookingTitle: "🔍 Descreva o problema", bookingDesc: "Selecione os sintomas para gerar um relatório.", cartTitle: "📋 A Sua Lista de Diagnóstico", carPlate: "Matrícula", phone: "Número de Telemóvel", generateReportBtn: "📄 Gerar Relatório PDF",
    cancelBtn: "Cancelar", closeBtn: "Fechar", downloadBtn: "⬇️ Descarregar", reportPreview: "Pré-visualização do Relatório",
    downloadDesktopBtn: "Descarregar Desktop",
    tireFL: "Dianteiro Esquerdo", tireFR: "Dianteiro Direito", tireRL: "Traseiro Esquerdo", tireRR: "Traseiro Direito",
    symShaking: "Tremer / Balançar", symVibration: "Vibração", symUneven: "Desgaste Irregular", symLeak: "Fuga", symPuncture: "Furo",
    repTitle: "Relatório de Diagnóstico", repPlate: "Matrícula", repPhone: "Telefone", repDate: "Data", repIssues: "Problemas Reportados", repLoc: "Localização", repSym: "Sintoma",
    communityTitle: "👋 Junte-se à Comunidade", communityDesc: "Partilhe experiências.", usernamePh: "Nome de utilizador", passwordPh: "Palavra-passe", loginBtn: "Entrar", registerBtn: "Registar", welcomeBack: "Bem-vindo de volta, ", logoutBtn: "Sair", postPh: "Partilhar...", publishBtn: "Publicar",
    studyTitle: "📚 Revisão SPM", car3DTitle: "🚗 Estrutura do Carro 3D", car3DDesc: "Arraste para rodar, faça scroll para ampliar.", daysLeftPrefix: "Faltam", daysLeftSuffix: "dias", skmTitle: "🛠️ Exame Automóvel SKM", skmDesc: "Certificado de Competências da Malásia (Nível 2/3)", skmL1: "Nível 2: Motor & Chassis", skmL2: "Nível 3: Diagnóstico & Revisão Geral", skmCountdownPrefix: "Dias restantes para SKM:", dailyTitle: "🎯 Pergunta Diária", loading: "A carregar...", changeBtn: "🔄 Mudar", practiceTitle: "📝 Prática", practiceDesc: "Perguntas aleatórias para testar os básicos.", startPractice: "Começar",
    recallTitle: "📰 Recolha de Veículos", recallDesc: "Verifique registos de recolha.", recallSource: "Fonte: NHTSA", brandEnLabel: "Marca", modelEnLabel: "Modelo", yearLabel: "Ano", queryRecall: "Consultar", locationTitle: "📍 A Minha Localização", locationDesc: "Detetar a partir do seu IP.", detectLocation: "Detetar", weatherTitle: "🌤️ Meteorologia", weatherDesc: "Clima + dicas de condução.", checkWeather: "Verificar", rateTitle: "💱 Taxas de Câmbio", rateDesc: "Taxas de moeda mais recentes.", checkRate: "Verificar",
    gameTitle: "🚚 Desafio de Entrega", gameDesc: "Entregue peças em segurança. ↑ acelerador　↓ travão　← → direção", startPoint: "Início", progressLabel: "Progresso", destinationLabel: "Destino", gearHint: "Mudança mais alta, maior velocidade", startTask: "🚚 Iniciar", stopTask: "⏸ Parar", quizTitle: "⚠️ Fora de Pista", quizDesc: "Responda para continuar.", winTitle: "🎉 Concluído", playAgain: "Jogar Novamente", footer: "DuoBang", winText: "Entregue!", winScore: "Pontuação", winLives: "Vidas",
    tabMapLabel: "Oficinas Próximas", mapTitle: "📍 Oficinas Parceiras Próximas", mapDesc: "Mostra os mecânicos parceiros mais próximos com base na sua localização.", towTitle: "🚨 Reboque de Emergência", towDesc: "Serviço de reboque 24 horas. Toque para ligar.", towBtn: "📞 Ligar ao Reboque Agora",
    pdfLibTitle: "📖 Biblioteca PDF", pdfLibDesc: "Coloque ficheiros PDF na pasta pdfs/ ou edite o array PDF_BOOKS.", pdfSearchPh: "🔍 Pesquisar título ou descrição...", pdfAll: "Todos", pdfRead: "Ler", pdfPrev: "◀ Anterior", pdfNext: "Seguinte ▶",
    obdLiveTitle: "📡 Dados em Tempo Real OBD-II (Bluetooth)", obdLiveDesc: "Requer adaptador OBD Bluetooth ELM327 + navegador Chrome/Edge.", obdConnectBtn: "🔗 Ligar OBD", obdNotConnected: "Não ligado",
    techSyncStatus: "Armazenamento: Local (localStorage). Sincronização na nuvem em breve.", techSearchPh: "Pesquisar matrícula (ex. W 1234 A)", techServicePh: "ex. Mudança de óleo, pastilhas de travão...", techTitle: "🔧 Registos do Veículo (DMS)", techSearchBtn: "Pesquisar", techNewRecord: "📝 Adicionar Registo de Serviço", techPlate: "Número da Matrícula", techMileage: "Quilometragem Atual (KM)", techServiceItem: "Itens do Serviço", techSaveBtn: "Guardar Registo", techNoRecord: "Nenhum registo encontrado",
    obdTitle: "🔍 Pesquisa de Código de Falha OBD-II", obdDesc: "Introduza um código (ex. P0420).", obdSearchBtn: "Pesquisar", modelOvium: "Modelo Predefinido (@ovium/models)", modelKhronos: "GLB de Código Aberto: Khronos ToyCar",
    siteInfoTitle: "📖 Informação do Site", siteInfoLaunch: "🚀 Lançado", siteInfoRunning: "📅 Em execução", siteInfoToday: "⏱️ Hoje", siteInfoTotal: "📊 Total",
    trackTitle: "🏟️ O Meu PB de Pista", tabHome: "Início", tabDashboard: "Painel", tabLibrary: "Os Meus Programas", tabDiscover: "Descobrir",
    langSubtitle: "Escolha o seu idioma", layoutModeLabel: "Modo de Layout", layoutModeDefault: "Predefinido", layoutModeCustom: "Personalizado", layoutModeNote: "Predefinido: cartões de quatro dimensões integrados. Personalizado: prioriza o seu layout guardado no Modo Criador.", dataManagerBtn: "⚙️ Gestor de Dados",
    homeEyebrow: "DUOBANG · CREATOR HALL", homeTitle: "Salão do Criador DuoBang", homeSubtitle: "Interesse · Passatempo · Trabalho & Estudo · Objetivos Pessoais", shareBtn: "🚀 Partilhar o Meu Espaço", creatorBtn: "🧩 Modo Criador · Código de Sincronização", homeBadge: "4 Dimensões · 8 Entradas · Dados Locais",
    interestTitle: "Interesse", interestDesc: "Comunidade · Mapa", communityLink: "Comunidade", mapLink: "Mapa", hobbyTitle: "Passatempo", hobbyDesc: "Corridas · Atletismo", gameLink: "Jogo de Corridas", trackLink: "PB de Pista", workTitle: "Trabalho & Estudo", workDesc: "Registos · Circuito", recordsLink: "Registos", circuitLink: "Laboratório de Circuitos", goalTitle: "Objetivos Pessoais", goalDesc: "Tempo · Tela", timeLink: "Registo de Tempo", notesLink: "Tela",
    homeFooter: "Toque em qualquer entrada para abrir · Partilhe o link para amigos verem os seus dados locais", myAppsTitle: "🧩 As Minhas Apps", myAppsEmpty: "Ainda sem apps personalizadas — abra o Modo Criador para criar uma, guarde e ela aparecerá aqui. Toque no ícone para correr em ecrã inteiro.", ugcBack: "← Voltar ao Ambiente de Trabalho", forkBannerText: "✨ Está a pré-visualizar uma configuração partilhada por alguém!", forkSave: "💾 Guardar na Minha Biblioteca",
    ideTemplateLabel: "💡 Carregar Modelo", ideTemplatePh: "Escolher modelo…", ideNamePh: "Nome da app, ex. O Meu Cronómetro", ideImport: "📂 Importar Ficheiro", ideInsertImage: "🖼️ Inserir Imagem", ideInsertAudio: "🎵 Inserir Áudio", ideSaveApp: "💾 Guardar App", ideClear: "↺ Limpar", idePreview: "Pré-visualização", ideRefresh: "↻ Atualizar", ideEditorPh: "Escreva HTML / JS aqui …"
  },
  es: {
    tagline: "Descubre. Encuentra. Resuelve.", brand: "DuoBang", slogan: "Servicio de coches, compartir experiencias, herramientas de aprendizaje",
    tabBooking: "Reserva", tabCommunity: "Comunidad", tabStudy: "Aprendizaje", tabNews: "Herramientas Auto", tabGame: "Jugar", tabTech: "Panel del Técnico", tabMap: "Talleres Cercanos",
    carHint: "👆 Toca los puntos rojos", bookingTitle: "🔍 Describe el problema", bookingDesc: "Selecciona los síntomas para generar un informe.", cartTitle: "📋 Tu Lista de Diagnóstico", carPlate: "Matrícula", phone: "Número de Teléfono", generateReportBtn: "📄 Generar Informe PDF",
    cancelBtn: "Cancelar", closeBtn: "Cerrar", downloadBtn: "⬇️ Descargar", reportPreview: "Vista previa del informe",
    downloadDesktopBtn: "Descargar Escritorio",
    tireFL: "Delantero Izquierdo", tireFR: "Delantero Derecho", tireRL: "Trasero Izquierdo", tireRR: "Trasero Derecho",
    symShaking: "Temblor / Balanceo", symVibration: "Vibración", symUneven: "Desgaste Irregular", symLeak: "Fuga", symPuncture: "Pinchazo",
    repTitle: "Informe de Diagnóstico", repPlate: "Matrícula", repPhone: "Teléfono", repDate: "Fecha", repIssues: "Problemas Reportados", repLoc: "Ubicación", repSym: "Síntoma",
    communityTitle: "👋 Únete a la Comunidad", communityDesc: "Comparte experiencias.", usernamePh: "Nombre de usuario", passwordPh: "Contraseña", loginBtn: "Iniciar sesión", registerBtn: "Registrarse", welcomeBack: "Bienvenido de nuevo, ", logoutBtn: "Cerrar sesión", postPh: "Compartir...", publishBtn: "Publicar",
    studyTitle: "📚 Repaso SPM", car3DTitle: "🚗 Estructura del coche 3D", car3DDesc: "Arrastra para girar, desplázate para hacer zoom.", daysLeftPrefix: "Quedan", daysLeftSuffix: "días", skmTitle: "🛠️ Examen de Automoción SKM", skmDesc: "Certificado de Competencias de Malasia (Nivel 2/3)", skmL1: "Nivel 2: Motor y Chasis", skmL2: "Nivel 3: Diagnóstico y Revisión General", skmCountdownPrefix: "Días restantes para SKM:", dailyTitle: "🎯 Pregunta Diaria", loading: "Cargando...", changeBtn: "🔄 Cambiar", practiceTitle: "📝 Práctica", practiceDesc: "Preguntas aleatorias para probar lo básico.", startPractice: "Comenzar",
    recallTitle: "📰 Retirada de Vehículos", recallDesc: "Consulta los registros de retirada.", recallSource: "Fuente: NHTSA", brandEnLabel: "Marca", modelEnLabel: "Modelo", yearLabel: "Año", queryRecall: "Consultar", locationTitle: "📍 Mi Ubicación", locationDesc: "Detectar desde tu IP.", detectLocation: "Detectar", weatherTitle: "🌤️ Clima", weatherDesc: "Clima + consejos de conducción.", checkWeather: "Consultar", rateTitle: "💱 Tipos de Cambio", rateDesc: "Últimas tasas de divisa.", checkRate: "Consultar",
    gameTitle: "🚚 Desafío de Entrega", gameDesc: "Entrega piezas con seguridad. ↑ acelerador　↓ freno　← → dirección", startPoint: "Inicio", progressLabel: "Progreso", destinationLabel: "Destino", gearHint: "Marcha más alta, mayor velocidad", startTask: "🚚 Iniciar", stopTask: "⏸ Detener", quizTitle: "⚠️ Fuera de pista", quizDesc: "Responde para continuar.", winTitle: "🎉 Completado", playAgain: "Jugar de nuevo", footer: "DuoBang", winText: "¡Entregado!", winScore: "Puntuación", winLives: "Vidas",
    tabMapLabel: "Talleres Cercanos", mapTitle: "📍 Talleres Asociados Cercanos", mapDesc: "Muestra los mecánicos asociados más cercanos según tu ubicación.", towTitle: "🚨 Remolque de Emergencia", towDesc: "Servicio de remolque 24 horas. Toca para llamar.", towBtn: "📞 Llamar al Remolque Ahora",
    pdfLibTitle: "📖 Biblioteca PDF", pdfLibDesc: "Pon archivos PDF en la carpeta pdfs/ o edita el array PDF_BOOKS.", pdfSearchPh: "🔍 Buscar título o descripción...", pdfAll: "Todos", pdfRead: "Leer", pdfPrev: "◀ Anterior", pdfNext: "Siguiente ▶",
    obdLiveTitle: "📡 Datos en vivo OBD-II (Bluetooth)", obdLiveDesc: "Requiere adaptador OBD Bluetooth ELM327 + navegador Chrome/Edge.", obdConnectBtn: "🔗 Conectar OBD", obdNotConnected: "No conectado",
    techSyncStatus: "Almacenamiento: Local (localStorage). Sincronización en la nube próximamente.", techSearchPh: "Buscar matrícula (ej. W 1234 A)", techServicePh: "ej. Cambio de aceite, pastillas de freno...", techTitle: "🔧 Registros del Vehículo (DMS)", techSearchBtn: "Buscar", techNewRecord: "📝 Añadir Registro de Servicio", techPlate: "Número de Matrícula", techMileage: "Kilometraje Actual (KM)", techServiceItem: "Elementos del Servicio", techSaveBtn: "Guardar Registro", techNoRecord: "No se encontró ningún registro",
    obdTitle: "🔍 Búsqueda de Código de Falla OBD-II", obdDesc: "Introduce un código (ej. P0420).", obdSearchBtn: "Buscar", modelOvium: "Modelo Predeterminado (@ovium/models)", modelKhronos: "GLB de Código Abierto: Khronos ToyCar",
    siteInfoTitle: "📖 Información del Sitio", siteInfoLaunch: "🚀 Lanzado", siteInfoRunning: "📅 En ejecución", siteInfoToday: "⏱️ Hoy", siteInfoTotal: "📊 Total",
    trackTitle: "🏟️ Mi PB de Pista", tabHome: "Inicio", tabDashboard: "Panel", tabLibrary: "Mis Programas", tabDiscover: "Descubrir",
    langSubtitle: "Elige tu idioma", layoutModeLabel: "Modo de diseño", layoutModeDefault: "Predeterminado", layoutModeCustom: "Personalizado", layoutModeNote: "Predeterminado: tarjetas de cuatro dimensiones integradas. Personalizado: prioriza tu diseño guardado en el Modo Creador.", dataManagerBtn: "⚙️ Gestor de Datos",
    homeEyebrow: "DUOBANG · CREATOR HALL", homeTitle: "Salón del Creador DuoBang", homeSubtitle: "Interés · Pasatiempo · Trabajo y Estudio · Objetivos Personales", shareBtn: "🚀 Compartir Mi Espacio", creatorBtn: "🧩 Modo Creador · Código de Sincronización", homeBadge: "4 Dimensiones · 8 Entradas · Datos Locales",
    interestTitle: "Interés", interestDesc: "Comunidad · Mapa", communityLink: "Comunidad", mapLink: "Mapa", hobbyTitle: "Pasatiempo", hobbyDesc: "Carreras · Atletismo", gameLink: "Juego de Carreras", trackLink: "PB de Pista", workTitle: "Trabajo y Estudio", workDesc: "Registros · Circuito", recordsLink: "Registros", circuitLink: "Laboratorio de Circuitos", goalTitle: "Objetivos Personales", goalDesc: "Tiempo · Lienzo", timeLink: "Registro de Tiempo", notesLink: "Lienzo",
    homeFooter: "Toca cualquier entrada para abrir · Comparte el enlace para que tus amigos vean tus datos locales", myAppsTitle: "🧩 Mis Apps", myAppsEmpty: "Aún no hay apps personalizadas — abre el Modo Creador para crear una, guárdala y aparecerá aquí. Toca el icono para ejecutarla a pantalla completa.", ugcBack: "← Volver al Escritorio", forkBannerText: "✨ ¡Estás previsualizando una configuración compartida por alguien!", forkSave: "💾 Guardar en Mi Biblioteca",
    ideTemplateLabel: "💡 Cargar Plantilla", ideTemplatePh: "Elegir plantilla…", ideNamePh: "Nombre de la app, ej. Mi Cronómetro", ideImport: "📂 Importar Archivo", ideInsertImage: "🖼️ Insertar Imagen", ideInsertAudio: "🎵 Insertar Audio", ideSaveApp: "💾 Guardar App", ideClear: "↺ Limpiar", idePreview: "Vista previa", ideRefresh: "↻ Actualizar", ideEditorPh: "Escribe HTML / JS aquí …"
  }
};

/* ========== 2. 全局变量与状态 ========== */
let currentLang = localStorage.getItem('duobang_lang') || 'zh';
let cart = [];
let currentUser = null;
let dailyQuestion = null;
let quizQuestion = null;
let threeScene = null, threeCamera = null, threeRenderer = null, threeCar = null;
let map = null, userMarker = null, shopMarkers = [];
let pdfDoc = null, pdfPageNum = 1;

/* ========== 3. 核心逻辑 ========== */
function t(key) {
  // 1. 当前语言
  if (translations[currentLang] && translations[currentLang][key]) return translations[currentLang][key];
  // 2. 中文兜底（未翻译模块统一回退中文）
  if (translations['zh'] && translations['zh'][key]) return translations['zh'][key];
  // 3. 英文兜底
  if (translations['en'] && translations['en'][key]) return translations['en'][key];
  // 4. 原样返回
  return key;
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.getAttribute('data-i18n');
    el.textContent = t(k);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const k = el.getAttribute('data-i18n-placeholder');
    el.setAttribute('placeholder', t(k));
  });
  document.querySelectorAll('[data-i18n-tooltip]').forEach(el => {
    const k = el.getAttribute('data-i18n-tooltip');
    el.setAttribute('data-tooltip', t(k));
  });
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.textContent = document.body.classList.contains('dark-mode') ? '☀️' : '🌙';
  document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : currentLang;
  document.body.setAttribute('lang', currentLang);
}

function setLanguage(lang) {
  currentLang = lang;
  safeSetItem('duobang_lang', lang);
  document.getElementById('langOverlay').classList.add('hidden');
  applyTranslations();
  renderCart();
  renderVehicleHistory();
  renderPdfLibrary();
  renderShops();
  renderFeed();
  try {
    window.dispatchEvent(new CustomEvent('duobang:lang-changed', { detail: { lang: currentLang } }));
  } catch (err) {
    /* 极端旧浏览器忽略事件即可，界面仍会随 setLanguage 更新 */
  }
}

function showTab(name) {
  /* 路由兜底：空值 / 非法值一律回大厅，避免刷新后停留在上一个 Tab（尤其是游戏页） */
  if (!name || typeof name !== 'string') name = 'home';
  name = name.trim().toLowerCase();
  let tab = document.getElementById(name + 'Tab');
  if (!tab) {
    name = 'home';
    tab = document.getElementById('homeTab');
  }
  if (!tab) return;

  /* 先清掉所有 Tab / 导航按钮的 active，再只激活目标，避免同时高亮多个 */
  document.querySelectorAll('.tab').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tabs button').forEach(el => el.classList.remove('active'));
  tab.classList.add('active');

  const navBtn = document.getElementById('tab' + name.charAt(0).toUpperCase() + name.slice(1));
  if (navBtn) navBtn.classList.add('active');

  /* 通知性能调度器：切换 Tab 后按需恢复/挂起各 3D 循环 */
  try {
    if (window.DuoBangPerf) window.DuoBangPerf.syncTab(name);
    window.dispatchEvent(new CustomEvent('duobang:tab-changed', { detail: { tab: name } }));
  } catch (e) { /* 性能调度器尚未加载时忽略 */ }

  if (window.duobangGame) window.duobangGame.hide();

  if (name === 'home')  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'home')  { try { renderMyApps(); } catch (e) { /* 大厅应用区渲染失败不影响切页 */ } }
  if (name === 'dashboard') { try { renderDashboard(); } catch (e) { /* 仪表盘渲染失败不影响切页 */ } }
  if (name === 'library') { try { renderLibraryGrid(); } catch (e) { /* 作品库尚未初始化时忽略 */ } }
  if (name === 'discover') { try { renderPlaza(); } catch (e) { /* 广场尚未初始化时忽略 */ } }
  if (name === 'map')   setTimeout(loadNearbyMap, 50);
  if (name === 'study') setTimeout(initCar3D, 150);
  if (name === 'game')  setTimeout(() => window.duobangGame && window.duobangGame.show(), 100);
  if (name === 'tech')  renderVehicleHistory();
}

/* ========== 性能调度器：3D / 动画循环按需运行（省电、防风扇狂转） ==========
   用法：
     if (!window.DuoBangPerf.allow('race', 'game', wrap)) { window.DuoBangPerf.resume('race', loop); return; }
   条件不满足时不排下一帧，并在「切换 Tab / 页面重新可见 / 画布重新进入视口」时自动续跑。 */
window.DuoBangPerf = window.DuoBangPerf || (function () {
  const resumes = Object.create(null);
  const visibleMap = Object.create(null);
  let activeTab = 'home';
  let observer = null;
  let halted = false;

  function domVisible(el) {
    if (!el) return true;
    if (!document.documentElement.contains(el)) return false;
    if (el.offsetParent !== null) return true;
    return typeof el.getClientRects === 'function' && el.getClientRects().length > 0;
  }

  function flushResumes(key) {
    const list = resumes[key];
    if (!list || !list.length) return;
    const pending = list.splice(0, list.length);
    pending.forEach(function (fn) {
      try { fn(); } catch (e) { /* 单个循环恢复失败不影响其他 */ }
    });
  }

  function flushAll() {
    Object.keys(resumes).forEach(flushResumes);
  }

  function resume(key, fn) {
    if (!key || typeof fn !== 'function') return;
    if (!resumes[key]) resumes[key] = [];
    if (resumes[key].indexOf(fn) < 0) resumes[key].push(fn);
  }

  function allow(key, tabId, el) {
    if (halted) return false;
    if (document.hidden) return false;
    if (tabId && activeTab !== tabId) return false;
    if (visibleMap[key] === false) return false;
    if (el && !domVisible(el)) return false;
    return true;
  }

  /* 页面隐藏/卸载时强制暂停所有循环（不影响缓存与状态） */
  function haltAll() { halted = true; }

  /* 页面重新可见时恢复：把挂起的循环回调全部重新执行 */
  function resumeAll() {
    if (!halted) { flushAll(); return; }
    halted = false;
    flushAll();
  }

  function syncTab(name) {
    if (!name || name === activeTab) {
      if (name === activeTab) flushAll();
      return;
    }
    activeTab = name;
    flushAll();
  }

  function observe(key, el) {
    if (!key || !el || !el.getAttribute) return;
    visibleMap[key] = true;
    el.setAttribute('data-perf-key', key);
    if (!observer && typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          const k = entry.target.getAttribute('data-perf-key');
          if (!k) return;
          visibleMap[k] = entry.isIntersecting && entry.intersectionRatio > 0.001;
          if (visibleMap[k]) flushResumes(k);
        });
      }, { threshold: [0, 0.001] });
    }
    if (observer) { try { observer.observe(el); } catch (e) { /* 忽略 */ } }
  }

  function throttle(fn, wait) {
    let timer = null;
    let lastArgs = null;
    return function () {
      lastArgs = arguments;
      if (timer) return;
      timer = setTimeout(function () {
        timer = null;
        fn.apply(null, lastArgs);
      }, Math.max(16, wait || 200));
    };
  }

  function markupHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) | 0;
    return hash + ':' + str.length;
  }

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) flushAll();
  });

  return {
    version: '1.0.0',
    allow: allow,
    resume: resume,
    syncTab: syncTab,
    observe: observe,
    throttle: throttle,
    markupHash: markupHash,
    flushAll: flushAll,
    haltAll: haltAll,
    resumeAll: resumeAll,
    isHalted: function () { return halted; },
    activeTab: function () { return activeTab; }
  };
})();

/* 统一节流工具：优先复用 DuoBangPerf.throttle，供各模块 resize 监听使用 */
function duobangThrottle(fn, wait) {
  if (window.DuoBangPerf && window.DuoBangPerf.throttle) return window.DuoBangPerf.throttle(fn, wait || 200);
  let timer = null;
  let lastArgs = null;
  return function () {
    lastArgs = arguments;
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      fn.apply(null, lastArgs);
    }, Math.max(16, wait || 200));
  };
}

/* 首页入口 → 切换 Tab 后滚动到指定功能模块
   注意：使用即时定位（auto）而非平滑滚动，避免 3D 场景初始化抢占主线程时滚动动画被挂起/取消；
   700ms 后再校正一次，兜住图片/画布加载造成的布局位移。 */
function goFeature(name, anchorSelector) {
  showTab(name);
  if (!anchorSelector) return;
  const anchorEl = () => (anchorSelector.charAt(0) === '#' && !anchorSelector.includes(' ') && !anchorSelector.includes('['))
    ? document.getElementById(anchorSelector.slice(1))
    : document.querySelector(anchorSelector);
  setTimeout(() => {
    const el = anchorEl();
    if (el) el.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, 180);
  setTimeout(() => {
    const el = anchorEl();
    if (el && Math.abs(el.getBoundingClientRect().top) > 40) el.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, 700);
}

/* ========== 5.5 我的仪表盘（Dashboard） ==========
   数据全部来自本机 localStorage；不依赖 3D / 物理模块，渲染失败也只影响这个页面。 */
const DASH_CHECKIN_PREFIX = 'duobang_last_checkin_';
const DASH_XP_PREFIX = 'duobang_xp_';

function dashCurrentUser() {
  try {
    if (window.DuoBangAuth && typeof window.DuoBangAuth.getCurrentUser === 'function') {
      const name = window.DuoBangAuth.getCurrentUser();
      if (name) return name;
    }
  } catch (e) { /* 账户模块尚未加载时忽略 */ }
  try { return localStorage.getItem('duobang_current_user') || ''; } catch (e) { return ''; }
}

function dashTodayKey() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

/* 毫秒 → mm:ss.cc（与赛车 HUD 的 fmtRaceTime 保持同一种格式） */
function dashFormatLap(ms) {
  if (!isFinite(ms) || ms <= 0) return '—';
  const total = Math.round(ms);
  const cs = Math.floor(total / 10) % 100;
  const totalSec = Math.floor(total / 1000);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60);
  const pad = n => String(n).padStart(2, '0');
  return pad(m) + ':' + pad(s) + '.' + pad(cs);
}

function renderDashboard() {
  const user = dashCurrentUser();
  const welcome = document.getElementById('dashWelcome');
  if (welcome) welcome.textContent = user ? '欢迎回来，' + user : '欢迎回来，访客';

  /* —— 每日打卡 —— */
  const today = dashTodayKey();
  const checkinKey = user ? DASH_CHECKIN_PREFIX + user : '';
  const checkedToday = !!user && localStorage.getItem(checkinKey) === today;
  let xp = 0;
  if (user) {
    try { xp = parseInt(localStorage.getItem(DASH_XP_PREFIX + user) || '0', 10) || 0; } catch (e) { xp = 0; }
  }
  const btn = document.getElementById('dashCheckinBtn');
  const hint = document.getElementById('dashCheckinHint');
  if (btn) {
    btn.disabled = !user || checkedToday;
    btn.textContent = checkedToday ? '✅ 今日已打卡' : '📅 每日打卡';
    btn.title = !user ? '登录后即可打卡' : (checkedToday ? '今天已经打过卡，明天再来' : '打卡可得 +10 经验');
  }
  if (hint) {
    if (!user) {
      hint.textContent = '登录后即可打卡';
      hint.className = 'dash-checkin-hint';
    } else if (checkedToday) {
      hint.textContent = '今天已打卡 · 累计 ' + xp + ' 经验';
      hint.className = 'dash-checkin-hint is-done';
    } else {
      hint.textContent = '今天还没打卡，打卡可得 +10 经验 · 累计 ' + xp + ' 经验';
      hint.className = 'dash-checkin-hint';
    }
  }

  /* —— 数据矩阵 —— */
  const bestRaw = parseFloat(localStorage.getItem('duobang_best_lap') || '');
  const best = (isFinite(bestRaw) && bestRaw > 0) ? bestRaw : 0;
  const elBest = document.getElementById('dashBestLap');
  const elBestHint = document.getElementById('dashBestLapHint');
  if (elBest) elBest.textContent = best ? dashFormatLap(best) : '—';
  if (elBestHint) elBestHint.textContent = best ? '本机最佳 · 去 🎮 游戏里继续挑战' : '还没有圈速记录，去 🎮 游戏跑一圈';

  let records = [];
  try {
    const parsed = JSON.parse(localStorage.getItem('duobang_records') || '[]');
    if (Array.isArray(parsed)) records = parsed;
  } catch (e) { records = []; }
  const elRecords = document.getElementById('dashRecords');
  const elRecordsHint = document.getElementById('dashRecordsHint');
  if (elRecords) elRecords.textContent = records.length + ' 辆';
  if (elRecordsHint) {
    if (!records.length) {
      elRecordsHint.textContent = '还没有维修记录，去 🛠️ 技师工作台记一笔';
    } else {
      const lastPlate = records[0] && records[0].plate ? String(records[0].plate) : '';
      elRecordsHint.textContent = lastPlate ? ('最近维修：' + lastPlate) : ('累计 ' + records.length + ' 条维修档案');
    }
  }

  const steps = Math.max(0, parseInt(localStorage.getItem('duobang_steps') || '0', 10) || 0);
  const energy = Math.max(0, parseFloat(localStorage.getItem('duobang_energy_kwh') || '0') || 0);
  const elSteps = document.getElementById('dashSteps');
  const elEnergy = document.getElementById('dashEnergy');
  if (elSteps) elSteps.textContent = steps.toLocaleString('zh-CN') + ' 步';
  if (elEnergy) elEnergy.textContent = '发电量 ' + energy.toFixed(1) + ' kWh';

  let ugc = [];
  if (user) {
    try {
      const parsed = JSON.parse(localStorage.getItem('duobang_ugc_' + user) || '[]');
      if (Array.isArray(parsed)) ugc = parsed;
    } catch (e) { ugc = []; }
  }
  const elUgc = document.getElementById('dashUgc');
  const elUgcHint = document.getElementById('dashUgcHint');
  if (elUgc) elUgc.textContent = ugc.length + ' 个';
  if (elUgcHint) elUgcHint.textContent = ugc.length ? '你的 UGC 模块已计入战绩' : (user ? '还没有自定义模块' : '登录后可统计');
}

/* ===== Global athletics PB bridge + dashboard records panel ===== */
(function () {
  'use strict';

  var PB_KEYS = {
    sprint: 'duobang_pb_100m',
    jump: 'duobang_pb_longjump',
    hammer: 'duobang_pb_hammer'
  };

  var PB_DEFS = {
    sprint: { key: PB_KEYS.sprint, label: '100 米短跑', unit: 's', digits: 2, lower: true },
    jump: { key: PB_KEYS.jump, label: '跳远', unit: 'm', digits: 2, lower: false },
    hammer: { key: PB_KEYS.hammer, label: '链球', unit: 'm', digits: 2, lower: false }
  };

  var bannerTimer = 0;

  function safeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }

  function safeSet(key, value) {
    try {
      if (typeof window.safeSetItem === 'function') { window.safeSetItem(key, String(value)); }
      else { window.localStorage.setItem(key, String(value)); }
      return true;
    } catch (e) { return false; }
  }

  function readRecord(def) {
    var raw = safeGet(def.key);
    if (raw == null || raw === '') { return null; }
    var value = parseFloat(raw);
    return isFinite(value) && value > 0 ? value : null;
  }

  function formatRecord(value, def) {
    if (value == null || !isFinite(value)) { return null; }
    return Number(value).toFixed(def.digits) + def.unit;
  }

  function resolveProject(name) {
    var raw = String(name == null ? '' : name).trim().toLowerCase();
    if (!raw) { return null; }
    if (raw === '100m' || raw === '100 m' || raw === 'sprint' || raw === '100米' || raw === '100 米' ||
        raw === '100米短跑' || raw === '100 米短跑' || raw === '百米' || raw === '100米跑') {
      return PB_DEFS.sprint;
    }
    if (raw === 'jump' || raw === 'longjump' || raw === 'long jump' || raw === '跳远' || raw === '跳远沙池') {
      return PB_DEFS.jump;
    }
    if (raw === 'hammer' || raw === 'hammerthrow' || raw === 'hammer throw' || raw === 'weightthrow' ||
        raw === '链球' || raw === '链球投掷' || raw === '链球投掷圈') {
      return PB_DEFS.hammer;
    }
    return null;
  }

  function recordNumber(value) {
    if (value && typeof value === 'object') {
      if (isFinite(value.time)) { return Number(value.time); }
      if (isFinite(value.distance)) { return Number(value.distance); }
      if (isFinite(value.score)) { return Number(value.score); }
      if (isFinite(value.value)) { return Number(value.value); }
      return NaN;
    }
    var n = parseFloat(value);
    return isFinite(n) ? n : NaN;
  }

  function ensureBanner() {
    var banner = document.getElementById('dbPbBanner');
    if (banner) { return banner; }
    banner = document.createElement('div');
    banner.id = 'dbPbBanner';
    banner.className = 'db-pb-banner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'assertive');

    var icon = document.createElement('div');
    icon.className = 'db-pb-banner-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '🏆';

    var copy = document.createElement('div');
    copy.className = 'db-pb-banner-copy';
    var kicker = document.createElement('div');
    kicker.className = 'db-pb-banner-kicker';
    kicker.textContent = 'NEW PERSONAL BEST · ATHLETICS';
    var title = document.createElement('div');
    title.className = 'db-pb-banner-title';
    var value = document.createElement('div');
    value.className = 'db-pb-banner-value';
    copy.appendChild(kicker);
    copy.appendChild(title);
    copy.appendChild(value);

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'db-pb-banner-close';
    close.setAttribute('aria-label', '关闭成就横幅');
    close.textContent = '×';
    close.addEventListener('click', hideBanner);

    banner.appendChild(icon);
    banner.appendChild(copy);
    banner.appendChild(close);
    document.body.appendChild(banner);

    banner._title = title;
    banner._value = value;
    return banner;
  }

  function hideBanner() {
    var banner = document.getElementById('dbPbBanner');
    if (!banner) { return; }
    banner.classList.remove('is-show');
    window.clearTimeout(bannerTimer);
  }

  function showBanner(def, value) {
    var banner = ensureBanner();
    var formatted = formatRecord(value, def);
    if (!banner || !formatted) { return; }
    banner._title.textContent = '🏆 打破记录！' + def.label + ' 最新成绩：' + formatted;
    banner._value.textContent = formatted;
    banner.classList.remove('is-show');
    void banner.offsetWidth;
    banner.classList.add('is-show');
    window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(function () {
      banner.classList.remove('is-show');
    }, 4800);
  }

  function setValue(id, value, def) {
    var node = document.getElementById(id);
    if (!node) { return false; }
    if (value == null) {
      node.textContent = '暂无记录，去竞技场挑战吧！';
      node.classList.add('is-empty');
      node.classList.remove('is-fresh');
      return false;
    }
    node.textContent = formatRecord(value, def);
    node.classList.remove('is-empty');
    node.classList.remove('is-fresh');
    void node.offsetWidth;
    node.classList.add('is-fresh');
    return true;
  }

  function renderAthleticsRecords() {
    var sprint = readRecord(PB_DEFS.sprint);
    var jump = readRecord(PB_DEFS.jump);
    var hammer = readRecord(PB_DEFS.hammer);
    var count = 0;
    if (setValue('dashAth100m', sprint, PB_DEFS.sprint)) { count++; }
    if (setValue('dashAthLongjump', jump, PB_DEFS.jump)) { count++; }
    if (setValue('dashAthHammer', hammer, PB_DEFS.hammer)) { count++; }
    var counter = document.getElementById('dashAthCount');
    if (counter) { counter.textContent = count + ' / 3 已记录'; }
    return { sprint: sprint, jump: jump, hammer: hammer };
  }

  /**
   * Global PB updater. Writes the canonical localStorage key, refreshes the
   * dashboard panel and raises the gold achievement banner only when the new
   * mark beats the stored mark.
   */
  function updatePB(projectName, newRecord, options) {
    var def = resolveProject(projectName);
    var value = recordNumber(newRecord);
    if (!def || !isFinite(value) || value <= 0) { return false; }
    var old = readRecord(def);
    var better = old == null || (def.lower ? value < old : value > old);
    if (!better) { return false; }
    safeSet(def.key, value.toFixed(3));
    renderAthleticsRecords();
    if (!options || options.silent !== true) { showBanner(def, value); }
    try {
      window.dispatchEvent(new CustomEvent('duobang:pb-updated', {
        detail: { key: def.key, project: def.label, value: value, record: formatRecord(value, def) }
      }));
    } catch (e) { /* CustomEvent unavailable */ }
    return true;
  }

  function seedFromArena(records) {
    if (!records || typeof records !== 'object') { return false; }
    var changed = false;
    var map = [
      ['sprint', records.sprint, PB_DEFS.sprint],
      ['jump', records.jump, PB_DEFS.jump],
      ['hammer', records.hammer, PB_DEFS.hammer]
    ];
    for (var i = 0; i < map.length; i++) {
      var value = map[i][1];
      var def = map[i][2];
      if (value == null || !isFinite(value) || value <= 0) { continue; }
      var old = readRecord(def);
      if (old == null || (def.lower ? value < old : value > old)) {
        if (safeSet(def.key, Number(value).toFixed(3))) { changed = true; }
      }
    }
    if (changed) { renderAthleticsRecords(); }
    return changed;
  }

  function goArena() {
    if (typeof window.showTab === 'function') { window.showTab('study'); }
    window.setTimeout(function () {
      var arena = document.getElementById('dbArenaCard');
      if (arena && arena.scrollIntoView) { arena.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }, 180);
  }

  function init() {
    if (typeof renderDashboard === 'function' && !renderDashboard.__dbAthleticsWrapped) {
      var baseRender = renderDashboard;
      renderDashboard = function () {
        var result = baseRender.apply(this, arguments);
        renderAthleticsRecords();
        return result;
      };
      renderDashboard.__dbAthleticsWrapped = true;
    }
    var cta = document.getElementById('dashGoArena');
    if (cta) { cta.addEventListener('click', goArena); }
    window.addEventListener('duobang:pb-updated', renderAthleticsRecords);
    window.addEventListener('storage', function (e) {
      if (!e || !e.key) { return; }
      if (e.key === PB_KEYS.sprint || e.key === PB_KEYS.jump || e.key === PB_KEYS.hammer) {
        renderAthleticsRecords();
      }
    });
    renderAthleticsRecords();
  }

  window.updatePB = updatePB;
  window.getAthleticsRecords = function () {
    return renderAthleticsRecords();
  };
  window.syncAthleticsFromArena = seedFromArena;
  window.renderAthleticsRecords = renderAthleticsRecords;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

function dashCheckIn() {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(dashCheckIn);
    return;
  }
  const hint = document.getElementById('dashCheckinHint');
  const user = dashCurrentUser();
  if (!user) {
    if (hint) { hint.textContent = '请先登录后再打卡'; hint.className = 'dash-checkin-hint is-error'; }
    return;
  }
  const key = DASH_CHECKIN_PREFIX + user;
  const today = dashTodayKey();
  if (localStorage.getItem(key) === today) { renderDashboard(); return; }

  let xp = 0;
  try {
    safeSetItem(key, today);
    xp = (parseInt(localStorage.getItem(DASH_XP_PREFIX + user) || '0', 10) || 0) + 10;
    safeSetItem(DASH_XP_PREFIX + user, String(xp));
  } catch (e) {
    if (hint) { hint.textContent = '打卡失败：本地存储不可用'; hint.className = 'dash-checkin-hint is-error'; }
    return;
  }

  renderDashboard();
  if (hint) {
    hint.textContent = '🎉 打卡成功！+10 经验 · 累计 ' + xp + ' 经验';
    hint.className = 'dash-checkin-hint is-done';
  }
}

/* 登录 / 退出后若正停在仪表盘，立即按新用户重绘（不同账号的数据互不串台） */
window.addEventListener('duobang:auth-changed', () => {
  const tab = document.getElementById('dashboardTab');
  if (tab && tab.classList.contains('active')) {
    try { renderDashboard(); } catch (e) { /* 忽略 */ }
  }
  try { renderMyApps(); } catch (e) { /* 切换账号后重绘大厅应用图标 */ }
});

function toggleTheme() {
  document.body.classList.toggle('dark-mode');
  safeSetItem('duobang_theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
  document.getElementById('theme-toggle').textContent = document.body.classList.contains('dark-mode') ? '☀️' : '🌙';
}

/* ========== 4. 维修预约 ========== */
function openTireModal(posKey) {
  document.getElementById('modalTireTitle').textContent = t(posKey);
  const list = document.getElementById('symptomList');
  list.innerHTML = '';
  ['symShaking', 'symVibration', 'symUneven', 'symLeak', 'symPuncture'].forEach(sym => {
    const btn = document.createElement('button');
    btn.className = 'symptom-btn';
    btn.textContent = '• ' + t(sym);
    btn.onclick = () => addToCart(posKey, sym);
    list.appendChild(btn);
  });
  document.getElementById('tireModal').style.display = 'flex';
}
function closeTireModal() { document.getElementById('tireModal').style.display = 'none'; }
function addToCart(posKey, sym) { cart.push({ posKey, sym }); renderCart(); closeTireModal(); }
function removeCartItem(idx) { cart.splice(idx, 1); renderCart(); }
function renderCart() {
  const cartEl = document.getElementById('cartList');
  const itemsEl = document.getElementById('cartItems');
  if (cart.length === 0) { cartEl.style.display = 'none'; itemsEl.innerHTML = ''; return; }
  cartEl.style.display = 'block';
  itemsEl.innerHTML = cart.map((item, idx) => `
    <div class="cart-item">
      <span class="cart-item-text">${t(item.posKey)} · ${t(item.sym)}</span>
      <button class="cart-item-del" onclick="removeCartItem(${idx})">✕</button>
    </div>
  `).join('');
}
function generateReport() {
  const plate = document.getElementById('car_plate').value.trim() || 'N/A';
  const phone = document.getElementById('phone').value.trim() || 'N/A';
  if (cart.length === 0) { alert(t('cartTitle') + ' - Empty'); return; }
  document.getElementById('reportPlate').textContent = plate;
  document.getElementById('reportPhone').textContent = phone;
  document.getElementById('reportDate').textContent = new Date().toLocaleDateString('en-CA');
  document.getElementById('reportSubTitle').textContent = t('repTitle');
  document.getElementById('thPlate').textContent = t('repPlate');
  document.getElementById('thPhone').textContent = t('repPhone');
  document.getElementById('thDate').textContent = t('repDate');
  document.getElementById('thIssues').textContent = t('repIssues');
  document.getElementById('thLocation').textContent = t('repLoc');
  document.getElementById('thSymptom').textContent = t('repSym');
  document.getElementById('reportTableBody').innerHTML = cart.map(item => `<tr><td style="font-weight:bold;">${t(item.posKey)}</td><td>${t(item.sym)}</td></tr>`).join('');
  document.getElementById('reportModal').style.display = 'flex';
}
function closeReportModal() { document.getElementById('reportModal').style.display = 'none'; }
function downloadReport() {
  if (typeof html2canvas === 'undefined') return alert('网络未连接，无法生成截图');
  html2canvas(document.getElementById('reportArea'), { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(canvas => {
    const link = document.createElement('a');
    link.download = 'DuoBang_Report_' + Date.now() + '.png';
    link.href = canvas.toDataURL('image/png'); link.click();
  }).catch(err => alert('Screenshot failed'));
}

/* ========== 5. 技师工作台 ========== */
function readRecords() { return safeReadArray("duobang_records"); }
function saveServiceRecord() {
  const plate = document.getElementById('techPlate').value.trim().toUpperCase();
  const mileage = document.getElementById('techMileage').value.trim();
  const item = document.getElementById('techServiceItem').value.trim();
  if (!plate || !mileage || !item) { alert('Fill all fields'); return; }
  const list = readRecords();
  list.unshift({ id: Date.now(), plate, mileage: parseInt(mileage), item, date: new Date().toISOString() });
  safeSetItem("duobang_records", JSON.stringify(list));
  document.getElementById('techPlate').value = ''; document.getElementById('techMileage').value = ''; document.getElementById('techServiceItem').value = '';
  renderVehicleHistory();
}
function searchVehicle() { renderVehicleHistory(document.getElementById('searchPlate').value.trim().toUpperCase()); }
function renderVehicleHistory(filter = "") {
  const list = readRecords();
  const shown = filter ? list.filter(r => r.plate.includes(filter)) : list;
  const box = document.getElementById('vehicleHistory');
  if (!box) return;
  if (shown.length === 0) { box.innerHTML = `<p class="muted">${t('techNoRecord')}</p>`; return; }

  const SERVICE_INTERVAL_KM = 5000; // 保养周期：每 5000 KM 保养一次
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

  box.innerHTML = shown.map(r => {
    const mileage = Math.max(0, Number(r.mileage) || 0);
    // 距下次保养的剩余里程：按 5000 KM 周期取模；正好整周期时视为满额
    const remainingKm = SERVICE_INTERVAL_KM - (mileage % SERVICE_INTERVAL_KM);
    const pct = Math.max(0, Math.min(100, (remainingKm / SERVICE_INTERVAL_KM) * 100));
    const hpClass = pct > 50 ? 'hp-green' : pct >= 20 ? 'hp-yellow' : 'hp-red';
    const dateObj = new Date(r.date);
    const dateText = isNaN(dateObj.getTime()) ? '' : dateObj.toLocaleDateString();
    return `
      <div class="tech-card">
        <div class="tech-card-main">
          <span class="tech-plate">${esc(r.plate)}</span>
          <div class="tech-hp" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100">
            <div class="tech-hp-fill ${hpClass}" style="width:${pct.toFixed(1)}%"></div>
          </div>
          <div class="tech-card-meta">
            <span class="tech-item">🛠️ ${esc(r.item)}</span>
            <span>⛽ ${remainingKm.toLocaleString()} / ${SERVICE_INTERVAL_KM.toLocaleString()} KM</span>
          </div>
        </div>
        <div class="tech-card-side">
          <span class="tech-date">${dateText}</span>
          <span class="tech-car-icon" aria-hidden="true">🚗</span>
        </div>
      </div>
    `;
  }).join('');
}

/* ========== 6. 社区 ========== */
// HTML 转义：防止用户名/内容注入 <img src=x onerror=...> 之类的脚本
function escapeHTML(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function register() {
  const u = document.getElementById('username').value.trim(); const p = document.getElementById('password').value;
  if (!u || !p) { document.getElementById('authMsg').textContent = 'Fill in fields'; return; }
  const users = safeReadArray('duobang_users');
  if (users.some(x => x.username === u)) { document.getElementById('authMsg').textContent = 'User exists'; return; }
  users.push({ username: u, password: btoa(encodeURIComponent(p)) }); safeSetItem('duobang_users', JSON.stringify(users));
  document.getElementById('authMsg').textContent = 'Registered!';
}
function login() {
  const u = document.getElementById('username').value.trim(); const p = document.getElementById('password').value;
  const users = safeReadArray('duobang_users');
  if (!users.find(x => x.username === u && x.password === btoa(encodeURIComponent(p)))) { document.getElementById('authMsg').textContent = 'Error'; return; }
  currentUser = u; safeSetItem('duobang_session', u); enterCommunity();
}
function logout() { currentUser = null; localStorage.removeItem('duobang_session'); location.reload(); }
function enterCommunity() {
  document.getElementById('authBox').style.display = 'none'; document.getElementById('communityBox').style.display = 'block';
  document.getElementById('currentUser').textContent = currentUser; renderFeed();
}
function createPost() {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(createPost);
    return;
  }
  const content = document.getElementById('postContent').value.trim(); if (!content) return;
  const posts = safeReadArray('duobang_posts');
  posts.unshift({ id: Date.now(), user: currentUser, content, time: new Date().toISOString(), likes: 0 });
  safeSetItem('duobang_posts', JSON.stringify(posts));
  document.getElementById('postContent').value = ''; renderFeed();
}
function likePost(id) {
  const posts = safeReadArray('duobang_posts');
  const p = posts.find(x => x.id === id); if (p) { p.likes++; safeSetItem('duobang_posts', JSON.stringify(posts)); renderFeed(); }
}
function deletePost(id) {
  let posts = safeReadArray('duobang_posts');
  posts = posts.filter(x => x.id !== id); safeSetItem('duobang_posts', JSON.stringify(posts)); renderFeed();
}
function renderFeed() {
  const posts = safeReadArray('duobang_posts');
  const feed = document.getElementById('feed'); if(!feed) return;
  if (posts.length === 0) { feed.innerHTML = '<p class="feed-empty">No posts yet.</p>'; return; }
  feed.innerHTML = posts.map(p => `
    <div class="card post">
      <div class="post-header">
        <span><strong>${escapeHTML(p.user)}</strong> · ${new Date(p.time).toLocaleDateString()}</span>
        ${currentUser === p.user ? `<button class="small" onclick="deletePost(${p.id})">✕</button>` : ''}
      </div>
      <p>${escapeHTML(p.content)}</p>
      <button class="small" onclick="likePost(${p.id})">👍 ${p.likes}</button>
    </div>`).join('');
}

/* ========== 7. 学习中心与PDF ========== */
const SPM_DATE = new Date('2026-11-20T00:00:00');
function updateCountdown() {
  const el = document.getElementById('spmCountdown');
  if (el) el.textContent = Math.max(0, Math.ceil((SPM_DATE - new Date()) / 86400000));
}
const QUESTIONS = [
  { q: 'What is the function of engine oil?', options: ['Lubricate parts', 'Clean body', 'Increase fuel', 'Boost stereo'], answer: 0 },
  { q: 'Normal engine water temperature?', options: ['40°C', '90°C', '150°C', '200°C'], answer: 1 },
  { q: 'Brake pad replacement thickness?', options: ['< 3mm', '< 10mm', 'Discolored', 'Wet'], answer: 0 }
];
function loadDailyQuestion() {
  dailyQuestion = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
  const qEl = document.getElementById('dailyQuestion'); if(!qEl) return;
  qEl.textContent = dailyQuestion.q;
  const opts = document.getElementById('dailyOptions'); opts.innerHTML = '';
  dailyQuestion.options.forEach((opt, i) => {
    const btn = document.createElement('button'); btn.className = 'answer-btn'; btn.textContent = opt;
    btn.onclick = () => { document.querySelectorAll('#dailyOptions .answer-btn').forEach(b => b.disabled = true); document.getElementById('dailyFeedback').textContent = (i === dailyQuestion.answer) ? '✅' : '❌'; };
    opts.appendChild(btn);
  });
  document.getElementById('dailyFeedback').textContent = '';
}
function startQuiz() {
  quizQuestion = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
  document.getElementById('quizArea').innerHTML = `<p>${quizQuestion.q}</p>${quizQuestion.options.map((opt, i) => `<button class="answer-btn" onclick="this.textContent='${i===quizQuestion.answer?'✅':'❌'}';">${opt}</button>`).join('')}`;
}
const PDF_BOOKS = [
  { title: 'Automotive Basics', category: 'Basic', desc: 'Entry level manual', file: 'pdfs/automotive-basics.pdf' },
  { title: 'Demo PDF', category: 'Demo', desc: 'Online Demo', file: 'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf' },
  { title: 'Malaysia Traffic Rules', category: 'Rules', desc: 'Official traffic regulations', file: 'pdfs/traffic-rules.pdf' },
  { title: 'KPP 驾考官方指南 (2025)', category: 'Rules', desc: '马来西亚驾驶教育课程', file: 'PDF_BOOKS/Buku-KPP-Gabungan-Motokar-Dan-Motosikal.pdf' }
];
function renderPdfLibrary() {
  const list = document.getElementById('pdfList'); if(!list) return;
  const cats = [...new Set(PDF_BOOKS.map(b => b.category))];
  document.getElementById('pdfCats').innerHTML = `<button class="pdf-cat-btn active" onclick="filterPdfCat('', this)">${t('pdfAll')}</button>` + cats.map(c => `<button class="pdf-cat-btn" onclick="filterPdfCat('${c}', this)">${c}</button>`).join('');
  list.innerHTML = PDF_BOOKS.map(b => `
    <div class="result-item" style="display:flex; justify-content:space-between; align-items:center;">
      <div><strong>📕 ${b.title}</strong></div>
      <button class="small" onclick="openPdf('${b.file}', '${b.title}')">${t('pdfRead')}</button>
    </div>`).join('');
}
function filterPdfCat(cat, btn) {
  document.querySelectorAll('.pdf-cat-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active');
  const shown = cat ? PDF_BOOKS.filter(b => b.category === cat) : PDF_BOOKS;
  document.getElementById('pdfList').innerHTML = shown.map(b => `<div class="result-item" style="display:flex; justify-content:space-between;"><strong>📕 ${b.title}</strong><button class="small" onclick="openPdf('${b.file}', '${b.title}')">${t('pdfRead')}</button></div>`).join('');
}
async function openPdf(file, title) {
  const modalEl = document.getElementById('pdfModal');
  document.getElementById('pdfModalTitle').textContent = title; modalEl.style.display = 'flex';
  if (typeof pdfjsLib === 'undefined' || !pdfjsLib || typeof pdfjsLib.getDocument !== 'function') {
    modalEl.style.display = 'none';
    alert('网络未连接，无法加载PDF');
    return;
  }
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    pdfDoc = await pdfjsLib.getDocument(file).promise; pdfPageNum = 1; pdfRender();
  } catch (e) {
    modalEl.style.display = 'none';
    alert(e && e.name === 'MissingPDFException' ? 'PDF not found.' : '网络未连接，无法加载PDF');
  }
}
function closePdfModal() { document.getElementById('pdfModal').style.display = 'none'; pdfDoc = null; }
async function pdfRender() {
  if (!pdfDoc) return;
  const page = await pdfDoc.getPage(pdfPageNum); const viewport = page.getViewport({ scale: 1 });
  const canvas = document.getElementById('pdfCanvas'); canvas.width = viewport.width; canvas.height = viewport.height;
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  document.getElementById('pdfPageInfo').textContent = pdfPageNum + ' / ' + pdfDoc.numPages;
}
function pdfNext() { if (pdfDoc && pdfPageNum < pdfDoc.numPages) { pdfPageNum++; pdfRender(); } }
function pdfPrev() { if (pdfDoc && pdfPageNum > 1) { pdfPageNum--; pdfRender(); } }

/* ========== 8. 地图与OBD ========== */
const SHOPS = [
  { name: 'DuoBang Flagship', lat: 3.1390, lng: 101.6869, phone: '+60123456789', rating: 4.8 },
  { name: 'Lian Sheng Auto', lat: 3.1300, lng: 101.6800, phone: '+60123456788', rating: 4.6 }
];
function loadNearbyMap() {
  if (!document.getElementById('map')) return;
  if (typeof L === 'undefined' || !L || typeof L.map !== 'function') { alert('网络未连接，无法加载地图（Leaflet 未加载）'); return; }
  if (!map) { map = L.map('map').setView([3.1390, 101.6869], 13); L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map); } else { map.invalidateSize(); }
  renderShops();
}
function renderShops() {
  if (!map) return;
  shopMarkers.forEach(m => map.removeLayer(m)); shopMarkers = [];
  const list = document.getElementById('shopList'); if (!list) return;
  list.innerHTML = '';
  SHOPS.forEach(s => {
    shopMarkers.push(L.marker([s.lat, s.lng]).addTo(map).bindPopup(`<b>${s.name}</b>`));
    list.innerHTML += `<div class="result-item"><strong>🔧 ${s.name}</strong><div class="hint">⭐ ${s.rating}</div><a href="tel:${s.phone}" class="small" style="display:inline-block; margin-top:5px;">📞 Call</a></div>`;
  });
}
function connectOBD() { document.getElementById('obdLiveStatus').textContent = 'Searching... (Requires Web Bluetooth)'; }
function searchOBDCode() {
  const code = document.getElementById('obdInput').value.trim().toUpperCase();
  const db = { P0420: 'Catalyst Efficiency Low', P0300: 'Multiple Misfire' };
  document.getElementById('obdResult').innerHTML = db[code] ? `<div class="result-item"><strong>${code}</strong>: ${db[code]}</div>` : `<div class="result-item">Code not found.</div>`;
}

/* ========== 9. 汽车工具API ========== */
function detectLocation() { document.getElementById('locationResult').innerHTML = '<div class="result-item">📍 Kuala Lumpur</div>'; }
function fetchRecalls() { document.getElementById('recallResult').innerHTML = '<div class="result-item">Checking...</div>'; setTimeout(()=>document.getElementById('recallResult').innerHTML = '<div class="result-item">No recalls found.</div>', 500); }
function fetchWeather() { document.getElementById('weatherResult').innerHTML = '<div class="result-item">🌤️ 32°C</div>'; }
function fetchExchangeRate() { document.getElementById('rateResult').innerHTML = '<div class="result-item">💱 1 USD = 4.7 MYR</div>'; }

/* ========== 10. 网站资料 & 时间记录器 ========== */
const SITE_START_DATE = new Date('2024-10-02T00:00:00');   // ← 网站建立日期：10 月 2 日（年份可改）
const TIME_STATS_KEY = 'duobang_time_stats';

function dayKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// 读取本地记录
let timeStats = (function () {
  try {
    const raw = localStorage.getItem(TIME_STATS_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && typeof s.totalSeconds === 'number' && typeof s.todayKey === 'string' && typeof s.todaySeconds === 'number') {
        return s;
      }
    }
  } catch (e) {}
  return { totalSeconds: 0, todayKey: dayKey(new Date()), todaySeconds: 0 };
})();

function saveTimeStats() {
  try { safeSetItem(TIME_STATS_KEY, JSON.stringify(timeStats)); } catch (e) {}
}

// 跨天时自动清空“今日”
function rollToday() {
  const k = dayKey(new Date());
  if (timeStats.todayKey !== k) {
    timeStats.todayKey = k;
    timeStats.todaySeconds = 0;
    saveTimeStats();
  }
}
rollToday();

// 只统计页面处于前台的时间
let visibleSince = document.hidden ? null : performance.now();
let saveCounter = 0;

function accumulateVisibleTime() {
  if (visibleSince == null) return;
  const now = performance.now();
  const add = (now - visibleSince) / 1000;
  if (add > 0) {
    rollToday();
    timeStats.totalSeconds += add;
    timeStats.todaySeconds += add;
  }
  visibleSince = now;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    accumulateVisibleTime();
    visibleSince = null;
    saveTimeStats();
  } else {
    rollToday();
    visibleSince = performance.now();
  }
});
window.addEventListener('pagehide', () => { accumulateVisibleTime(); saveTimeStats(); });
window.addEventListener('beforeunload', () => { accumulateVisibleTime(); saveTimeStats(); });

// 每秒并入一次 + 每 5 秒落盘；弹窗打开时实时刷新
setInterval(() => {
  if (document.hidden) return;
  accumulateVisibleTime();
  if (++saveCounter >= 5) { saveCounter = 0; saveTimeStats(); }
  const modal = document.getElementById('siteInfoModal');
  if (modal && modal.style.display === 'flex') updateSiteInfoDisplay();
}, 1000);

// 计算两个日期之间相差几个月零几天
function diffMonthsDays(from, to) {
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  let anchor = new Date(from.getFullYear(), from.getMonth() + months, from.getDate());
  if (anchor > to) {
    months--;
    anchor = new Date(from.getFullYear(), from.getMonth() + months, from.getDate());
  }
  const days = Math.max(0, Math.floor((to - anchor) / 86400000));
  return { months: Math.max(0, months), days: days };
}

function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return h + ' 小时 ' + m + ' 分 ' + s + ' 秒';
  if (m > 0) return m + ' 分 ' + s + ' 秒';
  return s + ' 秒';
}

function formatMonthsDaysFromSeconds(seconds) {
  const totalDays = seconds / 86400;
  const months = Math.floor(totalDays / 30);
  const days = Math.floor(totalDays % 30);
  return months + ' 个月 ' + days + ' 天';
}

function updateSiteInfoDisplay() {
  const now = new Date();

  const startEl = document.getElementById('infoLaunchDate');
  if (startEl) startEl.textContent =
    SITE_START_DATE.getFullYear() + ' 年 ' + (SITE_START_DATE.getMonth() + 1) + ' 月 ' + SITE_START_DATE.getDate() + ' 日';

  const md = diffMonthsDays(SITE_START_DATE, now);
  const runEl = document.getElementById('infoRunning');
  if (runEl) runEl.textContent = md.months + ' 个月 ' + md.days + ' 天';

  const todayEl = document.getElementById('infoToday');
  if (todayEl) todayEl.textContent = formatDuration(timeStats.todaySeconds);

  const totalEl = document.getElementById('infoTotal');
  if (totalEl) totalEl.textContent =
    formatMonthsDaysFromSeconds(timeStats.totalSeconds) + '（' + formatDuration(timeStats.totalSeconds) + '）';
}

function openSiteInfo(options) {
  rollToday();
  updateSiteInfoDisplay();
  const modal = document.getElementById('siteInfoModal');
  if (!modal) return;
  const heading = modal.querySelector('h3');
  const isTimeRecorder = !!(options && options.mode === 'time');
  if (heading) heading.textContent = isTimeRecorder ? '⏱️ 时间记录器' : '📖 网站资料';
  modal.style.display = 'flex';
}
function closeSiteInfo() {
  const modal = document.getElementById('siteInfoModal');
  if (modal) modal.style.display = 'none';
}
/* 身份工作台入口：同一份在线时长统计，换成「时间记录器」标题 */
function openTimeRecorder() {
  openSiteInfo({ mode: 'time' });
}
window.openTimeRecorder = openTimeRecorder;

/* ========== 10.1 个人画板（首页 · 个人目标） ========== */
const PERSONAL_NOTES_KEY = 'duobang_personal_notes';

function readPersonalNotes() {
  try { return localStorage.getItem(PERSONAL_NOTES_KEY) || ''; } catch (e) { return ''; }
}

function openNotes() {
  const area = document.getElementById('notesInput');
  const modal = document.getElementById('noteModal');
  if (!area || !modal) return;
  area.value = readPersonalNotes();
  const status = document.getElementById('notesStatus');
  if (status) status.textContent = area.value ? '已载入上次保存的内容' : '还没有记录，写下第一句吧';
  modal.style.display = 'flex';
  setTimeout(() => area.focus(), 60);
}

function closeNotes() {
  const modal = document.getElementById('noteModal');
  if (modal) modal.style.display = 'none';
}

function saveNotes() {
  const area = document.getElementById('notesInput');
  const status = document.getElementById('notesStatus');
  if (!area) return false;
  try {
    safeSetItem(PERSONAL_NOTES_KEY, area.value);
    if (status) status.textContent = '✅ 保存成功 · ' + new Date().toLocaleTimeString();
    return true;
  } catch (e) {
    if (status) status.textContent = '⚠️ 保存失败：浏览器本地存储不可用';
    return false;
  }
}

/* ========== 11. 3D 车模（学习区） ========== */
const MODEL_SOURCES = {
  ovium: null,
  khronos: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/ToyCar/glTF-Binary/ToyCar.glb'
};

/* 车模缓存：同一个 URL 只下载/解析一次，切换车模时复用（拷贝一份加入场景） */
const carModelCache = Object.create(null);

function initCar3D() {
  const container = document.getElementById('3d-car-container');
  if (!container || !window.THREE) return;

  // 容器还没有尺寸（tab 未激活）→ 跳过，等下次进入 tab 时再来
  if (container.clientWidth < 2 || container.clientHeight < 2) return;

  // 已创建：只做 resize，不重复创建
  if (threeRenderer) {
    threeRenderer.setSize(container.clientWidth, container.clientHeight);
    if (threeCamera) {
      threeCamera.aspect = container.clientWidth / container.clientHeight;
      threeCamera.updateProjectionMatrix();
    }
    threeRenderer.render(threeScene, threeCamera);
    return;
  }

  // 首次创建
  threeScene = new THREE.Scene();
  threeCamera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
  threeCamera.position.set(3.5, 2, 5); threeCamera.lookAt(0, 0.5, 0);
  threeRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  threeRenderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(threeRenderer.domElement);
  threeScene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const dir = new THREE.DirectionalLight(0xffffff, 0.8); dir.position.set(5, 10, 5); threeScene.add(dir);
  buildDefaultCar();
  threeRenderer.render(threeScene, threeCamera);

  let dragging = false, prevX = 0, rotY = 0;
  const canvas = threeRenderer.domElement;
  canvas.addEventListener('mousedown', e => { dragging = true; prevX = e.clientX; });
  window.addEventListener('mouseup', () => dragging = false);
  window.addEventListener('mousemove', e => {
    if (dragging && threeCar) {
      rotY += (e.clientX - prevX) * 0.01;
      prevX = e.clientX;
      threeCar.rotation.y = rotY;
      threeRenderer.render(threeScene, threeCamera);
    }
  });

  window.addEventListener('resize', duobangThrottle(() => {
    if (!threeRenderer) return;
    const w = container.clientWidth, h = container.clientHeight;
    if (w < 2 || h < 2) return;
    threeRenderer.setSize(w, h);
    threeCamera.aspect = w / h;
    threeCamera.updateProjectionMatrix();
    threeRenderer.render(threeScene, threeCamera);
  }, 200));
}

function buildDefaultCar() {
  if (threeCar) threeScene.remove(threeCar);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 4.4), new THREE.MeshPhongMaterial({ color: 0xe63946 })));
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 1.8), new THREE.MeshPhongMaterial({ color: 0xc1121f })); roof.position.set(0, 1.1, -0.3); group.add(roof);
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.25, 16); const wheelMat = new THREE.MeshPhongMaterial({ color: 0x222222 });
  [[-1.1, 0.42, 1.3], [1.1, 0.42, 1.3], [-1.1, 0.42, -1.3], [1.1, 0.42, -1.3]].forEach(p => { const w = new THREE.Mesh(wheelGeo, wheelMat); w.rotation.z = Math.PI / 2; w.position.set(...p); group.add(w); });
  threeCar = group; threeScene.add(group);
}

function switchCarModel(mode) {
  if (!threeRenderer) initCar3D();
  if (!threeRenderer) return;
  if (!MODEL_SOURCES[mode]) {
    buildDefaultCar();
    threeRenderer.render(threeScene, threeCamera);
    return;
  }
  if (threeCar) { threeScene.remove(threeCar); threeCar = null; }
  const modelUrl = MODEL_SOURCES[mode];
  const cachedModel = carModelCache[modelUrl];
  if (cachedModel) {
    /* 已缓存：直接拷贝一份加入场景，避免重复下载与解析 */
    threeCar = cachedModel.clone(true);
    threeScene.add(threeCar);
    threeRenderer.render(threeScene, threeCamera);
    return;
  }
  const loader = new THREE.GLTFLoader();
  loader.load(modelUrl, gltf => {
    carModelCache[modelUrl] = gltf.scene;
    threeCar = gltf.scene;
    threeScene.add(threeCar);
    threeRenderer.render(threeScene, threeCamera);
  }, undefined, () => {
    /* 下载失败时退回内置车模，避免卡在空场景 */
    if (!threeCar) buildDefaultCar();
    threeRenderer.render(threeScene, threeCamera);
  });
}

/* ========== 11.5 分享码系统（创造者大厅） ========== */
const SHARE_EXCLUDE_KEYS = ['duobang_users', 'duobang_session'];

function collectShareData() {
  const data = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || key.indexOf('duobang_') !== 0) continue;
      if (SHARE_EXCLUDE_KEYS.indexOf(key) !== -1) continue;
      try { data[key] = localStorage.getItem(key); } catch (e) { /* 忽略单键读取失败 */ }
    }
  } catch (e) { /* localStorage 不可用 */ }
  data._v = 1;
  data._t = new Date().toISOString();
  return data;
}

function encodeShare(data) {
  return btoa(encodeURIComponent(JSON.stringify(data)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeShare(code) {
  if (!code) return null;
  try {
    let s = code.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return JSON.parse(decodeURIComponent(atob(s)));
  } catch (e) { return null; }
}

function buildShareUrl() {
  const base = window.location.href.split('?')[0].split('#')[0];
  return base + '?share=' + encodeShare(collectShareData());
}

function openShareModal() {
  const linkEl = document.getElementById('shareLinkText');
  const modal = document.getElementById('shareModal');
  if (!linkEl || !modal) return;
  linkEl.value = buildShareUrl();
  const status = document.getElementById('shareStatus');
  if (status) status.textContent = '';
  modal.style.display = 'flex';
  setTimeout(() => { linkEl.focus(); linkEl.select(); }, 60);
}

function closeShareModal() {
  const modal = document.getElementById('shareModal');
  if (modal) modal.style.display = 'none';
}

function legacyCopyText(text, done, fail) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    ok ? done() : fail();
  } catch (e) { fail(); }
}

function copyShareLink() {
  const linkEl = document.getElementById('shareLinkText');
  const status = document.getElementById('shareStatus');
  if (!linkEl) return;
  const url = linkEl.value;
  const done = () => { if (status) status.textContent = '✅ 已复制到剪贴板，快发给朋友吧！'; };
  const fail = () => { if (status) status.textContent = '⚠️ 自动复制失败，请手动全选链接后复制'; };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done, () => legacyCopyText(url, done, fail));
  } else {
    legacyCopyText(url, done, fail);
  }
}

function applySharedData(data) {
  let wrote = 0;
  Object.keys(data).forEach(key => {
    if (key === '_v' || key === '_t') return;
    if (SHARE_EXCLUDE_KEYS.indexOf(key) !== -1) return;
    try { safeSetItem(key, String(data[key])); wrote++; } catch (e) { /* 忽略单键写入失败 */ }
  });
  return wrote;
}

function handleShareParam() {
  try {
    const qs = new URLSearchParams(window.location.search);
    const code = qs.get('share');
    if (!code) return;
    const data = decodeShare(code);
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      applySharedData(data);
    }
    qs.delete('share');
    const cleanQuery = qs.toString();
    const clean = window.location.pathname + (cleanQuery ? '?' + cleanQuery : '') + window.location.hash;
    window.location.replace(clean || window.location.pathname);
  } catch (e) { /* 解析失败：保持现状，不跳转 */ }
}

/* ========== 11.5 创造模式 · 数据驱动配置（?config= / localStorage） ========== */
const CONFIG_KEY = 'duobang_config';
const CONFIG_MODULES = ['home', 'booking', 'community', 'study', 'tech', 'news', 'map', 'game'];
const CONFIG_DEFAULT = { title: 'DuoBang 多帮', themeColor: '#e63946', maxSpeed: 55, activeModule: 'home' };

function parseConfigJSON(raw) {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw);
    return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : null;
  } catch (e) { return null; }
}

/* 只保留合法字段，脏数据一律丢弃，避免注入样式或拖垮物理引擎 */
function sanitizeConfig(raw) {
  const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  const cfg = {};
  if (typeof src.title === 'string' && src.title.trim()) cfg.title = src.title.trim().slice(0, 80);
  if (typeof src.themeColor === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(src.themeColor.trim())) {
    cfg.themeColor = src.themeColor.trim();
  }
  const spd = Number(src.maxSpeed);
  if (isFinite(spd) && spd > 0) cfg.maxSpeed = Math.max(20, Math.min(400, Math.round(spd)));
  if (typeof src.activeModule === 'string') {
    const m = src.activeModule.trim().toLowerCase();
    if (CONFIG_MODULES.indexOf(m) !== -1) cfg.activeModule = m;
  }
  return cfg;
}

function readStoredConfig() {
  try { return sanitizeConfig(parseConfigJSON(localStorage.getItem(CONFIG_KEY))); }
  catch (e) { return {}; }
}

function saveStoredConfig(cfg) {
  try { safeSetItem(CONFIG_KEY, JSON.stringify(sanitizeConfig(cfg))); return true; }
  catch (e) { return false; }
}

/* #00ff00 → 深一档的 rgb()，用于 --primary-hover */
function shadeColor(hex, factor) {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

/* 主题与标题：同时写到 :root 与 body，暗色模式（body.dark-mode）也不会把主题色盖回去 */
function applyThemeConfig(cfg) {
  const c = cfg || readStoredConfig();
  /* 标签页标题：保留用户自定义标题；默认标题跟随当前界面语言（旧版默认「DuoBang 极速赛车」也归一） */
  let lang = 'zh';
  try {
    if (window.DuoBangI18n && typeof window.DuoBangI18n.lang === 'function') lang = window.DuoBangI18n.lang();
    else lang = localStorage.getItem('duobang_lang') || 'zh';
  } catch (e) {}
  const brandTitle = lang === 'en'
    ? 'DuoBang · 2027 Champion Track Hub'
    : (lang === 'ms' ? 'DuoBang · Hab Sukan Juara 2027' : 'DuoBang · 2027 冠军田径 Hub');
  const isDefaultTitle = !c.title || c.title === 'DuoBang 极速赛车' || c.title === 'DuoBang多帮';
  const nextTitle = isDefaultTitle ? brandTitle : c.title;
  document.title = nextTitle;
  if (c.themeColor) {
    const hover = shadeColor(c.themeColor, 0.82);
    const root = document.documentElement;
    root.style.setProperty('--primary-color', c.themeColor);
    root.style.setProperty('--primary-hover', hover);
    if (document.body) {
      document.body.style.setProperty('--primary-color', c.themeColor);
      document.body.style.setProperty('--primary-hover', hover);
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', c.themeColor);
  }
}

/* 页面加载完成：只应用配置（主题 / 标题），不再按 activeModule 自动跳转。
   路由统一从大厅开始；activeModule 仅保留给用户在「我的程序」里点「运行」时使用。 */
function applyConfig() {
  /* 正在预览他人分享的配置时：保留分享主题，不用本地配置覆盖 */
  if (typeof pendingForkConfig !== 'undefined' && pendingForkConfig && Object.keys(pendingForkConfig).length) {
    applyThemeConfig(pendingForkConfig);
    return pendingForkConfig;
  }
  const cfg = readStoredConfig();
  applyThemeConfig(cfg);
  return cfg;
}

/* ?config= 是 UTF-8 JSON 的标准 base64（btoa 前先转字节，中文标题不会抛错） */
function decodeConfigParam(code) {
  if (!code) return null;
  try {
    const bin = atob(code);
    let text = bin;
    try {
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 0xff;
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e2) { text = bin; }
    return parseConfigJSON(text);
  } catch (e) { return null; }
}

function handleConfigParam() {
  try {
    const qs = new URLSearchParams(window.location.search);
    const code = qs.get('config');
    if (!code) return;
    const incoming = sanitizeConfig(decodeConfigParam(code));
    if (Object.keys(incoming).length) {
      /* 别人分享的配置：只在内存里预览（主题 / 标题），既不写作品库也不覆盖本地配置，更不自动跳模块；
         用户点横幅按钮保存/运行后才由显式操作决定去向 */
      applyThemeConfig(incoming);
      showForkBanner(incoming, incoming.title);
    }
    qs.delete('config');
    const cleanQuery = qs.toString();
    const cleanUrl = window.location.pathname + (cleanQuery ? '?' + cleanQuery : '') + window.location.hash;
    try { window.history.replaceState(null, '', cleanUrl); }
    catch (e) {
      try { window.location.replace(cleanUrl); } catch (e2) { /* 都无法清理时保持现状 */ }
    }
  } catch (e) { /* 解码失败：保持现状，不影响页面 */ }
}

function buildConfigBaseUrl() {
  const loc = window.location;
  return (loc.origin && loc.origin !== 'null')
    ? loc.origin + loc.pathname
    : loc.href.split('?')[0].split('#')[0];
}

function encodeConfigParam(cfg) {
  const jsonStr = JSON.stringify(cfg);
  const bytes = new TextEncoder().encode(jsonStr);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

/* ---------- 创造模式弹窗 ---------- */
function setCreatorStatus(msg) {
  const el = document.getElementById('creatorStatus');
  if (el) el.textContent = msg || '';
}
function setCreatorLink(url) {
  const el = document.getElementById('creatorLinkText');
  if (el) el.value = url || '';
}
function openCreatorModal() {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(openCreatorModal);
    return;
  }
  const modal = document.getElementById('creatorModal');
  const ta = document.getElementById('creatorConfigInput');
  if (!modal || !ta) return;
  const cfg = Object.assign({}, CONFIG_DEFAULT, readStoredConfig());
  const nameEl = document.getElementById('creatorNameInput');
  if (nameEl) nameEl.value = '';
  ta.value = JSON.stringify(cfg, null, 2);
  setCreatorStatus('');
  setCreatorLink('');
  modal.style.display = 'flex';
  /* 轻量 Web IDE：显示后创建 CodeMirror（隐藏时初始化会算错尺寸），再刷新布局与沙盒预览 */
  initUgcEditor();
  setTimeout(applyIdeLayout, 60);
  const ugcNameEl = document.getElementById('ugcNameInput');
  setTimeout(() => {
    if (ugcNameEl) ugcNameEl.focus();
    else if (nameEl) nameEl.focus();
    else ta.focus();
  }, 120);
}
function closeCreatorModal() {
  const modal = document.getElementById('creatorModal');
  if (modal) modal.style.display = 'none';
}
function resetCreatorConfig() {
  const ta = document.getElementById('creatorConfigInput');
  if (!ta) return;
  ta.value = JSON.stringify(CONFIG_DEFAULT, null, 2);
  setCreatorStatus('↺ 已恢复默认配置，点「保存并应用」写入本地');
}

/* 读取 + 校验 textarea：返回 { config } 或 { error } */
function readCreatorConfigInput() {
  const ta = document.getElementById('creatorConfigInput');
  if (!ta) return { error: '找不到配置输入框' };
  const raw = (ta.value || '').trim();
  if (!raw) return { error: '请先输入 JSON 配置' };
  const obj = parseConfigJSON(raw);
  if (!obj) return { error: '❌ JSON 格式有误，请检查引号、逗号与括号' };
  const cfg = sanitizeConfig(obj);
  if (obj.title !== undefined && cfg.title === undefined) return { error: '❌ title 需要是非空字符串' };
  if (obj.themeColor !== undefined && cfg.themeColor === undefined) return { error: '❌ themeColor 需要是 #rrggbb 形式的颜色' };
  if (obj.maxSpeed !== undefined && cfg.maxSpeed === undefined) return { error: '❌ maxSpeed 需要是 20–400 之间的数字（km/h）' };
  if (obj.activeModule !== undefined && cfg.activeModule === undefined) return { error: '❌ activeModule 只支持 home / booking / community / study / tech / news / map / game' };
  if (!Object.keys(cfg).length) return { error: '❌ 至少要包含 title / themeColor / maxSpeed / activeModule 中的一项' };
  return { config: cfg };
}

function saveCreatorConfig() {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(saveCreatorConfig);
    return null;
  }
  const res = readCreatorConfigInput();
  if (res.error) { setCreatorStatus(res.error); return null; }
  const nameEl = document.getElementById('creatorNameInput');
  const rawName = nameEl ? (nameEl.value || '').trim() : '';
  const name = (rawName || res.config.title || '未命名作品').slice(0, 40);
  const id = addToLibrary(name, res.config);
  if (id === null) {
    setCreatorStatus('❌ 保存失败：本地存储不可用（隐私模式或空间已满）');
    return null;
  }
  saveStoredConfig(res.config);
  applyThemeConfig(res.config);
  if (nameEl) nameEl.value = '';
  setCreatorStatus('✅ 「' + name + '」已存入作品库（共 ' + readLibrary().length + ' 个作品），并设为当前生效配置');
  return res.config;
}

function generateConfigLink() {
  const res = readCreatorConfigInput();
  if (res.error) { setCreatorStatus(res.error); setCreatorLink(''); return; }
  saveStoredConfig(res.config);
  applyThemeConfig(res.config);
  const url = buildConfigBaseUrl() + '?config=' + encodeURIComponent(encodeConfigParam(res.config));
  setCreatorLink(url);
  setCreatorStatus('✅ 同步码已生成：在手机或无痕窗口打开该链接，主题 / 标题 / 模块 / 最高时速会自动同步');
  const linkEl = document.getElementById('creatorLinkText');
  if (linkEl) setTimeout(() => { linkEl.focus(); linkEl.select(); }, 60);
}

function copyCreatorLink() {
  const linkEl = document.getElementById('creatorLinkText');
  const url = linkEl ? linkEl.value : '';
  if (!url) { setCreatorStatus('⚠️ 请先点击「生成手机同步码」'); return; }
  const done = () => setCreatorStatus('✅ 链接已复制，发给手机打开即可');
  const fail = () => setCreatorStatus('⚠️ 自动复制失败，请手动全选链接后复制');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done, () => legacyCopyText(url, done, fail));
  } else {
    legacyCopyText(url, done, fail);
  }
}

/* ========== 11.6 我的程序 · 作品库（duobang_library） ========== */
const LIBRARY_KEY = 'duobang_library';
const LIBRARY_MAX = 80;
const CREATOR_TEMPLATES = {
  racing: {
    name: '极速赛车 · 竞速版',
    config: { title: 'DuoBang 极速赛车', themeColor: '#e63946', maxSpeed: 260, activeModule: 'game' }
  },
  circuit: {
    name: '电路实验室 · 安全电压',
    config: { title: 'DuoBang 电路实验室', themeColor: '#0ea5e9', maxSpeed: 80, activeModule: 'study' }
  }
};
let pendingForkConfig = null;
let pendingForkName = '';

function escapeLibText(v) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) { return map[ch]; });
}

function formatLibTime(id) {
  const n = Number(id);
  if (!isFinite(n) || n < 1000000000) return '—';
  const d = new Date(n);
  const p = function (x) { return x < 10 ? '0' + x : '' + x; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

/* 读出作品库：脏数据（缺 config / 非对象）直接丢弃 */
function readLibrary() {
  const out = [];
  try {
    const raw = JSON.parse(localStorage.getItem(LIBRARY_KEY) || '[]');
    if (!Array.isArray(raw)) return out;
    for (let i = 0; i < raw.length; i++) {
      const it = raw[i];
      if (!it || typeof it !== 'object') continue;
      const cfg = sanitizeConfig(it.config);
      if (!Object.keys(cfg).length) continue;
      const idNum = Number(it.id);
      const name = (typeof it.name === 'string' && it.name.trim()) ? it.name.trim() : '未命名作品';
      out.push({ id: isFinite(idNum) && idNum > 0 ? idNum : Date.now() + i, name: name.slice(0, 40), config: cfg });
    }
  } catch (e) { return []; }
  return out;
}

function writeLibrary(list) {
  try {
    safeSetItem(LIBRARY_KEY, JSON.stringify((list || []).slice(0, LIBRARY_MAX)));
    return true;
  } catch (e) { return false; }
}

/* 旧版本 duobang_config 只存一个配置：首次升级时搬进作品库（仅当库键从未存在） */
function migrateLegacyConfig() {
  try {
    if (localStorage.getItem(LIBRARY_KEY) !== null) return false;
    const cfg = sanitizeConfig(parseConfigJSON(localStorage.getItem(CONFIG_KEY)));
    /* 没有旧配置就什么都不写：绝不因为一次分享链接而改动本地存储 */
    if (!Object.keys(cfg).length) return false;
    writeLibrary([{ id: Date.now(), name: (cfg.title || '我的作品').slice(0, 40), config: cfg }]);
    return true;
  } catch (e) { return false; }
}

function addToLibrary(name, cfg) {
  const cleanCfg = sanitizeConfig(cfg);
  if (!Object.keys(cleanCfg).length) return null;
  const list = readLibrary();
  const id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  list.unshift({
    id: id,
    name: ((name || cleanCfg.title || '未命名作品') + '').trim().slice(0, 40) || '未命名作品',
    config: cleanCfg
  });
  if (!writeLibrary(list)) return null;
  renderLibraryGrid();
  return id;
}

function deleteLibraryItem(id) {
  const list = readLibrary();
  const target = list.filter(function (it) { return it.id === id; })[0];
  if (!target) return;
  if (!writeLibrary(list.filter(function (it) { return it.id !== id; }))) {
    setLibraryStatus('❌ 删除失败：本地存储不可用');
    return;
  }
  renderLibraryGrid();
  setLibraryStatus('🗑️ 已删除「' + target.name + '」，剩余 ' + readLibrary().length + ' 个作品');
}

function setLibraryStatus(msg) {
  const el = document.getElementById('libraryStatus');
  if (el) el.textContent = msg || '';
}

/* 运行作品：写入当前生效配置（主题 / 标题 / 限速 / 模块），并跳到对应模块 */
function runLibraryItem(id) {
  const entry = readLibrary().filter(function (it) { return it.id === id; })[0];
  if (!entry) return;
  saveStoredConfig(entry.config);
  applyThemeConfig(entry.config);
  const mod = entry.config.activeModule || 'home';
  setLibraryStatus('▶️ 正在运行「' + entry.name + '」 · 主题 ' + (entry.config.themeColor || '默认') + ' · 限速 ' + (entry.config.maxSpeed || CONFIG_DEFAULT.maxSpeed) + ' km/h');
  if (mod !== 'home') {
    setTimeout(function () { try { showTab(mod); } catch (e) { /* 模块不存在时忽略 */ } }, 120);
  }
}

function renderLibraryGrid() {
  const grid = document.getElementById('libraryGrid');
  if (!grid) return;
  const list = readLibrary();
  const ugcList = readUgcApps();
  const total = list.length + ugcList.length;
  const countEl = document.getElementById('libraryCount');
  if (countEl) countEl.textContent = total + ' 个作品';

  let html = '';
  if (!total) {
    html += '<div class="lib-empty">作品库还是空的 —— 点下面的「➕ 新建空白作品」或「✏️ 新建自定义应用」，保存你的第一个作品吧。</div>';
  }

  /* 自定义应用（UGC）卡片：▶️ 运行 / 🔗 分享 / 🗑️ 删除 */
  for (let u = 0; u < ugcList.length; u++) {
    const app = ugcList[u];
    html += '<article class="lib-card" data-ugc-id="' + app.id + '">'
      + '<div class="lib-card-head">'
      + '<span class="lib-dot" style="background:#8b5cf6"></span>'
      + '<span class="lib-card-name">' + escapeLibText(app.name) + '</span>'
      + '</div>'
      + '<p class="lib-meta">自定义应用 · HTML/JS<br>'
      + '保存于 ' + escapeLibText(formatLibTime(app.createdAt || app.id)) + '</p>'
      + '<div class="lib-actions">'
      + '<button type="button" class="lib-btn lib-btn--run" onclick="runUgcApp(' + app.id + ')">▶️ 运行</button>'
      + '<button type="button" class="lib-btn lib-btn--del" onclick="deleteUgcApp(' + app.id + ')">🗑️ 删除</button>'
      + '</div>'
      + '<div class="lib-actions">'
      + '<button type="button" class="lib-btn" style="flex:1;border-color:rgba(96,165,250,.55);color:#2563eb;" onclick="shareUgcApp(' + app.id + ')">🔗 分享</button>'
      + '</div>'
      + '<div class="lib-actions">'
      + '<button type="button" class="lib-btn" style="flex:1;border-color:rgba(168,85,247,.55);color:#6d28d9;" onclick="publishUgcApp(' + app.id + ')">🌐 发布到广场</button>'
      + '</div></article>';
  }

  html += '<button type="button" class="lib-card lib-card--new" onclick="openCreatorModal()">'
    + '<span aria-hidden="true">➕</span><strong>新建空白作品</strong>'
    + '<small>打开创造模式编辑器</small></button>';
  html += '<button type="button" class="lib-card lib-card--new" onclick="openUgcEditor()">'
    + '<span aria-hidden="true">✏️</span><strong>新建自定义应用</strong>'
    + '<small>HTML / JS · 沙盒运行</small></button>';

  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    const c = it.config;
    const color = c.themeColor || CONFIG_DEFAULT.themeColor;
    const mod = c.activeModule || CONFIG_DEFAULT.activeModule;
    html += '<article class="lib-card" data-lib-id="' + it.id + '">'
      + '<div class="lib-card-head">'
      + '<span class="lib-dot" style="background:' + escapeLibText(color) + '"></span>'
      + '<span class="lib-card-name">' + escapeLibText(it.name) + '</span>'
      + '</div>'
      + '<p class="lib-meta">标题 <strong>' + escapeLibText(c.title || '（默认）') + '</strong><br>'
      + '限速 <strong>' + escapeLibText(c.maxSpeed || CONFIG_DEFAULT.maxSpeed) + '</strong> km/h · 模块 <strong>' + escapeLibText(mod) + '</strong><br>'
      + '保存于 ' + escapeLibText(formatLibTime(it.id)) + '</p>'
      + '<div class="lib-actions">'
      + '<button type="button" class="lib-btn lib-btn--run" onclick="runLibraryItem(' + it.id + ')">▶️ 运行</button>'
      + '<button type="button" class="lib-btn lib-btn--del" onclick="deleteLibraryItem(' + it.id + ')">🗑️ 删除</button>'
      + '</div></article>';
  }
  /* 内容哈希短路：数据没变就不重建 DOM，避免整表闪烁与无谓重排 */
  const libHash = (window.DuoBangPerf && window.DuoBangPerf.markupHash) ? window.DuoBangPerf.markupHash(html) : '';
  if (libHash && grid.getAttribute('data-markup-hash') === libHash) return;
  if (libHash) grid.setAttribute('data-markup-hash', libHash);
  grid.innerHTML = html;
}

/* 创造模式模板：一键填充 textarea（小白也能上手） */
function loadCreatorTemplate(key) {
  const t = CREATOR_TEMPLATES[key];
  if (!t) return;
  const ta = document.getElementById('creatorConfigInput');
  const nameEl = document.getElementById('creatorNameInput');
  if (ta) ta.value = JSON.stringify(t.config, null, 2);
  if (nameEl) nameEl.value = t.name;
  setCreatorLink('');
  setCreatorStatus('✅ 已填入「' + t.name + '」模板，点「💾 保存配置」即可存进作品库');
}

/* ========== 11.7 自定义应用（UGC）：模板库 · 沙盒预览 · 分享码 ==========
   代码只存在本机用户专属键 duobang_ugc_<用户名>；预览与运行都放在 sandbox="allow-scripts allow-popups allow-modals" 的 iframe 里，
   跨域隔离，不会碰到宿主页面的 DOM / localStorage。 */
const UGC_KEY_PREFIX = 'duobang_ugc_';
const UGC_MAX = 50;
const UGC_MAX_CODE = 200000;
const UGC_DEFAULT_CODE = '<h1 style="font-family: system-ui; padding: 12px;">Hello</h1>';
let ugcPreviewTimer = null;
let sharedUgcCode = '';
let sharedUgcName = '';

const UGC_TEMPLATES = {
  stopwatch: {
    name: '极简秒表',
    code: `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>极简秒表</title>
<style>
  body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0}
  h1{font-size:15px;letter-spacing:2px;color:#94a3b8;margin:0 0 6px}
  #time{font-size:44px;font-weight:800;font-variant-numeric:tabular-nums;margin:8px 0 14px}
  .row{display:flex;gap:10px}
  button{border:0;border-radius:999px;padding:10px 22px;font-size:15px;cursor:pointer}
  #start{background:#e11d48;color:#fff}
  #reset{background:transparent;color:#e2e8f0;border:1px solid #475569}
</style></head>
<body>
  <h1>⏱️ 极简秒表</h1>
  <div id="time">0.00s</div>
  <div class="row"><button id="start">开始</button><button id="reset">重置</button></div>
<script>
  var startBtn = document.getElementById('start');
  var resetBtn = document.getElementById('reset');
  var timeEl = document.getElementById('time');
  var timer = null, t0 = 0, elapsed = 0;
  function render() { timeEl.textContent = (elapsed / 1000).toFixed(2) + 's'; }
  function tick() { elapsed = Date.now() - t0; render(); }
  startBtn.onclick = function () {
    if (timer) { clearInterval(timer); timer = null; elapsed = Date.now() - t0; startBtn.textContent = '继续'; }
    else { t0 = Date.now() - elapsed; timer = setInterval(tick, 50); startBtn.textContent = '暂停'; }
  };
  resetBtn.onclick = function () { clearInterval(timer); timer = null; elapsed = 0; t0 = 0; startBtn.textContent = '开始'; render(); };
  render();
<\/script>
</body></html>`
  },
  food: {
    name: '今天吃什么',
    code: `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>今天吃什么</title>
<style>
  body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:system-ui,sans-serif;background:#fff7ed;color:#7c2d12}
  h1{font-size:15px;letter-spacing:1px;margin:0 0 8px;color:#9a3412}
  #food{font-size:42px;font-weight:800;margin:12px 0 18px}
  button{border:0;border-radius:999px;padding:12px 28px;font-size:16px;background:#f97316;color:#fff;cursor:pointer}
</style></head>
<body>
  <h1>🎲 今天吃什么？</h1>
  <div id="food">🤔</div>
  <button id="pick">随机一个</button>
<script>
  var foods = ['火锅', '烧烤', '兰州拉面', '寿司', '麻辣烫', '汉堡', '饺子', '蛋炒饭', '披萨', '沙拉'];
  var foodEl = document.getElementById('food');
  document.getElementById('pick').onclick = function () {
    foodEl.textContent = foods[Math.floor(Math.random() * foods.length)];
  };
<\/script>
</body></html>`
  },
  calculator: {
    name: '简易计算器',
    code: `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>简易计算器</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;background:#1e293b;color:#e2e8f0}
  .calc{width:250px;background:#0f172a;border-radius:18px;padding:14px;box-shadow:0 18px 40px rgba(0,0,0,.45)}
  #screen{min-height:46px;font-size:26px;font-weight:700;text-align:right;padding:6px 8px;word-break:break-all}
  .keys{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px}
  button{border:0;border-radius:12px;padding:14px 0;font-size:17px;background:#1e293b;color:#e2e8f0;cursor:pointer}
  button.op{background:#334155}
  button.eq{background:#e11d48;color:#fff}
</style></head>
<body>
<div class="calc">
  <div id="screen">0</div>
  <div class="keys">
    <button class="op" onclick="press('C')">C</button>
    <button onclick="press('/')">÷</button>
    <button onclick="press('*')">×</button>
    <button class="op" onclick="press('-')">−</button>
    <button onclick="press('7')">7</button>
    <button onclick="press('8')">8</button>
    <button onclick="press('9')">9</button>
    <button class="op" onclick="press('+')">+</button>
    <button onclick="press('4')">4</button>
    <button onclick="press('5')">5</button>
    <button onclick="press('6')">6</button>
    <button onclick="press('.')">.</button>
    <button onclick="press('1')">1</button>
    <button onclick="press('2')">2</button>
    <button onclick="press('3')">3</button>
    <button class="eq" onclick="press('=')">=</button>
    <button onclick="press('0')" style="grid-column:span 2">0</button>
  </div>
</div>
<script>
  var expr = '';
  var screenEl = document.getElementById('screen');
  function upd() { screenEl.textContent = expr || '0'; }
  function press(v) {
    if (v === 'C') { expr = ''; upd(); return; }
    if (v === '=') {
      try {
        var safe = expr.replace(/[^0-9+\\-*/.()]/g, '');
        if (!safe) { return; }
        var res = Function('return (' + safe + ')')();
        expr = String(Math.round(res * 1e10) / 1e10);
      } catch (err) { expr = '错误'; }
      upd();
      return;
    }
    if (expr === '错误') { expr = ''; }
    expr += v;
    upd();
  }
  upd();
<\/script>
</body></html>`
  }
};

function ugcCurrentUser() {
  try { return dashCurrentUser() || ''; } catch (e) { return ''; }
}

/* 读当前用户的自定义应用；脏数据丢弃，代码超长截断 */
function readUgcApps() {
  const user = ugcCurrentUser();
  if (!user) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(UGC_KEY_PREFIX + user) || '[]');
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const it = raw[i];
      if (!it || typeof it !== 'object') continue;
      if (typeof it.code !== 'string' || !it.code.trim()) continue;
      const idNum = Number(it.id);
      out.push({
        id: (isFinite(idNum) && idNum > 0) ? idNum : Date.now() + i,
        name: ((typeof it.name === 'string' && it.name.trim()) ? it.name.trim() : '未命名应用').slice(0, 40),
        code: it.code.slice(0, UGC_MAX_CODE),
        createdAt: Number(it.createdAt) || 0
      });
    }
    return out;
  } catch (e) { return []; }
}

function writeUgcApps(list) {
  const user = ugcCurrentUser();
  if (!user) return false;
  try {
    safeSetItem(UGC_KEY_PREFIX + user, JSON.stringify((list || []).slice(0, UGC_MAX)));
    return true;
  } catch (e) { return false; }
}

function setUgcStatus(msg) {
  const el = document.getElementById('ugcStatus');
  if (el) el.textContent = msg || '';
}

function setUgcShareStatus(msg) {
  const el = document.getElementById('ugcShareStatus');
  if (el) el.textContent = msg || '';
}

function setUgcViewerStatus(msg) {
  const el = document.getElementById('ugcViewerStatus');
  if (el) el.textContent = msg || '';
}

/* ---------- 轻量 Web IDE：CodeMirror 高亮 / 模板 / 实时预览 / 导入文件 / 保存 ---------- */
let ideEditor = null;
let idePreviewTimer = null;
let ideDirty = false;

function ideCodeArea() {
  return document.getElementById('code-editor');
}

/* 统一读写代码：优先 CodeMirror，CDN 不可用时退回原生 textarea */
/* ========== 11.5 媒体库（IndexedDB）：图片 / 音频大文件存储 ========== */
const MEDIA_DB_NAME = 'duobang_media';
const MEDIA_DB_VERSION = 1;
const MEDIA_STORE_NAME = 'media';
const MEDIA_FILE_LIMIT = 8 * 1024 * 1024;
const MEDIA_INLINE_LIMIT = 180000;
const MEDIA_TOKEN_PREFIX = 'duobang-media:';
let mediaDbPromise = null;
const mediaMemCache = Object.create(null);

function mediaDbOpen() {
  if (mediaDbPromise) return mediaDbPromise;
  mediaDbPromise = new Promise(function (resolve, reject) {
    if (!window.indexedDB) { reject(new Error('IndexedDB 不可用')); return; }
    let req;
    try { req = window.indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = function () {
      const db = req.result;
      if (db && !db.objectStoreNames.contains(MEDIA_STORE_NAME)) {
        db.createObjectStore(MEDIA_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error || new Error('IndexedDB 打开失败')); };
  });
  mediaDbPromise.catch(function () { mediaDbPromise = null; });
  return mediaDbPromise;
}

function mediaSave(record) {
  return mediaDbOpen().then(function (db) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
      tx.objectStore(MEDIA_STORE_NAME).put(record);
      tx.oncomplete = function () { resolve(record.id); };
      tx.onerror = function () { reject(tx.error || new Error('媒体写入失败')); };
      tx.onabort = function () { reject(tx.error || new Error('媒体写入被中止')); };
    });
  }).then(function (id) {
    mediaMemCache[record.id] = record.dataUrl;
    return id;
  });
}

function mediaGet(id) {
  if (mediaMemCache[id]) return Promise.resolve(mediaMemCache[id]);
  return mediaDbOpen().then(function (db) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
      const req = tx.objectStore(MEDIA_STORE_NAME).get(id);
      req.onsuccess = function () { resolve(req.result || null); };
      req.onerror = function () { reject(req.error || new Error('媒体读取失败')); };
    });
  }).then(function (rec) {
    if (rec && rec.dataUrl) mediaMemCache[id] = rec.dataUrl;
    return (rec && rec.dataUrl) || '';
  });
}

/* 代码里的 duobang-media:ID 引用 → 完整 Base64（预览与运行前解析） */
function mediaResolveCode(code) {
  const text = code == null ? '' : String(code);
  if (text.indexOf(MEDIA_TOKEN_PREFIX) < 0) return Promise.resolve(text);
  const tokenRe = /duobang-media:([A-Za-z0-9_-]+)/g;
  const ids = [];
  let m;
  while ((m = tokenRe.exec(text)) !== null) {
    if (ids.indexOf(m[1]) < 0) ids.push(m[1]);
  }
  return Promise.all(ids.map(function (id) {
    return mediaGet(id).catch(function () { return ''; });
  })).then(function (urls) {
    const map = Object.create(null);
    ids.forEach(function (id, i) { map[id] = urls[i]; });
    return text.replace(/duobang-media:([A-Za-z0-9_-]+)/g, function (all, id) {
      return map[id] || all;
    });
  });
}

function setMediaFrameCode(frame, code) {
  if (!frame) return;
  const text = code == null ? '' : String(code);
  if (text.indexOf(MEDIA_TOKEN_PREFIX) < 0) { frame.srcdoc = text; return; }
  mediaResolveCode(text).then(function (resolved) {
    frame.srcdoc = resolved;
  }).catch(function () { frame.srcdoc = text; });
}

function triggerMediaPick(kind) {
  const input = document.getElementById(kind === 'audio' ? 'ideAudioInput' : 'ideImageInput');
  if (!input) return;
  try { input.value = ''; } catch (e) { /* 忽略 */ }
  input.click();
}

function insertUgcFragment(fragment) {
  if (ideEditor) {
    try {
      ideEditor.replaceSelection(fragment);
      ideEditor.focus();
      return true;
    } catch (e) { /* 回退到 textarea */ }
  }
  const ta = ideCodeArea();
  if (!ta) return false;
  const start = typeof ta.selectionStart === 'number' ? ta.selectionStart : ta.value.length;
  const end = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : start;
  ta.value = ta.value.slice(0, start) + fragment + ta.value.slice(end);
  try { ta.selectionStart = ta.selectionEnd = start + fragment.length; } catch (e) { /* 忽略 */ }
  ta.focus();
  return true;
}

/* 大图缩到内联额度内（JPEG），失败则返回空串 → 改用引用标记 */
function shrinkImageForInline(dataUrl, budget) {
  return new Promise(function (resolve) {
    if (dataUrl.length <= budget) { resolve(dataUrl); return; }
    if (typeof document === 'undefined') { resolve(''); return; }
    const img = new Image();
    img.onload = function () {
      try {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) { resolve(''); return; }
        const maxDim = 1400;
        if (w > maxDim || h > maxDim) {
          const scale = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        let quality = 0.82;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > budget && quality > 0.4) {
          quality -= 0.12;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(out.length <= budget ? out : '');
      } catch (e) { resolve(''); }
    };
    img.onerror = function () { resolve(''); };
    img.src = dataUrl;
  });
}

function mediaTagHtml(kind, src) {
  if (kind === 'audio') return '<audio controls src="' + src + '"></audio>';
  return '<img src="' + src + '" alt="user-image">';
}

function handleMediaPick(event, kind) {
  const input = event && event.target;
  const file = input && input.files && input.files[0];
  if (input) { try { input.value = ''; } catch (e) { /* 忽略 */ } }
  if (!file) return;
  const label = kind === 'audio' ? '音频' : '图片';
  const expect = kind === 'audio' ? /^audio\//i : /^image\//i;
  if (!expect.test(file.type || '')) { setUgcStatus('❌ 请选择' + label + '文件'); return; }
  if (file.size > MEDIA_FILE_LIMIT) {
    setUgcStatus('⚠️ ' + label + '太大（超过 ' + Math.round(MEDIA_FILE_LIMIT / 1024 / 1024) + 'MB），请压缩后再试');
    return;
  }
  const reader = new FileReader();
  reader.onerror = function () { setUgcStatus('❌ 读取' + label + '失败，请换一个文件再试'); };
  reader.onload = function () {
    const dataUrl = typeof reader.result === 'string' ? reader.result : '';
    if (!/^data:(image|audio)\//i.test(dataUrl)) { setUgcStatus('❌ 这个文件不是有效的' + label); return; }
    const mediaId = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    const code = getUgcCode();
    const room = MEDIA_INLINE_LIMIT - code.length - 120;
    setUgcStatus('⏳ 正在处理' + label + '…');
    const canShrink = kind === 'image' && room >= 20000 && dataUrl.length > room;
    const prepare = canShrink
      ? shrinkImageForInline(dataUrl, room).catch(function () { return ''; })
      : Promise.resolve('');
    prepare.then(function (shrunk) {
      const inlineSrc = dataUrl.length <= room ? dataUrl : (shrunk || '');
      const useInline = !!inlineSrc;
      const src = useInline ? inlineSrc : (MEDIA_TOKEN_PREFIX + mediaId);
      const record = {
        id: mediaId,
        kind: kind,
        name: file.name || (kind + '-' + mediaId),
        type: file.type || '',
        size: file.size || 0,
        dataUrl: inlineSrc || dataUrl,
        createdAt: Date.now()
      };
      mediaSave(record).catch(function () { return null; }).then(function () {
        insertUgcFragment(mediaTagHtml(kind, src));
        markIdeDirty(true);
        updateUgcPreview();
        if (useInline) {
          const kb = Math.max(1, Math.round((inlineSrc.length * 3 / 4) / 1024));
          setUgcStatus('✅ 已插入' + label + '（约 ' + kb + 'KB Base64），已写入代码，并存入本地媒体库（ID: ' + mediaId + '）');
        } else {
          setUgcStatus('🗂️ ' + label + '已存入本地媒体库（ID: ' + mediaId + '，' + Math.max(1, Math.round(file.size / 1024)) + 'KB）。代码里插入的是引用标记，预览与运行时会自动加载完整数据');
        }
      });
    });
  };
  reader.readAsDataURL(file);
}

function getUgcCode() {
  if (ideEditor) {
    try { return ideEditor.getValue() || ''; } catch (e) { /* 忽略 */ }
  }
  const ta = ideCodeArea();
  return ta ? (ta.value || '') : '';
}

function setUgcCode(code) {
  const text = code == null ? '' : String(code);
  const ta = ideCodeArea();
  if (ideEditor) {
    try { ideEditor.setValue(text); } catch (e) { /* 忽略 */ }
  } else if (ta) {
    ta.value = text;
  }
  markIdeDirty(false);
}

function markIdeDirty(dirty) {
  ideDirty = !!dirty;
  const el = document.getElementById('ideDirty');
  if (el) el.hidden = !ideDirty;
}

function applyIdeLayout() {
  if (!ideEditor) return;
  try {
    ideEditor.setSize('100%', '100%');
    ideEditor.refresh();
  } catch (e) { /* 忽略 */ }
}

/* 500ms 防抖：停止输入后再刷新右侧沙盒预览 */
function scheduleUgcPreview(delay) {
  clearTimeout(idePreviewTimer);
  idePreviewTimer = setTimeout(updateUgcPreview, typeof delay === 'number' ? delay : 500);
}

function updateUgcPreview() {
  const frame = document.getElementById('preview-iframe');
  if (!frame) return;
  const code = getUgcCode();
  if (!code.trim()) {
    frame.srcdoc = '<!DOCTYPE html><html><body style="margin:0;padding:16px;font-family:system-ui;color:#94a3b8">在这里写 HTML / JS，预览会实时更新…</body></html>';
    return;
  }
  setMediaFrameCode(frame, code);
}

function initUgcEditor() {
  const ta = ideCodeArea();
  if (!ta) return;
  if (!getUgcCode().trim()) setUgcCode(UGC_DEFAULT_CODE);
  if (!ideEditor && window.CodeMirror) {
    try {
      ideEditor = window.CodeMirror.fromTextArea(ta, {
        theme: 'dracula',
        mode: 'htmlmixed',
        lineNumbers: true,
        lineWrapping: true,
        tabSize: 2,
        indentUnit: 2
      });
      ideEditor.on('change', function () {
        markIdeDirty(true);
        scheduleUgcPreview(500);
      });
      applyIdeLayout();
    } catch (e) {
      ideEditor = null;
    }
  }
  if (!ideEditor && ta.getAttribute('data-ide-bound') !== '1') {
    /* 离线兜底：CDN 加载失败时仍是可输入的代码框，并保持实时预览 */
    ta.setAttribute('data-ide-bound', '1');
    ta.addEventListener('input', function () {
      markIdeDirty(true);
      scheduleUgcPreview(500);
    });
  }
  if (!window.__ideResizeBound) {
    window.__ideResizeBound = true;
    window.addEventListener('resize', duobangThrottle(applyIdeLayout, 200));
  }
  setUgcStatus('');
  updateUgcPreview();
}

function onIdeTemplateChange(value) {
  const select = document.getElementById('ideTemplateSelect');
  if (select) select.value = '';
  if (value) loadUgcTemplate(value);
}

function triggerIdeImport() {
  const input = document.getElementById('ideFileInput');
  if (!input) return;
  try { input.value = ''; } catch (e) { /* 忽略 */ }
  input.click();
}

function handleIdeFileImport(event) {
  const input = event && event.target;
  const file = input && input.files && input.files[0];
  if (!file) return;
  if (file.size > UGC_MAX_CODE) {
    setUgcStatus('⚠️ 文件太大（超过 200KB），请精简后再导入');
    return;
  }
  const reader = new FileReader();
  reader.onload = function () {
    const text = typeof reader.result === 'string' ? reader.result : '';
    setUgcCode(text);
    updateUgcPreview();
    const nameEl = document.getElementById('ugcNameInput');
    if (nameEl && !nameEl.value.trim()) {
      nameEl.value = file.name.replace(/\.[^.]+$/, '').slice(0, 40);
    }
    markIdeDirty(true);
    setUgcStatus('📂 已导入「' + file.name + '」（' + text.length + ' 字符），右侧预览已更新');
  };
  reader.onerror = function () {
    setUgcStatus('❌ 读取文件失败，请换一个文件再试');
  };
  try {
    reader.readAsText(file, 'utf-8');
  } catch (e) {
    setUgcStatus('❌ 读取文件失败，请换一个文件再试');
  }
}

function loadUgcTemplate(key) {
  const t = UGC_TEMPLATES[key];
  if (!t) return;
  setUgcCode(t.code);
  const nameEl = document.getElementById('ugcNameInput');
  if (nameEl) nameEl.value = t.name;
  updateUgcPreview();
  markIdeDirty(true);
  setUgcStatus('✅ 已载入「' + t.name + '」模板：右侧预览可以直接操作，点「💾 保存应用」即可收藏');
}

function resetUgcEditor() {
  setUgcCode('');
  updateUgcPreview();
  markIdeDirty(false);
  setUgcStatus('已清空代码，可以重新写或再载入一个模板');
}

function saveUgcApp() {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(saveUgcApp);
    return null;
  }
  const user = ugcCurrentUser();
  if (!user) { setUgcStatus('⚠️ 请先登录后再保存自定义应用'); return null; }
  const nameEl = document.getElementById('ugcNameInput');
  const code = getUgcCode();
  if (!code.trim()) { setUgcStatus('⚠️ 代码是空的：先写点 HTML / JS，或点上面的模板'); return null; }
  if (code.length > UGC_MAX_CODE) { setUgcStatus('⚠️ 代码太长（超过 200KB），存不下'); return null; }
  const rawName = nameEl ? (nameEl.value || '').trim() : '';
  const name = (rawName || '我的自定义应用').slice(0, 40);
  const list = readUgcApps();
  const id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  list.unshift({ id: id, name: name, code: code, createdAt: Date.now() });
  if (!writeUgcApps(list)) { setUgcStatus('❌ 保存失败：本地存储不可用（隐私模式或空间已满）'); return null; }
  if (nameEl) nameEl.value = '';
  setUgcStatus('✅ 「' + name + '」已保存到「📁 我的程序」（共 ' + readUgcApps().length + ' 个自定义应用）');
  try { renderLibraryGrid(); } catch (e) { /* 作品库未就绪时忽略 */ }
  try { renderMyApps(); } catch (e) { /* 大厅应用区未就绪时忽略 */ }
  return id;
}

function openUgcEditor() {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(openUgcEditor);
    return;
  }
  openCreatorModal();
  setTimeout(function () {
    const el = document.getElementById('ugcNameInput');
    if (el) {
      try { el.scrollIntoView({ behavior: 'auto', block: 'center' }); } catch (e) { /* 忽略 */ }
      el.focus();
    }
  }, 120);
}

/* ---------- 运行 / 删除 ---------- */
function runUgcApp(id) {
  const app = readUgcApps().filter(function (it) { return it.id === id; })[0];
  if (!app) return;
  openUgcViewer(app.code, app.name, false);
}

function deleteUgcApp(id) {
  const list = readUgcApps();
  const target = list.filter(function (it) { return it.id === id; })[0];
  if (!target) return;
  if (!writeUgcApps(list.filter(function (it) { return it.id !== id; }))) {
    setLibraryStatus('❌ 删除失败：本地存储不可用');
    return;
  }
  try { renderLibraryGrid(); } catch (e) { /* 忽略 */ }
  try { renderMyApps(); } catch (e) { /* 忽略 */ }
  setLibraryStatus('🗑️ 已删除自定义应用「' + target.name + '」');
}

/* ---------- 全屏运行 / 查看分享 ---------- */
function openUgcViewer(code, name, isShared) {
  const modal = document.getElementById('ugcViewerModal');
  const frame = document.getElementById('ugcViewerFrame');
  const title = document.getElementById('ugcViewerTitle');
  const hint = document.getElementById('ugcViewerHint');
  const saveBtn = document.getElementById('ugcViewerSaveBtn');
  if (!modal || !frame) return;
  sharedUgcCode = isShared ? (code || '') : '';
  sharedUgcName = (name || '自定义应用').slice(0, 40);
  setMediaFrameCode(frame, code || '');
  if (title) title.textContent = '▶️ ' + sharedUgcName;
  if (hint) {
    hint.textContent = isShared
      ? '这是朋友分享给你的专属应用，你可以将它保存到你的程序库中'
      : '在沙盒 iframe 中运行（sandbox="allow-scripts allow-popups allow-modals"），不会影响本页面';
  }
  if (saveBtn) {
    saveBtn.style.display = isShared ? '' : 'none';
    saveBtn.disabled = false;
  }
  setUgcViewerStatus('');
  modal.style.display = 'flex';
}

function closeUgcViewer(clearParam) {
  const modal = document.getElementById('ugcViewerModal');
  const frame = document.getElementById('ugcViewerFrame');
  if (modal) modal.style.display = 'none';
  if (frame) frame.srcdoc = '';
  sharedUgcCode = '';
  sharedUgcName = '';
  if (clearParam) removeUgcParam();
}

function removeUgcParam() {
  try {
    const qs = new URLSearchParams(window.location.search);
    if (!qs.has('ugc')) return;
    qs.delete('ugc');
    const q = qs.toString();
    window.history.replaceState(null, '', window.location.pathname + (q ? '?' + q : '') + window.location.hash);
  } catch (e) { /* 清理失败不影响页面 */ }
}

function saveSharedUgc() {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(saveSharedUgc);
    return null;
  }
  const user = ugcCurrentUser();
  if (!user) { setUgcViewerStatus('⚠️ 请先登录后再保存到你的程序库'); return null; }
  if (!sharedUgcCode) { setUgcViewerStatus('⚠️ 没有可保存的代码'); return null; }
  const list = readUgcApps();
  const name = sharedUgcName || '朋友分享的应用';
  list.unshift({ id: Date.now() * 1000 + Math.floor(Math.random() * 1000), name: name, code: sharedUgcCode, createdAt: Date.now() });
  if (!writeUgcApps(list)) { setUgcViewerStatus('❌ 保存失败：本地存储不可用'); return null; }
  const saveBtn = document.getElementById('ugcViewerSaveBtn');
  if (saveBtn) saveBtn.disabled = true;
  setUgcViewerStatus('✅ 已保存到「📁 我的程序」，可以在那里再次运行或分享');
  try { renderLibraryGrid(); } catch (e) { /* 忽略 */ }
  try { renderMyApps(); } catch (e) { /* 忽略 */ }
  return true;
}

/* ========== 12. UGC 应用桌面（大厅图标 + 全屏沉浸运行） ========== */
const MY_APP_EMOJI_RULES = [
  ['秒表', '⏱️'], ['计时', '⏱️'], ['时钟', '🕒'], ['倒计时', '⏳'],
  ['计算器', '🧮'], ['计算', '🧮'],
  ['吃', '🍜'], ['食', '🍱'], ['菜', '🍳'],
  ['画', '🎨'], ['图', '🖼️'],
  ['游戏', '🎮'], ['game', '🎮'],
  ['音乐', '🎵'], ['歌', '🎧'],
  ['天气', '⛅'], ['地图', '🗺️'], ['笔记', '📝'], ['待办', '✅'], ['清单', '✅'],
  ['日历', '📅'], ['番茄', '🍅'], ['骰', '🎲'], ['随机', '🎲'], ['抽签', '🎲'],
  ['翻译', '🌐'], ['密码', '🔐'], ['字', '🔤']
];

function myAppEmoji(name) {
  const text = String(name || '');
  const lower = text.toLowerCase();
  for (let i = 0; i < MY_APP_EMOJI_RULES.length; i++) {
    if (lower.indexOf(MY_APP_EMOJI_RULES[i][0].toLowerCase()) >= 0) return MY_APP_EMOJI_RULES[i][1];
  }
  return '🧩';
}

/* 遍历当前用户的 UGC，渲染成大厅里的方形应用图标 */
function renderMyApps() {
  const grid = document.getElementById('myAppsGrid');
  const countEl = document.getElementById('myAppsCount');
  const emptyEl = document.getElementById('myAppsEmpty');
  if (!grid) return;
  let apps = [];
  try { apps = readUgcApps(); } catch (e) { apps = []; }
  if (countEl) countEl.textContent = apps.length + ' 个应用';
  if (emptyEl) emptyEl.classList.toggle('auth-hidden', apps.length > 0);
  let html = '';
  for (let i = 0; i < apps.length; i++) {
    const app = apps[i];
    html += '<button type="button" class="myapp" data-ugc-app-id="' + app.id + '" onclick="openUgcDesktop(' + app.id + ')" title="' + escapeLibText(app.name) + ' ｜ 点击全屏运行">'
      + '<span class="myapp-icon" aria-hidden="true">' + myAppEmoji(app.name) + '</span>'
      + '<span class="myapp-name">' + escapeLibText(app.name) + '</span>'
      + '</button>';
  }
  grid.innerHTML = html;
}

/* 全屏沉浸运行：隐藏所有侧边栏与面板，iframe 铺满整个窗口 */
function openUgcDesktopApp(code, titleText, backLabel) {
  const wrap = document.getElementById('ugcDesktop');
  const frame = document.getElementById('ugcDesktopFrame');
  const title = document.getElementById('ugcDesktopTitle');
  const back = document.getElementById('ugcDesktopBack');
  if (!wrap || !frame) return;
  setMediaFrameCode(frame, code || '');
  if (title) title.textContent = titleText || '应用';
  if (back) back.textContent = backLabel || '← 返回桌面';
  wrap.classList.add('ugc-desktop-open');
  wrap.setAttribute('aria-hidden', 'false');
  document.body.classList.add('ugc-desktop-open');
  if (back) { try { back.focus(); } catch (e) { /* 忽略 */ } }
}

function openUgcDesktop(id) {
  const app = readUgcApps().filter(function (it) { return it.id === id; })[0];
  if (!app) return;
  openUgcDesktopApp(app.code, myAppEmoji(app.name) + ' ' + app.name, '← 返回桌面');
}

function closeUgcDesktop() {
  const wrap = document.getElementById('ugcDesktop');
  const frame = document.getElementById('ugcDesktopFrame');
  const back = document.getElementById('ugcDesktopBack');
  if (wrap) { wrap.classList.remove('ugc-desktop-open'); wrap.setAttribute('aria-hidden', 'true'); }
  if (frame) frame.srcdoc = '';
  if (back) back.textContent = '← 返回桌面';
  document.body.classList.remove('ugc-desktop-open');
  try { setPlazaStatus(''); } catch (e) { /* 广场状态清理失败时忽略 */ }
}

function isUgcDesktopOpen() {
  const wrap = document.getElementById('ugcDesktop');
  return !!(wrap && wrap.classList.contains('ugc-desktop-open'));
}

/* ========== 12.5 应用广场（Discover）：发布 / 试玩 / 克隆 ==========
   广场池存在共享键 duobang_plaza（JSON 数组），只存 { id, ugcId, title, author, code, publishedAt }。
   发布与克隆都需要登录；试玩沿用全屏 iframe（sandbox="allow-scripts allow-popups allow-modals"）逻辑。 */
const PLAZA_KEY = 'duobang_plaza';
const PLAZA_MAX = 200;
let pendingForkPub = null;

function readPlaza() {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAZA_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const it = raw[i];
      if (!it || typeof it !== 'object') continue;
      if (typeof it.code !== 'string' || !it.code.trim()) continue;
      const idNum = Number(it.id);
      out.push({
        id: (isFinite(idNum) && idNum > 0) ? idNum : (Date.now() + i),
        ugcId: Number(it.ugcId) || 0,
        title: ((typeof it.title === 'string' && it.title.trim()) ? it.title.trim() : '未命名应用').slice(0, 40),
        author: ((typeof it.author === 'string' && it.author.trim()) ? it.author.trim() : '匿名创作者').slice(0, 40),
        code: it.code.slice(0, UGC_MAX_CODE),
        publishedAt: Number(it.publishedAt) || 0
      });
    }
    return out;
  } catch (e) { return []; }
}

function writePlaza(list) {
  try {
    safeSetItem(PLAZA_KEY, JSON.stringify((list || []).slice(0, PLAZA_MAX)));
    return true;
  } catch (e) { return false; }
}

function setPlazaStatus(msg) {
  const el = document.getElementById('plazaStatus');
  if (el) el.textContent = msg || '';
}

function setForkNameStatus(msg) {
  const el = document.getElementById('forkNameStatus');
  if (el) el.textContent = msg || '';
}

/* 我的程序里的 UGC 卡片 → 发布到广场 */
function publishUgcApp(id) {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(function () { publishUgcApp(id); });
    return;
  }
  const user = ugcCurrentUser();
  if (!user) { setLibraryStatus('⚠️ 请先登录后再发布到应用广场'); return; }
  const app = readUgcApps().filter(function (it) { return it.id === id; })[0];
  if (!app) return;
  const plaza = readPlaza();
  const nameKey = app.name.trim().toLowerCase();
  const dup = plaza.filter(function (p) {
    return (Number(p.ugcId) === Number(app.id)) || (p.title.trim().toLowerCase() === nameKey);
  })[0];
  if (dup) {
    setLibraryStatus('ℹ️ 已经发布过啦：「' + app.name + '」已经在应用广场里了');
    return;
  }
  plaza.unshift({
    id: Date.now() * 1000 + Math.floor(Math.random() * 1000),
    ugcId: app.id,
    title: app.name,
    author: user,
    code: app.code,
    publishedAt: Date.now()
  });
  if (!writePlaza(plaza)) {
    setLibraryStatus('❌ 发布失败：本地存储不可用（隐私模式或空间已满）');
    return;
  }
  setLibraryStatus('🌐 发布成功！「' + app.name + '」已经出现在应用广场，点顶部 🌐 去看看');
  try { renderPlaza(); } catch (e) { /* 广场未就绪时忽略 */ }
  try { renderLibraryGrid(); } catch (e) { /* 忽略 */ }
}

/* 广场卡片网格 */
function renderPlaza() {
  const grid = document.getElementById('plazaGrid');
  const countEl = document.getElementById('plazaCount');
  if (!grid) return;
  const list = readPlaza();
  if (countEl) countEl.textContent = list.length + ' 个作品';
  let html = '';
  if (!list.length) {
    html += '<div class="lib-empty">广场还空着 —— 去「📁 我的程序」里点一张自定义应用卡片上的「🌐 发布到广场」，成为第一个晒作品的人吧。</div>';
  }
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    html += '<article class="plaza-card" data-plaza-id="' + item.id + '">'
      + '<div class="plaza-card-head">'
      + '<span class="plaza-icon" aria-hidden="true">' + myAppEmoji(item.title) + '</span>'
      + '<div class="plaza-card-title">'
      + '<strong>' + escapeLibText(item.title) + '</strong>'
      + '<span class="plaza-author">by ' + escapeLibText(item.author) + '</span>'
      + '</div>'
      + '</div>'
      + '<p class="lib-meta">发布于 ' + escapeLibText(formatLibTime(item.publishedAt || item.id)) + '</p>'
      + '<div class="lib-actions">'
      + '<button type="button" class="lib-btn lib-btn--run" onclick="playPlazaApp(' + item.id + ')">▶️ 试玩</button>'
      + '<button type="button" class="lib-btn" style="border-color:rgba(168,85,247,.55);color:#7c3aed;" onclick="openForkPlazaApp(' + item.id + ')">🍴 克隆</button>'
      + '</div></article>';
  }
  /* 内容哈希短路：广场数据没变就不重建 DOM */
  const plazaHash = (window.DuoBangPerf && window.DuoBangPerf.markupHash) ? window.DuoBangPerf.markupHash(html) : '';
  if (plazaHash && grid.getAttribute('data-markup-hash') === plazaHash) return;
  if (plazaHash) grid.setAttribute('data-markup-hash', plazaHash);
  grid.innerHTML = html;
}

/* 试玩：复用全屏 iframe，左上角显示「退出试玩」 */
function playPlazaApp(id) {
  const item = readPlaza().filter(function (p) { return p.id === id; })[0];
  if (!item) return;
  openUgcDesktopApp(item.code, myAppEmoji(item.title) + ' ' + item.title + ' · by ' + item.author, '← 退出试玩');
  setPlazaStatus('▶️ 正在试玩「' + item.title + '」· 点左上角「← 退出试玩」或按 Esc 返回广场');
}

/* 克隆：先弹重命名输入框 */
function openForkPlazaApp(id) {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(function () { openForkPlazaApp(id); });
    return;
  }
  const item = readPlaza().filter(function (p) { return p.id === id; })[0];
  if (!item) return;
  const modal = document.getElementById('forkNameModal');
  const input = document.getElementById('forkNameInput');
  const desc = document.getElementById('forkNameDesc');
  if (!modal || !input) return;
  pendingForkPub = item;
  input.value = (item.title + '-副本').slice(0, 40);
  if (desc) desc.textContent = '将克隆「' + item.title + '」（by ' + item.author + '）到你的程序库，可以改个名字：';
  setForkNameStatus('');
  modal.style.display = 'flex';
  setTimeout(function () {
    try { input.focus(); input.select(); } catch (e) { /* 忽略 */ }
  }, 60);
}

function closeForkNameModal() {
  const modal = document.getElementById('forkNameModal');
  if (modal) modal.style.display = 'none';
  pendingForkPub = null;
  setForkNameStatus('');
}

function confirmForkPlazaApp() {
  const item = pendingForkPub;
  if (!item) { closeForkNameModal(); return; }
  const input = document.getElementById('forkNameInput');
  const rawName = input ? (input.value || '').trim() : '';
  const name = (rawName || (item.title + '-副本')).slice(0, 40);
  const list = readUgcApps();
  if (list.length >= UGC_MAX) {
    setForkNameStatus('⚠️ 你的程序库已满（最多 ' + UGC_MAX + ' 个自定义应用），先删掉几个再克隆');
    return;
  }
  list.unshift({
    id: Date.now() * 1000 + Math.floor(Math.random() * 1000),
    name: name,
    code: item.code,
    createdAt: Date.now()
  });
  if (!writeUgcApps(list)) {
    setForkNameStatus('❌ 克隆失败：本地存储不可用（隐私模式或空间已满）');
    return;
  }
  closeForkNameModal();
  setPlazaStatus('✅ 克隆成功，已存入你的程序库！');
  try { renderLibraryGrid(); } catch (e) { /* 忽略 */ }
  try { renderMyApps(); } catch (e) { /* 忽略 */ }
  showTab('library');
  setLibraryStatus('✅ 克隆成功，已存入你的程序库！「' + name + '」可以在这里二次编辑和保存');
}

/* Esc：优先关闭克隆重命名框（其余层级由数据管理的 Esc 逻辑处理） */
document.addEventListener('keydown', function (event) {
  if (event.key !== 'Escape') return;
  const modal = document.getElementById('forkNameModal');
  if (modal && modal.style.display === 'flex') {
    closeForkNameModal();
  }
});

/* ========== 13. 数据管理：备份（导出）/ 恢复（导入） ========== */
const DATA_KEY_PREFIX = 'duobang_';
const DATA_IMPORT_MAX = 10 * 1024 * 1024; /* 单个备份文件上限 10MB */
let pendingImportData = null;

function setDataManagerStatus(msg) {
  const el = document.getElementById('dataManagerStatus');
  if (el) el.textContent = msg || '';
}

function openDataManager() {
  const modal = document.getElementById('dataManagerModal');
  if (!modal) return;
  setDataManagerStatus('');
  modal.style.display = 'flex';
}

function closeDataManager() {
  const modal = document.getElementById('dataManagerModal');
  if (modal) modal.style.display = 'none';
}

/* 收集所有 duobang_ 开头的本地数据 */
function collectDuobangData() {
  const data = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || key.indexOf(DATA_KEY_PREFIX) !== 0) continue;
      data[key] = localStorage.getItem(key);
    }
  } catch (e) { /* 隐私模式等场景忽略 */ }
  return data;
}

function backupFileName() {
  const d = new Date();
  const pad = function (n) { return String(n).padStart(2, '0'); };
  const stamp = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
  let user = '';
  try { user = dashCurrentUser() || ''; } catch (e) { user = ''; }
  const safeUser = user.replace(/[^\w\u4e00-\u9fa5-]+/g, '').slice(0, 24) || 'guest';
  return 'duobang-backup-' + safeUser + '-' + stamp + '.json';
}

function exportAllData() {
  const data = collectDuobangData();
  const keys = Object.keys(data);
  if (!keys.length) {
    setDataManagerStatus('⚠️ 本机还没有任何 duobang_ 开头的本地数据，先玩一玩或保存一个应用再来备份');
    return;
  }
  const pack = {
    app: 'DuoBang',
    type: 'duobang-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    user: (function () { try { return dashCurrentUser() || ''; } catch (e) { return ''; } })(),
    count: keys.length,
    data: data
  };
  let text = '';
  try { text = JSON.stringify(pack, null, 2); } catch (e) {
    setDataManagerStatus('❌ 导出失败：数据结构异常');
    return;
  }
  let url = '';
  try {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setDataManagerStatus('📤 已导出 ' + keys.length + ' 项数据（约 ' + Math.max(1, Math.round(blob.size / 1024)) + ' KB）：' + a.download);
  } catch (e) {
    setDataManagerStatus('❌ 导出失败：浏览器阻止了下载');
  } finally {
    if (url) setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* 忽略 */ } }, 1500);
  }
}

function triggerImportData() {
  const input = document.getElementById('importDataInput');
  if (!input) return;
  input.value = '';
  input.click();
}

function openImportConfirm(payload) {
  pendingImportData = payload;
  const modal = document.getElementById('importConfirmModal');
  const detail = document.getElementById('importConfirmDetail');
  const btn = document.getElementById('importConfirmBtn');
  if (detail) {
    detail.textContent = '备份文件包含 ' + payload.count + ' 项数据'
      + (payload.user ? '（导出账号：' + payload.user + '）' : '')
      + (payload.exportedAt ? ' · 导出时间 ' + payload.exportedAt : '')
      + '。确认后会先清空本机所有 duobang_ 数据，再写入备份内容，并自动刷新页面。';
  }
  if (btn) btn.disabled = false;
  if (modal) modal.style.display = 'flex';
}

function closeImportConfirm() {
  const modal = document.getElementById('importConfirmModal');
  if (modal) modal.style.display = 'none';
  pendingImportData = null;
}

function handleImportFile(event) {
  const input = event && event.target;
  const file = input && input.files && input.files[0];
  if (!file) return;
  if (file.size > DATA_IMPORT_MAX) {
    setDataManagerStatus('⚠️ 文件太大（超过 10MB），请确认是 DuoBang 的备份文件');
    if (input) input.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = function () {
    let parsed = null;
    try { parsed = JSON.parse(String(reader.result || '')); } catch (e) {
      setDataManagerStatus('❌ 导入失败：文件不是有效的 JSON');
      if (input) input.value = '';
      return;
    }
    const source = (parsed && parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)) ? parsed.data : parsed;
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      setDataManagerStatus('❌ 导入失败：文件结构不正确（应包含 data 对象）');
      if (input) input.value = '';
      return;
    }
    const data = {};
    let count = 0;
    Object.keys(source).forEach(function (key) {
      const value = source[key];
      if (key.indexOf(DATA_KEY_PREFIX) !== 0) return;
      if (typeof value !== 'string') return;
      data[key] = value;
      count += 1;
    });
    if (!count) {
      setDataManagerStatus('❌ 导入失败：文件里没有找到 duobang_ 开头的数据');
      if (input) input.value = '';
      return;
    }
    setDataManagerStatus('📥 已读取 ' + count + ' 项数据，请确认导入');
    openImportConfirm({
      data: data,
      count: count,
      user: (parsed && typeof parsed.user === 'string') ? parsed.user : '',
      exportedAt: (parsed && typeof parsed.exportedAt === 'string') ? parsed.exportedAt : ''
    });
    if (input) input.value = '';
  };
  reader.onerror = function () {
    setDataManagerStatus('❌ 读取文件失败，请换一个文件再试');
    if (input) input.value = '';
  };
  reader.readAsText(file, 'utf-8');
}

function confirmImportData() {
  const payload = pendingImportData;
  if (!payload) return;
  const btn = document.getElementById('importConfirmBtn');
  if (btn) btn.disabled = true;
  try {
    const keys = Object.keys(payload.data);
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.indexOf(DATA_KEY_PREFIX) === 0) toRemove.push(key);
    }
    for (let i = 0; i < toRemove.length; i++) localStorage.removeItem(toRemove[i]);
    for (let i = 0; i < keys.length; i++) {
      safeSetItem(keys[i], payload.data[keys[i]]);
    }
  } catch (e) {
    setDataManagerStatus('❌ 导入失败：本地存储不可用（隐私模式或空间已满）');
    if (btn) btn.disabled = false;
    return;
  }
  pendingImportData = null;
  closeImportConfirm();
  closeDataManager();
  setDataManagerStatus('');
  location.reload();
}

/* Esc：先关全屏应用，再关导入确认，最后关数据管理面板 */
document.addEventListener('keydown', function (event) {
  if (event.key !== 'Escape' && event.key !== 'Esc') return;
  if (isUgcDesktopOpen()) { closeUgcDesktop(); return; }
  const confirmModal = document.getElementById('importConfirmModal');
  if (confirmModal && confirmModal.style.display === 'flex') { closeImportConfirm(); return; }
  const dataModal = document.getElementById('dataManagerModal');
  if (dataModal && dataModal.style.display === 'flex') { closeDataManager(); }
});

/* ---------- 分享码：代码 → Base64 → ?ugc= ---------- */
function base64EncodeUtf8(text) {
  const bytes = new TextEncoder().encode(String(text));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64DecodeUtf8(code) {
  const bin = atob(String(code || ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 0xff;
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function buildUgcShareUrl(code) {
  const base = (typeof buildConfigBaseUrl === 'function')
    ? buildConfigBaseUrl()
    : (window.location.origin + window.location.pathname);
  return base + '?ugc=' + base64EncodeUtf8(code);
}

/* 链接分享的地址长度上限：超过它主流浏览器地址栏/复制都会出问题，改用备份导出 */
const UGC_SHARE_URL_LIMIT = 8000;

function shareUgcApp(id) {
  const app = readUgcApps().filter(function (it) { return it.id === id; })[0];
  if (!app) return;
  const url = buildUgcShareUrl(app.code);
  const input = document.getElementById('ugcShareLinkText');
  const modal = document.getElementById('ugcShareModal');
  const copyBtn = document.getElementById('ugcCopyLinkBtn');
  const tooLong = url.length > UGC_SHARE_URL_LIMIT;
  if (input) input.value = tooLong ? '' : url;
  if (copyBtn) copyBtn.disabled = tooLong;
  if (tooLong) {
    const kb = Math.max(1, Math.round(app.code.length / 1024));
    setUgcShareStatus('⚠️ 应用代码约 ' + kb + 'KB，生成的链接超过 ' + Math.round(UGC_SHARE_URL_LIMIT / 1024) + 'KB，浏览器地址栏放不下，无法用链接分享。建议用「⚙️ 数据管理 → 导出所有数据」备份，或精简代码后再分享');
  } else {
    setUgcShareStatus('');
  }
  if (modal) modal.style.display = 'flex';
  if (input && !tooLong) setTimeout(function () { input.focus(); input.select(); }, 60);
}

function closeUgcShare() {
  const modal = document.getElementById('ugcShareModal');
  if (modal) modal.style.display = 'none';
}

function copyUgcShareLink() {
  const input = document.getElementById('ugcShareLinkText');
  const url = input ? (input.value || '') : '';
  if (!url) { setUgcShareStatus('⚠️ 链接还没生成，请重新点一次「分享」'); return; }
  const done = function () { setUgcShareStatus('✅ 链接已复制，发给朋友打开即可运行'); };
  const fail = function () { setUgcShareStatus('⚠️ 自动复制失败，请手动全选链接后复制'); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done, function () { legacyCopyText(url, done, fail); });
  } else {
    legacyCopyText(url, done, fail);
  }
}

/* ---------- 打开 ?ugc= 分享链接（朋友视角，无需登录） ---------- */
function handleUgcParam() {
  let code = '';
  try {
    const qs = new URLSearchParams(window.location.search);
    const raw = qs.get('ugc');
    if (!raw) return false;
    /* URLSearchParams 会把 Base64 里的 + 解成空格，这里还原；再兜一层 percent 解码 */
    let cleaned = raw.replace(/ /g, '+');
    try { cleaned = decodeURIComponent(cleaned); } catch (e) { /* 已经是解码后的内容 */ }
    code = base64DecodeUtf8(cleaned);
  } catch (e) {
    code = '';
  }
  if (!code || !code.trim()) {
    openUgcViewer('<h1 style="font-family: system-ui; padding: 16px;">这个分享链接无效或已损坏</h1>', '分享链接无效', false);
    return false;
  }
  openUgcViewer(code, '朋友分享的应用', true);
  return true;
}

/* ?config= 来自别人分享：先预览 + 横幅，不写作品库 */
function showForkBanner(cfg, name) {
  pendingForkConfig = sanitizeConfig(cfg);
  pendingForkName = (name || pendingForkConfig.title || '他人分享的作品').toString().slice(0, 40);
  const banner = document.getElementById('forkBanner');
  const textEl = document.getElementById('forkBannerText');
  if (textEl) {
    let tip = '✨ 你正在预览他人分享的配置「' + pendingForkName + '」！点击保存才会加入你的作品库，你原有的作品不会被改动。';
    if (pendingForkConfig.maxSpeed) tip += '（限速 ' + pendingForkConfig.maxSpeed + ' km/h 在保存后、刷新页面时生效）';
    textEl.textContent = tip;
  }
  if (banner) banner.classList.add('show');
}

function saveForkedConfig() {
  if (typeof window.requireAuth === 'function' && window.DuoBangAuth && !window.DuoBangAuth.isLoggedIn()) {
    window.requireAuth(saveForkedConfig);
    return null;
  }
  if (!pendingForkConfig) { dismissForkBanner(); return null; }
  const cfg = pendingForkConfig;
  const name = pendingForkName;
  const id = addToLibrary(name, cfg);
  if (id === null) {
    const textEl = document.getElementById('forkBannerText');
    if (textEl) textEl.textContent = '❌ 保存失败：本地存储不可用（隐私模式或空间已满）';
    return null;
  }
  saveStoredConfig(cfg);
  applyThemeConfig(cfg);
  pendingForkConfig = null;
  const banner = document.getElementById('forkBanner');
  if (banner) banner.classList.remove('show');
  setLibraryStatus('✅ 已把「' + name + '」保存到作品库（共 ' + readLibrary().length + ' 个作品）');
  try { showTab('library'); } catch (e) { /* 页面结构异常时忽略 */ }
  renderLibraryGrid();
  return id;
}

function dismissForkBanner() {
  pendingForkConfig = null;
  const banner = document.getElementById('forkBanner');
  if (banner) banner.classList.remove('show');
}

/* 页面加载最早时机检测 ?share= 参数：解码写入 localStorage 后刷新，朋友打开即见同款数据 */
handleShareParam();

/* ?config= 参数：解码 → 内存预览 + 一键克隆横幅 → 清掉地址栏参数（保留其他 query）；不再直接写本地配置 */
handleConfigParam();

/* ========== 12. 启动初始化 ========== */
window.addEventListener("DOMContentLoaded", () => {
  if (localStorage.getItem("duobang_theme") === "dark") {
    document.body.classList.add("dark-mode");
    document.getElementById("theme-toggle").textContent = "☀️";
  }
  const savedLang = localStorage.getItem("duobang_lang");
  if (savedLang) {
    currentLang = savedLang; document.getElementById('langOverlay').classList.add('hidden');
  } else if (window.innerWidth >= 768) {
    currentLang = 'en'; document.getElementById('langOverlay').classList.add('hidden');
  }
  const langSel = document.getElementById('langSelect');
  if (langSel) langSel.value = currentLang;
  applyTranslations(); updateCountdown(); loadDailyQuestion();
  renderVehicleHistory(); renderPdfLibrary(); renderFeed();
  const session = localStorage.getItem("duobang_session");
  if (session) { currentUser = session; enterCommunity(); }

  /* 创造模式：只应用本地配置的标题 / 主题色；activeModule 不在加载时自动跳转 */
  if (typeof applyConfig === 'function') applyConfig();

  /* 我的程序：旧版单配置搬进作品库，并渲染卡片 */
  try { migrateLegacyConfig(); renderLibraryGrid(); } catch (e) { /* 作品库初始化失败不影响其他功能 */ }

  /* 大厅「我的应用」：按当前用户渲染 UGC 应用图标 */
  try { renderMyApps(); } catch (e) { /* 应用区初始化失败不影响其他功能 */ }

  /* ?ugc= 朋友分享的自定义应用：解码后直接全屏运行（无需登录，也不写本地程序库） */
  try { handleUgcParam(); } catch (e) { /* 分享链接异常不影响其他功能 */ }

  // 若默认就在 studyTab（当前不会），保险起见延时再试一次
  setTimeout(() => { if (document.getElementById('3d-car-container')) initCar3D(); }, 300);
});

/* ============================================================
   主页直读模式（长辈模式 · 全站多身份）
   上半屏 3D 悬浮岛（滑动切换建筑）+ 下半屏常驻 Grab 列表。
   建筑一变，列表随即刷新；双身份用列表顶部大 Tab 切换。
   → 调用原有业务模块。只读取/调用现有模块，不修改 3D 与业务核心。
   ============================================================ */
(function () {
  'use strict';

  var LEGACY_ROLE_KEY = 'duobang_identity_role';
  var LAST_ROLE_KEY = 'duobang_role_last';
  var ROLE_STORAGE_PREFIX = 'duobang_role_';
  var SCENE_KEY = 'duobang_island_scene';
  var sceneReady = false;

  var SCENES = {
    home: { name: '家', roles: ['parent'] },
    track: { name: '田径场', roles: ['coach', 'student'] },
    garage: { name: '修车厂', roles: ['master', 'apprentice'] },
    recycle: { name: '回收厂', roles: ['boss'] }
  };

  var ROLES = {
    parent: {
      label: '家长',
      icon: '👨‍👩‍👧',
      bg: '#D97706',
      kicker: 'DUOBANG · 家 · 家长工作台',
      title: '👨‍👩‍👧 家长工作台',
      sub: '📒 账本 · ⏱️ 时间 · 🎨 画板',
      desc: '账本 · 时间 · 画板',
      apps: [
        {
          icon: '📒',
          title: '家庭账本',
          desc: '📒',
          type: 'function',
          fn: 'openHomeLedger',
          modal: '#dbHomeLedgerModal'
        },
        {
          icon: '⏱️',
          title: '时间记录器',
          desc: '⏱️',
          type: 'function',
          fn: 'openTimeRecorder',
          modal: '#siteInfoModal'
        },
        {
          icon: '📝',
          title: '个人画板',
          desc: '📝',
          type: 'function',
          fn: 'openNotes',
          modal: '#noteModal'
        }
      ]
    },
    master: {
      label: '师傅',
      icon: '🧑‍🔧',
      bg: '#1E3A8A',
      kicker: 'DUOBANG · 修车厂 · 师傅工作台',
      title: '🧑‍🔧 师傅工作台',
      sub: '📟 诊断 · 📋 记录 · ⚙️ 拆解 · ⚡ 电路',
      desc: '诊断 · 记录 · 拆解 · 电路',
      apps: [
        {
          icon: '📟',
          title: '车辆诊断',
          desc: '📟',
          type: 'module',
          target: '#carRepairWorkbench',
          moduleTitle: '车辆诊断'
        },
        {
          icon: '📋',
          title: '维修记录',
          desc: '📋',
          type: 'module',
          target: '#vehicleHistory',
          moduleTitle: '维修记录'
        },
        {
          icon: '⚙️',
          title: '3D引擎',
          desc: '⚙️',
          type: 'module',
          target: '#engine-container',
          moduleTitle: '3D 引擎拆解'
        },
        {
          icon: '⚡',
          title: '电路沙盒',
          desc: '⚡',
          type: 'module',
          target: '#circuitSandbox',
          moduleTitle: '电路沙盒'
        }
      ]
    },
    apprentice: {
      label: '学徒',
      icon: '🧑‍🎓',
      bg: '#EA580C',
      kicker: 'DUOBANG · 修车厂 · 学徒工作台',
      title: '🧑‍🎓 学徒工作台',
      sub: '📟 诊断 · 📋 记录 · ⚙️ 拆解 · ⚡ 电路',
      desc: '诊断 · 记录 · 拆解 · 电路',
      apps: [
        {
          icon: '📟',
          title: '车辆诊断',
          desc: '📟',
          type: 'module',
          target: '#carRepairWorkbench',
          moduleTitle: '车辆诊断'
        },
        {
          icon: '📋',
          title: '维修记录',
          desc: '📋',
          type: 'module',
          target: '#vehicleHistory',
          moduleTitle: '维修记录'
        },
        {
          icon: '⚙️',
          title: '3D引擎',
          desc: '⚙️',
          type: 'module',
          target: '#engine-container',
          moduleTitle: '3D 引擎拆解'
        },
        {
          icon: '⚡',
          title: '电路沙盒',
          desc: '⚡',
          type: 'module',
          target: '#circuitSandbox',
          moduleTitle: '电路沙盒'
        }
      ]
    },
    coach: {
      label: '教练',
      icon: '📣',
      bg: '#7C3AED',
      kicker: 'DUOBANG · 田径场 · 教练工作台',
      title: '📣 教练工作台',
      sub: '📝 布置训练 · 🏆 记录 · 🏋️ 健身',
      desc: '布置训练 · 记录',
      apps: [
        {
          icon: '📝',
          title: '布置今日训练',
          desc: '发布今日关卡链',
          type: 'track',
          feature: 'publish'
        },
        {
          icon: '🏆',
          title: '田径记录',
          desc: '🏆',
          type: 'track',
          feature: 'compare'
        },
        {
          icon: '🏋️',
          title: '健身房',
          desc: '🏋️',
          type: 'track',
          feature: 'gym'
        }
      ]
    },
    student: {
      label: '学员',
      icon: '🏃',
      bg: '#10B981',
      kicker: 'DUOBANG · 田径场 · 学员工作台',
      title: '🏃 学员工作台',
      sub: '🔥 今日闯关 · 🏆 记录 · 🏋️ 健身',
      desc: '闯关 · 记录',
      apps: [
        {
          icon: '🔥',
          title: '今日闯关',
          desc: '连胜 · 路径 · 排行',
          type: 'track',
          feature: 'quest'
        },
        {
          icon: '🏆',
          title: '田径记录',
          desc: '🏆',
          type: 'track',
          feature: 'entry'
        },
        {
          icon: '🏋️',
          title: '健身房',
          desc: '🏋️',
          type: 'track',
          feature: 'gym'
        }
      ]
    },
    boss: {
      label: '老板',
      icon: '💼',
      bg: '#047857',
      kicker: 'DUOBANG · 回收厂 · 老板工作台',
      title: '💼 老板工作台',
      sub: '📈 行情 · 📝 订单',
      desc: '行情 · 订单',
      apps: [
        {
          icon: '📈',
          title: '行情参考',
          desc: '📈',
          type: 'recycle',
          action: 'prices'
        },
        {
          icon: '📝',
          title: '订单管理',
          desc: '📝',
          type: 'recycle',
          action: 'orders'
        }
      ]
    }
  };

  var GRAB_SCENES = {
    home: { icon: '🏠', title: '家', en: 'HOME', theme: 'home', roles: ['parent'] },
    track: { icon: '🏃', title: '田径场', en: 'TRACK', theme: 'track', roles: ['coach', 'student'] },
    garage: { icon: '🔧', title: '修车厂', en: 'GARAGE', theme: 'garage', roles: ['master', 'apprentice'] },
    recycle: { icon: '♻️', title: '回收厂', en: 'RECYCLE', theme: 'recycle', roles: ['boss'] }
  };

  /* Grab 极简列表：每个身份三行，文案直接写进配置，避免再拼接说明段落 */
  var GRAB_APPS = {
    parent: [
      { icon: '📒', title: '家庭账本', desc: '记录水电费、房租缴纳', type: 'function', fn: 'openHomeLedger', modal: '#dbHomeLedgerModal' },
      { icon: '⏱️', title: '时间记录器', desc: '查看累计在线时长', type: 'function', fn: 'openTimeRecorder', modal: '#siteInfoModal' },
      { icon: '📝', title: '个人画板', desc: '写下灵感与笔记', type: 'function', fn: 'openNotes', modal: '#noteModal' }
    ],
    master: [
      { icon: '📟', title: '车辆诊断器', desc: 'OBD故障码查询', type: 'module', target: '#carRepairWorkbench', moduleTitle: '车辆诊断器' },
      { icon: '📋', title: '维修记录本', desc: '查看过往车辆维修档案', type: 'module', target: '#vehicleHistory', moduleTitle: '维修记录本' },
      { icon: '⚙️', title: '维修型号库', desc: '查阅各车型参数', type: 'module', target: '#3d-car-container', moduleTitle: '维修型号库' }
    ],
    apprentice: [
      { icon: '🧩', title: '3D引擎拆解', desc: '360度查看内部结构', type: 'module', target: '#engine-container', moduleTitle: '3D引擎拆解' },
      { icon: '⚡', title: '电路沙盒', desc: '模拟搭建与发电', type: 'module', target: '#circuitSandbox', moduleTitle: '电路沙盒' },
      { icon: '📖', title: '学习资料', desc: '查阅 PDF 教材', type: 'module', target: '#pdfList', moduleNode: 'divider', moduleTitle: '学习资料' }
    ],
    coach: [
      { icon: '📝', title: '布置今日训练', desc: '发布关卡链，学员按路径闯关', type: 'track', feature: 'publish' },
      { icon: '📊', title: '全队成绩看板', desc: '查看学员各项 PB', type: 'track', feature: 'compare' },
      { icon: '🎯', title: '目标追踪', desc: '监督学员目标达成度', type: 'track', feature: 'goals' }
    ],
    student: [
      { icon: '🔥', title: '今日闯关', desc: '连胜火焰 · 关卡路径 · 排行榜', type: 'track', feature: 'quest' },
      { icon: '🏃', title: '录入今日成绩', desc: '记录并对比 PB', type: 'track', feature: 'entry' },
      { icon: '🏋️', title: '健身房记录', desc: '卧推/深蹲/硬拉力量数据', type: 'track', feature: 'gym' },
      { icon: '🎯', title: '设定我的目标', desc: '设定下一次冲刺的目标', type: 'track', feature: 'goals' }
    ],
    boss: [
      { icon: '🗺️', title: '查看需求地图', desc: '有 3 个新红点，点击查看', type: 'map' },
      { icon: '📝', title: '订单管理', desc: '处理上门回收订单', type: 'recycle', action: 'orders' },
      { icon: '📈', title: '行情参考价', desc: '今日废铜/废铁价格', type: 'recycle', action: 'prices' }
    ]
  };

  var state = {
    inited: false,
    open: false,
    role: '',
    apps: [],
    busy: false,
    suppressHotspot: false,
    moduleTab: '',
    moduleRole: '',
    moduleOverlay: null,
    moduleNode: null,
    modulePlaceholder: null,
    roleTimer: 0,
    focusTimer: 0,
    busyTimer: 0,
    tap: null,
    grabOpen: false,
    grabScene: ''
  };

  var els = {};
  var initTries = 0;

  function byId(id) {
    return document.getElementById(id);
  }

  function focusEl(node) {
    if (!node || typeof node.focus !== 'function') return;
    try {
      node.focus({ preventScroll: true });
    } catch (e) {
      try { node.focus(); } catch (e2) { /* 忽略 */ }
    }
  }

  function nextFrame(fn) {
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(fn);
    } else {
      window.setTimeout(fn, 16);
    }
  }

  function clearTimers() {
    window.clearTimeout(state.roleTimer);
    window.clearTimeout(state.focusTimer);
    window.clearTimeout(state.busyTimer);
  }

  function safeGet(key) {
    try {
      return window.localStorage.getItem(key) || '';
    } catch (e) {
      return '';
    }
  }

  function safeSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      /* 无痕模式 / 存储被禁用：静默跳过，不打断身份流程 */
    }
  }

  function currentSceneKey() {
    var island = byId('dbIsland');
    var key = island ? (island.getAttribute('data-scene') || '') : '';
    return SCENES[key] ? key : 'home';
  }

  function sceneMeta() {
    return SCENES[currentSceneKey()];
  }

  function sceneOfRole(roleKey) {
    var keys = Object.keys(SCENES);
    for (var i = 0; i < keys.length; i++) {
      if (SCENES[keys[i]].roles.indexOf(roleKey) !== -1) return keys[i];
    }
    return '';
  }

  function lastRoleForScene(sceneKey) {
    var meta = SCENES[sceneKey];
    if (!meta) return '';
    var stored = safeGet(ROLE_STORAGE_PREFIX + sceneKey);
    if (stored && meta.roles.indexOf(stored) !== -1) return stored;
    var globalLast = safeGet(LAST_ROLE_KEY);
    if (globalLast && meta.roles.indexOf(globalLast) !== -1) return globalLast;
    var legacy = safeGet(LEGACY_ROLE_KEY);
    if (legacy && meta.roles.indexOf(legacy) !== -1) return legacy;
    return '';
  }

  function rememberRole(roleKey) {
    var sceneKey = sceneOfRole(roleKey) || currentSceneKey();
    safeSet(ROLE_STORAGE_PREFIX + sceneKey, roleKey);
    safeSet(LAST_ROLE_KEY, roleKey);
    safeSet(LEGACY_ROLE_KEY, roleKey);
  }

  function cancelSpeech() {
    if (!window.speechSynthesis) return;
    try { window.speechSynthesis.cancel(); } catch (e) { /* 忽略 */ }
  }

  function speakPrompt() {
    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') return;
    try {
      window.speechSynthesis.cancel();
      var utter = new window.SpeechSynthesisUtterance('请选择您的身份');
      utter.lang = 'zh-CN';
      utter.rate = 0.9;
      utter.pitch = 1;
      utter.volume = 1;
      var voices = window.speechSynthesis.getVoices();
      if (voices && voices.length) {
        for (var i = 0; i < voices.length; i++) {
          var lang = voices[i].lang ? voices[i].lang.toLowerCase() : '';
          if (lang.indexOf('zh') === 0) {
            utter.voice = voices[i];
            break;
          }
        }
      }
      window.speechSynthesis.speak(utter);
    } catch (e) {
      /* 浏览器没有语音能力时静默失败，不打断视觉流程 */
    }
  }

  function buildRoot() {
    var root = document.createElement('div');
    root.id = 'dbidRoot';
    root.innerHTML = [
      '<div class="dbid-scrim" id="dbidScrim" hidden></div>',
      '<section class="dbid-sheet" id="dbidSheet" role="dialog" aria-modal="true" aria-labelledby="dbidTitle" aria-describedby="dbidSub" hidden>',
      '  <div class="dbid-sheet-handle" aria-hidden="true"></div>',
      '  <div class="dbid-sheet-head">',
      '    <div class="dbid-sheet-copy">',
      '      <p class="dbid-kicker" id="dbidKicker">DUOBANG · 家 · 身份入口</p>',
      '      <h2 class="dbid-title" id="dbidTitle">选择你的身份</h2>',
      '      <p class="dbid-sub" id="dbidSub">请选择您的身份</p>',
      '    </div>',
      '    <button type="button" class="dbid-close" id="dbidClose" aria-label="关闭身份选择并返回悬浮岛">✕ 返回</button>',
      '  </div>',
      '  <div class="dbid-identity-grid" id="dbidIdentityGrid" data-count="1"></div>',
      '  <p class="dbid-voice" aria-hidden="true"><span>🔊</span><span class="dbid-voice-wave">👆</span></p>',
      '</section>',
      '<section class="dbid-role" id="dbidRole" data-role="master" role="dialog" aria-modal="true" aria-labelledby="dbidRoleTitle" aria-describedby="dbidRoleSub" hidden>',
      '  <header class="dbid-role-head">',
      '    <button type="button" class="dbid-back" id="dbidBack" aria-label="返回悬浮岛">⬅️ 返回悬浮岛</button>',
      '    <div class="dbid-role-copy">',
      '      <p class="dbid-role-kicker" id="dbidRoleKicker">DUOBANG · 身份 · 专属工作台</p>',
      '      <h2 class="dbid-role-title" id="dbidRoleTitle">身份专属工作台</h2>',
      '      <p class="dbid-role-sub" id="dbidRoleSub">点下面的大卡片，打开对应的功能。</p>',
      '    </div>',
      '  </header>',
      '  <div class="dbid-apps" id="dbidApps"></div>',
      '  <p class="dbid-role-foot" aria-hidden="true"><span class="dbid-bounce-arrow">👇</span></p>',
      '</section>',
      '<section class="dbgrab" id="dbGrab" hidden role="region" aria-labelledby="dbGrabTitle">',
      '  <div class="dbgrab-topwash" aria-hidden="true"></div>',
      '  <div class="dbgrab-sheet">',
      '    <div class="dbgrab-head">',
      '      <span class="dbgrab-scene-icon" id="dbGrabSceneIcon" aria-hidden="true">🏠</span>',
      '      <div class="dbgrab-scene-copy">',
      '        <h2 class="dbgrab-title" id="dbGrabTitle">家</h2>',
      '        <p class="dbgrab-en" id="dbGrabEn">HOME</p>',
      '      </div>',
      '    </div>',
      '    <div class="dbgrab-tabs" id="dbGrabTabs" role="tablist" hidden></div>',
      '    <div class="dbgrab-list" id="dbGrabList"></div>',
      '    <p class="dbgrab-hint" aria-hidden="true">左右滑动切换建筑</p>',
      '  </div>',
      '</section>',
      '<button type="button" class="dbid-return" id="dbidReturn" hidden>⬅️ 返回悬浮岛</button>'
    ].join('');
    document.body.appendChild(root);
  }

  /* 主页直读模式：把 Grab 列表搬到 3D 岛正下方，并让上下半屏刚好占满一屏 */
  function syncHomeViewport() {
    var home = byId('homeTab');
    if (!home) return;
    var rect = home.getBoundingClientRect();
    var top = rect.top > 0 ? rect.top : 0;
    var available = window.innerHeight - top - 16;
    if (available < 340) available = 340;
    home.style.setProperty('--dbhome-h', Math.round(available) + 'px');
  }

  function dockGrabPanel() {
    var home = byId('homeTab');
    var island = byId('dbIsland');
    if (!home || !island || !els.grab) return;
    if (els.grab.previousSibling !== island) {
      home.insertBefore(els.grab, island.nextSibling);
    }
    els.grab.hidden = false;
    els.grab.classList.add('is-open');
    els.grab.setAttribute('role', 'region');
    els.grab.removeAttribute('aria-modal');
    var cta = byId('dbIslandCta');
    if (cta && cta.parentNode) cta.parentNode.removeChild(cta);
    var canvas = byId('dbIslandCanvas');
    if (canvas && !canvas.hasAttribute('tabindex')) canvas.setAttribute('tabindex', '0');
  }

  function rememberScene(sceneKey) {
    if (!sceneReady) return;
    if (sceneKey && sceneKey !== 'home') {
      safeSet(SCENE_KEY, sceneKey);
      return;
    }
    try {
      window.localStorage.removeItem(SCENE_KEY);
    } catch (e) { /* 存储不可用时静默跳过 */ }
  }

  /* 老用户直接落位到上次停留的建筑 */
  function restoreLastScene() {
    var keys = Object.keys(SCENES);
    var index = keys.indexOf(safeGet(SCENE_KEY));
    if (index <= 0) {
      sceneReady = true;
      return;
    }
    var tries = 0;
    function attempt() {
      var dot = document.querySelector('#dbIslandDots .dbisland-dot[data-index="' + index + '"]');
      if (dot) dot.click();
      if (currentSceneKey() === keys[index] || tries >= 3) {
        sceneReady = true;
        return;
      }
      tries++;
      window.setTimeout(attempt, 420);
    }
    window.setTimeout(attempt, 700);
  }

  function cacheEls() {
    els.scrim = byId('dbidScrim');
    els.sheet = byId('dbidSheet');
    els.close = byId('dbidClose');
    els.kicker = byId('dbidKicker');
    els.sub = byId('dbidSub');
    els.identityGrid = byId('dbidIdentityGrid');
    els.role = byId('dbidRole');
    els.back = byId('dbidBack');
    els.roleKicker = byId('dbidRoleKicker');
    els.roleTitle = byId('dbidRoleTitle');
    els.roleSub = byId('dbidRoleSub');
    els.roleGrid = byId('dbidApps');
    els.returnBtn = byId('dbidReturn');
    els.grab = byId('dbGrab');
    els.grabSceneIcon = byId('dbGrabSceneIcon');
    els.grabTitle = byId('dbGrabTitle');
    els.grabEn = byId('dbGrabEn');
    els.grabTabs = byId('dbGrabTabs');
    els.grabList = byId('dbGrabList');
  }

  function buildIdentityCard(role, roleKey, isLast) {
    return '<button type="button" class="dbid-identity-card' + (isLast ? ' is-last' : '') + '" data-role="' + roleKey + '" aria-label="我是' + role.label + '，进入' + role.label + '专属工作台">' +
      '<span class="dbid-identity-icon" aria-hidden="true">' + role.icon + '</span>' +
      '<span class="dbid-identity-body">' +
        '<span class="dbid-identity-title">我是' + role.label + '</span>' +
        '<span class="dbid-identity-desc">' + role.desc + '</span>' +
      '</span>' +
      '<span class="dbid-identity-arrow" aria-hidden="true">→</span>' +
      '<span class="dbid-identity-last">上次进入</span>' +
    '</button>';
  }

  function renderIdentityGrid(sceneKey, lastRole) {
    if (!els.identityGrid) return;
    var meta = SCENES[sceneKey] || SCENES.home;
    els.identityGrid.setAttribute('data-count', String(meta.roles.length));
    els.identityGrid.innerHTML = meta.roles.map(function (roleKey) {
      return buildIdentityCard(ROLES[roleKey], roleKey, roleKey === lastRole);
    }).join('');
  }

  function updateScene() {
    if (!state.inited || !els.grab) return;
    var sceneKey = currentSceneKey();
    rememberScene(sceneKey);
    openGrab(sceneKey);
  }

  function observeScene() {
    var island = byId('dbIsland');
    if (!island || typeof window.MutationObserver !== 'function') return;
    var observer = new window.MutationObserver(function () {
      updateScene();
    });
    observer.observe(island, { attributes: true, attributeFilter: ['data-scene'] });
  }

  function buildAppMarkup(app, index) {
    return '<button type="button" class="dbid-app" data-app="' + index + '" aria-label="打开' + app.title + '">' +
      '<span class="dbid-app-icon" aria-hidden="true">' + app.icon + '</span>' +
      '<span class="dbid-app-body">' +
        '<span class="dbid-app-title">' + app.title + '</span>' +
        '<span class="dbid-app-desc">' + app.desc + '</span>' +
      '</span>' +
      '<span class="dbid-app-open" aria-hidden="true">→</span>' +
    '</button>';
  }

  function teardownLayers() {
    clearTimers();
    state.busy = false;
    state.tap = null;
    if (els.role) {
      els.role.classList.remove('is-open');
      els.role.hidden = true;
    }
    if (els.sheet) {
      els.sheet.classList.remove('is-open');
      els.sheet.hidden = true;
    }
    if (els.scrim) {
      els.scrim.classList.remove('is-open');
      els.scrim.hidden = true;
    }
    var island = byId('dbIsland');
    if (island) island.classList.remove('dbid-dimmed');
    document.body.classList.remove('dbid-lock');
    cancelSpeech();
  }

  function openIdentity() {
    if (!state.inited) return;
    /* 不再弹身份选择页：直接打开当前建筑的 Grab 列表，身份用顶部 Tab 切换 */
    openGrab(currentSceneKey());
  }

  function focusAfterClose(target) {
    if (target && target !== document.body && document.contains(target) && typeof target.focus === 'function') {
      focusEl(target);
      return;
    }
    focusEl(byId('dbIslandCanvas'));
  }

  function closeIdentity() {
    if (!state.inited) return;
    if (!state.open && !state.role) return;
    teardownLayers();
    focusAfterClose(byId('dbIslandCanvas'));
  }

  function closeRole() {
    if (!state.inited) return;
    if (!state.open && !state.role) return;
    teardownLayers();
    focusAfterClose(byId('dbIslandCanvas'));
  }

  /* ---------- 直读模式：3D 岛始终留在主页上方，面板常驻下方 ---------- */

  function grabTheme(sceneKey, roleKey) {
    if (sceneKey === 'track') return roleKey === 'coach' ? 'track-coach' : 'track-student';
    return sceneKey;
  }

  function renderGrabTabs(conf) {
    if (!els.grabTabs) return;
    if (!conf || conf.roles.length < 2) {
      els.grabTabs.hidden = true;
      els.grabTabs.innerHTML = '';
      return;
    }
    els.grabTabs.hidden = false;
    els.grabTabs.innerHTML = conf.roles.map(function (roleKey) {
      var role = ROLES[roleKey] || {};
      var active = roleKey === state.role;
      return '<button type="button" class="dbgrab-tab' + (active ? ' is-active' : '') + '" data-role="' + roleKey + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '">' +
        '<span class="dbgrab-tab-icon" aria-hidden="true">' + (role.icon || '') + '</span>' +
        '<span class="dbgrab-tab-label">' + (role.label || roleKey) + '</span>' +
      '</button>';
    }).join('');
  }

  /* 副标题最多 12 个字，超出用省略号收尾 */
  function grabSub(text) {
    var raw = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    var chars = Array.from(raw);
    if (chars.length <= 12) return raw;
    return chars.slice(0, 11).join('') + '…';
  }

  function renderGrabList(apps) {
    if (!els.grabList) return;
    els.grabList.innerHTML = (apps || []).map(function (app, index) {
      return '<button type="button" class="dbgrab-row" data-app="' + index + '" aria-label="打开' + app.title + '">' +
        '<span class="dbgrab-row-icon" aria-hidden="true">' + app.icon + '</span>' +
        '<span class="dbgrab-row-copy">' +
          '<strong class="dbgrab-row-title">' + app.title + '</strong>' +
          '<small class="dbgrab-row-sub" title="' + app.desc + '">' + grabSub(app.desc) + '</small>' +
        '</span>' +
        '<span class="dbgrab-row-arrow" aria-hidden="true">&gt;</span>' +
      '</button>';
    }).join('');
  }

  function renderGrab() {
    if (!els.grab || !state.grabOpen) return;
    var sceneKey = state.grabScene || currentSceneKey();
    var conf = GRAB_SCENES[sceneKey] || GRAB_SCENES.home;
    var apps = GRAB_APPS[state.role] || [];
    state.apps = apps;

    els.grab.setAttribute('data-theme', grabTheme(sceneKey, state.role));
    els.grab.setAttribute('data-role', state.role);
    if (els.grabSceneIcon) els.grabSceneIcon.textContent = conf.icon;
    if (els.grabTitle) els.grabTitle.textContent = conf.title;
    if (els.grabEn) {
      var role = ROLES[state.role];
      els.grabEn.textContent = conf.en + (conf.roles.length > 1 && role ? ' · ' + role.label : '');
    }
    renderGrabTabs(conf);
    renderGrabList(apps);
  }

  function switchGrabRole(roleKey) {
    if (!state.grabOpen || !roleKey || roleKey === state.role) return;
    var conf = GRAB_SCENES[state.grabScene];
    if (!conf || conf.roles.indexOf(roleKey) === -1) return;
    state.role = roleKey;
    state.busy = false;
    rememberRole(roleKey);
    renderGrab();
  }

  function openGrab(sceneKey, roleKey) {
    if (!state.inited || !els.grab) return;
    var key = GRAB_SCENES[sceneKey] ? sceneKey : currentSceneKey();
    var conf = GRAB_SCENES[key];
    if (!conf) return;
    var activeRole = roleKey && conf.roles.indexOf(roleKey) !== -1
      ? roleKey
      : (lastRoleForScene(key) || conf.roles[0]);

    state.open = true;
    state.grabOpen = true;
    state.grabScene = key;
    state.role = activeRole;
    state.apps = GRAB_APPS[activeRole] || [];

    if (els.sheet) {
      els.sheet.hidden = true;
      els.sheet.classList.remove('is-open');
    }
    if (els.scrim) {
      els.scrim.hidden = true;
      els.scrim.classList.remove('is-open');
    }
    if (els.role) {
      els.role.hidden = true;
      els.role.classList.remove('is-open');
    }

    els.grab.hidden = false;
    els.grab.classList.add('is-open');
    els.grab.setAttribute('data-role', activeRole);
    renderGrab();
    rememberRole(activeRole);
  }

  /* 直读模式：任何“回到角色”的调用都直接刷新下方常驻列表，
     不再经过身份选择页，也不会让 3D 岛变暗/上浮。 */
  function openRole(roleKey) {
    if (!state.inited) return;
    var sceneKey = sceneOfRole(roleKey);
    if (!sceneKey) return;
    openGrab(sceneKey, roleKey);
  }

  function openTarget(tab, anchor) {
    try {
      if (typeof window.goFeature === 'function') {
        window.goFeature(tab, anchor);
        return;
      }
    } catch (e) { /* 回退到 showTab */ }

    try {
      if (typeof window.showTab === 'function') window.showTab(tab);
    } catch (e2) { /* 忽略 */ }

    if (!anchor) return;
    window.setTimeout(function () {
      var node = null;
      try {
        node = (anchor.charAt(0) === '#' && anchor.indexOf(' ') === -1)
          ? document.getElementById(anchor.slice(1))
          : document.querySelector(anchor);
      } catch (e3) {
        node = null;
      }
      if (node && typeof node.scrollIntoView === 'function') {
        try { node.scrollIntoView({ behavior: 'auto', block: 'start' }); } catch (e4) { /* 忽略 */ }
      }
    }, 220);
  }

  function showReturn(roleKey, tab) {
    var role = ROLES[roleKey];
    state.moduleTab = tab || '';
    if (!els.returnBtn) return;
    els.returnBtn.style.backgroundColor = role ? role.bg : '#1E3A8A';
    els.returnBtn.hidden = false;
    focusEl(els.returnBtn);
  }

  function hideReturn() {
    state.moduleTab = '';
    if (els.returnBtn) els.returnBtn.hidden = true;
  }

  /* ---------- 建筑隔离：现有弹窗的大返回键 ---------- */

  function dismissFeatureModal(modal) {
    if (!modal) return;
    if (modal.id === 'dbHomeLedgerModal' && typeof window.closeHomeLedger === 'function') {
      try { window.closeHomeLedger(); return; } catch (e) { /* 忽略 */ }
    }
    if (modal.id === 'noteModal' && typeof window.closeNotes === 'function') {
      try { window.closeNotes(); return; } catch (e2) { /* 忽略 */ }
    }
    if (modal.id === 'siteInfoModal' && typeof window.closeSiteInfo === 'function') {
      try { window.closeSiteInfo(); return; } catch (e3) { /* 忽略 */ }
    }
    if (modal.id === 'dbRecycleModal') {
      var recycleClose = byId('dbRecycleClose');
      if (recycleClose && typeof recycleClose.click === 'function') {
        try { recycleClose.click(); return; } catch (e4) { /* 忽略 */ }
      }
    }
    var closeBtn = modal.querySelector('[data-dbid-close], .dbhl-close, .modal-close, #noteClose, #siteInfoClose');
    if (closeBtn && typeof closeBtn.click === 'function') {
      try { closeBtn.click(); return; } catch (e5) { /* 忽略 */ }
    }
    modal.hidden = true;
    modal.classList.remove('is-open', 'show');
    document.body.classList.remove('dbhl-lock', 'modal-open');
  }

  function attachReturnToModal(modal, roleKey, closeFn) {
    if (!modal || !roleKey) return;
    modal.classList.add('dbid-feature-host');
    var old = modal.querySelector('.dbid-modal-back');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var role = ROLES[roleKey];
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dbid-modal-back';
    btn.setAttribute('aria-label', '返回' + (role ? role.label : '') + '工作台');
    btn.innerHTML = '<span aria-hidden="true">⬅️</span><span>返回</span>';
    if (role && role.bg) btn.style.backgroundColor = role.bg;
    btn.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      if (typeof closeFn === 'function') {
        try { closeFn(); } catch (e) { /* 忽略 */ }
      } else {
        dismissFeatureModal(modal);
      }
      window.setTimeout(function () { openRole(roleKey); }, 30);
    });
    modal.appendChild(btn);
  }

  function openFunctionApp(app, roleKey) {
    hideReturn();
    var fn = window[app.fn];
    if (typeof fn === 'function') {
      try { fn(); } catch (e) { /* 旧模块异常不影响身份界面 */ }
    }
    if (!app.modal) return;
    window.setTimeout(function () {
      var modal = document.querySelector(app.modal);
      if (!modal) return;
      attachReturnToModal(modal, roleKey, function () { dismissFeatureModal(modal); });
    }, 60);
  }

  /* ---------- 建筑隔离：修车厂模块独立浮层 ---------- */

  function findModuleNode(selector, kind) {
    var target = null;
    try { target = selector ? document.querySelector(selector) : null; } catch (e) { target = null; }
    if (!target) return null;
    if (kind === 'divider') return target.closest('.divider') || target;
    return target.closest('.card') || target;
  }

  function closeModuleOverlay(returnToRole) {
    var overlay = state.moduleOverlay;
    var node = state.moduleNode;
    var placeholder = state.modulePlaceholder;
    var roleKey = state.moduleRole;
    state.moduleOverlay = null;
    state.moduleNode = null;
    state.modulePlaceholder = null;
    state.moduleRole = '';

    if (node) node.classList.remove('dbid-module-node');
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    if (node && placeholder && placeholder.parentNode) {
      placeholder.parentNode.replaceChild(node, placeholder);
    } else if (placeholder && placeholder.parentNode) {
      placeholder.parentNode.removeChild(placeholder);
    }
    document.body.classList.remove('dbid-module-open');
    if (returnToRole && roleKey) {
      window.setTimeout(function () { openRole(roleKey); }, 30);
    }
    window.setTimeout(function () {
      try { window.dispatchEvent(new Event('resize')); } catch (e) { /* 忽略 */ }
    }, 120);
  }

  function openModuleApp(app, roleKey) {
    var node = findModuleNode(app.target, app.moduleNode);
    if (!node) return;
    closeModuleOverlay(false);

    var placeholder = document.createComment('dbid-module-placeholder');
    if (!node.parentNode) return;
    node.parentNode.insertBefore(placeholder, node);

    var overlay = document.createElement('div');
    overlay.id = 'dbidModule';
    overlay.className = 'dbid-module';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = [
      '<div class="dbid-module-bar">',
      '  <button type="button" class="dbid-module-back" aria-label="返回工作台"><span aria-hidden="true">⬅️</span><span>返回</span></button>',
      '  <div class="dbid-module-title"><span aria-hidden="true">' + (app.icon || '🧰') + '</span><strong>' + (app.moduleTitle || app.title || '') + '</strong></div>',
      '</div>',
      '<div class="dbid-module-stage"></div>'
    ].join('');
    var back = overlay.querySelector('.dbid-module-back');
    if (back) back.addEventListener('click', function () { closeModuleOverlay(true); });
    var stage = overlay.querySelector('.dbid-module-stage');
    document.body.appendChild(overlay);
    document.body.classList.add('dbid-module-open');
    stage.appendChild(node);
    node.classList.add('dbid-module-node');
    node.removeAttribute('hidden');

    state.moduleOverlay = overlay;
    state.moduleNode = node;
    state.modulePlaceholder = placeholder;
    state.moduleRole = roleKey;

    window.setTimeout(function () {
      try { window.dispatchEvent(new Event('resize')); } catch (e) { /* 忽略 */ }
    }, 80);
    window.setTimeout(function () {
      try { window.dispatchEvent(new Event('resize')); } catch (e2) { /* 忽略 */ }
    }, 420);
    focusEl(back);
  }

  function onModuleKeydown(event) {
    if (!state.moduleOverlay) return;
    if (event.key === 'Escape' || event.key === 'Esc') {
      event.preventDefault();
      event.stopPropagation();
      closeModuleOverlay(true);
    }
  }

  /* ---------- 建筑隔离：隐藏跨场景旧模块 ---------- */

  function markLegacyHidden(node) {
    if (node) node.classList.add('dbid-legacy-hidden');
  }

  function hideLegacyModules() {
    markLegacyHidden(byId('tabGame'));
    markLegacyHidden(byId('gameTab'));
    markLegacyHidden(document.querySelector('.dbisland-hotspot[data-action="race"]'));
    var gameLinks = document.querySelectorAll('.home-link[onclick*="game"]');
    Array.prototype.forEach.call(gameLinks, markLegacyHidden);
    markLegacyHidden(document.querySelector('.dba-view-btn[data-dba-view="car"]'));
    markLegacyHidden(byId('dbaDriveBtn'));
    markLegacyHidden(document.querySelector('.dba-hud-item:nth-child(1)'));
    markLegacyHidden(document.querySelector('.dba-legend'));
  }

  function runRecycleAction(action, roleKey) {
    /* 所有老板功能都从「行情」热点进入回收台，再切到目标视图/标签 */
    var hotspot = document.querySelector('.dbisland-hotspot[data-action="prices"]');
    if (!hotspot) return;

    state.suppressHotspot = true;
    try { hotspot.click(); } catch (e) { /* 回收模块未就绪时静默失败 */ }
    window.setTimeout(function () {
      state.suppressHotspot = false;
    }, 0);

    window.setTimeout(function () {
      if (action === 'orders') {
        /* 订单管理：切到管理后台的订单台 */
        var adminView = byId('dbRecycleViewAdmin');
        if (adminView && typeof adminView.click === 'function') {
          try { adminView.click(); } catch (e) { /* 忽略 */ }
        }
        return;
      }

      /* 行情参考 / 公开行动数据：回到顾客大厅，切对应标签 */
      var customerView = byId('dbRecycleViewCustomer');
      if (customerView && typeof customerView.click === 'function') {
        try { customerView.click(); } catch (e2) { /* 忽略 */ }
      }
      var tab = byId(action === 'data' ? 'dbRecycleTabData' : 'dbRecycleTabPrices');
      if (tab && typeof tab.click === 'function') {
        try { tab.click(); } catch (e3) { /* 忽略 */ }
      }
    }, 450);

    window.setTimeout(function () {
      var modal = byId('dbRecycleModal');
      if (!modal || modal.hidden) return;
      attachReturnToModal(modal, roleKey, function () { dismissFeatureModal(modal); });
    }, 520);
  }

  function openDemandMap(roleKey) {
    var old = byId('dbDemandMap');
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var overlay = document.createElement('div');
    overlay.id = 'dbDemandMap';
    overlay.className = 'dbdemand';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '回收需求地图');
    overlay.innerHTML = [
      '<button type="button" class="dbdemand-back" id="dbDemandBack"><span aria-hidden="true">⬅️</span><span>返回</span></button>',
      '<div class="dbdemand-stage">',
      '  <div class="dbdemand-map" aria-hidden="true">',
      '    <span class="dbdemand-river"></span>',
      '    <span class="dbdemand-road dbdemand-road--a"></span>',
      '    <span class="dbdemand-road dbdemand-road--b"></span>',
      '    <span class="dbdemand-dot dbdemand-dot--1" data-demand="1"><i>1</i></span>',
      '    <span class="dbdemand-dot dbdemand-dot--2" data-demand="2"><i>2</i></span>',
      '    <span class="dbdemand-dot dbdemand-dot--3" data-demand="3"><i>3</i></span>',
      '  </div>',
      '  <div class="dbdemand-copy">',
      '    <p class="dbdemand-kicker">RECYCLE · LIVE DEMAND</p>',
      '    <h2>🗺️ 需求地图</h2>',
      '    <p class="dbdemand-tip" id="dbDemandTip">有 3 个新红点，点击查看</p>',
      '    <div class="dbdemand-list">',
      '      <button type="button" class="dbdemand-item" data-demand="1"><span>🛋️</span><strong>旧沙发上门</strong><small>3.2 km · 今天 18:00 前</small></button>',
      '      <button type="button" class="dbdemand-item" data-demand="2"><span>🧊</span><strong>旧冰箱回收</strong><small>5.8 km · 今天 20:00 前</small></button>',
      '      <button type="button" class="dbdemand-item" data-demand="3"><span>📦</span><strong>纸皮一整车</strong><small>1.4 km · 明天上午</small></button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
    document.body.appendChild(overlay);

    var back = byId('dbDemandBack');
    if (back) {
      back.addEventListener('click', function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        openRole(roleKey);
      });
      focusEl(back);
    }

    var tip = byId('dbDemandTip');
    Array.prototype.forEach.call(overlay.querySelectorAll('[data-demand]'), function (node) {
      node.addEventListener('click', function () {
        var id = node.getAttribute('data-demand');
        var dot = overlay.querySelector('.dbdemand-dot[data-demand="' + id + '"]');
        var item = overlay.querySelector('.dbdemand-item[data-demand="' + id + '"]');
        Array.prototype.forEach.call(overlay.querySelectorAll('.dbdemand-dot'), function (d) {
          d.classList.toggle('is-active', d === dot);
        });
        Array.prototype.forEach.call(overlay.querySelectorAll('.dbdemand-item'), function (it) {
          it.classList.toggle('is-active', it === item);
        });
        if (tip && item) tip.textContent = '已选中：' + item.querySelector('strong').textContent;
      });
    });
  }

  function routeApp(app, roleKey) {
    if (!app) return;

    if (app.type === 'module') {
      hideReturn();
      openModuleApp(app, roleKey);
      return;
    }

    if (app.type === 'function') {
      openFunctionApp(app, roleKey);
      return;
    }

    if (app.type === 'track') {
      hideReturn();
      var track = window.DuoBangTrack;
      if (track && typeof track.openFeature === 'function') {
        try {
          track.openFeature(app.feature, {
            role: roleKey,
            returnRole: roleKey,
            isolated: true
          });
        } catch (e) { /* 工作台异常时保持身份面板不变 */ }
      }
      return;
    }

    if (app.type === 'map') {
      hideReturn();
      var demandMap = window.DuoBangDemandMap;
      if (demandMap && typeof demandMap.open === 'function') {
        demandMap.open({
          roleKey: roleKey,
          onClose: function () { openRole(roleKey); }
        });
      } else {
        openDemandMap(roleKey);
      }
      return;
    }

    if (app.type === 'recycle') {
      hideReturn();
      runRecycleAction(app.action, roleKey);
    }
  }

  function openApp(index) {
    if (state.busy || !state.role) return;
    var roleKey = state.role;
    var app = state.apps[index];
    if (!app) return;

    state.busy = true;
    window.clearTimeout(state.busyTimer);
    state.busyTimer = window.setTimeout(function () {
      state.busy = false;
    }, 480);
    routeApp(app, roleKey);
  }

  function returnToIsland() {
    backToIsland();
  }

  function backToIsland() {
    if (!state.inited) return;
    closeModuleOverlay(false);
    teardownLayers();
    hideReturn();
    state.focusTimer = window.setTimeout(function () {
      focusEl(byId('dbIslandCanvas'));
    }, 420);
  }

  function onTabChanged(event) {
    var tab = event && event.detail ? event.detail.tab : '';
    if (tab === 'home') {
      window.setTimeout(function () {
        syncHomeViewport();
        if (state.inited) openGrab(currentSceneKey());
      }, 60);
    }
    if (!els.returnBtn || els.returnBtn.hidden) return;
    if (tab && tab !== state.moduleTab) hideReturn();
  }

  function onKeydown(event) {
    if (!state.inited) return;
    if (event.key !== 'Escape' && event.key !== 'Esc') return;
    var roleOpen = els.role && !els.role.hidden;
    var sheetOpen = els.sheet && !els.sheet.hidden;
    if (!roleOpen && !sheetOpen) return;
    if (state.busy) return;
    event.preventDefault();
    teardownLayers();
    focusEl(byId('dbIslandCanvas'));
  }

  function clearPressing() {
    if (!els.identityGrid) return;
    var cards = els.identityGrid.querySelectorAll('.dbid-identity-card.is-pressing');
    Array.prototype.forEach.call(cards, function (card) {
      card.classList.remove('is-pressing');
    });
  }

  function cardFromEvent(event) {
    var target = event.target;
    return target && target.closest ? target.closest('.dbid-identity-card') : null;
  }

  function bindEvents() {
    if (!els.sheet || !els.role || !els.scrim) return;

    els.scrim.addEventListener('click', closeIdentity);
    els.close.addEventListener('click', closeIdentity);
    els.back.addEventListener('click', backToIsland);
    els.returnBtn.addEventListener('click', returnToIsland);

    if (els.identityGrid) {
      els.identityGrid.addEventListener('click', function (event) {
        var card = cardFromEvent(event);
        if (!card || !els.identityGrid.contains(card)) return;
        openRole(card.getAttribute('data-role'));
      });

      els.identityGrid.addEventListener('pointerdown', function (event) {
        var card = cardFromEvent(event);
        if (card) card.classList.add('is-pressing');
      });

      els.identityGrid.addEventListener('pointerup', function (event) {
        var card = cardFromEvent(event);
        if (card) card.classList.remove('is-pressing');
        clearPressing();
      });

      els.identityGrid.addEventListener('pointercancel', clearPressing);

      els.identityGrid.addEventListener('pointerleave', clearPressing, true);

      els.identityGrid.addEventListener('focusout', function (event) {
        var card = cardFromEvent(event);
        if (card) card.classList.remove('is-pressing');
      });

      window.addEventListener('blur', clearPressing);
    }

    els.roleGrid.addEventListener('click', function (event) {
      var btn = event.target && event.target.closest ? event.target.closest('.dbid-app') : null;
      if (!btn || !els.roleGrid.contains(btn)) return;
      var index = parseInt(btn.getAttribute('data-app'), 10);
      if (!isNaN(index)) openApp(index);
    });

    if (els.grabTabs) {
      els.grabTabs.addEventListener('click', function (event) {
        var tab = event.target && event.target.closest ? event.target.closest('.dbgrab-tab') : null;
        if (!tab || !els.grabTabs.contains(tab)) return;
        switchGrabRole(tab.getAttribute('data-role'));
      });
    }

    if (els.grabList) {
      els.grabList.addEventListener('click', function (event) {
        var row = event.target && event.target.closest ? event.target.closest('.dbgrab-row') : null;
        if (!row || !els.grabList.contains(row)) return;
        var index = parseInt(row.getAttribute('data-app'), 10);
        if (!isNaN(index)) openApp(index);
      });
    }

    document.addEventListener('keydown', onKeydown, true);
    document.addEventListener('keydown', onModuleKeydown);
    window.addEventListener('duobang:tab-changed', onTabChanged);

    window.addEventListener('resize', function () {
      nextFrame(syncHomeViewport);
    });
    window.addEventListener('orientationchange', function () {
      window.setTimeout(syncHomeViewport, 220);
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', function () {
        nextFrame(syncHomeViewport);
      });
    }
  }

  function init() {
    if (state.inited) return;
    var island = byId('dbIsland');
    if (!island) {
      if (initTries < 12) {
        initTries++;
        window.setTimeout(init, 250);
      }
      return;
    }
    if (byId('dbidRoot')) {
      state.inited = true;
      return;
    }

    buildRoot();
    cacheEls();
    if (!els.sheet || !els.role || !els.scrim) return;

    state.inited = true;
    dockGrabPanel();
    syncHomeViewport();
    bindEvents();
    hideLegacyModules();
    updateScene();
    observeScene();
    restoreLastScene();
    window.setTimeout(syncHomeViewport, 320);
    window.setTimeout(syncHomeViewport, 1200);
  }

  window.DuoBangIdentity = {
    open: openIdentity,
    close: closeIdentity,
    openRole: openRole,
    backToIsland: backToIsland,
    getLastRole: function () {
      return safeGet(LAST_ROLE_KEY) || '';
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

/* ============================================================
   家庭账本（家长工作台 · 本机 localStorage）
   只负责账目展示与录入，不触碰任何业务引擎。
   ============================================================ */
(function () {
  'use strict';

  var STORAGE_KEY = 'duobang_home_ledger';
  var CATEGORIES = {
    rent: { label: '房租', icon: '🏠' },
    water: { label: '水费', icon: '💧' },
    electric: { label: '电费', icon: '⚡' },
    other: { label: '其他', icon: '🧾' }
  };
  var els = {};
  var state = { open: false, records: [], lastFocus: null };

  function byId(id) {
    return document.getElementById(id);
  }

  function pad2(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function isoDate(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function todayISO() {
    return isoDate(new Date());
  }

  function monthDayISO(day) {
    var now = new Date();
    return isoDate(new Date(now.getFullYear(), now.getMonth(), day));
  }

  function demoRecords() {
    var now = Date.now();
    return [
      {
        id: 'demo-rent',
        category: 'rent',
        amount: 1200,
        date: monthDayISO(1),
        note: '本月房租（示例）',
        demo: true,
        createdAt: now - 3000
      },
      {
        id: 'demo-water',
        category: 'water',
        amount: 48.5,
        date: monthDayISO(5),
        note: '本月水费（示例）',
        demo: true,
        createdAt: now - 2000
      },
      {
        id: 'demo-electric',
        category: 'electric',
        amount: 186.2,
        date: monthDayISO(7),
        note: '本月电费（示例）',
        demo: true,
        createdAt: now - 1000
      }
    ];
  }

  function normalizeRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var category = CATEGORIES[raw.category] ? raw.category : 'other';
    var amount = Number(raw.amount);
    if (!isFinite(amount) || amount <= 0) return null;
    var date = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
      ? raw.date
      : todayISO();
    return {
      id: String(raw.id || ('hl-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7))),
      category: category,
      amount: amount,
      date: date,
      note: typeof raw.note === 'string' ? raw.note.slice(0, 60) : '',
      demo: !!raw.demo,
      createdAt: Number(raw.createdAt) || Date.now()
    };
  }

  function readRecords() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map(normalizeRecord).filter(Boolean);
        }
      }
    } catch (e) { /* 存储不可用时退回示例数据 */ }
    return demoRecords();
  }

  function writeRecords() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.records));
      return true;
    } catch (e) {
      return false;
    }
  }

  function money(value) {
    var n = Number(value);
    if (!isFinite(n)) n = 0;
    return 'RM ' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function prettyDate(iso) {
    if (!iso) return '';
    return iso.replace(/-/g, '.');
  }

  function setStatus(text, tone) {
    if (!els.status) return;
    els.status.textContent = text || '';
    els.status.classList.toggle('is-error', tone === 'error');
  }

  function render() {
    var total = 0;
    var rent = 0;
    var utility = 0;

    state.records.forEach(function (record) {
      total += record.amount;
      if (record.category === 'rent') rent += record.amount;
      if (record.category === 'water' || record.category === 'electric') utility += record.amount;
    });

    if (els.total) els.total.textContent = money(total);
    if (els.rent) els.rent.textContent = money(rent);
    if (els.utility) els.utility.textContent = money(utility);
    if (!els.list) return;

    els.list.innerHTML = '';
    var sorted = state.records.slice().sort(function (a, b) {
      var byDate = String(b.date || '').localeCompare(String(a.date || ''));
      return byDate !== 0 ? byDate : (b.createdAt - a.createdAt);
    });

    if (!sorted.length) {
      if (els.empty) els.empty.hidden = false;
      return;
    }
    if (els.empty) els.empty.hidden = true;

    sorted.forEach(function (record) {
      var category = CATEGORIES[record.category] || CATEGORIES.other;
      var row = document.createElement('article');
      row.className = 'dbhl-row' + (record.demo ? ' is-demo' : '');

      var icon = document.createElement('span');
      icon.className = 'dbhl-row-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = category.icon;

      var main = document.createElement('div');
      main.className = 'dbhl-row-main';

      var title = document.createElement('span');
      title.className = 'dbhl-row-title';
      title.textContent = category.label + (record.note ? ' · ' + record.note : '');

      var meta = document.createElement('span');
      meta.className = 'dbhl-row-meta';
      meta.textContent = prettyDate(record.date) + (record.demo ? ' · 示例数据' : '');

      main.appendChild(title);
      main.appendChild(meta);

      var amount = document.createElement('strong');
      amount.className = 'dbhl-row-amount';
      amount.textContent = money(record.amount);

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'dbhl-del';
      del.setAttribute('data-dbhl-del', record.id);
      del.setAttribute('aria-label', '删除' + category.label + '记录');
      del.textContent = '删除';

      row.appendChild(icon);
      row.appendChild(main);
      row.appendChild(amount);
      row.appendChild(del);
      els.list.appendChild(row);
    });
  }

  function open() {
    if (!els.modal) return;
    state.records = readRecords();
    state.open = true;
    state.lastFocus = document.activeElement;
    els.modal.hidden = false;
    document.body.classList.add('dbhl-lock');
    if (els.date) els.date.value = todayISO();
    setStatus('');
    render();
    window.setTimeout(function () {
      if (els.close) els.close.focus();
    }, 60);
  }

  function close() {
    if (!els.modal) return;
    els.modal.hidden = true;
    state.open = false;
    document.body.classList.remove('dbhl-lock');
    var target = state.lastFocus;
    if (target && target !== document.body && document.contains(target) && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ }
      return;
    }
    var islandCanvas = byId('dbIslandCanvas');
    if (islandCanvas && typeof islandCanvas.focus === 'function') {
      try { islandCanvas.focus({ preventScroll: true }); } catch (e2) { /* 忽略 */ }
    }
  }

  function backToIsland() {
    close();
    if (window.DuoBangIdentity && typeof window.DuoBangIdentity.backToIsland === 'function') {
      window.DuoBangIdentity.backToIsland();
      return;
    }
    if (typeof window.showTab === 'function') window.showTab('home');
  }

  function onSubmit(event) {
    event.preventDefault();
    var category = els.category ? els.category.value : 'other';
    var amount = els.amount ? Number(els.amount.value) : NaN;
    var date = els.date ? els.date.value : '';
    var note = els.note ? els.note.value.trim() : '';

    if (!CATEGORIES[category]) category = 'other';
    if (!isFinite(amount) || amount <= 0) {
      setStatus('请填写大于 0 的金额。', 'error');
      if (els.amount) els.amount.focus();
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setStatus('请选择记录日期。', 'error');
      if (els.date) els.date.focus();
      return;
    }

    state.records.unshift({
      id: 'hl-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      category: category,
      amount: amount,
      date: date,
      note: note.slice(0, 60),
      demo: false,
      createdAt: Date.now()
    });

    var saved = writeRecords();
    render();
    if (els.amount) els.amount.value = '';
    if (els.note) els.note.value = '';
    if (els.date) els.date.value = todayISO();
    setStatus(saved
      ? '✅ 已记录：' + CATEGORIES[category].label + ' ' + money(amount)
      : '⚠️ 已显示，但浏览器本地存储不可用，刷新后会丢失。', saved ? '' : 'error');
  }

  function onListClick(event) {
    var button = event.target && event.target.closest ? event.target.closest('[data-dbhl-del]') : null;
    if (!button) return;
    var id = button.getAttribute('data-dbhl-del');
    if (!id) return;
    state.records = state.records.filter(function (record) { return record.id !== id; });
    var saved = writeRecords();
    render();
    setStatus(saved ? '🗑️ 已删除这条记录。' : '⚠️ 已从列表删除，但本地存储不可用。', saved ? '' : 'error');
  }

  function onKeydown(event) {
    if (!state.open) return;
    if (event.key === 'Escape' || event.key === 'Esc') {
      event.preventDefault();
      close();
    }
  }

  function init() {
    els.modal = byId('dbHomeLedgerModal');
    if (!els.modal) return;
    els.close = byId('dbhlClose');
    els.back = byId('dbhlBack');
    els.list = byId('dbhlList');
    els.empty = byId('dbhlEmpty');
    els.total = byId('dbhlTotal');
    els.rent = byId('dbhlRent');
    els.utility = byId('dbhlUtility');
    els.form = byId('dbhlForm');
    els.category = byId('dbhlCategory');
    els.amount = byId('dbhlAmount');
    els.date = byId('dbhlDate');
    els.note = byId('dbhlNote');
    els.status = byId('dbhlStatus');

    if (els.close) els.close.addEventListener('click', close);
    if (els.back) els.back.addEventListener('click', backToIsland);
    els.modal.addEventListener('click', function (event) {
      if (event.target && event.target.closest && event.target.closest('[data-dbhl-close]')) close();
    });
    if (els.list) els.list.addEventListener('click', onListClick);
    if (els.form) els.form.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKeydown);
  }

  window.openHomeLedger = open;
  window.closeHomeLedger = close;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

/* ============================================================
   全站去文字化 · 触感层
   1. 极简 WebAudio「叮」音效（卡片按下）；
   2. 所有大卡片按下 scale 反馈；
   3. 3D 悬浮岛「🏋️ 健身」热点 → 学员健身房。
   只加交互反馈，不修改 3D / 赛车引擎。
   ============================================================ */
(function () {
  'use strict';

  var audio = null;
  var master = 0.07;

  function ensureAudio() {
    if (audio) {
      if (audio.state === 'suspended' && typeof audio.resume === 'function') {
        try { audio.resume(); } catch (e) { /* 忽略 */ }
      }
      return audio;
    }
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try { audio = new Ctor(); } catch (e) { audio = null; }
    return audio;
  }

  function note(ctx, freq, at, duration, type, volume) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + duration + 0.03);
  }

  function ding() {
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var now = ctx.currentTime;
      note(ctx, 1046.5, now, 0.12, 'sine', master);
      note(ctx, 1568.0, now + 0.045, 0.16, 'sine', master * 0.66);
    } catch (e) { /* 忽略 */ }
  }

  function chime() {
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var now = ctx.currentTime;
      var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      for (var i = 0; i < notes.length; i++) {
        note(ctx, notes[i], now + i * 0.075, 0.34, 'triangle', master * 0.8);
      }
    } catch (e) { /* 忽略 */ }
  }

  window.DuoBangSound = {
    ding: ding,
    chime: chime,
    ensure: ensureAudio
  };

  var CARD_SELECTOR = [
    '.dbid-identity-card',
    '.dbid-app',
    '.dbisland-hotspot',
    '.dbtrk-desk-card',
    '.dbtrk-gym-card',
    '.dbtrk-zone',
    '.dbtrk-event',
    '.dbtrk-goal-card',
    '.home-card',
    '.home-link',
    '.building-app'
  ].join(',');

  function closestCard(target) {
    return target && target.closest ? target.closest(CARD_SELECTOR) : null;
  }

  document.addEventListener('pointerdown', function (event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    var card = closestCard(event.target);
    if (!card) return;
    card.classList.add('is-pressed');
    ding();
    window.setTimeout(function () {
      card.classList.remove('is-pressed');
    }, 240);
  }, true);

  document.addEventListener('pointerup', function (event) {
    var card = closestCard(event.target);
    if (card) window.setTimeout(function () { card.classList.remove('is-pressed'); }, 90);
  }, true);

  document.addEventListener('pointercancel', function () {
    var pressed = document.querySelectorAll('.is-pressed');
    for (var i = 0; i < pressed.length; i++) pressed[i].classList.remove('is-pressed');
  }, true);

  /* 3D 悬浮岛新增「🏋️ 健身」热点：arena.js 不认识该 action，这里在捕获阶段接管 */
  document.addEventListener('click', function (event) {
    var target = event.target;
    var gym = target && target.closest ? target.closest('.dbisland-hotspot[data-action="gym"]') : null;
    if (!gym) return;
    event.preventDefault();
    event.stopPropagation();
    if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
    try {
      if (typeof window.showTab === 'function') window.showTab('study');
    } catch (e) { /* 忽略 */ }
    var track = window.DuoBangTrack;
    if (track && typeof track.openFeature === 'function') {
      try { track.openFeature('gym', { role: 'student' }); } catch (e2) { /* 忽略 */ }
    } else {
      var identity = window.DuoBangIdentity;
      if (identity && typeof identity.open === 'function') identity.open();
    }
  }, true);
})();

/* 街机训练营入口：独立 arcade.js 提供全屏游戏，main.js 只负责把点击转交给它 */
(function () {
  'use strict';

  document.addEventListener('click', function (event) {
    var target = event.target;
    var row = target && target.closest ? target.closest('#athleteHub .ah-row[data-ah-view="arcade"]') : null;
    if (!row) return;
    if (!window.DuoBangArcade || typeof window.DuoBangArcade.open !== 'function') return;
    event.preventDefault();
    window.DuoBangArcade.open(row);
  }, false);
})();
