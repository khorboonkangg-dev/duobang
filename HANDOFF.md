# Duobang 交接文档

## 当前状态
- 当前里程碑：M4 完成，准备进入 M5
- 最近 commit：`git log -1 --oneline`（M4 完成提交：暂停续练、反应测试与 Beep Test）
- 本地打开：C:/duobang/index.html（直接 `file://` 打开即可；无需外部服务）
- 分支：`main`（里程碑提交均在 main）
- 品牌：木瓜 logo 元素 + 吉祥物 Sang Kancil（小K）；favicon 见 `favicon.svg`
- 规范：以用户 2026-12-16 的《Duobang 讨论总结与执行规格》为准（7 个里程碑）

## 已完成 / 里程碑
- [x] M1 橙色封面 + duobang 音效/震动兜底 + duobang 下方内嵌语言轮盘 + 教程实时切换与跳过
  - 封面即语言选择：`#dboCoverWheel` 内嵌轮盘，标题/文案/教程预览随高亮语言实时切换；`开始教程` 进入 3 步教程，`跳过教程` 直接进主页；首次只显示一次（`duobang_onboarded` 仅确认/开始/跳过时写入）
  - 音效 WebAudio + `navigator.vibrate`；自动播放被拦截时首次点击/触摸兜底；无震动设备用弹跳/缩放动效
- [x] M2 极简主页 + 顶部目标 + / 项目 + + 白/黑主题橙色强调 + 阶段进度 + 任务首屏
  - 纯白默认 / 暗黑可选；按钮、选中态、进度条、当前节点统一 `#FF6A00`；绿色仅用于完成态
  - 顶部：菜单、计划 `+`、横向项目行（体能 / 100m / 已添加 / 自定义项目）、项目 `+`、今日 x/3、连胜、金币、目标 `+`（用户自设/编辑/删除倒计时；不再有固定 2027 倒计时）
  - 项目 `+` 弹窗：20 个官方田径项目（已添加/可添加）+ 自定义项目（可删除）；官方项目可从行内移除，核心 体能/100m 不删
  - 任务卡只显示关卡名 + 标签/入口，点击当前关卡直接进练习/录入；虚线路径 + Kancil 吉祥物气泡“就等你啦”；顺序解锁
  - 阶段进度条细线化；主页首屏可见当前任务
- [x] M3 官方 体能 / 100m 示例关卡 + 图文/外链视频占位 + 完成/解锁 + 金币 + PB
  - 官方 5 关：体能（起跑反应 6×20m / 核心力量 3 组 / 100 米街机挑战）、100m（起跑器反应 3×20m / 加速跑 3×60m / 100 米全程计时）；非街机关卡使用新关卡流程 `js/home-lesson.js`，街机关卡保留旧版街机/通关表单
  - 每关：简介 + 3 条训练步骤 + 外链示范视频占位 + 提示 + PB；`开始练习` → 逐组勾选 + 计时 → 记录成绩（秒，可手动修改）/ 心率（可选，轻/正常/偏高）/ 备注 → 保存并通关 → 金币入账、解锁下一关、PB 记录；重开已通关关卡可查看 PB 并再练
  - 练习完成：`DuoBangTrack.completeQuest` 先结算金币/解锁，再写成绩本记录（100m 自动进入 PB）；完成事件 `duobang:quest-completed` 可供社交/分享扩展
  - 金币：余额 + `金币记录` 弹窗（从金币 chip 点开；关卡按难度 +10/+20/+30，全部通关额外 +20；自动同步通关的关卡也按难度发放）
  - PB：`duobang_home_pb_v1`（项目/关卡/成绩/日期/心率/备注）；成绩本沿用 `duobang_track_records` 并展示 100m 新成绩
  - 修复：`js/home-lesson.js` 的 `dbl-*` 前缀与旧 Language Lab 冲突，统一改为 `dbls-*`；`questComplete` 自动同步奖励结算补齐
