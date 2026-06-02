# PC肌训练 — 微信小程序 Demo

## 运行

1. 用 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html) 打开本项目目录。
2. 使用测试号或配置好的 AppID 编译预览。
3. 首页选择阶段 → 阶段页选时段 → 点击卡片开始倒计时训练 → 「记录」查看统计与日历。

## 配置

修改 [`config/training.js`](config/training.js) 可调整：

- 各阶段训练时长（秒）
- 解锁天数阈值
- 经验系数与称号阶梯

## 文档

产品需求见 [`docs/PRD-PC肌训练.md`](docs/PRD-PC肌训练.md)。

## 布局适配

- 已针对 iPhone 全面屏（含 iPhone 16）处理底部安全区与动态高度，见 `utils/layout.js`、`styles/layout.wxss`。
- 首页阶段卡片高度、阶段页训练卡片高度会随 `windowHeight` 自动计算。

## 说明

- 数据保存在本地 `pcmuscle_v1`，`wx.login` 仅保存 code 占位。
- 背景音乐需自行在 `assets/audio/` 添加 mp3 并在 `utils/audio.js` 传入路径；无文件时计时功能仍可用。
- 不包含截图中的社交人数展示。
