# PC肌训练 — 手机 Web 版

训练类 Web 应用：在手机浏览器中访问。包含四个训练阶段、解锁条件、训练倒计时（含暂停 / 中途休息 / 提前结束判定）、完成后反馈、训练记录与日历。

## 目录结构

```
.
├── README.md
├── docs/                          # Web 版入口（HTML + JS + CSS）
│   ├── index.html
│   ├── app.js                     # 路由 + 业务逻辑
│   ├── app.css                    # 移动端样式
│   ├── assets/
│   │   ├── audio/                 # 5 段真实 mp3 提示音
│   │   │   ├── bgm.mp3
│   │   │   ├── start.mp3
│   │   │   ├── finish.mp3
│   │   │   ├── shou.mp3
│   │   │   └── fang.mp3
│   │   ├── icons/                 # 音量图标
│   │   └── stages/                # 阶段背景
│   ├── lib/                       # 训练配置、API、存储、UI、路由
│   └── server/
│       └── data/
│           └── users.json         # GitHub Contents 维护的训练数据
├── assets/audio/                  # 原始音频备份（wav）
└── packageTrain/assets/audio/     # 原始音频备份（m4a/wav/aiff）
```

## 5 段音频对应

| 名称 | 文件 | 来源 |
| --- | --- | --- |
| 背景音乐 | `docs/assets/audio/bgm.mp3` | `packageTrain/assets/audio/bgm_train.m4a` 转码 |
| 开始提示音 | `docs/assets/audio/start.mp3` | `assets/audio/start_chime.wav` 转码 |
| 结束提示音 | `docs/assets/audio/finish.mp3` | `packageTrain/assets/audio/train_finish.m4a` 转码 |
| 「收」语音 | `docs/assets/audio/shou.mp3` | `assets/audio/voice_shou.wav` 转码 |
| 「放」语音 | `docs/assets/audio/fang.mp3` | `assets/audio/voice_fang.wav` 转码 |

> 全部经 `lame -V 2` 转 mp3，原文件保留作备份。

## 本地运行

使用 ES Module，请用本地静态服务器打开 `docs/`（不要直接双击打开 `index.html`）。

```bash
cd docs
python3 -m http.server 5173
```

然后在手机（iPhone 16）访问同一局域网下的 `http://<你的电脑IP>:5173/`。

## 数据保存（服务器端）

数据通过 **GitHub Contents API** 写入仓库的 `docs/server/data/users.json`。访问者只需要：

1. 准备一个 **GitHub Personal Access Token**（权限：`Contents: Read and write`）。
2. 在首次进入页面的弹窗里填**昵称** + **Token**。
3. 之后每次训练都会在服务器产生一次 commit，历史可在仓库 `docs/server/data/users.json` 查看。

Token 只保存在你的浏览器 `localStorage`，不会进入仓库。

### 首次在仓库里初始化 users.json

仓库根已包含空文件 `docs/server/data/users.json`（`{ "users": {} }`）。第一次 PUT 时会带上 `sha`，之后正常增量更新。

> 也可以点页面底部「**暂不连接服务器（仅本地缓存）**」按钮，仅在本地浏览器内缓存数据，不写入服务器。

## GitHub Pages

将 Pages Source 指向 `docs/` 即可。

## 功能说明

- 首页：四个训练阶段卡片（基础 / 提升 / 强化 / 达人），按前一阶段累计 / 连续训练天数解锁。
- 阶段页：选择时段（晨 / 午 / 晚），查看建议天数、已训练天数，点击卡片开始训练。
- 训练页：水波进度环、动作提示（收 / 放）、倒计时、暂停 / 继续、声音 / 震动开关、提前结束（长按暂停键）。
- 反馈页：训练结束后填写感受（轻松 / 适中 / 困难）和心得（至少 15 字）。
- 记录页：累计时长、次数、天数、经验值与当月训练日历。

## 浏览器适配

- 主要面向 iPhone 16（iOS Safari）移动端访问，已处理全面屏安全区（`env(safe-area-inset-*)`）。
- iOS Safari 要求用户先有一次手势才会播放音频；进入训练页首次点击任意按钮即解锁后续音频播放。