- [x] M4 暂停续练 + 点击反应测试（含抢跑）+ 简化单机 Beep Test + 可选心率与状态
  - 关卡暂停/继续：`Pause / Resume` 按钮，暂停时计时停止；草稿存 `duobang_home_lesson_draft_v1`（已勾选组次 + 累计用时），关闭/刷新/隐藏页面后重开恢复为“已暂停”，点继续接着计时；结束时自动计时包含暂停前累计时间；保存后清除草稿；页面可见时尽力申请 Wake Lock
  - 反应测试（`js/home-tests.js` / `css/home-tests.css`，`#dbTests.dbt-overlay`）：点击屏幕版随机 1.4–3.2 秒后橙色“跑！”信号、点击/空格/回车记录毫秒；信号前点击判抢跑且不记录；最近记录与最佳；“起跑器震动感应版 · 待开发”明确标识
  - Beep Test 简化单机版：20m / 8.5 km/h / 每级 +0.5 可调；WebAudio 递增哔声 + Wake Lock；记录等级/趟数/用时与最佳；单机外放、多人/远程/后台可靠音频列为后续
  - 首页 `hm-tools` 训练工具条：反应测试、Beep Test；心率字段与轻/正常/偏高状态已在 M3 关卡结算中提供

## 未完成 / 下一步
- [ ] M5 自定义任务/菜单 + 分享码/JSON + 分享图 + 权限标签 + 本地模拟社交
  - `js/home-share.js`、`js/home-social.js` 及对应 CSS 已由子代理生成（未接入 index/home；待集成与验收）
- [ ] M6 抽屉（暗黑模式/语言/退出）+ 底部导航 + 成绩本/装备库兼容
  - 抽屉暗黑模式、语言轮盘、退出/账户已可用；M6 做整体视觉/交互收口
- [ ] M7 手机/平板响应式 + 触摸 + GitHub/Netlify 部署 + HANDOFF 工作流
  - 当前仓库未配置 git remote / 部署凭据；`.netlify`、`netlify.toml` 存在但需接 GitHub 私有仓库与 Netlify 自动部署

## 已知问题
- 旧版街机关卡（100 米街机挑战）仍走原来的街机入口与旧速查表文案；官方 4 个教学关卡已使用新关卡说明。
- 100m 全程计时写入成绩本时会按旧规则自动同步街机关卡（`questSyncFromRecord`），现已按难度补发金币并结算全部通关奖励。
- 反应测试的“起跑器震动感应版”当前仅标注待开发；实际 DeviceMotion 需 HTTPS + 权限，file:// 下不启用。
- Beep Test 为简化单机版：外放哔声 + 手动结束；多设备同步、后台稳定音频、远程防作弊/多端对战不在本版。
- 练习暂停/恢复依赖本地草稿与时间戳；关闭浏览器标签后草稿仍在，但后台音频/实时计时的连续性无法完全保证。
- 训练工具弹层的英文/马来文仅 UI 外壳本地化，说明正文允许中文兜底；待后续补全。
- M1 教程 2/3、3/3 仍是示意动画（高抬腿、12.8 秒示例），属演示性质，后续可换成真实界面截图/动画。
- 无官方教程的新项目（如 200m、自定义项目）目前空状态只能生成示例关卡或加续练计划；M3/M5 提供逐关自建任务入口。
- 成绩本/装备库弹层已适配纯白与橙色强调；部分旧版模块文案仍为中文兜底（允许按规范回退中文）。
- 品牌：favicon、首页 Kancil、Kancil 气泡已上线；木瓜全 logo、分享图 Kancil 印记、Kancil 动作/音效细节待后续补齐。
- 旧版 3D 体育场/大型学员面板仍在 DOM 中但被首页样式隐藏；其他标签页未重构。

