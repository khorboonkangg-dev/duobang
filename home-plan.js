/*!
 * DuoBang 首页 · 训练计划 / 比赛目标与日历 弹窗
 * 自包含、零依赖，可直接从 file:// 运行；只读写 localStorage 键 duobang_home_plan_v1。
 *
 * 公开 API（window.DuoBangHomePlan）：
 *   open({ project?: 'fitness'|'sprint'|'all', focusDate?: 'YYYY-MM-DD', onChanged?: fn })
 *   close()
 *   getState()             -> { version: 1, countdown: { date, title } | null, days: { ... } }
 *                             （目标为可选项：从未保存过 / 已删除时为 null，不会写入 2027 默认目标）
 *   getPlans(project?)     -> [{ date, title, note, project, updatedAt }]（按日期升序）
 *   daysLeft()             -> 距离目标日的天数（已过为负数）；未设置目标或无效日期返回 null
 *   hasGoal()              -> 是否已设置目标（true / false）
 *   openDay('YYYY-MM-DD')  -> 打开弹窗并直接进入该日期的计划编辑器
 *   （附带只读辅助：isOpen() / storageKey）
 *
 * 事件：每次目标保存/删除、休息天标记/取消、训练计划保存/删除后，
 *       在 window 派发 CustomEvent('duobang:home-plan-changed', { detail: getState() })。
 *
 * 交互：单击日期 = 标记/取消休息天（延迟 260ms 生效，双击会取消它）；双击日期 = 打开计划编辑器。
 *       触屏：单击（tap）= 休息天，快速点两下（double tap）= 打开编辑器且不留“幽灵休息天”。
 *
 * 三语：静态文案、显示日期/星期与提示经 window.DuoBangI18n 本地化（zh/en/ms，缺省回退中文）；
 *       目标标题为用户自填；旧数据里的默认比赛标题仍按当前语言显示，保存时写回规范值；
 *       切换语言（duobang:lang-changed）
 *       会原地刷新已打开弹窗，不重置当前视图、编辑日期或用户输入。
 *
 * 分享：编辑已保存的训练计划时显示 #hplanSharePlan；若 window.DuoBangShare.openPlan 可用，
 *       点击后调用 { title, note, project, date, trackName }；分享模块缺失时按钮自动隐藏。
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'duobang_home_plan_v1';
  var EVENT_NAME = 'duobang:home-plan-changed';
  var CSS_HREF = 'css/home-plan.css';

  /* 旧版默认比赛：仅作为输入框占位示例与旧数据标题本地化使用，不再自动写入 state */
  var DEFAULT_COUNTDOWN = { date: '2027-08-01', title: '2027 全国独中田径赛' };
  var EDITOR_PROJECTS = ['fitness', 'sprint'];

  var REST_DELAY = 260;     /* 单击延迟（毫秒）：窗口内的第二次点击 / dblclick 会取消休息标记并打开编辑器 */
  var DOUBLE_WINDOW = 260;  /* 连续两次 click 的间隔 ≤ 此值也视为双击（兼容“两次快速 click”的自动化测试） */
  var TOUCH_DOUBLE_WINDOW = 360; /* 触屏双击窗口（毫秒）：tap 间隔 ≤ 此值视为双击，比鼠标略宽以兼容慢速双击 */
  var TOUCH_TAP_TOLERANCE = 12;  /* 触屏 tap 允许的位移（像素），超过视为滚动 */
  var TOUCH_CLICK_SUPPRESS = 700; /* touchend 之后忽略浏览器补发的合成 click 的时间窗口（毫秒） */

  var MAX_DAYS_INPUT = 36500;
  var MAX_TITLE = 60;
  var MAX_NOTE = 300;

  /* ============================================================
   * 三语本地字典（zh 与重构前逐字一致；缺失时由 DuoBangI18n 回退中文）
   * ============================================================ */
  var DICT = {
    zh: {
      'plan.defaultTitle': '2027 全国独中田径赛',
      'plan.title': '训练计划',
      'plan.subtitle': '比赛目标与训练日历 · 单击休息，双击计划',
      'plan.close': '关闭',
      'plan.cd.heading': '比赛目标',
      'plan.cd.title': '目标名称',
      'plan.cd.titlePlaceholder': '例如：{title}',
      'plan.cd.date': '目标日期',
      'plan.cd.days': '还有多少天',
      'plan.cd.daysPlaceholder': '例如：228',
      'plan.cd.note': '目标为可选项：填写“还有多少天”会自动换算目标日期；修改日期也会自动更新天数。',
      'plan.cd.save': '保存目标',
      'plan.cd.reset': '清空',
      'plan.cd.resetTitle': '清空表单输入（不会修改已保存的目标）',
      'plan.cd.delete': '删除目标',
      'plan.cd.deleteTitle': '删除已保存的比赛目标',
      'plan.cd.previewDays': '距离目标还有 {days} 天',
      'plan.cd.previewNone': '未设置目标',
      'plan.cal.heading': '训练日历',
      'plan.cal.jump': '跳到比赛日',
      'plan.cal.jumpTitle': '跳到比赛日：{date}',
      'plan.cal.today': '今天',
      'plan.cal.todayTitle': '回到今天',
      'plan.cal.prevMonth': '上个月',
      'plan.cal.nextMonth': '下个月',
      'plan.cal.gridAria': '训练日历',
      'plan.hintTag': '操作',
      'plan.hint': '单击日期 = 标记休息天 · 双击日期（触屏点两下）= 填写训练计划',
      'plan.legend.today': '今天',
      'plan.legend.rest': '休息天',
      'plan.legend.plan': '训练计划',
      'plan.legend.target': '比赛日',
      'plan.badge.rest': '休',
      'plan.badge.target': '赛',
      'plan.foot': '单击日期标记休息天会自动保存 · 双击日期（触屏点两下）可填写或修改训练计划 · 目标与计划仅保存在本机浏览器',
      'plan.editor.title.new': '新建训练计划 · {date}（{day}）',
      'plan.editor.title.edit': '编辑训练计划 · {date}（{day}）',
      'plan.editor.planTitle': '训练计划标题',
      'plan.editor.required': '必填',
      'plan.editor.optional': '选填',
      'plan.editor.titlePlaceholder': '例如：起跑专项 + 核心力量',
      'plan.editor.project': '项目',
      'plan.editor.note': '备注',
      'plan.editor.notePlaceholder': '训练内容、组数、注意事项（选填）',
      'plan.editor.save': '保存计划',
      'plan.editor.cancel': '取消',
      'plan.editor.delete': '删除计划',
      'plan.editor.deleteTitle': '删除该日期的训练计划',
      'plan.editor.deleteDisabledTitle': '该日期还没有训练计划',
      'plan.editor.share': '分享图片',
      'plan.editor.shareTitle': '生成并分享这张训练计划图片',
      'plan.editor.restHint': '该日期当前标记为休息天，保存计划后将替换为训练计划。',
      'plan.list.heading': '续练计划',
      'plan.list.count': '共 {count} 项',
      'plan.list.empty': '还没有训练计划 · 双击日历中的日期即可添加',
      'plan.card.editAria': '编辑 {date} 的训练计划：{title}',
      'plan.card.deleteAria': '删除 {date} 的训练计划',
      'plan.card.delete': '删除',
      'plan.project.fitness': '体能',
      'plan.project.sprint': '100m',
      'plan.project.all': '通用',
      'plan.day.sun': '周日',
      'plan.day.mon': '周一',
      'plan.day.tue': '周二',
      'plan.day.wed': '周三',
      'plan.day.thu': '周四',
      'plan.day.fri': '周五',
      'plan.day.sat': '周六',
      'plan.weekday.mon': '一',
      'plan.weekday.tue': '二',
      'plan.weekday.wed': '三',
      'plan.weekday.thu': '四',
      'plan.weekday.fri': '五',
      'plan.weekday.sat': '六',
      'plan.weekday.sun': '日',
      'plan.monthLabel': '{year} 年 {month} 月',
      'plan.month.1': '1',
      'plan.month.2': '2',
      'plan.month.3': '3',
      'plan.month.4': '4',
      'plan.month.5': '5',
      'plan.month.6': '6',
      'plan.month.7': '7',
      'plan.month.8': '8',
      'plan.month.9': '9',
      'plan.month.10': '10',
      'plan.month.11': '11',
      'plan.month.12': '12',
      'plan.cell.title': '单击：标记/取消休息天 · 双击：填写训练计划',
      'plan.cell.restLabel': '休息天',
      'plan.cell.restTitle': '休息天',
      'plan.cell.targetTitle': '比赛日：{title}',
      'plan.aria.today': '，今天',
      'plan.aria.rest': '，休息天',
      'plan.aria.plan': '，训练计划：{title}',
      'plan.aria.target': '，比赛日：{title}',
      'plan.status.sep': '；',
      'plan.status.storageUnavailable': '本地存储不可用，本次修改仅在当前页面生效',
      'plan.status.countdownSaved': '目标已保存：距离目标还有 {days} 天',
      'plan.status.goalDeleted': '已删除目标：{title}',
      'plan.status.goalFormCleared': '已清空表单（点击“保存目标”后生效）',
      'plan.status.restRemoved': '已取消 {date} 的休息天标记',
      'plan.status.restMarked': '已标记 {date} 为休息天',
      'plan.status.restMarkedReplaced': '已标记 {date} 为休息天（原训练计划已移除）',
      'plan.status.planSaved': '已保存训练计划：{title}（{date}）',
      'plan.status.planDeleted': '已删除训练计划：{title}（{date}）',
      'plan.error.invalidDate': '请选择有效的目标日期（或填写“还有多少天”）',
      'plan.error.goalTitleRequired': '请填写目标名称',
      'plan.error.planTitleRequired': '请填写训练计划标题'
    },
    en: {
      'plan.defaultTitle': '2027 National Track & Field Championships',
      'plan.title': 'Training Plan',
      'plan.subtitle': 'Goal & training calendar · Click = rest day, double-click = plan',
      'plan.close': 'Close',
      'plan.cd.heading': 'Goal',
      'plan.cd.title': 'Goal title',
      'plan.cd.titlePlaceholder': 'e.g. {title}',
      'plan.cd.date': 'Goal date',
      'plan.cd.days': 'Days to go',
      'plan.cd.daysPlaceholder': 'e.g. 228',
      'plan.cd.note': 'The goal is optional: entering "Days to go" converts the goal date automatically; changing the date also updates the days.',
      'plan.cd.save': 'Save goal',
      'plan.cd.reset': 'Clear',
      'plan.cd.resetTitle': 'Clear the form inputs (the saved goal is unchanged)',
      'plan.cd.delete': 'Delete goal',
      'plan.cd.deleteTitle': 'Delete the saved goal',
      'plan.cd.previewDays': '{days} days to goal',
      'plan.cd.previewNone': 'No goal set',
      'plan.cal.heading': 'Training Calendar',
      'plan.cal.jump': 'Jump to event day',
      'plan.cal.jumpTitle': 'Jump to event day: {date}',
      'plan.cal.today': 'Today',
      'plan.cal.todayTitle': 'Back to today',
      'plan.cal.prevMonth': 'Previous month',
      'plan.cal.nextMonth': 'Next month',
      'plan.cal.gridAria': 'Training calendar',
      'plan.hintTag': 'Tips',
      'plan.hint': 'Click a date = mark rest day · Double-click a date (or double-tap) = add training plan',
      'plan.legend.today': 'Today',
      'plan.legend.rest': 'Rest day',
      'plan.legend.plan': 'Training plan',
      'plan.legend.target': 'Event day',
      'plan.badge.rest': 'R',
      'plan.badge.target': 'E',
      'plan.foot': 'Clicking a date to mark a rest day saves automatically · Double-click (or double-tap) a date to add or edit a training plan · Goals and plans are stored only in this browser',
      'plan.editor.title.new': 'New training plan · {date} ({day})',
      'plan.editor.title.edit': 'Edit training plan · {date} ({day})',
      'plan.editor.planTitle': 'Plan title',
      'plan.editor.required': 'Required',
      'plan.editor.optional': 'Optional',
      'plan.editor.titlePlaceholder': 'e.g. Start technique + core strength',
      'plan.editor.project': 'Project',
      'plan.editor.note': 'Note',
      'plan.editor.notePlaceholder': 'Training details, sets, notes (optional)',
      'plan.editor.save': 'Save plan',
      'plan.editor.cancel': 'Cancel',
      'plan.editor.delete': 'Delete plan',
      'plan.editor.deleteTitle': 'Delete the training plan on this day',
      'plan.editor.deleteDisabledTitle': 'No training plan on this day yet',
      'plan.editor.share': 'Share image',
      'plan.editor.shareTitle': 'Create and share an image of this training plan',
      'plan.editor.restHint': 'This date is currently marked as a rest day; saving a plan will replace it.',
      'plan.list.heading': 'Training Plans',
      'plan.list.count': '{count} total',
      'plan.list.empty': 'No training plans yet · Double-click a date in the calendar to add one',
      'plan.card.editAria': 'Edit training plan for {date}: {title}',
      'plan.card.deleteAria': 'Delete training plan for {date}',
      'plan.card.delete': 'Delete',
      'plan.project.fitness': 'Fitness',
      'plan.project.sprint': '100m',
      'plan.project.all': 'General',
      'plan.day.sun': 'Sun',
      'plan.day.mon': 'Mon',
      'plan.day.tue': 'Tue',
      'plan.day.wed': 'Wed',
      'plan.day.thu': 'Thu',
      'plan.day.fri': 'Fri',
      'plan.day.sat': 'Sat',
      'plan.weekday.mon': 'Mon',
      'plan.weekday.tue': 'Tue',
      'plan.weekday.wed': 'Wed',
      'plan.weekday.thu': 'Thu',
      'plan.weekday.fri': 'Fri',
      'plan.weekday.sat': 'Sat',
      'plan.weekday.sun': 'Sun',
      'plan.monthLabel': '{month} {year}',
      'plan.month.1': 'January',
      'plan.month.2': 'February',
      'plan.month.3': 'March',
      'plan.month.4': 'April',
      'plan.month.5': 'May',
      'plan.month.6': 'June',
      'plan.month.7': 'July',
      'plan.month.8': 'August',
      'plan.month.9': 'September',
      'plan.month.10': 'October',
      'plan.month.11': 'November',
      'plan.month.12': 'December',
      'plan.cell.title': 'Click: mark/unmark rest day · Double-click: add training plan',
      'plan.cell.restLabel': 'Rest day',
      'plan.cell.restTitle': 'Rest day',
      'plan.cell.targetTitle': 'Event day: {title}',
      'plan.aria.today': ', today',
      'plan.aria.rest': ', rest day',
      'plan.aria.plan': ', training plan: {title}',
      'plan.aria.target': ', event day: {title}',
      'plan.status.sep': '; ',
      'plan.status.storageUnavailable': 'Local storage is unavailable; this change only applies to the current page',
      'plan.status.countdownSaved': 'Goal saved — {days} days to go',
      'plan.status.goalDeleted': 'Goal deleted: {title}',
      'plan.status.goalFormCleared': 'Form cleared (applies after you click "Save goal")',
      'plan.status.restRemoved': 'Rest day removed for {date}',
      'plan.status.restMarked': '{date} marked as a rest day',
      'plan.status.restMarkedReplaced': '{date} marked as a rest day (previous training plan removed)',
      'plan.status.planSaved': 'Training plan saved: {title} ({date})',
      'plan.status.planDeleted': 'Training plan deleted: {title} ({date})',
      'plan.error.invalidDate': 'Please select a valid goal date (or enter "Days to go")',
      'plan.error.goalTitleRequired': 'Please enter a goal title',
      'plan.error.planTitleRequired': 'Please enter a training plan title'
    },
    ms: {
      'plan.defaultTitle': 'Kejohanan Olahraga Kebangsaan 2027',
      'plan.title': 'Pelan Latihan',
      'plan.subtitle': 'Sasaran & kalendar latihan · Klik = rehat, klik dua kali = pelan',
      'plan.close': 'Tutup',
      'plan.cd.heading': 'Sasaran',
      'plan.cd.title': 'Nama sasaran',
      'plan.cd.titlePlaceholder': 'cth. {title}',
      'plan.cd.date': 'Tarikh sasaran',
      'plan.cd.days': 'Hari lagi',
      'plan.cd.daysPlaceholder': 'cth. 228',
      'plan.cd.note': 'Sasaran adalah pilihan: memasukkan "Hari lagi" akan mengira tarikh sasaran secara automatik; menukar tarikh juga akan mengemas kini bilangan hari.',
      'plan.cd.save': 'Simpan sasaran',
      'plan.cd.reset': 'Kosongkan',
      'plan.cd.resetTitle': 'Kosongkan input borang (sasaran yang disimpan tidak berubah)',
      'plan.cd.delete': 'Padam sasaran',
      'plan.cd.deleteTitle': 'Padam sasaran yang disimpan',
      'plan.cd.previewDays': '{days} hari lagi',
      'plan.cd.previewNone': 'Sasaran belum ditetapkan',
      'plan.cal.heading': 'Kalendar Latihan',
      'plan.cal.jump': 'Lompat ke hari pertandingan',
      'plan.cal.jumpTitle': 'Lompat ke hari pertandingan: {date}',
      'plan.cal.today': 'Hari ini',
      'plan.cal.todayTitle': 'Kembali ke hari ini',
      'plan.cal.prevMonth': 'Bulan sebelumnya',
      'plan.cal.nextMonth': 'Bulan seterusnya',
      'plan.cal.gridAria': 'Kalendar latihan',
      'plan.hintTag': 'Tip',
      'plan.hint': 'Klik tarikh = tandakan hari rehat · Klik dua kali tarikh (atau ketuk dua kali) = isi pelan latihan',
      'plan.legend.today': 'Hari ini',
      'plan.legend.rest': 'Hari rehat',
      'plan.legend.plan': 'Pelan latihan',
      'plan.legend.target': 'Hari pertandingan',
      'plan.badge.rest': 'R',
      'plan.badge.target': 'P',
      'plan.foot': 'Klik tarikh untuk menanda hari rehat dan simpan secara automatik · Klik dua kali (atau ketuk dua kali) tarikh untuk menambah atau mengubah pelan latihan · Sasaran dan pelan disimpan hanya dalam pelayar ini',
      'plan.editor.title.new': 'Pelan latihan baharu · {date} ({day})',
      'plan.editor.title.edit': 'Edit pelan latihan · {date} ({day})',
      'plan.editor.planTitle': 'Tajuk pelan latihan',
      'plan.editor.required': 'Wajib',
      'plan.editor.optional': 'Pilihan',
      'plan.editor.titlePlaceholder': 'cth. Teknik mula + kekuatan teras',
      'plan.editor.project': 'Projek',
      'plan.editor.note': 'Catatan',
      'plan.editor.notePlaceholder': 'Kandungan latihan, set, nota (pilihan)',
      'plan.editor.save': 'Simpan pelan',
      'plan.editor.cancel': 'Batal',
      'plan.editor.delete': 'Padam pelan',
      'plan.editor.deleteTitle': 'Padam pelan latihan pada tarikh ini',
      'plan.editor.deleteDisabledTitle': 'Tiada pelan latihan pada tarikh ini lagi',
      'plan.editor.share': 'Kongsi imej',
      'plan.editor.shareTitle': 'Jana dan kongsi imej pelan latihan ini',
      'plan.editor.restHint': 'Tarikh ini ditandakan sebagai hari rehat; menyimpan pelan akan menggantikannya.',
      'plan.list.heading': 'Pelan Latihan',
      'plan.list.count': '{count} jumlah',
      'plan.list.empty': 'Belum ada pelan latihan · Klik dua kali tarikh dalam kalendar untuk menambah',
      'plan.card.editAria': 'Edit pelan latihan untuk {date}: {title}',
      'plan.card.deleteAria': 'Padam pelan latihan untuk {date}',
      'plan.card.delete': 'Padam',
      'plan.project.fitness': 'Kecergasan',
      'plan.project.sprint': '100m',
      'plan.project.all': 'Umum',
      'plan.day.sun': 'Ahad',
      'plan.day.mon': 'Isnin',
      'plan.day.tue': 'Selasa',
      'plan.day.wed': 'Rabu',
      'plan.day.thu': 'Khamis',
      'plan.day.fri': 'Jumaat',
      'plan.day.sat': 'Sabtu',
      'plan.weekday.mon': 'Isn',
      'plan.weekday.tue': 'Sel',
      'plan.weekday.wed': 'Rab',
      'plan.weekday.thu': 'Kha',
      'plan.weekday.fri': 'Jum',
      'plan.weekday.sat': 'Sab',
      'plan.weekday.sun': 'Ahd',
      'plan.monthLabel': '{month} {year}',
      'plan.month.1': 'Januari',
      'plan.month.2': 'Februari',
      'plan.month.3': 'Mac',
      'plan.month.4': 'April',
      'plan.month.5': 'Mei',
      'plan.month.6': 'Jun',
      'plan.month.7': 'Julai',
      'plan.month.8': 'Ogos',
      'plan.month.9': 'September',
      'plan.month.10': 'Oktober',
      'plan.month.11': 'November',
      'plan.month.12': 'Disember',
      'plan.cell.title': 'Klik: tanda/batal hari rehat · Klik dua kali: isi pelan latihan',
      'plan.cell.restLabel': 'Hari rehat',
      'plan.cell.restTitle': 'Hari rehat',
      'plan.cell.targetTitle': 'Hari pertandingan: {title}',
      'plan.aria.today': ', hari ini',
      'plan.aria.rest': ', hari rehat',
      'plan.aria.plan': ', pelan latihan: {title}',
      'plan.aria.target': ', hari pertandingan: {title}',
      'plan.status.sep': '; ',
      'plan.status.storageUnavailable': 'Storan tempatan tidak tersedia; perubahan ini hanya terpakai pada halaman semasa',
      'plan.status.countdownSaved': 'Sasaran disimpan — {days} hari lagi',
      'plan.status.goalDeleted': 'Sasaran dipadam: {title}',
      'plan.status.goalFormCleared': 'Borang dikosongkan (berkuat kuasa selepas anda klik "Simpan sasaran")',
      'plan.status.restRemoved': 'Tanda hari rehat dibatalkan untuk {date}',
      'plan.status.restMarked': '{date} ditandakan sebagai hari rehat',
      'plan.status.restMarkedReplaced': '{date} ditandakan sebagai hari rehat (pelan latihan sebelumnya dibuang)',
      'plan.status.planSaved': 'Pelan latihan disimpan: {title} ({date})',
      'plan.status.planDeleted': 'Pelan latihan dipadam: {title} ({date})',
      'plan.error.invalidDate': 'Sila pilih tarikh sasaran yang sah (atau isi "Hari lagi")',
      'plan.error.goalTitleRequired': 'Sila isi nama sasaran',
      'plan.error.planTitleRequired': 'Sila isi tajuk pelan latihan'
    }
  };

  /* 已知的默认比赛名称（三语）：显示时按当前语言本地化，保存时统一写回中文规范值 */
  var DEFAULT_COUNTDOWN_TITLES = {
    '2027 全国独中田径赛': true,
    '2027 National Track & Field Championships': true,
    'Kejohanan Olahraga Kebangsaan 2027': true
  };

  var DAY_NAME_KEYS = ['plan.day.sun', 'plan.day.mon', 'plan.day.tue', 'plan.day.wed', 'plan.day.thu', 'plan.day.fri', 'plan.day.sat'];
  var WEEKDAY_KEYS = ['plan.weekday.mon', 'plan.weekday.tue', 'plan.weekday.wed', 'plan.weekday.thu', 'plan.weekday.fri', 'plan.weekday.sat', 'plan.weekday.sun'];
  var MONTH_NAME_KEYS = [
    'plan.month.1', 'plan.month.2', 'plan.month.3', 'plan.month.4', 'plan.month.5', 'plan.month.6',
    'plan.month.7', 'plan.month.8', 'plan.month.9', 'plan.month.10', 'plan.month.11', 'plan.month.12'
  ];

  function i18nApi() {
    return (typeof window !== 'undefined' && window.DuoBangI18n) ? window.DuoBangI18n : null;
  }

  function hasOwn(obj, key) {
    return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
  }

  /* 本地字典查找：优先 window.DuoBangI18n.tr（自带 当前语言 → 中文 → 全局字典 回退），
     i18n 缺失时退化为内置中文，保证模块可独立运行。 */
  function tr(key, vars) {
    var api = i18nApi();
    if (api && typeof api.tr === 'function') {
      try { return api.tr(DICT, key, vars); } catch (err) { /* 回退内置中文 */ }
    }
    var text = hasOwn(DICT.zh, key) ? DICT.zh[key] : key;
    if (vars && typeof text === 'string') {
      text = text.replace(/\{(\w+)\}/g, function (match, name) {
        return hasOwn(vars, name) ? String(vars[name]) : match;
      });
    }
    return text;
  }

  /* 默认比赛标题本地化显示；自定义标题保持原样 */
  function localizedCountdownTitle(title) {
    var api = i18nApi();
    if (api && typeof api.countdownTitle === 'function') {
      try {
        var localized = api.countdownTitle(title);
        if (localized) return localized;
      } catch (err) { /* 回退内置逻辑 */ }
    }
    var raw = trimText(title);
    if (!raw || hasOwn(DEFAULT_COUNTDOWN_TITLES, raw)) return tr('plan.defaultTitle');
    return raw;
  }

  /* 保存用：旧版默认标题（任一语言的默认写法）规范化回中文规范值，自定义标题原样保留；
     空标题返回 ''（由保存校验拦截，不再回退到 2027 默认目标）。 */
  function canonicalCountdownTitle(title) {
    var raw = trimText(title).slice(0, MAX_TITLE);
    if (!raw) return '';
    if (hasOwn(DEFAULT_COUNTDOWN_TITLES, raw)) return DEFAULT_COUNTDOWN.title;
    if (raw === localizedCountdownTitle(DEFAULT_COUNTDOWN.title)) return DEFAULT_COUNTDOWN.title;
    return raw;
  }

  /* 项目显示名：体能 / 100m / 通用 走全局 trackLabel 与本地字典 */
  function projectLabel(project) {
    var api = i18nApi();
    if ((project === 'fitness' || project === 'sprint') && api && typeof api.trackLabel === 'function') {
      try {
        var label = api.trackLabel(project);
        if (label) return label;
      } catch (err) { /* 回退内置字典 */ }
    }
    if (project === 'fitness') return tr('plan.project.fitness');
    if (project === 'sprint') return tr('plan.project.sprint');
    return tr('plan.project.all');
  }

  function dayName(parsed) {
    var index = new Date(parsed.y, parsed.m - 1, parsed.d).getDay();
    return tr(DAY_NAME_KEYS[index] || DAY_NAME_KEYS[0]);
  }

  function monthLabel(year, monthIndex) {
    var name = tr(MONTH_NAME_KEYS[monthIndex] || MONTH_NAME_KEYS[0]);
    return tr('plan.monthLabel', { year: year, month: name });
  }

  function previewText(days) {
    return days === null ? tr('plan.cd.previewNone') : tr('plan.cd.previewDays', { days: days });
  }

  /* ============================================================
   * 日期工具（全部按“本地日历日”计算；天数差用 UTC 避免夏令时误差）
   * ============================================================ */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(y, m, d) { return String(y) + '-' + pad2(m) + '-' + pad2(d); }
  function ymdFromDate(dt) { return ymd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()); }
  function todayYMD() { return ymdFromDate(new Date()); }

  function parseYMD(value) {
    if (typeof value !== 'string') return null;
    var text = value.replace(/^\s+|\s+$/g, '');
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!match) return null;
    var y = parseInt(match[1], 10);
    var m = parseInt(match[2], 10);
    var d = parseInt(match[3], 10);
    if (y < 1000 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return { y: y, m: m, d: d };
  }

  function daysBetween(fromStr, toStr) {
    var a = parseYMD(fromStr);
    var b = parseYMD(toStr);
    if (!a || !b) return null;
    var diff = Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d);
    return Math.round(diff / 86400000);
  }

  function addDaysToToday(n) {
    var now = new Date();
    var dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
    return ymdFromDate(dt);
  }

  function parseIntStrict(value) {
    if (typeof value !== 'string') return null;
    var text = value.replace(/^\s+|\s+$/g, '');
    if (!/^-?\d+$/.test(text)) return null;
    var n = parseInt(text, 10);
    return isFinite(n) ? n : null;
  }

  function trimText(value) {
    return typeof value === 'string' ? value.replace(/^\s+|\s+$/g, '') : '';
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ============================================================
   * 状态与本地存储
   * ============================================================ */
  var state = null;
  var lastSeenRaw;                 /* 最近一次已知的 localStorage 原始值，用来发现外部写入 */
  var currentProject = null;       /* 'fitness' | 'sprint' | 'all' | null（null = 不限项目） */
  var viewYear = 0;
  var viewMonth = 0;
  var editingDate = null;
  var isOpenFlag = false;
  var mounted = false;
  var els = null;
  var previousFocus = null;
  var onChangedCb = null;
  var pendingRest = null;          /* { date, timer } 延迟中的休息天切换 */
  var lastDayClick = { date: '', ts: 0 };
  var lastClickOnDate = { date: '', ts: 0 }; /* 上一次落在同一日期上的 click 时间，用于识别双击的两下 */
  var lastPairFirst = 0;           /* 最近一次 click 与它前一次同日期 click 中的前一下时间 */
  var lastRestTouch = null;        /* { date, prev, clickTs } 最近一次自动休息切换，用于双击时回滚 */
  var lastStatus = null;           /* { message, stored } 最近一次状态条内容，语言切换时按新语言重绘 */
  var lastCdErrorKey = null;       /* 当前显示中的目标表单错误 key，语言切换时按新语言重绘 */
  var touchStartInfo = null;       /* { date, x, y } 触屏按下位置，用于区分 tap 与滚动 */
  var lastTouchTap = { date: '', ts: 0, clickTs: 0 }; /* 上一次触屏 tap，用于识别双击 */
  var touchClickSuppress = { date: '', until: 0, timer: null }; /* touchend 后短暂忽略合成 click */

  function readStorageRaw() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      return typeof raw === 'string' ? raw : null;
    } catch (err) {
      return null;
    }
  }

  function defaultState() {
    return {
      version: 1,
      countdown: null,
      days: {}
    };
  }

  function normalizeProject(value) {
    if (value === 'fitness' || value === 'sprint' || value === 'all') return value;
    return 'all';
  }

  function normalizeProjectOption(value) {
    if (value === 'fitness' || value === 'sprint' || value === 'all') return value;
    return null;
  }

  /* 把任意输入（包括损坏 / 手改的 localStorage）收敛为合法 state */
  function normalizeState(raw) {
    var out = defaultState();
    if (!raw || typeof raw !== 'object' || Object.prototype.toString.call(raw) === '[object Array]') return out;

    /* 目标（可选）：只有日期与标题都有效时才认为已设置；损坏/半截数据收敛为 null，
       绝不回退或注入 2027 默认目标。旧数据里保存的目标（含旧默认标题）仍然保留。 */
    var cd = raw.countdown;
    if (cd && typeof cd === 'object' && Object.prototype.toString.call(cd) !== '[object Array]') {
      var cdDate = typeof cd.date === 'string' ? cd.date.replace(/^\s+|\s+$/g, '') : '';
      var cdTitle = typeof cd.title === 'string' ? cd.title.replace(/^\s+|\s+$/g, '') : '';
      if (parseYMD(cdDate) && cdTitle) {
        out.countdown = { date: cdDate, title: cdTitle.slice(0, MAX_TITLE) };
      }
    }

    var days = raw.days;
    if (days && typeof days === 'object' && Object.prototype.toString.call(days) !== '[object Array]') {
      var keys = Object.keys(days);
      for (var i = 0; i < keys.length; i++) {
        var dateKey = String(keys[i]).replace(/^\s+|\s+$/g, '');
        if (!parseYMD(dateKey)) continue;
        var entry = days[keys[i]];
        if (!entry || typeof entry !== 'object') continue;
        if (entry.type === 'rest') {
          out.days[dateKey] = { type: 'rest' };
        } else if (entry.type === 'plan') {
          var title = trimText(entry.title);
          if (!title) continue; /* 标题必填：损坏的 plan 条目直接丢弃 */
          var updatedAt = '';
          if (typeof entry.updatedAt === 'string') updatedAt = entry.updatedAt;
          else if (typeof entry.updatedAt === 'number' && isFinite(entry.updatedAt)) {
            try { updatedAt = new Date(entry.updatedAt).toISOString(); } catch (err) { updatedAt = ''; }
          }
          out.days[dateKey] = {
            type: 'plan',
            title: title.slice(0, MAX_TITLE),
            note: typeof entry.note === 'string' ? entry.note.replace(/^\s+|\s+$/g, '').slice(0, MAX_NOTE) : '',
            project: normalizeProject(entry.project),
            updatedAt: updatedAt
          };
        }
      }
    }
    out.version = 1;
    return out;
  }

  function loadFromRaw(raw) {
    if (raw === null || raw === undefined) return defaultState();
    var parsed;
    try { parsed = JSON.parse(raw); } catch (err) { return defaultState(); }
    return normalizeState(parsed);
  }

  /* 读取最新存储；只有外部写入（raw 变化）时才替换内存状态 */
  function refreshFromStorage(force) {
    var raw = readStorageRaw();
    if (!force && raw === lastSeenRaw) return false;
    lastSeenRaw = raw;
    state = loadFromRaw(raw);
    return true;
  }

  function persist() {
    var serialized;
    try { serialized = JSON.stringify(state); } catch (err) { serialized = ''; }
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
      lastSeenRaw = serialized;
      return true;
    } catch (err) {
      /* 隐私模式 / 配额满 / localStorage 被禁用：保留内存状态，不改动其它键 */
      lastSeenRaw = readStorageRaw();
      return false;
    }
  }

  function cloneState() {
    var copy = {
      version: 1,
      countdown: state.countdown ? { date: state.countdown.date, title: state.countdown.title } : null,
      days: {}
    };
    var keys = Object.keys(state.days);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var entry = state.days[key];
      if (entry.type === 'rest') {
        copy.days[key] = { type: 'rest' };
      } else {
        copy.days[key] = {
          type: 'plan',
          title: entry.title,
          note: entry.note,
          project: entry.project,
          updatedAt: entry.updatedAt
        };
      }
    }
    return copy;
  }

  function collectPlans(project) {
    var filter = typeof project === 'string' ? project : '';
    var out = [];
    var keys = Object.keys(state.days);
    for (var i = 0; i < keys.length; i++) {
      var date = keys[i];
      var entry = state.days[date];
      if (!entry || entry.type !== 'plan') continue;
      if (filter && filter !== 'all' && entry.project !== filter && entry.project !== 'all') continue;
      out.push({
        date: date,
        title: entry.title,
        note: entry.note,
        project: entry.project,
        updatedAt: entry.updatedAt
      });
    }
    out.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    return out;
  }

  /* ============================================================
   * 事件派发
   * ============================================================ */
  function dispatchChange(snapshot) {
    var event = null;
    try {
      if (typeof window.CustomEvent === 'function') {
        event = new window.CustomEvent(EVENT_NAME, { detail: snapshot });
      } else if (document.createEvent) {
        event = document.createEvent('CustomEvent');
        event.initCustomEvent(EVENT_NAME, false, false, snapshot);
      }
    } catch (err) {
      try {
        event = document.createEvent('CustomEvent');
        event.initCustomEvent(EVENT_NAME, false, false, snapshot);
      } catch (err2) { event = null; }
    }
    if (event) {
      try { window.dispatchEvent(event); } catch (err) { /* 忽略派发异常，保存仍然有效 */ }
    }
    if (typeof onChangedCb === 'function') {
      try { onChangedCb(cloneState()); } catch (err) { /* 回调异常不影响保存 */ }
    }
  }

  /* ============================================================
   * DOM 骨架（首次 open 时懒挂载到 body；关闭时仅 hidden，不销毁）
   * ============================================================ */
  var SKELETON = '' +
    '<div class="hplan-dialog" id="hplanDialog" role="dialog" aria-modal="true" aria-labelledby="hplanTitle" aria-describedby="hplanHint" tabindex="-1">' +
      '<header class="hplan-head">' +
        '<div class="hplan-head-text">' +
          '<h2 class="hplan-title" id="hplanTitle">训练计划</h2>' +
          '<p class="hplan-subtitle">比赛目标与训练日历 · 单击休息，双击计划</p>' +
        '</div>' +
        '<button type="button" class="hplan-close" id="hplanClose" data-hplan-action="close" aria-label="关闭" title="关闭">&times;</button>' +
      '</header>' +
      '<div class="hplan-status" id="hplanStatus" role="status" aria-live="polite" hidden></div>' +

      '<section class="hplan-section hplan-countdown" aria-labelledby="hplanCountdownHeading">' +
        '<div class="hplan-section-head">' +
          '<h3 class="hplan-h3" id="hplanCountdownHeading">比赛目标</h3>' +
          '<span class="hplan-preview" id="hplanCountdownPreview">未设置目标</span>' +
        '</div>' +
        '<form class="hplan-cd-form" id="hplanCountdownForm" novalidate autocomplete="off">' +
          '<div class="hplan-fields">' +
            '<div class="hplan-field hplan-field--wide">' +
              '<label class="hplan-label" for="hplanCountdownTitle">目标名称</label>' +
              '<input class="hplan-input" id="hplanCountdownTitle" name="countdownTitle" type="text" maxlength="60" placeholder="例如：2027 全国独中田径赛" autocomplete="off">' +
            '</div>' +
            '<div class="hplan-field">' +
              '<label class="hplan-label" for="hplanCountdownDate">目标日期</label>' +
              '<input class="hplan-input" id="hplanCountdownDate" name="countdownDate" type="date" autocomplete="off">' +
            '</div>' +
            '<div class="hplan-field">' +
              '<label class="hplan-label" for="hplanCountdownDays">还有多少天</label>' +
              '<input class="hplan-input" id="hplanCountdownDays" name="countdownDays" type="number" inputmode="numeric" step="1" min="-36500" max="36500" placeholder="例如：228" autocomplete="off">' +
            '</div>' +
          '</div>' +
          '<p class="hplan-note-line">目标为可选项：填写“还有多少天”会自动换算目标日期；修改日期也会自动更新天数。</p>' +
          '<p class="hplan-error" id="hplanCountdownError" role="alert" hidden></p>' +
          '<div class="hplan-actions">' +
            '<button type="submit" class="hplan-btn hplan-btn--primary" id="hplanCountdownSave" data-hplan-action="save-countdown">保存目标</button>' +
            '<button type="button" class="hplan-btn hplan-btn--ghost" id="hplanResetCountdown" data-hplan-action="reset-countdown" title="清空表单输入（不会修改已保存的目标）">清空</button>' +
            '<span class="hplan-actions-spacer" aria-hidden="true"></span>' +
            '<button type="button" class="hplan-btn hplan-btn--danger" id="hplanCountdownDelete" data-hplan-action="delete-goal" title="删除已保存的比赛目标" hidden>删除目标</button>' +
          '</div>' +
        '</form>' +
      '</section>' +

      '<section class="hplan-section hplan-cal" aria-labelledby="hplanCalHeading">' +
        '<div class="hplan-section-head">' +
          '<h3 class="hplan-h3" id="hplanCalHeading">训练日历</h3>' +
        '</div>' +
        '<div class="hplan-cal-top">' +
          '<span class="hplan-month" id="hplanMonthLabel" aria-live="polite">2026 年 12 月</span>' +
          '<div class="hplan-cal-ctrls">' +
            '<button type="button" class="hplan-btn hplan-btn--mini" id="hplanJumpTarget" data-hplan-action="jump-target" title="跳到比赛日">跳到比赛日</button>' +
            '<button type="button" class="hplan-btn hplan-btn--mini" id="hplanToday" data-hplan-action="today" title="回到今天">今天</button>' +
            '<button type="button" class="hplan-icon-btn" id="hplanPrevMonth" data-hplan-action="prev-month" aria-label="上个月" title="上个月">&lsaquo;</button>' +
            '<button type="button" class="hplan-icon-btn" id="hplanNextMonth" data-hplan-action="next-month" aria-label="下个月" title="下个月">&rsaquo;</button>' +
          '</div>' +
        '</div>' +
        '<p class="hplan-hint"><span class="hplan-hint-tag" aria-hidden="true">操作</span><span class="hplan-hint-text" id="hplanHint">单击日期 = 标记休息天 · 双击日期（触屏点两下）= 填写训练计划</span></p>' +
        '<div class="hplan-weekdays" aria-hidden="true">' +
          '<span class="hplan-weekday">一</span><span class="hplan-weekday">二</span><span class="hplan-weekday">三</span><span class="hplan-weekday">四</span><span class="hplan-weekday">五</span><span class="hplan-weekday">六</span><span class="hplan-weekday">日</span>' +
        '</div>' +
        '<div class="hplan-grid" id="hplanGrid" role="group" aria-label="训练日历" aria-describedby="hplanHint"></div>' +
        '<div class="hplan-legend" aria-hidden="true">' +
          '<span class="hplan-legend-item"><span class="hplan-swatch hplan-swatch--today"></span>今天</span>' +
          '<span class="hplan-legend-item"><span class="hplan-badge hplan-badge--rest">休</span>休息天</span>' +
          '<span class="hplan-legend-item"><span class="hplan-dot"></span>训练计划</span>' +
          '<span class="hplan-legend-item"><span class="hplan-badge hplan-badge--target">赛</span>比赛日</span>' +
        '</div>' +
      '</section>' +

      '<section class="hplan-section hplan-editor" id="hplanEditor" data-hplan-editor hidden aria-labelledby="hplanEditorTitle">' +
        '<div class="hplan-editor-head">' +
          '<h3 class="hplan-h3 hplan-editor-title" id="hplanEditorTitle">新建训练计划</h3>' +
        '</div>' +
        '<p class="hplan-editor-hint" id="hplanEditorHint" hidden></p>' +
        '<form class="hplan-plan-form" id="hplanPlanForm" novalidate autocomplete="off">' +
          '<div class="hplan-fields">' +
            '<div class="hplan-field hplan-field--wide">' +
              '<div class="hplan-field-head"><label class="hplan-label" for="hplanPlanTitle">训练计划标题</label><span class="hplan-req" aria-hidden="true">必填</span></div>' +
              '<input class="hplan-input" id="hplanPlanTitle" name="planTitle" type="text" maxlength="60" required placeholder="例如：起跑专项 + 核心力量" autocomplete="off">' +
              '<p class="hplan-error" id="hplanPlanError" role="alert" hidden></p>' +
            '</div>' +
            '<div class="hplan-field">' +
              '<label class="hplan-label" for="hplanPlanProject">项目</label>' +
              '<select class="hplan-input hplan-select" id="hplanPlanProject" name="planProject">' +
                '<option value="fitness">体能</option>' +
                '<option value="sprint">100m</option>' +
              '</select>' +
            '</div>' +
            '<div class="hplan-field hplan-field--wide">' +
              '<div class="hplan-field-head"><label class="hplan-label" for="hplanPlanNote">备注</label><span class="hplan-req hplan-req--muted" aria-hidden="true">选填</span></div>' +
              '<textarea class="hplan-input hplan-textarea" id="hplanPlanNote" name="planNote" rows="2" maxlength="300" placeholder="训练内容、组数、注意事项（选填）"></textarea>' +
            '</div>' +
          '</div>' +
          '<div class="hplan-actions hplan-actions--editor">' +
            '<button type="submit" class="hplan-btn hplan-btn--primary" id="hplanSavePlan" data-hplan-action="save-plan">保存计划</button>' +
            '<button type="button" class="hplan-btn hplan-btn--ghost" id="hplanCancelPlan" data-hplan-action="cancel-plan">取消</button>' +
            '<button type="button" class="hplan-btn hplan-btn--ghost hplan-share" id="hplanSharePlan" data-hplan-action="share-plan" title="生成并分享这张训练计划图片" hidden>分享图片</button>' +
            '<span class="hplan-actions-spacer" aria-hidden="true"></span>' +
            '<button type="button" class="hplan-btn hplan-btn--danger" id="hplanDeletePlan" data-hplan-action="delete-plan" title="删除该日期的训练计划">删除计划</button>' +
          '</div>' +
        '</form>' +
      '</section>' +

      '<section class="hplan-section hplan-plans" aria-labelledby="hplanPlansHeading">' +
        '<div class="hplan-section-head">' +
          '<h3 class="hplan-h3" id="hplanPlansHeading">续练计划</h3>' +
          '<span class="hplan-count" id="hplanPlanCount">共 0 项</span>' +
        '</div>' +
        '<div class="hplan-plan-list" id="hplanPlanList"></div>' +
      '</section>' +

      '<p class="hplan-foot">单击日期标记休息天会自动保存 · 双击日期（触屏点两下）可填写或修改训练计划 · 目标与计划仅保存在本机浏览器</p>' +
    '</div>';

  var SKELETON_OVERLAY = '' +
    '<div class="hplan-overlay" id="hplanOverlay" data-hplan-overlay hidden>' + SKELETON + '</div>';

  function injectCss() {
    try {
      if (!document || !document.head) return;
      if (document.querySelector('link[href*="home-plan.css"]')) return;
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = CSS_HREF;
      link.setAttribute('data-hplan-css', '');
      document.head.appendChild(link);
    } catch (err) { /* 样式注入失败不影响逻辑；index.html 里直接引入即可 */ }
  }

  function ensureMounted() {
    if (mounted && els && els.overlay) return true;
    if (!document || !document.body) return false;
    var holder = document.createElement('div');
    holder.innerHTML = SKELETON_OVERLAY;
    var overlay = holder.firstChild;
    document.body.appendChild(overlay);

    els = {
      overlay: overlay,
      dialog: overlay.querySelector('#hplanDialog'),
      closeBtn: overlay.querySelector('#hplanClose'),
      title: overlay.querySelector('#hplanTitle'),
      subtitle: overlay.querySelector('.hplan-subtitle'),
      status: overlay.querySelector('#hplanStatus'),

      cdHeading: overlay.querySelector('#hplanCountdownHeading'),
      cdTitleLabel: overlay.querySelector('label[for="hplanCountdownTitle"]'),
      cdDateLabel: overlay.querySelector('label[for="hplanCountdownDate"]'),
      cdDaysLabel: overlay.querySelector('label[for="hplanCountdownDays"]'),
      cdNote: overlay.querySelector('.hplan-note-line'),
      cdForm: overlay.querySelector('#hplanCountdownForm'),
      cdTitle: overlay.querySelector('#hplanCountdownTitle'),
      cdDate: overlay.querySelector('#hplanCountdownDate'),
      cdDays: overlay.querySelector('#hplanCountdownDays'),
      cdPreview: overlay.querySelector('#hplanCountdownPreview'),
      cdError: overlay.querySelector('#hplanCountdownError'),
      cdSave: overlay.querySelector('#hplanCountdownSave'),
      cdReset: overlay.querySelector('#hplanResetCountdown'),
      cdDelete: overlay.querySelector('#hplanCountdownDelete'),

      calHeading: overlay.querySelector('#hplanCalHeading'),
      monthLabel: overlay.querySelector('#hplanMonthLabel'),
      grid: overlay.querySelector('#hplanGrid'),
      prevBtn: overlay.querySelector('#hplanPrevMonth'),
      nextBtn: overlay.querySelector('#hplanNextMonth'),
      todayBtn: overlay.querySelector('#hplanToday'),
      jumpBtn: overlay.querySelector('#hplanJumpTarget'),
      hintTag: overlay.querySelector('.hplan-hint-tag'),
      hint: overlay.querySelector('#hplanHint'),

      editor: overlay.querySelector('#hplanEditor'),
      editorTitle: overlay.querySelector('#hplanEditorTitle'),
      editorHint: overlay.querySelector('#hplanEditorHint'),
      planForm: overlay.querySelector('#hplanPlanForm'),
      planTitleLabel: overlay.querySelector('label[for="hplanPlanTitle"]'),
      planReq: overlay.querySelector('.hplan-req'),
      planOptional: overlay.querySelector('.hplan-req--muted'),
      planTitle: overlay.querySelector('#hplanPlanTitle'),
      planProjectLabel: overlay.querySelector('label[for="hplanPlanProject"]'),
      planProject: overlay.querySelector('#hplanPlanProject'),
      planNoteLabel: overlay.querySelector('label[for="hplanPlanNote"]'),
      planNote: overlay.querySelector('#hplanPlanNote'),
      planError: overlay.querySelector('#hplanPlanError'),
      savePlanBtn: overlay.querySelector('#hplanSavePlan'),
      cancelPlanBtn: overlay.querySelector('#hplanCancelPlan'),
      sharePlanBtn: overlay.querySelector('#hplanSharePlan'),
      deletePlanBtn: overlay.querySelector('#hplanDeletePlan'),

      plansHeading: overlay.querySelector('#hplanPlansHeading'),
      planList: overlay.querySelector('#hplanPlanList'),
      planCount: overlay.querySelector('#hplanPlanCount'),
      foot: overlay.querySelector('.hplan-foot')
    };

    bindStaticListeners();
    localizeChrome();
    mounted = true;
    return true;
  }

  function setLegendItem(item, textKey, badgeKey) {
    if (!item) return;
    if (badgeKey) {
      var badge = item.querySelector('.hplan-badge');
      if (badge) badge.textContent = tr(badgeKey);
    }
    var label = tr(textKey);
    var node = item.lastChild;
    if (node && node.nodeType === 3) node.nodeValue = label;
    else item.appendChild(document.createTextNode(label));
  }

  /* 刷新弹窗内全部静态文案（标题、标签、占位符、按钮、图例、页脚等）。
     只改静态节点文本/属性，不重建输入框与编辑器，不触碰用户已输入内容或文本选区。 */
  function localizeChrome() {
    if (!els || !els.overlay) return;
    var defaultTitle = localizedCountdownTitle(DEFAULT_COUNTDOWN.title);

    els.title.textContent = tr('plan.title');
    if (els.subtitle) els.subtitle.textContent = tr('plan.subtitle');
    els.closeBtn.setAttribute('aria-label', tr('plan.close'));
    els.closeBtn.setAttribute('title', tr('plan.close'));

    els.cdHeading.textContent = tr('plan.cd.heading');
    els.cdTitleLabel.textContent = tr('plan.cd.title');
    els.cdTitle.setAttribute('placeholder', tr('plan.cd.titlePlaceholder', { title: defaultTitle }));
    els.cdDateLabel.textContent = tr('plan.cd.date');
    els.cdDaysLabel.textContent = tr('plan.cd.days');
    els.cdDays.setAttribute('placeholder', tr('plan.cd.daysPlaceholder'));
    els.cdNote.textContent = tr('plan.cd.note');
    els.cdSave.textContent = tr('plan.cd.save');
    els.cdReset.textContent = tr('plan.cd.reset');
    els.cdReset.setAttribute('title', tr('plan.cd.resetTitle'));
    if (els.cdDelete) {
      els.cdDelete.textContent = tr('plan.cd.delete');
      els.cdDelete.setAttribute('title', tr('plan.cd.deleteTitle'));
    }

    els.calHeading.textContent = tr('plan.cal.heading');
    els.jumpBtn.textContent = tr('plan.cal.jump');
    els.todayBtn.textContent = tr('plan.cal.today');
    els.todayBtn.setAttribute('title', tr('plan.cal.todayTitle'));
    els.prevBtn.setAttribute('aria-label', tr('plan.cal.prevMonth'));
    els.prevBtn.setAttribute('title', tr('plan.cal.prevMonth'));
    els.nextBtn.setAttribute('aria-label', tr('plan.cal.nextMonth'));
    els.nextBtn.setAttribute('title', tr('plan.cal.nextMonth'));
    els.hintTag.textContent = tr('plan.hintTag');
    els.hint.textContent = tr('plan.hint');
    els.grid.setAttribute('aria-label', tr('plan.cal.gridAria'));

    var weekdays = els.overlay.querySelectorAll('.hplan-weekday');
    for (var w = 0; w < weekdays.length && w < WEEKDAY_KEYS.length; w++) {
      weekdays[w].textContent = tr(WEEKDAY_KEYS[w]);
    }

    var legendItems = els.overlay.querySelectorAll('.hplan-legend-item');
    if (legendItems.length >= 4) {
      setLegendItem(legendItems[0], 'plan.legend.today', null);
      setLegendItem(legendItems[1], 'plan.legend.rest', 'plan.badge.rest');
      setLegendItem(legendItems[2], 'plan.legend.plan', null);
      setLegendItem(legendItems[3], 'plan.legend.target', 'plan.badge.target');
    }

    els.planTitleLabel.textContent = tr('plan.editor.planTitle');
    els.planReq.textContent = tr('plan.editor.required');
    els.planOptional.textContent = tr('plan.editor.optional');
    els.planTitle.setAttribute('placeholder', tr('plan.editor.titlePlaceholder'));
    els.planProjectLabel.textContent = tr('plan.editor.project');
    if (els.planProject && els.planProject.options) {
      for (var o = 0; o < els.planProject.options.length; o++) {
        var opt = els.planProject.options[o];
        if (opt.value === 'fitness') opt.textContent = projectLabel('fitness');
        else if (opt.value === 'sprint') opt.textContent = projectLabel('sprint');
      }
    }
    els.planNoteLabel.textContent = tr('plan.editor.note');
    els.planNote.setAttribute('placeholder', tr('plan.editor.notePlaceholder'));
    els.savePlanBtn.textContent = tr('plan.editor.save');
    els.cancelPlanBtn.textContent = tr('plan.editor.cancel');
    if (els.sharePlanBtn) {
      els.sharePlanBtn.textContent = tr('plan.editor.share');
      els.sharePlanBtn.setAttribute('title', tr('plan.editor.shareTitle'));
    }
    els.deletePlanBtn.textContent = tr('plan.editor.delete');

    els.plansHeading.textContent = tr('plan.list.heading');
    if (els.foot) els.foot.textContent = tr('plan.foot');

    updateGoalChrome();
    updateCountdownPreview();
  }

  /* ============================================================
   * 状态提示 / 小工具
   * ============================================================ */
  function setStatus(message) {
    if (!els || !els.status) return;
    if (message) {
      els.status.textContent = message;
      els.status.hidden = false;
    } else {
      els.status.textContent = '';
      els.status.hidden = true;
    }
  }

  function setCountdownError(key) {
    if (!els) return;
    lastCdErrorKey = key;
    els.cdError.textContent = tr(key);
    els.cdError.hidden = false;
  }

  function showCountdownError(message, key) {
    if (!els) return;
    lastCdErrorKey = key || null;
    els.cdError.textContent = message;
    els.cdError.hidden = false;
  }

  function hideCountdownError() {
    lastCdErrorKey = null;
    if (!els) return;
    els.cdError.textContent = '';
    els.cdError.hidden = true;
  }

  /* 删除目标按钮只在“已设置目标”时出现；未设置时隐藏，避免误操作 */
  function updateGoalChrome() {
    if (!els || !els.cdDelete) return;
    var hasGoal = !!(state.countdown && parseYMD(state.countdown.date) && state.countdown.title);
    els.cdDelete.hidden = !hasGoal;
    els.cdDelete.disabled = !hasGoal;
  }

  function showPlanError(message) {
    if (!els) return;
    els.planError.textContent = message;
    els.planError.hidden = false;
    els.planTitle.setAttribute('aria-invalid', 'true');
  }

  function hidePlanError() {
    if (!els) return;
    els.planError.textContent = '';
    els.planError.hidden = true;
    els.planTitle.setAttribute('aria-invalid', 'false');
  }

  function statusText(message) {
    if (!message) return '';
    if (typeof message === 'object') {
      /* 删除目标的状态条：被删标题在每次渲染时按当前语言解析，
         避免语言切换后状态条仍显示提交时那种语言的默认标题。 */
      if (message.key === 'plan.status.goalDeleted') {
        var deletedTitle = message.vars && message.vars.title;
        return tr(message.key, { title: localizedCountdownTitle(deletedTitle) });
      }
      return tr(message.key, message.vars);
    }
    return String(message);
  }

  /* 状态条文案 = 主消息 +（存储失败时的）本地存储不可用提示；语言切换时按当前语言重算 */
  function buildStatus(message, stored) {
    var text = statusText(message);
    if (!stored) {
      var warning = tr('plan.status.storageUnavailable');
      text = text ? text + tr('plan.status.sep') + warning : warning;
    }
    return text;
  }

  /* 保存后的统一收尾：持久化 → 刷新界面 → 派发事件 / 回调 → 状态条 */
  function commit(message, refreshCountdownInputs) {
    var stored = persist();
    refreshCalendar();
    renderPlans();
    refreshEditorChrome();
    if (refreshCountdownInputs) fillCountdownForm();
    updateGoalChrome();
    var snapshot = cloneState();
    dispatchChange(snapshot);
    lastStatus = { message: message, stored: stored };
    setStatus(buildStatus(message, stored));
  }

  /* ============================================================
   * 倒计时表单
   * ============================================================ */
  function fillCountdownForm() {
    if (!els) return;
    if (!state.countdown) {
      els.cdTitle.value = '';
      els.cdDate.value = '';
      els.cdDays.value = '';
      els.cdPreview.textContent = previewText(null);
      hideCountdownError();
      updateGoalChrome();
      return;
    }
    els.cdTitle.value = localizedCountdownTitle(state.countdown.title);
    els.cdDate.value = state.countdown.date;
    var n = parseYMD(state.countdown.date) ? daysBetween(todayYMD(), state.countdown.date) : null;
    els.cdDays.value = n === null ? '' : String(n);
    els.cdPreview.textContent = previewText(n);
    hideCountdownError();
    updateGoalChrome();
  }

  /* 语言切换后：输入框若仍是默认比赛标题（任意语言的默认写法），换成新语言的默认标题；
     用户自定义标题保持原样。 */
  function syncCountdownTitleInput() {
    if (!els || !els.cdTitle) return;
    var current = trimText(els.cdTitle.value);
    if (hasOwn(DEFAULT_COUNTDOWN_TITLES, current) || current === localizedCountdownTitle(DEFAULT_COUNTDOWN.title)) {
      els.cdTitle.value = localizedCountdownTitle(DEFAULT_COUNTDOWN.title);
    }
  }

  function updateCountdownPreview() {
    if (!els) return;
    var n = parseYMD(els.cdDate.value) ? daysBetween(todayYMD(), els.cdDate.value) : null;
    if (n === null) {
      var typed = parseIntStrict(els.cdDays.value);
      if (typed !== null && Math.abs(typed) <= MAX_DAYS_INPUT) n = typed;
    }
    els.cdPreview.textContent = previewText(n);
  }

  function onCountdownDateInput() {
    if (!els) return;
    if (parseYMD(els.cdDate.value)) {
      els.cdDays.value = String(daysBetween(todayYMD(), els.cdDate.value));
    } else {
      els.cdDays.value = '';
    }
    hideCountdownError();
    updateCountdownPreview();
  }

  function onCountdownDaysInput() {
    if (!els) return;
    var n = parseIntStrict(els.cdDays.value);
    if (n !== null && Math.abs(n) <= MAX_DAYS_INPUT) {
      var target = addDaysToToday(n);
      if (parseYMD(target)) {
        els.cdDate.value = target;
        els.cdPreview.textContent = previewText(n);
      } else {
        updateCountdownPreview();
      }
    } else {
      updateCountdownPreview();
    }
    hideCountdownError();
  }

  function saveCountdown() {
    if (!els) return;
    refreshFromStorage();
    var title = trimText(els.cdTitle.value).slice(0, MAX_TITLE);
    if (!title) {
      setCountdownError('plan.error.goalTitleRequired');
      try { els.cdTitle.focus(); } catch (err) { /* 忽略聚焦失败 */ }
      return;
    }
    var dateValue = trimText(els.cdDate.value);
    var parsed = parseYMD(dateValue);
    var daysValue = parseIntStrict(els.cdDays.value);
    if (!parsed && daysValue !== null && Math.abs(daysValue) <= MAX_DAYS_INPUT) {
      dateValue = addDaysToToday(daysValue);
      parsed = parseYMD(dateValue);
    }
    if (!parsed) {
      setCountdownError('plan.error.invalidDate');
      return;
    }
    hideCountdownError();
    title = canonicalCountdownTitle(title);
    state.countdown = { date: dateValue, title: title };
    commit({ key: 'plan.status.countdownSaved', vars: { days: daysBetween(todayYMD(), dateValue) } }, true);
  }

  /* 清空按钮：仅清空表单输入（草稿），不写入、不修改已保存的目标。 */
  function resetCountdown() {
    if (!els) return;
    els.cdTitle.value = '';
    els.cdDate.value = '';
    els.cdDays.value = '';
    hideCountdownError();
    updateCountdownPreview();
    updateGoalChrome();
    lastStatus = { message: { key: 'plan.status.goalFormCleared' }, stored: true };
    setStatus(buildStatus(lastStatus.message, true));
  }

  /* 删除目标：清除已保存的目标并持久化为 null（不注入默认目标）。 */
  function deleteCountdown() {
    if (!els) return;
    refreshFromStorage();
    var title = state.countdown && state.countdown.title ? state.countdown.title : '';
    if (!state.countdown) {
      fillCountdownForm();
      return;
    }
    state.countdown = null;
    hideCountdownError();
    commit({ key: 'plan.status.goalDeleted', vars: { title: title } }, true);
  }

  /* ============================================================
   * 日历
   * ============================================================ */
  function setViewToDate(date) {
    var parsed = parseYMD(date);
    if (!parsed) return;
    viewYear = parsed.y;
    viewMonth = parsed.m - 1;
  }

  function shiftMonth(delta) {
    var dt = new Date(viewYear, viewMonth + delta, 1);
    var y = dt.getFullYear();
    if (y < 1000 || y > 9999) return;
    viewYear = y;
    viewMonth = dt.getMonth();
  }

  function updateTargetJump() {
    if (!els || !els.jumpBtn) return;
    var target = state.countdown && state.countdown.date ? state.countdown.date : '';
    els.jumpBtn.textContent = tr('plan.cal.jump');
    if (parseYMD(target)) {
      els.jumpBtn.hidden = false;
      els.jumpBtn.setAttribute('title', tr('plan.cal.jumpTitle', { date: target }));
    } else {
      els.jumpBtn.hidden = true;
    }
  }

  function findCell(date) {
    if (!els || !els.grid || !parseYMD(date)) return null;
    var nodes = els.grid.querySelectorAll('.hplan-day');
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute('data-date') === date) return nodes[i];
    }
    return null;
  }

  function focusCell(date) {
    var cell = findCell(date);
    if (cell && typeof cell.focus === 'function') {
      try { cell.focus(); } catch (err) { /* 忽略聚焦失败 */ }
    }
  }

  function applyDayCell(btn, date) {
    var entry = state.days[date];
    var isRest = !!(entry && entry.type === 'rest');
    var isPlan = !!(entry && entry.type === 'plan');
    var isToday = date === todayYMD();
    var isTarget = !!(state.countdown && date === state.countdown.date);
    var isEditing = !!editingDate && editingDate === date;
    var parsed = parseYMD(date);
    var dayNum = parsed ? parsed.d : 0;

    var cls = 'hplan-day';
    if (isRest) cls += ' is-rest';
    if (isPlan) cls += ' is-plan';
    if (isToday) cls += ' is-today';
    if (isTarget) cls += ' is-target';
    if (isEditing) cls += ' is-editing';
    btn.className = cls;
    btn.setAttribute('data-state', isRest ? 'rest' : (isPlan ? 'plan' : ''));
    btn.setAttribute('data-today', isToday ? 'true' : 'false');
    btn.setAttribute('data-target', isTarget ? 'true' : 'false');
    btn.setAttribute('data-editing', isEditing ? 'true' : 'false');
    btn.setAttribute('title', tr('plan.cell.title'));

    var targetTitle = isTarget ? localizedCountdownTitle(state.countdown.title) : '';
    var html = '';
    html += '<span class="hplan-day-top"><span class="hplan-day-num">' + dayNum + '</span><span class="hplan-day-badges">';
    if (isTarget) {
      html += '<span class="hplan-badge hplan-badge--target" title="' + esc(tr('plan.cell.targetTitle', { title: targetTitle })) + '">' + esc(tr('plan.badge.target')) + '</span>';
    }
    if (isRest) {
      html += '<span class="hplan-badge hplan-badge--rest" title="' + esc(tr('plan.cell.restTitle')) + '">' + esc(tr('plan.badge.rest')) + '</span>';
    }
    html += '</span></span>';

    if (isPlan) {
      html += '<span class="hplan-day-title"><span class="hplan-dot" aria-hidden="true"></span><span class="hplan-day-title-text">' + esc(entry.title) + '</span></span>';
    } else if (isRest) {
      html += '<span class="hplan-day-title hplan-day-title--rest">' + esc(tr('plan.cell.restLabel')) + '</span>';
    } else {
      html += '<span class="hplan-day-title hplan-day-title--empty" aria-hidden="true"></span>';
    }
    btn.innerHTML = html;

    var label = date + ' ' + (parsed ? dayName(parsed) : '');
    if (isToday) label += tr('plan.aria.today');
    if (isRest) label += tr('plan.aria.rest');
    if (isPlan && entry) label += tr('plan.aria.plan', { title: entry.title });
    if (isTarget) label += tr('plan.aria.target', { title: targetTitle });
    btn.setAttribute('aria-label', label);
  }

  function renderCalendar() {
    if (!els || !els.grid) return;
    els.monthLabel.textContent = monthLabel(viewYear, viewMonth);
    updateTargetJump();

    var firstDay = new Date(viewYear, viewMonth, 1);
    var lead = (firstDay.getDay() + 6) % 7; /* 周一起始 */
    var total = new Date(viewYear, viewMonth + 1, 0).getDate();
    var html = '';
    var i;
    for (i = 0; i < 42; i++) {
      var dayNum = i - lead + 1;
      if (dayNum < 1 || dayNum > total) {
        html += '<div class="hplan-day-blank" aria-hidden="true"></div>';
        continue;
      }
      var date = ymd(viewYear, viewMonth + 1, dayNum);
      html += '<button type="button" class="hplan-day" data-date="' + date + '" data-hplan-day="' + date + '"></button>';
    }
    els.grid.innerHTML = html;

    var nodes = els.grid.querySelectorAll('.hplan-day');
    for (i = 0; i < nodes.length; i++) {
      (function (btn) {
        var cellDate = btn.getAttribute('data-date');
        applyDayCell(btn, cellDate);
        btn.addEventListener('click', function (ev) {
          if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
          /* 触屏 tap 后会短暂出现合成 click：抑制窗口内忽略，避免休息天被切换两次 */
          if (touchClickSuppress.date === cellDate && (new Date()).getTime() < touchClickSuppress.until) return;
          handleDayClick(cellDate);
        });
        btn.addEventListener('dblclick', function (ev) {
          if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
          if (touchClickSuppress.date === cellDate && (new Date()).getTime() < touchClickSuppress.until) return;
          handleDayDoubleClick(cellDate);
        });
        btn.addEventListener('touchstart', function (ev) {
          handleDayTouchStart(cellDate, ev);
        }, { passive: true });
        btn.addEventListener('touchend', function (ev) {
          handleDayTouchEnd(cellDate, ev);
        }, { passive: false });
        btn.addEventListener('touchcancel', function () {
          touchStartInfo = null;
        });
      })(nodes[i]);
    }
  }

  /* 原地刷新当前月已渲染的日期格（不替换按钮节点，保留焦点，也保证双击的第二下仍落在同一按钮上） */
  function refreshCalendar() {
    if (!els || !els.grid) return;
    els.monthLabel.textContent = monthLabel(viewYear, viewMonth);
    updateTargetJump();
    var nodes = els.grid.querySelectorAll('.hplan-day');
    for (var i = 0; i < nodes.length; i++) {
      applyDayCell(nodes[i], nodes[i].getAttribute('data-date'));
    }
  }

  function jumpToTarget() {
    var target = state.countdown && state.countdown.date ? state.countdown.date : '';
    if (!parseYMD(target)) return;
    setViewToDate(target);
    renderCalendar();
    focusCell(target);
  }

  /* ============================================================
   * 单击（休息天，延迟生效） / 双击（计划编辑器）
   * ============================================================ */
  function cancelPendingRest() {
    if (pendingRest) {
      clearTimeout(pendingRest.timer);
      pendingRest = null;
    }
  }

  function flushPendingRest() {
    if (!pendingRest) return;
    var date = pendingRest.date;
    var clickTs = pendingRest.clickTs;
    clearTimeout(pendingRest.timer);
    pendingRest = null;
    lastDayClick = { date: '', ts: 0 };
    applyRestToggle(date, clickTs);
  }

  function handleDayClick(date) {
    var now = (new Date()).getTime();
    var prevClickTs = lastClickOnDate.date === date ? lastClickOnDate.ts : 0;
    lastClickOnDate = { date: date, ts: now };
    lastPairFirst = prevClickTs;
    /* 1) 短时间内同一日期的第二次 click：视为双击，取消休息标记并打开编辑器 */
    if (lastDayClick.date === date && (now - lastDayClick.ts) <= DOUBLE_WINDOW) {
      cancelPendingRest();
      lastDayClick = { date: '', ts: 0 };
      revertQuickRest(date, prevClickTs);
      openEditor(date);
      return;
    }
    /* 2) 先结算之前落在别的日期上的延迟单击，避免丢操作 */
    if (pendingRest) flushPendingRest();
    lastDayClick = { date: date, ts: now };
    pendingRest = {
      date: date,
      clickTs: now,
      timer: setTimeout(function () {
        if (!pendingRest || pendingRest.date !== date) return;
        pendingRest = null;
        lastDayClick = { date: '', ts: 0 };
        applyRestToggle(date, now);
      }, REST_DELAY)
    };
  }

  function handleDayDoubleClick(date) {
    cancelPendingRest();
    lastDayClick = { date: '', ts: 0 };
    revertQuickRest(date, lastPairFirst);
    openEditor(date);
  }

  /* 触屏：记录按下位置；移动超过容差（滚动）或双指触摸则忽略 */
  function handleDayTouchStart(date, ev) {
    var t = ev && ev.touches && ev.touches.length === 1 ? ev.touches[0] : null;
    if (!t) {
      touchStartInfo = null;
      return;
    }
    touchStartInfo = {
      date: date,
      x: typeof t.clientX === 'number' ? t.clientX : 0,
      y: typeof t.clientY === 'number' ? t.clientY : 0
    };
  }

  /* 触屏抬手：单指轻点 = 单击（延迟标记休息天）；同一日期两次轻点 = 双击（打开编辑器，无幽灵休息天）。
     使用独立 touch 逻辑 + 抑制合成 click，保证不与鼠标逻辑互相干扰。 */
  function handleDayTouchEnd(date, ev) {
    var start = touchStartInfo;
    touchStartInfo = null;
    var t = ev && ev.changedTouches && ev.changedTouches[0] ? ev.changedTouches[0] : null;
    if (!start || start.date !== date || !t) return;
    if (ev.touches && ev.touches.length > 0) return; /* 仍有手指在屏幕上（多指/缩放） */
    var x = typeof t.clientX === 'number' ? t.clientX : start.x;
    var y = typeof t.clientY === 'number' ? t.clientY : start.y;
    if (Math.abs(x - start.x) > TOUCH_TAP_TOLERANCE || Math.abs(y - start.y) > TOUCH_TAP_TOLERANCE) return;
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();

    var now = (new Date()).getTime();
    if (touchClickSuppress.timer) {
      clearTimeout(touchClickSuppress.timer);
      touchClickSuppress.timer = null;
    }
    touchClickSuppress = {
      date: date,
      until: now + TOUCH_CLICK_SUPPRESS,
      timer: setTimeout(function () {
        touchClickSuppress = { date: '', until: 0, timer: null };
      }, TOUCH_CLICK_SUPPRESS)
    };

    if (lastTouchTap.date === date && (now - lastTouchTap.ts) <= TOUCH_DOUBLE_WINDOW) {
      var firstTs = lastTouchTap.clickTs;
      lastTouchTap = { date: '', ts: 0, clickTs: 0 };
      lastDayClick = { date: '', ts: 0 };
      cancelPendingRest();
      revertQuickRest(date, firstTs);
      openEditor(date);
      return;
    }

    /* 单击：与 handleDayClick 的单击分支一致（先结算其它日期的延迟单击，再延迟生效） */
    if (pendingRest) flushPendingRest();
    lastDayClick = { date: date, ts: now };
    lastTouchTap = { date: date, ts: now, clickTs: now };
    pendingRest = {
      date: date,
      clickTs: now,
      timer: setTimeout(function () {
        if (!pendingRest || pendingRest.date !== date) return;
        pendingRest = null;
        lastDayClick = { date: '', ts: 0 };
        applyRestToggle(date, now);
      }, REST_DELAY)
    };
  }

  function cloneDayEntry(entry) {
    if (!entry) return null;
    if (entry.type === 'rest') return { type: 'rest' };
    return {
      type: 'plan',
      title: entry.title,
      note: entry.note,
      project: entry.project,
      updatedAt: entry.updatedAt
    };
  }

  /* 慢速双击（两次点击间隔超过 REST_DELAY）时，第一次点击可能已经把休息天写入存储；
     这里在进入编辑器前回滚这次自动切换，避免取消编辑后留下“幽灵休息天”。 */
  function revertQuickRest(date, clickTs) {
    if (!lastRestTouch || lastRestTouch.date !== date) return;
    /* 只有当这次休息切换正是当前双击的第一下触发时才回滚；
       先前单击留下的休息天不应被随后的双击误删。 */
    if (lastRestTouch.clickTs !== clickTs) return;
    var prev = lastRestTouch.prev;
    lastRestTouch = null;
    refreshFromStorage();
    if (prev) state.days[date] = cloneDayEntry(prev);
    else delete state.days[date];
    commit('', false);
    clearStatus();
  }

  function applyRestToggle(date, clickTs) {
    refreshFromStorage();
    var entry = state.days[date];
    var prev = cloneDayEntry(entry);
    var wasRest = !!(entry && entry.type === 'rest');
    var wasPlan = !!(entry && entry.type === 'plan');
    var message;
    if (wasRest) {
      delete state.days[date];
      message = { key: 'plan.status.restRemoved', vars: { date: date } };
    } else {
      state.days[date] = { type: 'rest' };
      message = wasPlan
        ? { key: 'plan.status.restMarkedReplaced', vars: { date: date } }
        : { key: 'plan.status.restMarked', vars: { date: date } };
    }
    commit(message, false);
    lastRestTouch = { date: date, prev: prev, clickTs: clickTs || (new Date()).getTime() };
  }

  /* ============================================================
   * 计划编辑器
   * ============================================================ */
  function scrollEditorIntoView() {
    if (!els || !els.editor) return;
    try {
      if (typeof els.editor.scrollIntoView === 'function') {
        els.editor.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    } catch (err) { /* 旧环境不支持 options 时忽略 */ }
  }

  function hideEditor() {
    if (!els || !els.editor) return;
    els.editor.hidden = true;
    els.editor.removeAttribute('data-date');
  }

  function refreshEditorChrome() {
    if (!els || !els.editor || els.editor.hidden || !editingDate) return;
    var entry = state.days[editingDate];
    var plan = entry && entry.type === 'plan' ? entry : null;
    var isRest = !!(entry && entry.type === 'rest');
    els.deletePlanBtn.disabled = !plan;
    els.deletePlanBtn.setAttribute('title', plan ? tr('plan.editor.deleteTitle') : tr('plan.editor.deleteDisabledTitle'));
    /* 分享入口：仅当编辑的是“已保存的计划”且分享模块已提供 openPlan 时出现；否则隐藏禁用 */
    if (els.sharePlanBtn) {
      var shareApi = (typeof window !== 'undefined') ? window.DuoBangShare : null;
      var canShare = !!(plan && shareApi && typeof shareApi.openPlan === 'function');
      els.sharePlanBtn.hidden = !canShare;
      els.sharePlanBtn.disabled = !canShare;
      els.sharePlanBtn.setAttribute('title', tr('plan.editor.shareTitle'));
    }
    if (isRest) {
      els.editorHint.textContent = tr('plan.editor.restHint');
      els.editorHint.hidden = false;
    } else {
      els.editorHint.textContent = '';
      els.editorHint.hidden = true;
    }
  }

  /* 编辑器标题：新建/编辑 + 本地化日期与星期 */
  function applyEditorTitle(date) {
    if (!els || !els.editorTitle) return;
    var parsed = parseYMD(date);
    if (!parsed) return;
    var entry = state.days[date];
    var plan = entry && entry.type === 'plan' ? entry : null;
    els.editorTitle.textContent = tr(plan ? 'plan.editor.title.edit' : 'plan.editor.title.new', {
      date: date,
      day: dayName(parsed)
    });
  }

  function openEditor(date) {
    var parsed = parseYMD(date);
    if (!parsed) return;
    if (!ensureMounted()) return;
    refreshFromStorage();

    var sameOpen = editingDate === date && els.editor && !els.editor.hidden;
    var viewChanged = viewYear !== parsed.y || viewMonth !== parsed.m - 1;
    if (viewChanged) {
      viewYear = parsed.y;
      viewMonth = parsed.m - 1;
    }

    if (sameOpen) {
      /* 双击会先触发一次 click 再触发 dblclick：第二次进入时保留已输入内容，仅重新聚焦 */
      if (viewChanged) renderCalendar(); else refreshCalendar();
      refreshEditorChrome();
      try { els.planTitle.focus(); } catch (err) { /* 忽略 */ }
      return;
    }

    editingDate = date;
    var entry = state.days[date];
    var plan = entry && entry.type === 'plan' ? entry : null;
    els.editor.hidden = false;
    els.editor.setAttribute('data-date', date);
    applyEditorTitle(date);
    els.planTitle.value = plan ? plan.title : '';
    els.planNote.value = plan ? plan.note : '';
    var project;
    if (plan && EDITOR_PROJECTS.indexOf(plan.project) >= 0) project = plan.project;
    else if (currentProject === 'fitness' || currentProject === 'sprint') project = currentProject;
    else project = 'fitness';
    els.planProject.value = project;
    hidePlanError();
    refreshEditorChrome();
    if (viewChanged) renderCalendar(); else refreshCalendar();
    try { els.planTitle.focus(); } catch (err) { /* 忽略 */ }
    scrollEditorIntoView();
  }

  function cancelEditor() {
    var date = editingDate;
    editingDate = null;
    hideEditor();
    hidePlanError();
    refreshCalendar();
    if (date) focusCell(date);
  }

  function savePlan() {
    if (!els) return;
    var date = editingDate;
    if (!date || !parseYMD(date)) return;
    var title = trimText(els.planTitle.value);
    if (!title) {
      showPlanError(tr('plan.error.planTitleRequired'));
      try { els.planTitle.focus(); } catch (err) { /* 忽略 */ }
      return;
    }
    title = title.slice(0, MAX_TITLE);
    var note = trimText(els.planNote.value).slice(0, MAX_NOTE);
    var project = els.planProject.value;
    if (EDITOR_PROJECTS.indexOf(project) < 0) {
      project = currentProject === 'sprint' ? 'sprint' : 'fitness';
    }
    refreshFromStorage();
    state.days[date] = {
      type: 'plan',
      title: title,
      note: note,
      project: project,
      updatedAt: new Date().toISOString()
    };
    hidePlanError();
    commit({ key: 'plan.status.planSaved', vars: { title: title, date: date } }, false);
    /* 保存后保持编辑器打开（editingDate 仍为该日期），刷新标题与操作区（“分享图片”随即可用） */
    applyEditorTitle(date);
    refreshEditorChrome();
    try { els.planTitle.focus(); } catch (err) { /* 忽略 */ }
    scrollEditorIntoView();
  }

  /* 分享当前编辑的计划：读取已保存的条目，调用 window.DuoBangShare.openPlan(payload)；
     分享模块缺失或条目不存在时静默降级（按钮同时被隐藏/禁用）。 */
  function shareCurrentPlan() {
    if (!els || !els.editor) return;
    var date = els.editor.getAttribute('data-date') || editingDate || '';
    if (!parseYMD(date)) return;
    refreshFromStorage();
    var entry = state.days[date];
    if (!entry || entry.type !== 'plan') {
      refreshEditorChrome();
      return;
    }
    var api = (typeof window !== 'undefined') ? window.DuoBangShare : null;
    if (!api || typeof api.openPlan !== 'function') {
      refreshEditorChrome();
      return;
    }
    var payload = {
      title: entry.title,
      note: entry.note,
      project: entry.project,
      date: date,
      trackName: entry.project === 'sprint' ? '100m' : entry.project
    };
    try { api.openPlan(payload); } catch (err) { /* 分享接口异常不影响计划编辑 */ }
  }

  function deletePlanFromEditor() {
    if (!els) return;
    var date = editingDate;
    if (!date) return;
    refreshFromStorage();
    var entry = state.days[date];
    editingDate = null;
    hidePlanError();
    hideEditor();
    if (!entry || entry.type !== 'plan') {
      refreshCalendar();
      if (parseYMD(date)) focusCell(date);
      return;
    }
    delete state.days[date];
    commit({ key: 'plan.status.planDeleted', vars: { title: entry.title, date: date } }, false);
    focusCell(date);
  }

  function deletePlanByDate(date) {
    if (!parseYMD(date)) return;
    refreshFromStorage();
    var entry = state.days[date];
    if (!entry || entry.type !== 'plan') return;
    delete state.days[date];
    if (editingDate === date) {
      editingDate = null;
      hidePlanError();
      hideEditor();
    }
    commit({ key: 'plan.status.planDeleted', vars: { title: entry.title, date: date } }, false);
  }

  /* ============================================================
   * 续练计划列表
   * ============================================================ */
  function renderPlans() {
    if (!els || !els.planList) return;
    var list = collectPlans(currentProject);
    els.planCount.textContent = tr('plan.list.count', { count: list.length });

    if (!list.length) {
      els.planList.innerHTML = '<div class="hplan-empty">' + esc(tr('plan.list.empty')) + '</div>';
      return;
    }

    var html = '';
    for (var i = 0; i < list.length; i++) {
      var plan = list[i];
      var parsed = parseYMD(plan.date);
      var label = projectLabel(plan.project);
      var dateLabel = plan.date + (parsed ? ' · ' + dayName(parsed) : '');
      html += '<div class="hplan-plan-card" data-plan-date="' + plan.date + '">' +
        '<button type="button" class="hplan-plan-main" data-hplan-action="open-plan" data-date="' + plan.date + '" aria-label="' + esc(tr('plan.card.editAria', { date: plan.date, title: plan.title })) + '">' +
          '<span class="hplan-plan-top">' +
            '<span class="hplan-plan-date">' + dateLabel + '</span>' +
            '<span class="hplan-chip hplan-chip--' + plan.project + '">' + esc(label) + '</span>' +
          '</span>' +
          '<span class="hplan-plan-name">' + esc(plan.title) + '</span>' +
          (plan.note ? '<span class="hplan-plan-note">' + esc(plan.note) + '</span>' : '') +
        '</button>' +
        '<button type="button" class="hplan-plan-del" data-hplan-action="delete-plan-quick" data-date="' + plan.date + '" aria-label="' + esc(tr('plan.card.deleteAria', { date: plan.date })) + '" title="' + esc(tr('plan.editor.delete')) + '">' + esc(tr('plan.card.delete')) + '</button>' +
      '</div>';
    }
    els.planList.innerHTML = html;

    var mains = els.planList.querySelectorAll('.hplan-plan-main');
    for (var m = 0; m < mains.length; m++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var date = btn.getAttribute('data-date');
          openEditor(date);
        });
      })(mains[m]);
    }
    var dels = els.planList.querySelectorAll('.hplan-plan-del');
    for (var d = 0; d < dels.length; d++) {
      (function (btn) {
        btn.addEventListener('click', function (ev) {
          if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
          deletePlanByDate(btn.getAttribute('data-date'));
        });
      })(dels[d]);
    }
  }

  /* ============================================================
   * 打开 / 关闭
   * ============================================================ */
  function showModal(focusDate) {
    flushPendingRest();
    if (!ensureMounted()) return false;
    refreshFromStorage();

    editingDate = null;
    hideEditor();
    hidePlanError();
    hideCountdownError();
    clearStatus();

    var base = parseYMD(focusDate || todayYMD());
    if (base) {
      viewYear = base.y;
      viewMonth = base.m - 1;
    }

    localizeChrome();
    fillCountdownForm();

    if (!isOpenFlag) previousFocus = document.activeElement;
    els.overlay.hidden = false;
    els.overlay.classList.add('is-open');
    isOpenFlag = true;

    renderCalendar();
    renderPlans();

    if (focusDate) {
      var cell = findCell(focusDate);
      if (cell && typeof cell.focus === 'function') {
        try { cell.focus(); } catch (err) { /* 忽略 */ }
      } else {
        try { els.dialog.focus(); } catch (err) { /* 忽略 */ }
      }
    } else {
      try { els.dialog.focus(); } catch (err) { /* 忽略 */ }
    }
    return true;
  }

  function clearStatus() {
    lastStatus = null;
    setStatus('');
  }

  function open(options) {
    options = options || {};
    if (typeof options.onChanged === 'function') onChangedCb = options.onChanged;
    /* project 按次生效：传入 'fitness'/'sprint' 只列出对应项目（加通用项）；未传或 'all' 列出全部 */
    currentProject = Object.prototype.hasOwnProperty.call(options, 'project')
      ? normalizeProjectOption(options.project)
      : null;
    var focusDate = parseYMD(options.focusDate) ? options.focusDate : null;
    return showModal(focusDate);
  }

  function openDay(date) {
    if (!parseYMD(date)) return false;
    var opened = showModal(date);
    if (!opened) return false;
    openEditor(date);
    return true;
  }

  function close() {
    if (!isOpenFlag) return;
    flushPendingRest();
    isOpenFlag = false;
    editingDate = null;
    hideEditor();
    hidePlanError();
    hideCountdownError();
    if (els && els.overlay) {
      els.overlay.hidden = true;
      els.overlay.classList.remove('is-open');
    }
    var target = previousFocus;
    previousFocus = null;
    if (target && typeof target.focus === 'function' && document.documentElement && document.documentElement.contains(target)) {
      try { target.focus(); } catch (err) { /* 忽略 */ }
    }
  }

  /* 语言切换（duobang:lang-changed）：刷新已打开弹窗的静态文案与显示日期；
     保留当前月视图、编辑中的日期与输入内容、自定义倒计时草稿（默认标题输入框同步为新语言默认值）。 */
  function onLanguageChanged() {
    if (!isOpenFlag || !mounted || !els) return;
    localizeChrome();
    syncCountdownTitleInput();
    if (els.cdError && !els.cdError.hidden) showCountdownError(tr(lastCdErrorKey || 'plan.error.invalidDate'), lastCdErrorKey);
    if (els.planError && !els.planError.hidden) showPlanError(tr('plan.error.planTitleRequired'));
    if (lastStatus) setStatus(buildStatus(lastStatus.message, lastStatus.stored));
    if (editingDate) {
      applyEditorTitle(editingDate);
      refreshEditorChrome();
    }
    refreshCalendar();
    renderPlans();
    updateCountdownPreview();
  }

  /* ============================================================
   * 键盘：Escape 关闭；Tab 在弹窗内循环
   * ============================================================ */
  function getFocusables() {
    if (!els || !els.dialog) return [];
    var nodes = els.dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]');
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.hidden) continue;
      var visible = false;
      try {
        if (typeof node.getClientRects === 'function') visible = node.getClientRects().length > 0;
        else visible = node.offsetParent !== null;
      } catch (err) { visible = true; }
      if (visible) out.push(node);
    }
    return out;
  }

  function trapFocus(ev) {
    var list = getFocusables();
    if (!list.length) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      try { els.dialog.focus(); } catch (err) { /* 忽略 */ }
      return;
    }
    var first = list[0];
    var last = list[list.length - 1];
    var active = document.activeElement;
    var inside = !!(active && els.dialog.contains(active));
    if (ev && ev.shiftKey) {
      if (!inside || active === first || active === els.dialog) {
        if (ev.preventDefault) ev.preventDefault();
        try { last.focus(); } catch (err) { /* 忽略 */ }
      }
    } else if (!inside || active === last) {
      if (ev.preventDefault) ev.preventDefault();
      try { first.focus(); } catch (err) { /* 忽略 */ }
    }
  }

  function onDocumentKeydown(ev) {
    if (!isOpenFlag || !ev || !els) return;
    var key = ev.key || '';
    var code = ev.keyCode || ev.which || 0;
    if (key === 'Escape' || key === 'Esc' || code === 27) {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
      close();
      return;
    }
    if (key === 'Tab' || code === 9) {
      trapFocus(ev);
    }
  }

  /* ============================================================
   * 静态监听器（首次挂载时绑定一次）
   * ============================================================ */
  function bindStaticListeners() {
    els.closeBtn.addEventListener('click', function () { close(); });

    els.overlay.addEventListener('click', function (ev) {
      if (ev && ev.target === els.overlay) close();
    });

    els.cdTitle.addEventListener('input', function () { hideCountdownError(); });
    els.cdDate.addEventListener('input', onCountdownDateInput);
    els.cdDate.addEventListener('change', onCountdownDateInput);
    els.cdDays.addEventListener('input', onCountdownDaysInput);
    els.cdDays.addEventListener('change', onCountdownDaysInput);
    els.cdForm.addEventListener('submit', function (ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      saveCountdown();
    });
    els.cdReset.addEventListener('click', function () { resetCountdown(); });
    if (els.cdDelete) {
      els.cdDelete.addEventListener('click', function () { deleteCountdown(); });
    }

    els.prevBtn.addEventListener('click', function () {
      flushPendingRest();
      shiftMonth(-1);
      renderCalendar();
    });
    els.nextBtn.addEventListener('click', function () {
      flushPendingRest();
      shiftMonth(1);
      renderCalendar();
    });
    els.todayBtn.addEventListener('click', function () {
      flushPendingRest();
      var today = todayYMD();
      setViewToDate(today);
      renderCalendar();
      focusCell(today);
    });
    els.jumpBtn.addEventListener('click', function () {
      flushPendingRest();
      jumpToTarget();
    });

    els.planForm.addEventListener('submit', function (ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
      savePlan();
    });
    els.planTitle.addEventListener('input', function () { hidePlanError(); });
    els.cancelPlanBtn.addEventListener('click', function () { cancelEditor(); });
    if (els.sharePlanBtn) {
      els.sharePlanBtn.addEventListener('click', function () { shareCurrentPlan(); });
    }
    els.deletePlanBtn.addEventListener('click', function () { deletePlanFromEditor(); });
  }

  function onStorageEvent(ev) {
    if (ev && ev.key !== null && ev.key !== undefined && ev.key !== STORAGE_KEY) return;
    var changed = refreshFromStorage();
    if (!changed || !isOpenFlag || !els) return;
    fillCountdownForm();
    updateGoalChrome();
    refreshCalendar();
    renderPlans();
    refreshEditorChrome();
  }

  /* ============================================================
   * 公开 API
   * ============================================================ */
  function getState() {
    refreshFromStorage();
    return cloneState();
  }

  function getPlans(project) {
    refreshFromStorage();
    return collectPlans(project);
  }

  function daysLeft() {
    refreshFromStorage();
    if (!state.countdown || !parseYMD(state.countdown.date)) return null;
    return daysBetween(todayYMD(), state.countdown.date);
  }

  function hasGoal() {
    refreshFromStorage();
    return !!(state.countdown && parseYMD(state.countdown.date) && state.countdown.title);
  }

  function isOpen() {
    return isOpenFlag;
  }

  /* ============================================================
   * 初始化
   * ============================================================ */
  refreshFromStorage(true);

  if (typeof document !== 'undefined' && document.head) injectCss();
  else if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', injectCss);
  }

  if (window.addEventListener) {
    window.addEventListener('keydown', onDocumentKeydown, true);
    window.addEventListener('storage', onStorageEvent, false);
    window.addEventListener('duobang:lang-changed', onLanguageChanged, false);
  }

  window.DuoBangHomePlan = {
    storageKey: STORAGE_KEY,
    open: open,
    close: close,
    openDay: openDay,
    getState: getState,
    getPlans: getPlans,
    daysLeft: daysLeft,
    hasGoal: hasGoal,
    isOpen: isOpen
  };
})();
