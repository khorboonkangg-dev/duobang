/*!
 * DuoBang 首页 · 极简训练路径
 * 依赖：js/track.js（DuoBangTrack）、js/home-plan.js（DuoBangHomePlan，可选但通常存在）
 * 结构：顶部栏（+ / 体能|100m / 今日、连胜、金币、倒计时）
 *       → 阶段进度 → 当前任务路径（点击直接进入练习）→ 底部导航
 * 所有用户输入文本均经过转义后再写入 DOM。
 */
(function () {
  'use strict';

  var doc = document;
  var win = window;

  var TRACK_KEY = 'duobang_home_track_v1';
  var PROFILE_KEY = 'duobang_home_profile_v1';
  var SEEDED_KEY = 'duobang_home_seeded_v1';
  var DEFAULT_PROFILE = { name: '许文康', handle: 'khor' };

  var TRACKS = [
    { id: 'fitness', label: '体能', sub: '体能训练' },
    { id: 'sprint', label: '100m', sub: '100m 短跑' }
  ];

  var PROJECT_META = {
    strength: { icon: '🏋️', label: '力量训练' },
    pace: { icon: '⏱️', label: '配速训练' },
    video: { icon: '🎬', label: '视频学习' },
    arcade: { icon: '🎮', label: '实战演练' },
    event_100m: { icon: '🏁', label: '100 米' },
    event_longjump: { icon: '🦘', label: '跳远' }
  };

  /* ============================================================
   * 训练项目目录（官方项目不可删除；自定义项目可添加/删除）
   * ============================================================ */
  var PROJECTS_KEY = 'duobang_home_projects_v1';
  var PROJECT_ICON_DEFAULT = '⭐';
  var PROJECT_CATALOG = [
    { id: 'fitness', icon: '💪', core: true, label: { zh: '体能', en: 'Fitness', ms: 'Kecergasan' }, sub: { zh: '体能训练', en: 'Fitness Training', ms: 'Latihan Kecergasan' } },
    { id: 'sprint', icon: '🏃', core: true, label: { zh: '100m', en: '100m', ms: '100m' }, sub: { zh: '100m 短跑', en: '100m sprint', ms: 'Pecut 100m' } },
    { id: 'p_200m', icon: '🏃', label: { zh: '200m', en: '200m', ms: '200m' }, sub: { zh: '200m 短跑', en: '200m sprint', ms: 'Pecut 200m' } },
    { id: 'p_400m', icon: '🏃', label: { zh: '400m', en: '400m', ms: '400m' }, sub: { zh: '400m 短跑', en: '400m sprint', ms: 'Pecut 400m' } },
    { id: 'p_800m', icon: '🏃', label: { zh: '800m', en: '800m', ms: '800m' }, sub: { zh: '800m 中跑', en: '800m middle distance', ms: 'Larian 800m' } },
    { id: 'p_1500m', icon: '🏃', label: { zh: '1500m', en: '1500m', ms: '1500m' }, sub: { zh: '1500m 中跑', en: '1500m middle distance', ms: 'Larian 1500m' } },
    { id: 'p_3000m', icon: '🏃', label: { zh: '3000m', en: '3000m', ms: '3000m' }, sub: { zh: '3000m 长跑', en: '3000m distance', ms: 'Larian 3000m' } },
    { id: 'p_hurdles', icon: '🚧', label: { zh: '跨栏', en: 'Hurdles', ms: 'Lari berpagar' }, sub: { zh: '跨栏训练', en: 'Hurdle training', ms: 'Latihan lari berpagar' } },
    { id: 'p_relay', icon: '🔗', label: { zh: '接力', en: 'Relay', ms: 'Larian berganti' }, sub: { zh: '接力训练', en: 'Relay training', ms: 'Latihan larian berganti' } },
    { id: 'p_longjump', icon: '🦘', label: { zh: '跳远', en: 'Long jump', ms: 'Lompat jauh' }, sub: { zh: '跳远训练', en: 'Long jump training', ms: 'Latihan lompat jauh' } },
    { id: 'p_triplejump', icon: '🦘', label: { zh: '三级跳远', en: 'Triple jump', ms: 'Lompat tiga' }, sub: { zh: '三级跳远训练', en: 'Triple jump training', ms: 'Latihan lompat tiga' } },
    { id: 'p_highjump', icon: '🦘', label: { zh: '跳高', en: 'High jump', ms: 'Lompat tinggi' }, sub: { zh: '跳高训练', en: 'High jump training', ms: 'Latihan lompat tinggi' } },
    { id: 'p_polevault', icon: '🤸', label: { zh: '撑杆跳高', en: 'Pole vault', ms: 'Lompat galah' }, sub: { zh: '撑杆跳高训练', en: 'Pole vault training', ms: 'Latihan lompat galah' } },
    { id: 'p_shotput', icon: '🔵', label: { zh: '铅球', en: 'Shot put', ms: 'Lontar peluru' }, sub: { zh: '铅球训练', en: 'Shot put training', ms: 'Latihan lontar peluru' } },
    { id: 'p_discus', icon: '🥏', label: { zh: '铁饼', en: 'Discus', ms: 'Cakera' }, sub: { zh: '铁饼训练', en: 'Discus training', ms: 'Latihan cakera' } },
    { id: 'p_javelin', icon: '🏹', label: { zh: '标枪', en: 'Javelin', ms: 'Rejam lembing' }, sub: { zh: '标枪训练', en: 'Javelin training', ms: 'Latihan rejam lembing' } },
    { id: 'p_walk', icon: '🚶', label: { zh: '竞走', en: 'Race walk', ms: 'Lumba jalan' }, sub: { zh: '竞走训练', en: 'Race walk training', ms: 'Latihan lumba jalan' } },
    { id: 'p_combined', icon: '🏆', label: { zh: '全能/十项', en: 'Combined / Decathlon', ms: 'Gabungan / Dekatlon' }, sub: { zh: '全能/十项训练', en: 'Combined events training', ms: 'Latihan acara gabungan' } },
    { id: 'p_core', icon: '💪', label: { zh: '核心力量', en: 'Core strength', ms: 'Kekuatan teras' }, sub: { zh: '核心力量训练', en: 'Core strength training', ms: 'Latihan kekuatan teras' } },
    { id: 'p_start', icon: '⚡', label: { zh: '起跑反应', en: 'Start reaction', ms: 'Reaksi permulaan' }, sub: { zh: '起跑反应训练', en: 'Start reaction training', ms: 'Latihan reaksi permulaan' } }
  ];
  var PROJECT_BY_ID = {};
  (function () {
    for (var pi = 0; pi < PROJECT_CATALOG.length; pi++) PROJECT_BY_ID[PROJECT_CATALOG[pi].id] = PROJECT_CATALOG[pi];
  })();

  /* ============================================================
   * 三语字典（zh / en / ms；缺失自动回退中文，见 js/home-i18n.js）
   * ============================================================ */
  var DICT = {
    zh: {
      'track.fitness.sub': '体能训练',
      'track.sprint.sub': '100m 短跑',
      'track.subFallback': '训练',
      'project.fallback': '训练',
      'top.addAria': '创建训练计划或设置比赛倒计时',
      'top.addTitle': '创建计划 / 设置比赛倒计时',
      'top.tracksAria': '训练项目',
      'top.todayLabel': '今日',
      'top.todayAria': '今日完成 {done}',
      'top.streakTitle': '连续打卡天数',
      'top.streakAria': '连续打卡 {n} 天',
      'top.coinsTitle': '金币',
      'top.coinsAria': '金币 {n}',
      'top.countdownSetTitle': '设置比赛倒计时',
      'top.countdownSetAria': '比赛倒计时，点击设置',
      'top.countdownEmpty': '添加倒计时',
      'top.countdownDefault': '比赛倒计时',
      'top.countdownBtnTitle': '{title} · {date} · {days}（点击设置）',
      'top.countdownBtnAria': '{title}，{days}，点击设置',
      'nav.aria': '底部导航',
      'nav.home': '主页',
      'nav.entry': '成绩本',
      'nav.gear': '装备库',
      'shell.homeAria': '今日训练首页',
      'shell.bodyAria': '今日训练内容',
      'toast.trackNotReady': '训练模块还没准备好，请刷新重试',
      'toast.planNotReady': '计划模块还没准备好，请刷新重试',
      'toast.openPlanFailed': '打开计划面板失败，请重试',
      'toast.dateUnavailable': '这个日期暂时打不开，请重试',
      'toast.openPlanFailedShort': '打开计划失败，请重试',
      'toast.openFailed': '打开失败，请重试',
      'toast.gearLoading': '装备库正在加载，请稍候',
      'toast.entryLoading': '成绩本正在加载，请稍候',
      'toast.seedAddedOne': '已添加 {n} 个示例关卡',
      'toast.seedAdded': '已添加 {n} 个示例关卡',
      'toast.seedNone': '暂时没有可添加的示例关卡',
      'hero.aria': '今日训练',
      'hero.title': '今天练什么？',
      'hero.sub': '{track} · 点一下当前关卡，直接开始今天的训练。',
      'stage.aria': '阶段进度',
      'stage.label': '第 {stage} 阶段 · 第 {part} 部分',
      'stage.trackAria': '{track}阶段进度',
      'empty.errorTitle': '训练数据还没准备好',
      'empty.errorSub': '刷新一下页面，或者先用 + 添加一份自己的续练计划。',
      'empty.reload': '重新加载',
      'empty.customPlan': '自定义续练计划',
      'empty.emptyTitle': '今天这一项还没有关卡',
      'empty.emptySub': '生成示例关卡立即体验，或用右上角 + 自定义续练计划。',
      'empty.seed': '生成示例关卡',
      'quest.fallbackTitle': '训练关卡',
      'quest.currentTag': '当前关卡',
      'quest.start': '开始练习',
      'quest.currentAria': '当前关卡：{title}，点击开始练习',
      'quest.doneTag': '已完成',
      'quest.view': '查看',
      'quest.doneAria': '已完成：{title}，点击查看记录',
      'quest.lockedTag': '未解锁',
      'quest.lockedGo': '待解锁',
      'quest.lockedMeta': '{meta} · 完成上一关后解锁',
      'quest.lockedAria': '未解锁：{title}',
      'quest.mascot': '就等你啦！',
      'finish.pillAll': '干得漂亮！',
      'finish.titleAll': '今日训练全部通关',
      'finish.subAll': '明天继续，保持节奏。',
      'finish.pillTrack': '本项已通关！',
      'finish.titleTrack': '{track} 今日训练已通关',
      'finish.subTrack': '另一组还在等你，去另一边看看。',
      'plan.fallbackTitle': '训练计划',
      'plan.aria': '续练计划：{title}，{date}，有待开发，点击编辑',
      'plan.tag': '有待开发',
      'plan.edit': '编辑',
      'plan.add': '添加续练计划',
      'tools.title': '训练工具',
      'tools.reaction': '反应测试',
      'tools.beep': 'Beep Test',
      'tools.social': '计划社区',
      'tools.addTask': '自定义关卡',
      'days.today': '今天',
      'days.futureOne': '{n} 天',
      'days.future': '{n} 天',
      'days.pastOne': '已过 {n} 天',
      'days.past': '已过 {n} 天',
      'date.today': '今天 · {base}',
      'date.tomorrow': '明天 · {base}',
      'weekday.0': '周日',
      'weekday.1': '周一',
      'weekday.2': '周二',
      'weekday.3': '周三',
      'weekday.4': '周四',
      'weekday.5': '周五',
      'weekday.6': '周六',
      'month.1': '1',
      'month.2': '2',
      'month.3': '3',
      'month.4': '4',
      'month.5': '5',
      'month.6': '6',
      'month.7': '7',
      'month.8': '8',
      'month.9': '9',
      'month.10': '10',
      'month.11': '11',
      'month.12': '12',
      'top.goalAdd': '目标',
      'top.goalBtnTitle': '目标：{title} · {date} · {days}（点击修改）',
      'top.goalAria': '{title}，{days}，点击修改目标',
      'top.goalEmptyAria': '添加比赛目标或倒计时',
      'top.projectAdd': '添加项目',
      'top.projectAddAria': '添加田径项目',
      'project.manageTitle': '管理训练项目',
      'project.manageSub': '点击项目右侧 + 添加更多田径项目；自定义项目可删除。',
      'project.addTitle': '添加田径项目',
      'project.addedTitle': '已添加项目',
      'project.customTitle': '新建自定义项目',
      'project.namePlaceholder': '项目名称（如：专项力量）',
      'project.create': '新建项目',
      'project.remove': '移除',
      'project.delete': '删除',
      'project.coreTag': '官方',
      'project.customTag': '自定义',
      'project.emptyName': '请填写项目名称',
      'project.added': '已添加项目：{name}',
      'project.removed': '已移除项目：{name}',
      'project.deleted': '已删除自定义项目：{name}',
      'project.noneAdded': '还没有额外添加的项目，从下面选一个开始吧。',
      'modal.close': '关闭',
      'modal.cancel': '取消',
      'modal.save': '保存',
      'coinsModal.title': '金币记录',
      'coinsModal.sub': '完成关卡、全部通关、发布或跟练计划都能获得金币。',
      'coinsModal.balance': '当前余额',
      'coinsModal.empty': '还没有金币记录，先去完成一关吧。',
      'coinsModal.kindQuest': '关卡通关',
      'coinsModal.kindBonus': '全部通关奖励',
      'coinsModal.kindPublish': '发布计划',
      'coinsModal.kindFollow': '跟练奖励',
      'coinsModal.kindOther': '金币奖励',
      'coinsModal.earned': '+{n}',
      'empty.noLevelsTitle': '这个项目还没有官方关卡',
      'empty.noLevelsSub': '官方课程正在准备中。可以先用自己的续练计划，或等后续版本在这里自建关卡。'
    },
    en: {
      'track.fitness.sub': 'Fitness Training',
      'track.sprint.sub': '100m Sprint',
      'track.subFallback': 'Training',
      'project.fallback': 'Training',
      'top.addAria': 'Create a training plan or set the race countdown',
      'top.addTitle': 'Create plan / set race countdown',
      'top.tracksAria': 'Training tracks',
      'top.todayLabel': 'Today',
      'top.todayAria': 'Completed today: {done}',
      'top.streakTitle': 'Consecutive check-in days',
      'top.streakAria': 'Check-in streak: {n} days',
      'top.coinsTitle': 'Coins',
      'top.coinsAria': 'Coins: {n}',
      'top.countdownSetTitle': 'Set race countdown',
      'top.countdownSetAria': 'Race countdown, click to set',
      'top.countdownEmpty': 'Add countdown',
      'top.countdownDefault': 'Race countdown',
      'top.countdownBtnTitle': '{title} · {date} · {days} (click to set)',
      'top.countdownBtnAria': '{title}, {days}, click to set',
      'nav.aria': 'Bottom navigation',
      'nav.home': 'Home',
      'nav.entry': 'Scores',
      'nav.gear': 'Gear',
      'shell.homeAria': 'Training home for today',
      'shell.bodyAria': 'Training content for today',
      'toast.trackNotReady': 'The training module is not ready yet. Please refresh and try again.',
      'toast.planNotReady': 'The plan module is not ready yet. Please refresh and try again.',
      'toast.openPlanFailed': 'Failed to open the plan panel. Please try again.',
      'toast.dateUnavailable': 'This date is not available right now. Please try again.',
      'toast.openPlanFailedShort': 'Failed to open the plan. Please try again.',
      'toast.openFailed': 'Failed to open. Please try again.',
      'toast.gearLoading': 'Gear is loading, please wait.',
      'toast.entryLoading': 'Scores are loading, please wait.',
      'toast.seedAddedOne': 'Added {n} sample level',
      'toast.seedAdded': 'Added {n} sample levels',
      'toast.seedNone': 'No sample levels are available to add right now.',
      'hero.aria': 'Training for today',
      'hero.title': 'What are we training today?',
      'hero.sub': '{track} · Tap the current level to start training today.',
      'stage.aria': 'Stage progress',
      'stage.label': 'Stage {stage} · Part {part}',
      'stage.trackAria': '{track} stage progress',
      'empty.errorTitle': 'Training data is not ready yet',
      'empty.errorSub': 'Refresh the page, or use + to add your own training plan first.',
      'empty.reload': 'Reload',
      'empty.customPlan': 'Custom training plan',
      'empty.emptyTitle': 'No levels in this track for today yet',
      'empty.emptySub': 'Generate sample levels to try now, or use + at the top right to add a custom training plan.',
      'empty.seed': 'Generate sample levels',
      'quest.fallbackTitle': 'Training level',
      'quest.currentTag': 'Current level',
      'quest.start': 'Start practice',
      'quest.currentAria': 'Current level: {title}, click to start practice',
      'quest.doneTag': 'Completed',
      'quest.view': 'View',
      'quest.doneAria': 'Completed: {title}, click to view record',
      'quest.lockedTag': 'Locked',
      'quest.lockedGo': 'Locked',
      'quest.lockedMeta': '{meta} · Unlocks after the previous level',
      'quest.lockedAria': 'Locked: {title}',
      'quest.mascot': 'Waiting for you!',
      'finish.pillAll': 'Great job!',
      'finish.titleAll': 'All training for today is done',
      'finish.subAll': 'Come back tomorrow and keep the rhythm.',
      'finish.pillTrack': 'This track cleared!',
      'finish.titleTrack': '{track} training for today is done',
      'finish.subTrack': 'The other track is still waiting. Go take a look.',
      'plan.fallbackTitle': 'Training plan',
      'plan.aria': 'Training plan: {title}, {date}, to be developed, click to edit',
      'plan.tag': 'To be developed',
      'plan.edit': 'Edit',
      'plan.add': 'Add training plan',
      'tools.title': 'Training tools',
      'tools.reaction': 'Reaction test',
      'tools.beep': 'Beep Test',
      'tools.social': 'Plan community',
      'tools.addTask': 'Custom level',
      'days.today': 'Today',
      'days.futureOne': '{n} day',
      'days.future': '{n} days',
      'days.pastOne': '{n} day ago',
      'days.past': '{n} days ago',
      'date.today': 'Today · {base}',
      'date.tomorrow': 'Tomorrow · {base}',
      'weekday.0': 'Sun',
      'weekday.1': 'Mon',
      'weekday.2': 'Tue',
      'weekday.3': 'Wed',
      'weekday.4': 'Thu',
      'weekday.5': 'Fri',
      'weekday.6': 'Sat',
      'month.1': 'Jan',
      'month.2': 'Feb',
      'month.3': 'Mar',
      'month.4': 'Apr',
      'month.5': 'May',
      'month.6': 'Jun',
      'month.7': 'Jul',
      'month.8': 'Aug',
      'month.9': 'Sep',
      'month.10': 'Oct',
      'month.11': 'Nov',
      'month.12': 'Dec',
      'top.goalAdd': 'Goal',
      'top.goalBtnTitle': 'Goal: {title} · {date} · {days} (click to edit)',
      'top.goalAria': '{title}, {days}, click to edit goal',
      'top.goalEmptyAria': 'Add a race goal or countdown',
      'top.projectAdd': 'Add project',
      'top.projectAddAria': 'Add a track and field event',
      'project.manageTitle': 'Manage training projects',
      'project.manageSub': 'Use + beside the project row to add more events; custom projects can be deleted.',
      'project.addTitle': 'Add a track and field event',
      'project.addedTitle': 'Added projects',
      'project.customTitle': 'Create a custom project',
      'project.namePlaceholder': 'Project name (e.g. Sprint drills)',
      'project.create': 'Create project',
      'project.remove': 'Remove',
      'project.delete': 'Delete',
      'project.coreTag': 'Official',
      'project.customTag': 'Custom',
      'project.emptyName': 'Please enter a project name',
      'project.added': 'Project added: {name}',
      'project.removed': 'Project removed: {name}',
      'project.deleted': 'Custom project deleted: {name}',
      'project.noneAdded': 'No extra projects yet. Pick one below to start.',
      'modal.close': 'Close',
      'modal.cancel': 'Cancel',
      'modal.save': 'Save',
      'coinsModal.title': 'Coin history',
      'coinsModal.sub': 'Earn coins by clearing levels, all-clear bonuses, publishing plans and following plans.',
      'coinsModal.balance': 'Current balance',
      'coinsModal.empty': 'No coins yet — clear a level to start earning.',
      'coinsModal.kindQuest': 'Level cleared',
      'coinsModal.kindBonus': 'All-clear bonus',
      'coinsModal.kindPublish': 'Plan published',
      'coinsModal.kindFollow': 'Follow reward',
      'coinsModal.kindOther': 'Coin reward',
      'coinsModal.earned': '+{n}',
      'empty.noLevelsTitle': 'No official levels for this event yet',
      'empty.noLevelsSub': 'Official lessons are on the way. Use your own training plan for now, or create levels here in a later version.'
    },
    ms: {
      'track.fitness.sub': 'Latihan Kecergasan',
      'track.sprint.sub': 'Pecut 100m',
      'track.subFallback': 'Latihan',
      'project.fallback': 'Latihan',
      'top.addAria': 'Cipta pelan latihan atau tetapkan kira detik perlumbaan',
      'top.addTitle': 'Cipta pelan / tetapkan kira detik perlumbaan',
      'top.tracksAria': 'Acara latihan',
      'top.todayLabel': 'Hari ini',
      'top.todayAria': 'Selesai hari ini: {done}',
      'top.streakTitle': 'Hari daftar hadir berturut-turut',
      'top.streakAria': 'Rentetan daftar hadir: {n} hari',
      'top.coinsTitle': 'Syiling',
      'top.coinsAria': 'Syiling: {n}',
      'top.countdownSetTitle': 'Tetapkan kira detik perlumbaan',
      'top.countdownSetAria': 'Kira detik perlumbaan, klik untuk tetapkan',
      'top.countdownEmpty': 'Tambah kira detik',
      'top.countdownDefault': 'Kira detik perlumbaan',
      'top.countdownBtnTitle': '{title} · {date} · {days} (klik untuk tetapkan)',
      'top.countdownBtnAria': '{title}, {days}, klik untuk tetapkan',
      'nav.aria': 'Navigasi bawah',
      'nav.home': 'Utama',
      'nav.entry': 'Skor',
      'nav.gear': 'Peralatan',
      'shell.homeAria': 'Laman utama latihan hari ini',
      'shell.bodyAria': 'Kandungan latihan hari ini',
      'toast.trackNotReady': 'Modul latihan belum sedia. Sila muat semula dan cuba lagi.',
      'toast.planNotReady': 'Modul pelan belum sedia. Sila muat semula dan cuba lagi.',
      'toast.openPlanFailed': 'Gagal membuka panel pelan. Sila cuba lagi.',
      'toast.dateUnavailable': 'Tarikh ini tidak dapat dibuka buat masa ini. Sila cuba lagi.',
      'toast.openPlanFailedShort': 'Gagal membuka pelan. Sila cuba lagi.',
      'toast.openFailed': 'Gagal dibuka. Sila cuba lagi.',
      'toast.gearLoading': 'Peralatan sedang dimuatkan, sila tunggu.',
      'toast.entryLoading': 'Skor sedang dimuatkan, sila tunggu.',
      'toast.seedAddedOne': '{n} tahap contoh ditambah',
      'toast.seedAdded': '{n} tahap contoh ditambah',
      'toast.seedNone': 'Tiada tahap contoh untuk ditambah buat masa ini.',
      'hero.aria': 'Latihan hari ini',
      'hero.title': 'Apa yang hendak dilatih hari ini?',
      'hero.sub': '{track} · Sentuh tahap semasa untuk mula latihan hari ini.',
      'stage.aria': 'Kemajuan tahap',
      'stage.label': 'Tahap {stage} · Bahagian {part}',
      'stage.trackAria': 'Kemajuan tahap {track}',
      'empty.errorTitle': 'Data latihan belum sedia',
      'empty.errorSub': 'Muat semula halaman, atau guna + untuk menambah pelan latihan anda sendiri dahulu.',
      'empty.reload': 'Muat semula',
      'empty.customPlan': 'Pelan latihan tersuai',
      'empty.emptyTitle': 'Belum ada tahap untuk acara ini hari ini',
      'empty.emptySub': 'Jana tahap contoh untuk mencuba sekarang, atau guna + di kanan atas untuk menambah pelan latihan tersuai.',
      'empty.seed': 'Jana tahap contoh',
      'quest.fallbackTitle': 'Tahap latihan',
      'quest.currentTag': 'Tahap semasa',
      'quest.start': 'Mula latihan',
      'quest.currentAria': 'Tahap semasa: {title}, klik untuk mula latihan',
      'quest.doneTag': 'Selesai',
      'quest.view': 'Lihat',
      'quest.doneAria': 'Selesai: {title}, klik untuk lihat rekod',
      'quest.lockedTag': 'Terkunci',
      'quest.lockedGo': 'Terkunci',
      'quest.lockedMeta': '{meta} · Dibuka selepas tahap sebelumnya',
      'quest.lockedAria': 'Terkunci: {title}',
      'quest.mascot': 'Menunggu anda!',
      'finish.pillAll': 'Bagus sekali!',
      'finish.titleAll': 'Semua latihan hari ini selesai',
      'finish.subAll': 'Sambung esok, kekalkan rentak.',
      'finish.pillTrack': 'Acara ini selesai!',
      'finish.titleTrack': 'Latihan {track} hari ini selesai',
      'finish.subTrack': 'Acara lain masih menunggu. Pergi lihat di sebelah sana.',
      'plan.fallbackTitle': 'Pelan latihan',
      'plan.aria': 'Pelan latihan: {title}, {date}, akan dibangunkan, klik untuk sunting',
      'plan.tag': 'Akan dibangunkan',
      'plan.edit': 'Sunting',
      'plan.add': 'Tambah pelan latihan',
      'tools.title': 'Alat latihan',
      'tools.reaction': 'Ujian reaksi',
      'tools.beep': 'Beep Test',
      'tools.social': 'Komuniti pelan',
      'tools.addTask': 'Aras tersuai',
      'days.today': 'Hari ini',
      'days.futureOne': '{n} hari',
      'days.future': '{n} hari',
      'days.pastOne': '{n} hari lalu',
      'days.past': '{n} hari lalu',
      'date.today': 'Hari ini · {base}',
      'date.tomorrow': 'Esok · {base}',
      'weekday.0': 'Ahad',
      'weekday.1': 'Isnin',
      'weekday.2': 'Selasa',
      'weekday.3': 'Rabu',
      'weekday.4': 'Khamis',
      'weekday.5': 'Jumaat',
      'weekday.6': 'Sabtu',
      'month.1': 'Jan',
      'month.2': 'Feb',
      'month.3': 'Mac',
      'month.4': 'Apr',
      'month.5': 'Mei',
      'month.6': 'Jun',
      'month.7': 'Jul',
      'month.8': 'Ogo',
      'month.9': 'Sep',
      'month.10': 'Okt',
      'month.11': 'Nov',
      'month.12': 'Dis',
      'top.goalAdd': 'Sasaran',
      'top.goalBtnTitle': 'Sasaran: {title} · {date} · {days} (klik untuk sunting)',
      'top.goalAria': '{title}, {days}, klik untuk sunting sasaran',
      'top.goalEmptyAria': 'Tambah sasaran perlumbaan atau kira detik',
      'top.projectAdd': 'Tambah acara',
      'top.projectAddAria': 'Tambah acara olahraga',
      'project.manageTitle': 'Urus acara latihan',
      'project.manageSub': 'Guna + di sebelah baris acara untuk menambah acara lain; acara tersuai boleh dipadam.',
      'project.addTitle': 'Tambah acara olahraga',
      'project.addedTitle': 'Acara ditambah',
      'project.customTitle': 'Cipta acara tersuai',
      'project.namePlaceholder': 'Nama acara (cth: Latihan pecut)',
      'project.create': 'Cipta acara',
      'project.remove': 'Buang',
      'project.delete': 'Padam',
      'project.coreTag': 'Rasmi',
      'project.customTag': 'Tersuai',
      'project.emptyName': 'Sila isi nama acara',
      'project.added': 'Acara ditambah: {name}',
      'project.removed': 'Acara dibuang: {name}',
      'project.deleted': 'Acara tersuai dipadam: {name}',
      'project.noneAdded': 'Belum ada acara tambahan. Pilih satu di bawah untuk mula.',
      'modal.close': 'Tutup',
      'modal.cancel': 'Batal',
      'modal.save': 'Simpan',
      'coinsModal.title': 'Rekod syiling',
      'coinsModal.sub': 'Dapatkan syiling dengan menamatkan tahap, bonus semua selesai, menerbitkan pelan dan mengikut pelan.',
      'coinsModal.balance': 'Baki semasa',
      'coinsModal.empty': 'Belum ada rekod syiling — tamatkan satu tahap untuk mula.',
      'coinsModal.kindQuest': 'Tahap selesai',
      'coinsModal.kindBonus': 'Bonus semua selesai',
      'coinsModal.kindPublish': 'Pelan diterbitkan',
      'coinsModal.kindFollow': 'Ganjaran ikut pelan',
      'coinsModal.kindOther': 'Ganjaran syiling',
      'coinsModal.earned': '+{n}',
      'empty.noLevelsTitle': 'Belum ada tahap rasmi untuk acara ini',
      'empty.noLevelsSub': 'Kursus rasmi sedang disediakan. Gunakan pelan latihan anda sendiri dahulu, atau cipta tahap di sini pada versi akan datang.'
    }
  };

  var ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6L9 17l-5-5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 8h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/><path d="M9 14h6"/></svg>'
  };

  /* 吉祥物 Sang Kancil（小K）：圆滚滚的鼠鹿，白胸口 + 橙色围巾 + 木瓜叶冠 */
  var KANCIL = '<svg class="hm-kancil" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
    '<ellipse cx="19" cy="20" rx="6.5" ry="9.5" transform="rotate(-25 19 20)" fill="#C9803E"/>' +
    '<ellipse cx="45" cy="20" rx="6.5" ry="9.5" transform="rotate(25 45 20)" fill="#C9803E"/>' +
    '<ellipse cx="19.4" cy="20.8" rx="3.2" ry="5.2" transform="rotate(-25 19.4 20.8)" fill="#FFD9B0"/>' +
    '<ellipse cx="44.6" cy="20.8" rx="3.2" ry="5.2" transform="rotate(25 44.6 20.8)" fill="#FFD9B0"/>' +
    '<path d="M47 43c4 1 7-1 7-4 2 4 1 8-4 9-2 .5-4 0-5-1z" fill="#C9803E"/>' +
    '<ellipse cx="32" cy="46" rx="15" ry="11" fill="#C9803E"/>' +
    '<ellipse cx="32" cy="47.5" rx="8.5" ry="7.5" fill="#FFF3E2"/>' +
    '<rect x="22.5" y="53" width="5" height="7" rx="2.5" fill="#A9652C"/>' +
    '<rect x="36.5" y="53" width="5" height="7" rx="2.5" fill="#A9652C"/>' +
    '<circle cx="32" cy="28" r="14.5" fill="#D8924A"/>' +
    '<path d="M32 13c2-5 6-7 11-6-2 4-5 6-9 7z" fill="#6BC98B"/>' +
    '<path d="M30 14c-1-3-1-5 0-7 3 2 4 4 4 7z" fill="#3FA66B"/>' +
    '<ellipse cx="32" cy="34" rx="7.5" ry="5" fill="#FFF9F0"/>' +
    '<circle cx="25.5" cy="27.5" r="2.5" fill="#2B1A0E"/>' +
    '<circle cx="38.5" cy="27.5" r="2.5" fill="#2B1A0E"/>' +
    '<circle cx="26.3" cy="26.7" r=".9" fill="#FFFFFF"/>' +
    '<circle cx="39.3" cy="26.7" r=".9" fill="#FFFFFF"/>' +
    '<ellipse cx="32" cy="33" rx="2.2" ry="1.6" fill="#2B1A0E"/>' +
    '<path d="M24 30.5c1.5 1.4 3.2 1.9 5 1.6M40 30.5c-1.5 1.4-3.2 1.9-5 1.6" stroke="#8A5526" stroke-width="1.2" stroke-linecap="round" fill="none"/>' +
    '<path d="M17 38c5 2.6 10 3.8 15 3.8s10-1.2 15-3.8l1.2 4.2C43 45 37.5 46.2 32 46.2S21 45 16 42.2z" fill="#FF6A00"/>' +
    '</svg>';

  var home = null;
  var track = 'fitness';
  var toastTimer = null;
  var linkTimer = 0;
  var refreshTimer = 0;
  var pendingEnsure = false;
  var seedChecked = false;
  var resizeBound = false;

  /* ============================================================
   * 小工具
   * ============================================================ */
  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /* ---------- i18n：优先走 window.DuoBangI18n，缺失时回退本地中文 ---------- */
  function i18nApi() {
    return win.DuoBangI18n || null;
  }

  function injectVars(text, vars) {
    if (!vars || typeof text !== 'string') return text;
    return text.replace(/\{(\w+)\}/g, function (match, name) {
      return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match;
    });
  }

  function currentLang() {
    var api = i18nApi();
    if (api && typeof api.lang === 'function') {
      try {
        var code = api.lang();
        if (code === 'en' || code === 'ms' || code === 'zh') return code;
      } catch (error) { /* ignore */ }
    }
    return 'zh';
  }

  function t(key, vars) {
    var api = i18nApi();
    if (api && typeof api.tr === 'function') {
      try {
        var value = api.tr(DICT, key, vars);
        if (value !== undefined && value !== null) return value;
      } catch (error) { /* ignore */ }
    }
    var zh = Object.prototype.hasOwnProperty.call(DICT.zh, key) ? DICT.zh[key] : key;
    return injectVars(zh, vars);
  }

  function questTitleText(title) {
    var raw = String(title || '');
    var api = i18nApi();
    if (api && typeof api.questTitle === 'function') {
      try {
        var value = api.questTitle(raw);
        if (value !== '') return value;
      } catch (error) { /* ignore */ }
    }
    return raw || t('quest.fallbackTitle');
  }

  function projectLabelText(id, fallback) {
    var api = i18nApi();
    if (api && typeof api.projectLabel === 'function') {
      try {
        var value = api.projectLabel(id);
        if (value) return value;
      } catch (error) { /* ignore */ }
    }
    return fallback;
  }

  function countdownTitleText(title) {
    var raw = String(title || '').trim();
    if (!raw) return '';
    var api = i18nApi();
    if (api && typeof api.countdownTitle === 'function') {
      try {
        var value = api.countdownTitle(raw);
        if (value) return value;
      } catch (error) { /* ignore */ }
    }
    return raw;
  }

  function readJSON(key, fallback) {
    try {
      var raw = win.localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function readProfile() {
    var raw = readJSON(PROFILE_KEY, null);
    var name = raw && typeof raw.name === 'string' ? raw.name.trim() : '';
    var handle = raw && typeof raw.handle === 'string' ? raw.handle.trim() : '';
    if (!name && !handle) return { name: DEFAULT_PROFILE.name, handle: DEFAULT_PROFILE.handle };
    return { name: name || DEFAULT_PROFILE.name, handle: handle || DEFAULT_PROFILE.handle };
  }

  /* ---------- 项目目录 / 自定义项目（M2） ---------- */
  function projectLangField(def, field) {
    if (!def) return '';
    var value = def[field];
    if (typeof value === 'string') return value;
    if (!value || typeof value !== 'object') return '';
    var lang = currentLang();
    return value[lang] || value.zh || '';
  }

  function readProjectsStore() {
    var raw = readJSON(PROJECTS_KEY, null);
    var store = { version: 1, added: [], custom: [] };
    var seen = {};
    if (raw && typeof raw === 'object') {
      if (raw.added && typeof raw.added.length === 'number') {
        for (var i = 0; i < raw.added.length; i++) {
          var id = String(raw.added[i] || '');
          var def = PROJECT_BY_ID[id];
          if (def && !def.core && !seen[id]) {
            seen[id] = true;
            store.added.push(id);
          }
        }
      }
      if (raw.custom && typeof raw.custom.length === 'number') {
        for (var j = 0; j < raw.custom.length; j++) {
          var item = raw.custom[j];
          if (!item || typeof item !== 'object') continue;
          var cid = String(item.id || '');
          var label = String(item.label || '').trim().slice(0, 20);
          if (!/^custom_[a-z0-9_]{2,28}$/i.test(cid) || !label || seen[cid]) continue;
          seen[cid] = true;
          store.custom.push({ id: cid, label: label, icon: String(item.icon || PROJECT_ICON_DEFAULT).slice(0, 8) || PROJECT_ICON_DEFAULT });
        }
      }
    }
    return store;
  }

  function writeProjectsStore(store) {
    try {
      win.localStorage.setItem(PROJECTS_KEY, JSON.stringify({
        version: 1,
        added: store.added || [],
        custom: store.custom || []
      }));
      return true;
    } catch (error) {
      return false;
    }
  }

  function projectDef(id) {
    var key = String(id || '');
    if (PROJECT_BY_ID[key]) return PROJECT_BY_ID[key];
    var store = readProjectsStore();
    for (var i = 0; i < store.custom.length; i++) {
      if (store.custom[i].id === key) {
        return {
          id: key,
          icon: store.custom[i].icon || PROJECT_ICON_DEFAULT,
          custom: true,
          label: store.custom[i].label,
          sub: t('track.subFallback')
        };
      }
    }
    return null;
  }

  function visibleProjectIds() {
    var store = readProjectsStore();
    var ids = [];
    var seen = {};
    var i;
    for (i = 0; i < PROJECT_CATALOG.length; i++) {
      if (PROJECT_CATALOG[i].core && !seen[PROJECT_CATALOG[i].id]) {
        seen[PROJECT_CATALOG[i].id] = true;
        ids.push(PROJECT_CATALOG[i].id);
      }
    }
    for (i = 0; i < store.added.length; i++) {
      if (!seen[store.added[i]]) {
        seen[store.added[i]] = true;
        ids.push(store.added[i]);
      }
    }
    for (i = 0; i < store.custom.length; i++) {
      if (!seen[store.custom[i].id]) {
        seen[store.custom[i].id] = true;
        ids.push(store.custom[i].id);
      }
    }
    return ids;
  }

  function visibleProjectDefs() {
    var ids = visibleProjectIds();
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      var def = projectDef(ids[i]);
      if (def) out.push(def);
    }
    return out;
  }

  /* 供社交/跟练逻辑调用：确保项目出现在顶部项目行（官方项目加入行，自定义项目补登记） */
  function ensureProject(id) {
    var key = String(id || '');
    if (!key) return false;
    if (PROJECT_BY_ID[key]) {
      if (PROJECT_BY_ID[key].core) return true;
      var store = readProjectsStore();
      if (store.added.indexOf(key) < 0) {
        store.added.push(key);
        if (!writeProjectsStore(store)) return false;
      }
      return true;
    }
    if (!/^[a-z0-9_]{2,32}$/i.test(key)) return false;
    var current = readProjectsStore();
    for (var i = 0; i < current.custom.length; i++) {
      if (current.custom[i].id === key) return true;
    }
    current.custom.push({ id: key, label: key, icon: PROJECT_ICON_DEFAULT });
    return writeProjectsStore(current);
  }

  function addOfficialProject(id) {
    var def = PROJECT_BY_ID[String(id || '')];
    if (!def || def.core) return false;
    var store = readProjectsStore();
    if (store.added.indexOf(def.id) < 0) {
      store.added.push(def.id);
      return writeProjectsStore(store);
    }
    return true;
  }

  function createCustomProject(label) {
    var name = String(label || '').trim().slice(0, 20);
    if (!name) return null;
    var letter = '';
    for (var ci = 0; ci < name.length; ci++) {
      var code = name.charCodeAt(ci);
      if ((code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)) letter += name.charAt(ci);
    }
    var base = 'custom_' + (letter ? letter.toLowerCase().slice(0, 10) + '_' : '') + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    if (base.length > 30) base = base.slice(0, 30);
    var store = readProjectsStore();
    var item = { id: base, label: name, icon: PROJECT_ICON_DEFAULT };
    store.custom.push(item);
    if (!writeProjectsStore(store)) return null;
    return projectDef(base);
  }

  /* 移除顶部项目：官方项目仅从项目行移除；自定义项目同时清理其任务。返回 true/false */
  function removeHomeProject(id) {
    var key = String(id || '');
    var def = PROJECT_BY_ID[key];
    var store = readProjectsStore();
    var i;
    if (def) {
      if (def.core) return false;
      for (i = 0; i < store.added.length; i++) {
        if (store.added[i] === key) {
          store.added.splice(i, 1);
          return writeProjectsStore(store);
        }
      }
      return false;
    }
    var customIndex = -1;
    for (i = 0; i < store.custom.length; i++) {
      if (store.custom[i].id === key) { customIndex = i; break; }
    }
    if (customIndex < 0) return false;
    var api = trackApi();
    var state = readHomeState();
    var list = state && state.byTrack && state.byTrack[key] ? state.byTrack[key] : [];
    if (api && typeof api.removeQuest === 'function') {
      for (i = 0; i < list.length; i++) {
        try { api.removeQuest(list[i].id); } catch (error) { /* ignore */ }
      }
    }
    store.custom.splice(customIndex, 1);
    return writeProjectsStore(store);
  }

  function readTrack() {
    try {
      var stored = win.localStorage.getItem(TRACK_KEY);
      if (stored && projectDef(stored)) return stored;
    } catch (error) { /* ignore */ }
    return 'fitness';
  }

  function saveTrack() {
    try {
      win.localStorage.setItem(TRACK_KEY, track);
    } catch (error) { /* ignore */ }
  }

  function trackLabel(id) {
    if (id === 'fitness' || id === 'sprint') {
      var api = i18nApi();
      if (api && typeof api.trackLabel === 'function') {
        try {
          var value = api.trackLabel(id);
          if (value) return value;
        } catch (error) { /* ignore */ }
      }
    }
    var def = projectDef(id);
    if (def) return projectLangField(def, 'label') || t('project.fallback');
    return t('project.fallback');
  }

  function trackSub(id) {
    if (id === 'fitness') return t('track.fitness.sub');
    if (id === 'sprint') return t('track.sprint.sub');
    var def = projectDef(id);
    if (def) return projectLangField(def, 'sub') || t('track.subFallback');
    return t('track.subFallback');
  }

  function todayYMD() {
    var now = new Date();
    return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
  }

  function ymdParts(ymd) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
    if (!match) return null;
    var y = parseInt(match[1], 10);
    var m = parseInt(match[2], 10);
    var d = parseInt(match[3], 10);
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return { y: y, m: m, d: d, dt: dt };
  }

  function daysBetween(fromYMD, toYMD) {
    var a = ymdParts(fromYMD);
    var b = ymdParts(toYMD);
    if (!a || !b) return null;
    var t1 = Date.UTC(a.y, a.m - 1, a.d);
    var t2 = Date.UTC(b.y, b.m - 1, b.d);
    return Math.round((t2 - t1) / 86400000);
  }

  function formatDateParts(y, m, d, weekday, withYear) {
    var code = currentLang();
    var month = t('month.' + m);
    var wd = t('weekday.' + weekday);
    if (code === 'en') {
      return wd + ', ' + month + ' ' + d + (withYear ? ', ' + y : '');
    }
    if (code === 'ms') {
      return d + ' ' + month + (withYear ? ' ' + y : '') + ', ' + wd;
    }
    return (withYear ? y + '年' : '') + month + '月' + d + '日 ' + wd;
  }

  function dateLabelForToday() {
    var now = new Date();
    return formatDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getDay(), false);
  }

  function formatPlanDate(ymd) {
    var parts = ymdParts(ymd);
    if (!parts) return String(ymd || '');
    var now = new Date();
    var base = formatDateParts(parts.y, parts.m, parts.d, parts.dt.getDay(), parts.y !== now.getFullYear());
    var diff = daysBetween(todayYMD(), ymd);
    if (diff === 0) return t('date.today', { base: base });
    if (diff === 1) return t('date.tomorrow', { base: base });
    return base;
  }

  function formatDays(days) {
    if (typeof days !== 'number' || !isFinite(days)) return '';
    if (days === 0) return t('days.today');
    if (days > 0) return t(days === 1 ? 'days.futureOne' : 'days.future', { n: days });
    var past = Math.abs(days);
    return t(past === 1 ? 'days.pastOne' : 'days.past', { n: past });
  }

  function formatStamp(at) {
    var ts = Number(at);
    if (!isFinite(ts) || ts <= 0) return '';
    var dt = new Date(ts);
    return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
  }

  function truncate(text, max) {
    var value = String(text == null ? '' : text);
    if (value.length <= max) return value;
    return value.slice(0, max - 1) + '…';
  }

  function trackApi() {
    return win.DuoBangTrack || null;
  }

  function planApi() {
    return win.DuoBangHomePlan || null;
  }

  function readHomeState() {
    var api = trackApi();
    if (!api || typeof api.getHomeState !== 'function') return null;
    try {
      return api.getHomeState(visibleProjectIds());
    } catch (error) {
      return null;
    }
  }

  function readPlanState() {
    var api = planApi();
    if (!api || typeof api.getState !== 'function') return null;
    try {
      return api.getState();
    } catch (error) {
      return null;
    }
  }

  function readPlans() {
    var api = planApi();
    if (!api || typeof api.getPlans !== 'function') return [];
    try {
      var list = api.getPlans(track);
      if (!list || typeof list.length !== 'number') return [];
      var today = todayYMD();
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var item = list[i];
        if (!item || !ymdParts(item.date)) continue;
        if (String(item.date) < today) continue;
        out.push(item);
      }
      out.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
      return out;
    } catch (error) {
      return [];
    }
  }

  function countdownInfo(planState) {
    var cd = planState && planState.countdown ? planState.countdown : null;
    var title = cd && typeof cd.title === 'string' ? cd.title.trim() : '';
    var date = cd && typeof cd.date === 'string' ? cd.date : '';
    var days = null;
    var api = planApi();
    if (api && typeof api.daysLeft === 'function') {
      try {
        var raw = api.daysLeft();
        if (typeof raw === 'number' && isFinite(raw)) days = raw;
      } catch (error) { /* ignore */ }
    }
    if (days === null && date) days = daysBetween(todayYMD(), date);
    if (!date || days === null) return { title: title, date: '', days: null };
    return { title: title, date: date, days: days };
  }

  /* ============================================================
   * 数据就绪：首次进入自动生成示例关卡（不改已有数据）
   * ============================================================ */
  function totalQuests(state) {
    if (!state || !state.byTrack) return 0;
    var ids = visibleProjectIds();
    var total = 0;
    for (var i = 0; i < ids.length; i++) {
      var list = state.byTrack[ids[i]];
      if (list && typeof list.length === 'number') total += list.length;
    }
    return total;
  }

  function seededFlag() {
    try {
      return win.localStorage.getItem(SEEDED_KEY) === '1';
    } catch (error) {
      return false;
    }
  }

  function markSeeded() {
    try {
      win.localStorage.setItem(SEEDED_KEY, '1');
    } catch (error) { /* ignore */ }
  }

  /* 首次使用（或某个项目完全没有关卡）时补齐示例关卡，
     这样两个项目页都有 今日 0/3 + 当前关卡；不覆盖已有用户数据。 */
  function maybeSeed() {
    if (seedChecked) return;
    seedChecked = true;
    var api = trackApi();
    if (!api || typeof api.seedDemo !== 'function') return;
    var state = readHomeState();
    if (!state) return;
    if (seededFlag()) return;
    var total = totalQuests(state);
    var fitnessTotal = state.stats && state.stats.fitness ? state.stats.fitness.total : 0;
    var sprintTotal = state.stats && state.stats.sprint ? state.stats.sprint.total : 0;
    if (total === 0 || fitnessTotal === 0 || sprintTotal === 0) {
      try {
        var added = api.seedDemo();
        if (typeof added === 'number' && added > 0) markSeeded();
      } catch (error) { /* ignore */ }
    } else {
      markSeeded();
    }
  }

  /* ============================================================
   * DOM 构建
   * ============================================================ */
  function topbarHtml() {
    var html = '';
    var projects = visibleProjectDefs();
    html += '<div class="hm-topbar">';
    html += '<div class="hm-topbar-left">';
    html += '<button type="button" class="hm-add" id="hmAddBtn" data-hm-action="open-plan" aria-label="' + esc(t('top.addAria')) + '" title="' + esc(t('top.addTitle')) + '">' + ICON.plus + '</button>';
    html += '<div class="hm-tracks" role="group" aria-label="' + esc(t('top.tracksAria')) + '">';
    for (var i = 0; i < projects.length; i++) {
      if (i > 0) html += '<span class="hm-track-sep" aria-hidden="true">|</span>';
      html += '<button type="button" class="hm-track' + (projects[i].custom ? ' is-custom' : '') + '" data-hm-action="track" data-track="' + esc(projects[i].id) + '" aria-pressed="false">' + esc(trackLabel(projects[i].id)) + '</button>';
    }
    html += '</div>';
    html += '<button type="button" class="hm-project-add" id="hmProjectAdd" data-hm-action="project-add" aria-label="' + esc(t('top.projectAddAria')) + '" title="' + esc(t('top.projectAdd')) + '">' + ICON.plus + '</button>';
    html += '</div>';
    html += '<div class="hm-status">';
    html += '<span class="hm-chip hm-chip--today" id="hmTodayChip" aria-label="' + esc(t('top.todayAria', { done: '0/0' })) + '">' + esc(t('top.todayLabel')) + ' <b id="hmTodayVal">0/0</b></span>';
    html += '<span class="hm-chip hm-chip--meta" id="hmStreakChip" title="' + esc(t('top.streakTitle')) + '" aria-label="' + esc(t('top.streakAria', { n: '0' })) + '"><span aria-hidden="true">🔥</span><b id="hmStreakVal">0</b></span>';
    html += '<button type="button" class="hm-chip hm-chip--meta hm-chip--coins" id="hmCoinsChip" data-hm-action="coins" title="' + esc(t('top.coinsTitle')) + '" aria-label="' + esc(t('top.coinsAria', { n: '0' })) + '"><span aria-hidden="true">🪙</span><b id="hmCoinsVal">0</b></button>';
    html += '<button type="button" class="hm-chip hm-chip--countdown is-empty" id="hmCountdownBtn" data-hm-action="open-plan" title="' + esc(t('top.countdownSetTitle')) + '" aria-label="' + esc(t('top.countdownSetAria')) + '">';
    html += '<span class="hm-chip-cal hm-goal-ico" id="hmGoalIco" aria-hidden="true">＋</span>';
    html += '<span class="hm-countdown-title" id="hmCountdownTitle"></span>';
    html += '<span class="hm-chip-dot hm-countdown-dot" id="hmCountdownDot" aria-hidden="true">·</span>';
    html += '<span id="hmCountdownText">' + esc(t('top.goalAdd')) + '</span>';
    html += '</button>';
    html += '</div>';
    html += '</div>';
    return html;
  }

  function navHtml() {
    var html = '';
    html += '<nav class="hm-nav" aria-label="' + esc(t('nav.aria')) + '">';
    html += '<button type="button" class="hm-nav-btn is-active" data-hm-action="nav" data-nav="home" aria-current="page"><span class="hm-nav-ico">' + ICON.home + '</span><span>' + esc(t('nav.home')) + '</span></button>';
    html += '<button type="button" class="hm-nav-btn" data-hm-action="nav" data-nav="entry"><span class="hm-nav-ico">' + ICON.book + '</span><span>' + esc(t('nav.entry')) + '</span></button>';
    html += '<button type="button" class="hm-nav-btn" data-hm-action="nav" data-nav="gear"><span class="hm-nav-ico">' + ICON.gear + '</span><span>' + esc(t('nav.gear')) + '</span></button>';
    html += '</nav>';
    return html;
  }

  function buildShell() {
    var host = doc.getElementById('homeTab');
    if (!host) return false;
    home = doc.getElementById('dbHome');
    if (!home) {
      home = doc.createElement('div');
      home.id = 'dbHome';
      host.appendChild(home);
    }
    home.setAttribute('role', 'main');
    home.setAttribute('aria-label', t('shell.homeAria'));
    home.innerHTML =
      topbarHtml() +
      '<div class="hm-scroll" id="hmScroll"><div class="hm-wrap" id="hmWrap" role="region" aria-label="' + esc(t('shell.bodyAria')) + '"></div></div>' +
      navHtml() +
      '<div class="hm-toast" id="hmToast" role="status" aria-live="polite"></div>';
    bindEvents();
    return true;
  }

  function bindEvents() {
    if (!home) return;
    if (!home.__hmBound) {
      home.__hmBound = true;
      home.addEventListener('click', onHomeClick);
    }
    if (!resizeBound) {
      resizeBound = true;
      win.addEventListener('resize', scheduleLinks);
      if (doc.fonts && doc.fonts.ready && typeof doc.fonts.ready.then === 'function') {
        try { doc.fonts.ready.then(scheduleLinks); } catch (error) { /* ignore */ }
      }
    }
  }

  /* ============================================================
   * 事件
   * ============================================================ */
  var modalEl = null;
  var modalKeyBound = false;

  function buildModal() {
    if (modalEl && doc.body.contains(modalEl)) return modalEl;
    modalEl = doc.getElementById('hmModal');
    if (!modalEl) {
      modalEl = doc.createElement('div');
      modalEl.id = 'hmModal';
      modalEl.className = 'hm-modal';
      modalEl.hidden = true;
      doc.body.appendChild(modalEl);
    }
    if (!modalEl.__hmBound) {
      modalEl.__hmBound = true;
      modalEl.addEventListener('click', onModalClick);
    }
    if (!modalKeyBound) {
      modalKeyBound = true;
      doc.addEventListener('keydown', onModalKeyDown);
    }
    return modalEl;
  }

  function openModal(html, label) {
    var el = buildModal();
    el.innerHTML = '<div class="hm-modal-card" role="dialog" aria-modal="true" aria-label="' + esc(label || '') + '">' + html + '</div>';
    el.hidden = false;
    doc.body.classList.add('hm-modal-open');
    var focusable = el.querySelector('input, select, button.hm-btn--primary, button');
    if (focusable && typeof focusable.focus === 'function') {
      try { focusable.focus(); } catch (error) { /* ignore */ }
    }
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.hidden = true;
    modalEl.innerHTML = '';
    doc.body.classList.remove('hm-modal-open');
  }

  function isModalOpen() {
    return !!(modalEl && !modalEl.hidden);
  }

  function onModalKeyDown(event) {
    if (event.key === 'Escape' && isModalOpen()) {
      event.preventDefault();
      closeModal();
    }
  }

  function modalHeadHtml(title) {
    return '<div class="hm-modal-head"><strong class="hm-modal-title">' + esc(title) + '</strong><button type="button" class="hm-modal-close" data-hm-action="modal-close" aria-label="' + esc(t('modal.close')) + '">✕</button></div>';
  }

  function projectModalHtml() {
    var store = readProjectsStore();
    var visible = visibleProjectIds();
    var addedRows = '';
    var i;
    for (i = 0; i < visible.length; i++) {
      var id = visible[i];
      if (id === 'fitness' || id === 'sprint') continue;
      var def = projectDef(id);
      if (!def) continue;
      var tag = def.custom ? t('project.customTag') : t('project.coreTag');
      var action = def.custom ? 'project-delete' : 'project-remove';
      var btnText = def.custom ? t('project.delete') : t('project.remove');
      addedRows += '<div class="hm-proj-row' + (def.custom ? ' is-custom' : '') + '">';
      addedRows += '<span class="hm-proj-row-ico" aria-hidden="true">' + esc(def.icon || PROJECT_ICON_DEFAULT) + '</span>';
      addedRows += '<span class="hm-proj-row-name">' + esc(trackLabel(id)) + '</span>';
      addedRows += '<span class="hm-proj-row-tag">' + esc(tag) + '</span>';
      addedRows += '<button type="button" class="hm-proj-row-btn" data-hm-action="' + action + '" data-id="' + esc(id) + '">' + esc(btnText) + '</button>';
      addedRows += '</div>';
    }
    if (!addedRows) {
      addedRows = '<p class="hm-modal-hint">' + esc(t('project.noneAdded')) + '</p>';
    }
    var options = '';
    for (i = 0; i < PROJECT_CATALOG.length; i++) {
      var cat = PROJECT_CATALOG[i];
      if (cat.core) continue;
      if (visible.indexOf(cat.id) >= 0) continue;
      options += '<button type="button" class="hm-proj-option" data-hm-action="project-add-official" data-id="' + esc(cat.id) + '">';
      options += '<span class="hm-proj-option-ico" aria-hidden="true">' + esc(cat.icon || PROJECT_ICON_DEFAULT) + '</span>';
      options += '<span class="hm-proj-option-name">' + esc(projectLangField(cat, 'label')) + '</span>';
      options += '</button>';
    }
    if (!options) {
      options = '<p class="hm-modal-hint">' + esc(t('project.noneAdded')) + '</p>';
    }
    var html = '';
    html += modalHeadHtml(t('project.manageTitle'));
    html += '<p class="hm-modal-sub">' + esc(t('project.manageSub')) + '</p>';
    html += '<div class="hm-modal-scroll">';
    html += '<div class="hm-modal-section"><div class="hm-modal-label">' + esc(t('project.addedTitle')) + '</div><div class="hm-proj-list">' + addedRows + '</div></div>';
    html += '<div class="hm-modal-section"><div class="hm-modal-label">' + esc(t('project.addTitle')) + '</div><div class="hm-proj-grid">' + options + '</div></div>';
    html += '<div class="hm-modal-section"><div class="hm-modal-label">' + esc(t('project.customTitle')) + '</div>';
    html += '<div class="hm-proj-create"><input type="text" id="hmProjName" class="hm-input" maxlength="20" placeholder="' + esc(t('project.namePlaceholder')) + '" aria-label="' + esc(t('project.namePlaceholder')) + '"><button type="button" class="hm-btn hm-btn--primary" data-hm-action="project-create">' + esc(t('project.create')) + '</button></div>';
    html += '<p class="hm-modal-error" id="hmProjError" role="alert"></p></div>';
    html += '</div>';
    return html;
  }

  function openProjectModal() {
    openModal(projectModalHtml(), t('project.manageTitle'));
  }

  /* ---------- 金币记录（只读） ---------- */
  function coinKindLabel(kind) {
    if (kind === 'quest') return t('coinsModal.kindQuest');
    if (kind === 'bonus') return t('coinsModal.kindBonus');
    if (kind === 'publish') return t('coinsModal.kindPublish');
    if (kind === 'follow') return t('coinsModal.kindFollow');
    return t('coinsModal.kindOther');
  }

  function coinsModalHtml(entries) {
    var state = readHomeState();
    var balance = state && typeof state.coins === 'number' ? state.coins : 0;
    var html = modalHeadHtml(t('coinsModal.title'));
    html += '<div class="hm-modal-scroll">';
    html += '<p class="hm-modal-sub">' + esc(t('coinsModal.sub')) + '</p>';
    html += '<div class="hm-coin-balance"><span>' + esc(t('coinsModal.balance')) + '</span><strong><span aria-hidden="true">🪙</span> ' + esc(String(balance)) + '</strong></div>';
    if (!entries || !entries.length) {
      html += '<p class="hm-coin-empty">' + esc(t('coinsModal.empty')) + '</p>';
      html += '</div>';
      return html;
    }
    html += '<div class="hm-coin-list">';
    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i] || {};
      var amount = Number(entry.amount);
      if (!isFinite(amount)) amount = 0;
      var kind = coinKindLabel(entry.kind);
      var date = formatStamp(entry.at);
      var title = questTitleText(entry.title || '') || kind;
      html += '<div class="hm-coin-row">';
      html += '<span class="hm-coin-ico" aria-hidden="true">🪙</span>';
      html += '<span class="hm-coin-main"><strong class="hm-coin-title">' + esc(title) + '</strong><span class="hm-coin-meta">' + esc(kind) + (date ? ' · ' + esc(date) : '') + '</span></span>';
      html += '<b class="hm-coin-amt">' + esc(t('coinsModal.earned', { n: (amount > 0 ? amount : '0') })) + '</b>';
      html += '</div>';
    }
    html += '</div></div>';
    return html;
  }

  function openCoinsModal() {
    var api = trackApi();
    var entries = [];
    if (api && typeof api.getCoinHistory === 'function') {
      try { entries = api.getCoinHistory() || []; } catch (error) { entries = []; }
    }
    openModal(coinsModalHtml(entries), t('coinsModal.title'));
  }

  function onModalClick(event) {
    if (event.target === modalEl) {
      closeModal();
      return;
    }
    var target = event.target && event.target.closest ? event.target.closest('[data-hm-action]') : null;
    if (!target) return;
    var action = target.getAttribute('data-hm-action');
    if (action === 'modal-close') {
      closeModal();
      return;
    }
    if (action === 'project-add-official') {
      var pid = target.getAttribute('data-id');
      var pdef = projectDef(pid);
      if (addOfficialProject(pid)) {
        closeModal();
        switchTrack(pid);
        showToast(t('project.added', { name: trackLabel(pid) }));
      }
      return;
    }
    if (action === 'project-create') {
      var input = doc.getElementById('hmProjName');
      var err = doc.getElementById('hmProjError');
      var name = input ? String(input.value || '').trim() : '';
      if (!name) {
        if (err) err.textContent = t('project.emptyName');
        if (input) { try { input.focus(); } catch (error) { /* ignore */ } }
        return;
      }
      var created = createCustomProject(name);
      if (!created) {
        if (err) err.textContent = t('project.emptyName');
        return;
      }
      closeModal();
      switchTrack(created.id);
      showToast(t('project.added', { name: created.label }));
      return;
    }
    if (action === 'project-remove' || action === 'project-delete') {
      var rid = target.getAttribute('data-id');
      var rdef = projectDef(rid);
      var rname = rdef ? trackLabel(rid) : rid;
      var isCustom = !!(rdef && rdef.custom);
      if (removeHomeProject(rid)) {
        if (track === rid) {
          track = 'fitness';
          try { win.localStorage.setItem(TRACK_KEY, track); } catch (error) { /* ignore */ }
        }
        closeModal();
        refresh(true);
        showToast(t(isCustom ? 'project.deleted' : 'project.removed', { name: rname }));
      }
      return;
    }
  }

  function onHomeClick(event) {
    var target = event.target && event.target.closest ? event.target.closest('[data-hm-action]') : null;
    if (!target || !home || !home.contains(target)) return;
    var action = target.getAttribute('data-hm-action');
    if (action === 'track') {
      var next = target.getAttribute('data-track');
      if (!next || !projectDef(next)) return;
      switchTrack(next);
      return;
    }
    if (action === 'project-add') {
      openProjectModal();
      return;
    }
    if (action === 'open-plan') {
      openPlan();
      return;
    }
    if (action === 'coins') {
      openCoinsModal();
      return;
    }
    if (action === 'reaction') {
      if (win.DuoBangTests && typeof win.DuoBangTests.openReaction === 'function') win.DuoBangTests.openReaction();
      else showToast(t('toast.openFailed'));
      return;
    }
    if (action === 'beep') {
      if (win.DuoBangTests && typeof win.DuoBangTests.openBeep === 'function') win.DuoBangTests.openBeep();
      else showToast(t('toast.openFailed'));
      return;
    }
    if (action === 'quest') {
      openQuest(target);
      return;
    }
    if (action === 'open-plan-day') {
      openPlanDay(target.getAttribute('data-date'));
      return;
    }
    if (action === 'seed') {
      seedDemo();
      return;
    }
    if (action === 'reload') {
      try { win.location.reload(); } catch (error) { /* ignore */ }
      return;
    }
    if (action === 'nav') {
      handleNav(target.getAttribute('data-nav'));
    }
  }

  function openQuest(target) {
    var api = trackApi();
    if (!api || typeof api.openQuest !== 'function') {
      showToast(t('toast.trackNotReady'));
      return;
    }
    var id = target.getAttribute('data-id');
    if (!id) return;
    var node = target.querySelector('.hm-node');
    var status = target.getAttribute('data-hm-status') || '';
    var quest = null;
    var live = readHomeState();
    if (live && live.chain) {
      for (var qi = 0; qi < live.chain.length; qi++) {
        if (live.chain[qi] && live.chain[qi].id === id) { quest = live.chain[qi]; break; }
      }
    }
    /* 未解锁仍交给 track.js：由它负责 toast 与节点抖动 */
    if (status !== 'locked' && quest && win.DuoBangLesson && typeof win.DuoBangLesson.open === 'function') {
      var lessonOpened = false;
      try {
        lessonOpened = win.DuoBangLesson.open(quest, { node: node || null });
      } catch (error) {
        lessonOpened = false;
      }
      if (lessonOpened) return;
    }
    var opened = false;
    try {
      opened = api.openQuest(id, node || target);
    } catch (error) {
      opened = false;
    }
    if (!opened) {
      /* 未解锁：track.js 已负责 toast / 抖动；若它没有处理（找不到关卡等）也不重复弹错。 */
    }
  }

  function switchTrack(next) {
    if (next === track) {
      scrollToTop();
      return;
    }
    track = next;
    saveTrack();
    scrollToTop();
    refresh(true);
  }

  function openPlan() {
    var api = planApi();
    if (!api || typeof api.open !== 'function') {
      showToast(t('toast.planNotReady'));
      return;
    }
    try {
      api.open({
        project: track,
        onChanged: function () { queueRefresh(false); }
      });
    } catch (error) {
      showToast(t('toast.openPlanFailed'));
    }
  }

  function openPlanDay(date) {
    if (!date) return;
    var api = planApi();
    if (!api) {
      showToast(t('toast.planNotReady'));
      return;
    }
    try {
      if (typeof api.openDay === 'function') {
        if (api.openDay(date) === false) showToast(t('toast.dateUnavailable'));
      } else {
        api.open({ project: track, focusDate: date });
      }
    } catch (error) {
      showToast(t('toast.openPlanFailedShort'));
    }
  }

  function handleNav(nav) {
    if (nav === 'home') {
      scrollToTop();
      return;
    }
    var hub = win.DuoBangAthleteHub;
    if (hub && typeof hub.open === 'function') {
      var plan = planApi();
      if (plan && typeof plan.isOpen === 'function') {
        try { if (plan.isOpen()) plan.close(); } catch (error) { /* ignore */ }
      }
      try {
        hub.open(nav === 'gear' ? 'gear' : 'entry');
      } catch (error) {
        showToast(t('toast.openFailed'));
      }
      return;
    }
    showToast(t(nav === 'gear' ? 'toast.gearLoading' : 'toast.entryLoading'));
  }

  function seedDemo() {
    var api = trackApi();
    if (!api || typeof api.seedDemo !== 'function') {
      showToast(t('toast.trackNotReady'));
      return;
    }
    var added = 0;
    try {
      added = api.seedDemo();
    } catch (error) {
      added = 0;
    }
    if (typeof added === 'number' && added > 0) {
      markSeeded();
      showToast(t(added === 1 ? 'toast.seedAddedOne' : 'toast.seedAdded', { n: added }));
      refresh(true);
    } else {
      showToast(t('toast.seedNone'));
    }
  }

  function showToast(message) {
    var el = doc.getElementById('hmToast');
    if (!el) return;
    el.textContent = String(message || '');
    el.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-show');
    }, 2300);
  }

  function scrollToTop() {
    var scroll = doc.getElementById('hmScroll');
    if (!scroll) return;
    try {
      scroll.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      scroll.scrollTop = 0;
    }
  }

  /* ============================================================
   * 顶部栏
   * ============================================================ */
  function updateTopbar(state, planState) {
    if (!home) return;
    var st = state && state.stats && state.stats[track] ? state.stats[track] : { done: 0, total: 0, pct: 0, stage: 1, part: 1 };
    var done = typeof st.done === 'number' ? st.done : 0;
    var total = typeof st.total === 'number' ? st.total : 0;

    var tracks = home.querySelectorAll('.hm-track');
    for (var i = 0; i < tracks.length; i++) {
      var on = tracks[i].getAttribute('data-track') === track;
      tracks[i].classList.toggle('is-active', on);
      tracks[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    var todayChip = doc.getElementById('hmTodayChip');
    var todayVal = doc.getElementById('hmTodayVal');
    if (todayVal) todayVal.textContent = done + '/' + total;
    if (todayChip) {
      todayChip.classList.toggle('is-complete', total > 0 && done >= total);
      todayChip.setAttribute('aria-label', t('top.todayAria', { done: done + '/' + total }));
    }

    var streak = 0;
    if (state && state.streak && typeof state.streak === 'object') {
      streak = typeof state.streak.count === 'number' ? state.streak.count : 0;
    } else if (state && typeof state.streak === 'number') {
      streak = state.streak;
    }
    var streakVal = doc.getElementById('hmStreakVal');
    var streakChip = doc.getElementById('hmStreakChip');
    if (streakVal) streakVal.textContent = String(streak);
    if (streakChip) streakChip.setAttribute('aria-label', t('top.streakAria', { n: streak }));

    var coins = state && typeof state.coins === 'number' ? state.coins : 0;
    var coinsVal = doc.getElementById('hmCoinsVal');
    var coinsChip = doc.getElementById('hmCoinsChip');
    if (coinsVal) coinsVal.textContent = String(coins);
    if (coinsChip) coinsChip.setAttribute('aria-label', t('top.coinsAria', { n: coins }));

    var info = countdownInfo(planState);
    var btn = doc.getElementById('hmCountdownBtn');
    var icoEl = doc.getElementById('hmGoalIco');
    var titleEl = doc.getElementById('hmCountdownTitle');
    var dotEl = doc.getElementById('hmCountdownDot');
    var textEl = doc.getElementById('hmCountdownText');
    if (!btn || !textEl) return;
    if (info.days === null) {
      btn.classList.add('is-empty');
      if (titleEl) titleEl.textContent = '';
      if (dotEl) dotEl.style.display = 'none';
      if (icoEl) icoEl.textContent = '＋';
      textEl.textContent = t('top.goalAdd');
      btn.title = t('top.goalEmptyAria');
      btn.setAttribute('aria-label', t('top.goalEmptyAria'));
      return;
    }
    btn.classList.remove('is-empty');
    if (icoEl) icoEl.textContent = '📅';
    var daysText = formatDays(info.days);
    var hasTitle = !!info.title;
    var titleText = hasTitle ? countdownTitleText(info.title) : t('top.countdownDefault');
    if (titleEl) {
      titleEl.textContent = titleText;
      titleEl.style.display = hasTitle ? '' : 'none';
    }
    if (dotEl) dotEl.style.display = hasTitle ? '' : 'none';
    textEl.textContent = daysText;
    btn.title = t('top.goalBtnTitle', { title: titleText, date: info.date, days: daysText });
    btn.setAttribute('aria-label', t('top.goalAria', { title: titleText, days: daysText }));
  }

  /* ============================================================
   * 主内容
   * ============================================================ */
  function questProject(quest) {
    var key = quest && quest.project ? String(quest.project) : '';
    var meta = PROJECT_META[key];
    if (!meta) return { icon: '🏃', label: t('project.fallback') };
    return { icon: meta.icon, label: projectLabelText(key, meta.label) };
  }

  function heroHtml() {
    var name = readProfile().name;
    var kicker = (name ? name + ' · ' : '') + dateLabelForToday();
    var html = '';
    html += '<section class="hm-hero" aria-label="' + esc(t('hero.aria')) + '">';
    html += '<p class="hm-kicker"><span class="hm-kicker-kancil" aria-hidden="true">' + KANCIL + '</span><span class="hm-kicker-text">' + esc(kicker) + '</span></p>';
    html += '<h1 class="hm-h1">' + esc(t('hero.title')) + '</h1>';
    html += '</section>';
    return html;
  }

  function stageHtml(st) {
    var stage = typeof st.stage === 'number' ? st.stage : 1;
    var part = typeof st.part === 'number' ? st.part : 1;
    var pct = typeof st.pct === 'number' ? Math.max(0, Math.min(100, st.pct)) : 0;
    var html = '';
    html += '<section class="hm-stage" aria-label="' + esc(t('stage.aria')) + '">';
    html += '<div class="hm-stage-row">';
    html += '<span class="hm-stage-label">' + esc(t('stage.label', { stage: stage, part: part })) + '</span>';
    html += '<span class="hm-stage-pct">' + pct + '%</span>';
    html += '</div>';
    html += '<div class="hm-stage-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="' + esc(t('stage.trackAria', { track: trackLabel(track) })) + '"><span class="hm-stage-fill" style="width:' + pct + '%"></span></div>';
    html += '</section>';
    return html;
  }

  function emptyHtml(kind) {
    var html = '';
    if (kind === 'error') {
      html += '<div class="hm-empty">';
      html += '<span class="hm-empty-ico" aria-hidden="true">⚠️</span>';
      html += '<span class="hm-empty-title">' + esc(t('empty.errorTitle')) + '</span>';
      html += '<span class="hm-empty-sub">' + esc(t('empty.errorSub')) + '</span>';
      html += '<span class="hm-empty-actions">';
      html += '<button type="button" class="hm-btn hm-btn--primary" data-hm-action="reload">' + esc(t('empty.reload')) + '</button>';
      html += '<button type="button" class="hm-btn" data-hm-action="open-plan">' + esc(t('empty.customPlan')) + '</button>';
      html += '</span>';
      html += '</div>';
      return html;
    }
    var coreTrack = track === 'fitness' || track === 'sprint';
    html += '<div class="hm-empty">';
    html += '<span class="hm-empty-ico" aria-hidden="true">🗺️</span>';
    html += '<span class="hm-empty-title">' + esc(t(coreTrack ? 'empty.emptyTitle' : 'empty.noLevelsTitle')) + '</span>';
    html += '<span class="hm-empty-sub">' + esc(t(coreTrack ? 'empty.emptySub' : 'empty.noLevelsSub')) + '</span>';
    html += '<span class="hm-empty-actions">';
    if (coreTrack) {
      html += '<button type="button" class="hm-btn hm-btn--primary" data-hm-action="seed">' + esc(t('empty.seed')) + '</button>';
      html += '<button type="button" class="hm-btn" data-hm-action="open-plan">' + esc(t('empty.customPlan')) + '</button>';
    } else {
      html += '<button type="button" class="hm-btn hm-btn--primary" data-hm-action="open-plan">' + esc(t('empty.customPlan')) + '</button>';
    }
    html += '</span>';
    html += '</div>';
    return html;
  }

  function questStopHtml(quest, seq) {
    var status = quest.status === 'done' || quest.status === 'current' ? quest.status : 'locked';
    var side = seq % 2 === 0 ? 'left' : 'right';
    var meta = questProject(quest);
    var title = questTitleText(quest.title);
    var tag;
    var go;
    var metaText;
    var aria;
    var nodeInner;

    if (status === 'current') {
      tag = t('quest.currentTag');
      go = esc(t('quest.start')) + ' <span>→</span>';
      aria = t('quest.currentAria', { title: title });
      nodeInner = '<span aria-hidden="true">' + meta.icon + '</span>';
    } else if (status === 'done') {
      tag = t('quest.doneTag');
      go = esc(t('quest.view')) + ' <span>→</span>';
      aria = t('quest.doneAria', { title: title });
      nodeInner = ICON.check;
    } else {
      tag = t('quest.lockedTag');
      go = esc(t('quest.lockedGo'));
      aria = t('quest.lockedAria', { title: title });
      nodeInner = ICON.lock;
    }

    var html = '';
    html += '<button type="button" class="hm-stop hm-stop--' + side + ' is-' + status + '" data-hm-action="quest" data-id="' + esc(quest.id) + '" data-hm-link-node="1" data-hm-status="' + status + '" aria-label="' + esc(aria) + '">';
    html += '<span class="hm-node" aria-hidden="true">' + nodeInner + '</span>';
    html += '<span class="hm-card">';
    if (status === 'current') {
      html += '<span class="hm-mascot" aria-hidden="true"><span class="hm-mascot-face">' + KANCIL + '</span>' + esc(t('quest.mascot')) + '</span>';
    }
    html += '<span class="hm-card-top"><span class="hm-card-tag">' + esc(tag) + '</span><span class="hm-card-go">' + go + '</span></span>';
    html += '<strong class="hm-card-title">' + esc(title) + '</strong>';
    html += '</span>';
    html += '</button>';
    return html;
  }

  function finishHtml(seq, globalDone, track) {
    var html = '';
    var trackName = trackLabel(track);
    html += '<div class="hm-finish" data-hm-link-node="1" data-hm-status="finish">';
    html += '<span class="hm-node hm-node--finish" aria-hidden="true">🏆</span>';
    html += '<span class="hm-finish-copy">';
    if (globalDone) {
      html += '<span class="hm-finish-pill">🎉 ' + esc(t('finish.pillAll')) + '</span>';
      html += '<span class="hm-finish-title">' + esc(t('finish.titleAll')) + '</span>';
      html += '<span class="hm-finish-sub">' + esc(t('finish.subAll')) + '</span>';
    } else {
      html += '<span class="hm-finish-pill">🎉 ' + esc(t('finish.pillTrack')) + '</span>';
      html += '<span class="hm-finish-title">' + esc(t('finish.titleTrack', { track: trackName })) + '</span>';
      html += '<span class="hm-finish-sub">' + esc(t('finish.subTrack')) + '</span>';
    }
    html += '</span>';
    html += '</div>';
    return html;
  }

  function planStopHtml(plan, seq) {
    var side = seq % 2 === 0 ? 'left' : 'right';
    var title = String(plan.title || t('plan.fallbackTitle'));
    var date = String(plan.date || '');
    var dateText = formatPlanDate(date);
    var meta = dateText;
    var aria = t('plan.aria', { title: title, date: dateText });
    var html = '';
    html += '<button type="button" class="hm-stop hm-stop--' + side + ' is-plan" data-hm-action="open-plan-day" data-date="' + esc(date) + '" data-hm-link-node="1" data-hm-status="plan" aria-label="' + esc(aria) + '">';
    html += '<span class="hm-node" aria-hidden="true">' + ICON.calendar + '</span>';
    html += '<span class="hm-card">';
    html += '<span class="hm-card-top"><span class="hm-card-tag">' + esc(t('plan.tag')) + '</span><span class="hm-card-go">' + esc(t('plan.edit')) + ' <span>→</span></span></span>';
    html += '<strong class="hm-card-title">' + esc(title) + '</strong>';
    html += '<span class="hm-card-meta">' + esc(meta) + '</span>';
    html += '</span>';
    html += '</button>';
    return html;
  }

  function renderMain(state, plans) {
    var wrap = doc.getElementById('hmWrap');
    if (!wrap) return;
    var st = state && state.stats && state.stats[track] ? state.stats[track] : null;
    var quests = state && state.byTrack && state.byTrack[track] ? state.byTrack[track] : [];
    var allDone = !!(st && st.total > 0 && st.allDone);
    var globalDone = !!(state && state.stats && state.stats.fitness && state.stats.sprint &&
      state.stats.fitness.allDone && state.stats.sprint.allDone);
    var body = stageHtml(st || { stage: 1, part: 1, pct: 0 }) + heroHtml();

    if (!state) {
      body += emptyHtml('error');
    } else if (!quests.length) {
      body += emptyHtml('empty');
    }

    var pathNodes = '';
    var seq = 0;
    for (var i = 0; i < quests.length; i++) {
      pathNodes += questStopHtml(quests[i], seq);
      seq++;
    }
    if (allDone) {
      pathNodes += finishHtml(seq, globalDone, track);
      seq++;
    }
    for (var p = 0; p < plans.length; p++) {
      pathNodes += planStopHtml(plans[p], seq);
      seq++;
    }

    var hasPath = !!pathNodes;
    if (hasPath) {
      body += '<div class="hm-path" id="hmPath">';
      body += '<svg class="hm-links" id="hmLinks" aria-hidden="true"></svg>';
      body += pathNodes;
      body += '</div>';
      body += '<button type="button" class="hm-plan-more" data-hm-action="open-plan">＋ ' + esc(t('plan.add')) + '</button>';
    }

    body += '<div class="hm-tools" id="hmTools" role="group" aria-label="' + esc(t('tools.title')) + '">';
    body += '<button type="button" class="hm-tool" data-hm-action="reaction"><span class="hm-tool-ico" aria-hidden="true">⚡</span>' + esc(t('tools.reaction')) + '</button>';
    body += '<button type="button" class="hm-tool" data-hm-action="beep"><span class="hm-tool-ico" aria-hidden="true">🏃</span>' + esc(t('tools.beep')) + '</button>';
    body += '</div>';

    wrap.innerHTML = body;
    scheduleLinks();
  }

  function render(state, planState, plans) {
    syncTopbarProjects();
    updateTopbar(state, planState);
    renderMain(state, plans);
  }

  function syncTopbarProjects() {
    var ids = visibleProjectIds();
    var tracksWrap = doc.querySelector('.hm-tracks');
    var nodes = tracksWrap ? tracksWrap.querySelectorAll('.hm-track') : [];
    var same = nodes.length === ids.length;
    if (same) {
      for (var i = 0; i < ids.length; i++) {
        if (nodes[i].getAttribute('data-track') !== ids[i]) {
          same = false;
          break;
        }
      }
    }
    if (same) return;
    var topbar = doc.querySelector('.hm-topbar');
    if (!topbar || !topbar.parentNode) return;
    var tmp = doc.createElement('div');
    tmp.innerHTML = topbarHtml();
    var fresh = tmp.firstElementChild;
    if (!fresh) return;
    topbar.parentNode.replaceChild(fresh, topbar);
  }

  function refresh(ensureCurrent) {
    if (!home) return;
    var state = readHomeState();
    var planState = readPlanState();
    var plans = readPlans();
    render(state, planState, plans);
    if (ensureCurrent) {
      pendingEnsure = true;
      requestAnimationFrame(function () {
        if (!pendingEnsure) return;
        pendingEnsure = false;
        ensureCurrentVisible();
      });
    }
  }

  function queueRefresh(ensureCurrent) {
    if (ensureCurrent) pendingEnsure = true;
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(function () {
      refreshTimer = 0;
      var ensure = pendingEnsure;
      refresh(ensure);
    }, 40);
  }

  /* ============================================================
   * 路径连接线 + 当前节点可见性
   * ============================================================ */
  function scheduleLinks() {
    if (linkTimer) clearTimeout(linkTimer);
    linkTimer = setTimeout(function () {
      linkTimer = 0;
      requestAnimationFrame(drawLinks);
    }, 30);
  }

  function drawLinks() {
    var path = doc.getElementById('hmPath');
    var svg = doc.getElementById('hmLinks');
    if (!path || !svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var nodes = path.querySelectorAll('[data-hm-link-node]');
    if (nodes.length < 2) {
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      return;
    }
    var box = path.getBoundingClientRect();
    if (!box.width || !box.height) return;
    var points = [];
    for (var i = 0; i < nodes.length; i++) {
      var circle = nodes[i].querySelector('.hm-node');
      if (!circle) continue;
      var rect = circle.getBoundingClientRect();
      points.push({
        x: rect.left - box.left + rect.width / 2,
        y: rect.top - box.top + rect.height / 2,
        status: nodes[i].getAttribute('data-hm-status') || ''
      });
    }
    if (points.length < 2) return;
    var ns = 'http://www.w3.org/2000/svg';
    for (var j = 0; j < points.length - 1; j++) {
      var a = points[j];
      var b = points[j + 1];
      var dy = b.y - a.y;
      var d = 'M ' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) +
        ' C ' + a.x.toFixed(1) + ' ' + (a.y + dy * 0.42).toFixed(1) +
        ', ' + b.x.toFixed(1) + ' ' + (b.y - dy * 0.42).toFixed(1) +
        ', ' + b.x.toFixed(1) + ' ' + b.y.toFixed(1);
      var pathEl = doc.createElementNS(ns, 'path');
      pathEl.setAttribute('d', d);
      pathEl.setAttribute('class', 'hm-link' + (b.status === 'done' ? ' is-done' : ''));
      svg.appendChild(pathEl);
    }
    svg.setAttribute('width', String(Math.round(box.width)));
    svg.setAttribute('height', String(Math.round(box.height)));
    svg.setAttribute('viewBox', '0 0 ' + Math.round(box.width) + ' ' + Math.round(box.height));
  }

  function ensureCurrentVisible() {
    var scroll = doc.getElementById('hmScroll');
    if (!scroll) return;
    var target = scroll.querySelector('.hm-stop.is-current') || scroll.querySelector('.hm-finish');
    if (!target) return;
    var box = scroll.getBoundingClientRect();
    var rect = target.getBoundingClientRect();
    if (rect.top >= box.top + 8 && rect.bottom <= box.bottom - 8) return;
    try {
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch (error) {
      target.scrollIntoView();
    }
  }

  /* ============================================================
   * 生命周期
   * ============================================================ */
  function onLangChanged() {
    if (!home) return;
    if (isModalOpen()) closeModal();
    var scroll = doc.getElementById('hmScroll');
    var top = scroll ? scroll.scrollTop : 0;
    buildShell();
    refresh(false);
    var next = doc.getElementById('hmScroll');
    if (next && top) next.scrollTop = top;
  }

  function onTabChanged(event) {
    var tab = event && event.detail ? event.detail.tab : '';
    if (!tab) return;
    if (tab === 'home') {
      doc.body.classList.add('hm-home-active');
      if (!home) buildShell();
      refresh(false);
      scheduleLinks();
    } else {
      doc.body.classList.remove('hm-home-active');
      var plan = planApi();
      if (plan && typeof plan.isOpen === 'function') {
        try { if (plan.isOpen()) plan.close(); } catch (error) { /* ignore */ }
      }
    }
  }

  function onStorage(event) {
    var key = event && event.key;
    if (!key) {
      queueRefresh(false);
      return;
    }
    if (key === TRACK_KEY) {
      var next = readTrack();
      if (next !== track) {
        track = next;
        refresh(true);
      }
      return;
    }
    if (key === 'duobang_daily_quests' || key === 'duobang_quest_progress' ||
        key === 'duobang_quest_coins' || key === 'duobang_streak_v1' ||
        key === 'duobang_home_plan_v1' || key === PROFILE_KEY ||
        key === 'duobang_track_profile' || key === PROJECTS_KEY ||
        key === 'duobang_coin_history_v1') {
      queueRefresh(false);
    }
  }

  function bindGlobalEvents() {
    win.addEventListener('duobang:quest-updated', function () { queueRefresh(true); });
    win.addEventListener('duobang:track-saved', function () { queueRefresh(false); });
    win.addEventListener('duobang:home-plan-changed', function () { queueRefresh(false); });
    win.addEventListener('duobang:tab-changed', onTabChanged);
    win.addEventListener('duobang:lang-changed', onLangChanged);
    win.addEventListener('storage', onStorage);
  }

  function init() {
    var host = doc.getElementById('homeTab');
    if (!host) return;
    track = readTrack();

    /* 确保首页身份兜底存在（只补缺，不覆盖用户已有数据） */
    try {
      if (!win.localStorage.getItem(PROFILE_KEY)) {
        win.localStorage.setItem(PROFILE_KEY, JSON.stringify(DEFAULT_PROFILE));
      }
    } catch (error) { /* ignore */ }

    maybeSeed();
    if (!buildShell()) return;
    bindGlobalEvents();

    if (host.classList.contains('active')) doc.body.classList.add('hm-home-active');
    else doc.body.classList.remove('hm-home-active');

    refresh(true);
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