## 里程碑验证记录
- M1：`node --check js/home-onboarding.js` 通过；无头 Chrome CDP 30/30（首次封面、内嵌轮盘实时切换标题/教程文案、3 步教程、开始/跳过、重开跳过、抽屉语言轮盘），移动 390×844 / 平板 820×1180 9/9 通过；截图 `C:/duobang/.agents/screenshots/onboarding-intro.png`、`onboarding-cover-en.png`、`onboarding-tutorial-en.png`、`onboarding-mobile.png`、`onboarding-tablet.png`。
- M2：`node --check js/home-minimal.js` / `js/track.js` / `js/home-plan.js` 通过；CDP 测试 `m2.mjs` 19/19（目标新增/修改/删除与空态、项目 + 弹窗 18 个可添加项、添加 200m、自定义项目创建/删除、官方项目移除、刷新持久化）；`m2b.mjs` 检查 18/20，2 项为断言期望值写错（完成节点实际绿 `#16a34a`，暗黑头像浅橙 `#ffb27a`，均符合设计），无控制台错误/未捕获异常；截图 `m2b-home-light.png`、`m2b-home-dark.png`、`m2b-sheet.png`（`C:/Users/happy/AppData/Local/Temp/duobang-dev/`）。
- M3：`node --check` 通过 `js/home-lesson.js` / `js/home-minimal.js` / `js/track.js` / `js/home-i18n.js`；CDP `m3.mjs` 34/34（官方关卡 intro → 逐组勾选 → 完成成绩/心率/备注 → PB/金币/解锁；核心力量 +20；街机回退旧表单；金币弹窗；100m 三关 + 成绩本记录 `12.8` + 心率偏高 + PB + 全部通关奖励；刷新持久化与重开已通关关卡）；`m3i18n.mjs` 5/5（英文关卡外壳、暗黑主题、无异常/控制台错误）；截图 `m3-intro.png`、`m3-practice.png`、`m3-complete.png`、`m3-done.png`、`m3-coins.png`、`m3-sprint-done.png`、`m3-lesson-en.png`、`m3-lesson-dark.png`（已复制到 `C:/duobang/.agents/screenshots/`）。
- M4：`node --check` 通过 `js/home-lesson.js` / `js/home-tests.js` / `js/home-minimal.js` / `js/home-plan.js` / `js/track.js`；CDP `m4.mjs` 20/20（工具条、反应测试抢跑与随机信号记录、Beep Test 递减间隔/最佳/配置保留、暂停冻结计时与草稿、关闭重开恢复、继续计时并累计、保存清草稿与金币/进度）；`m3.mjs` 回归 34/34、`m3i18n.mjs` 回归 5/5（已按草稿恢复行为更新测试）；截图 `m4-home-tools.png`、`m4-reaction-intro.png`、`m4-reaction-result.png`、`m4-beep-intro.png`、`m4-beep-running.png`、`m4-beep-result.png`、`m4-paused.png`、`m4-draft-restored.png`。
- 历史：旧 9 里程碑的 M1/M2（橙色封面/三语/计划、旧版目标+项目）已验证并保留；随后按新 7 里程碑规格整理。

## 关键决策
- 开场橙色：`#FF6A00`；主页白底黑字 / 黑底白字，按钮、选中态、进度条统一橙色 `#FF6A00`
- 语言：中文 / English / Bahasa Melayu；缺失文案回退中文；`duobang:lang-changed` 驱动全站刷新
- 数据兼容：沿用 `duobang_daily_quests` + `duobang_quest_progress`，任务增加 `track`（项目 id）、`custom`、`detail`、`difficulty`、`reward`、`unit` 字段；旧数据缺失字段按默认值读取
- 官方关卡学习流程：`js/home-lesson.js` + `css/home-lesson.css`（`dbls-*` 命名空间，避免与旧 Language Lab 的 `dbl-*` 冲突）；PB 存 `duobang_home_pb_v1`
- 自定义项目元数据：`duobang_home_projects_v1`；当前项目存 `duobang_home_track_v1`
- 金币：余额沿用 `duobang_quest_coins`，记录 `duobang_coin_history_v1`；官方任务奖励按难度 10/20/30
- 计划：日历/目标沿用 `duobang_home_plan_v1`（`countdown` 可为 `null`）；社交计划 `duobang_social_plans_v1`
- 归档/提交：每个里程碑一个 commit；不暂存 `preview/*.png` 旧删除与 `.agents/`
