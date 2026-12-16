# Duobang

田径与体能闯关学习网站，模仿 Duolingo 一关一关完成；支持自定义训练菜单、PB 记录、金币与计划分享。

## 当前状态
- MVP 开发中（DSH Agent 持续迭代）
- 部署目标：GitHub → Netlify 自动部署
- 详细规格见 `DUOBANG_SPEC.md`
- 当前进度与交接见 `HANDOFF.md`

## 核心功能（规划/开发中）
- 首次打开：满屏橙色 `duobang` 欢迎页 + 内嵌语言选择 + 教程可跳过
- 主页：极简任务路径，当前关卡首屏可见，点击直接开始练习
- 项目切换：默认体能 / 100m，可添加田径项目
- 学习闭环：图文 + 外链视频 → 打勾/计时/反应测试 → 完成解锁 → 金币 + PB
- 自定义训练菜单与计划分享
- 白底黑字 / 黑底白字主题，按钮统一橙色 `#FF6A00`
- 吉祥物：Sang Kancil（Kanci / 小K）

## 技术
- 纯前端静态网站：HTML / CSS / JavaScript
- 数据暂存浏览器 `localStorage` / `IndexedDB`
- 部署：GitHub + Netlify

## 开发规范
- 每完成一个小功能立即 `git commit` / `git push`
- 更新 `HANDOFF.md`
- 额度或任务中断后，先读 `DUOBANG_SPEC.md` 和 `HANDOFF.md` 再继续

## 手机测试
- 通过 Netlify 的 HTTPS 网址访问
- 震动、传感器、摄像头需 HTTPS 与用户授权
