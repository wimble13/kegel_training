# 主包音频（建议单文件 <200KB）

| 文件 | 说明 |
|------|------|
| `voice_shou.wav` / `voice_fang.wav` | 收 / 放 语音提示 |
| `start_chime.wav` | 训练开始提示音 |

## 训练背景音乐（>200KB）

按[微信性能优化指南](https://developers.weixin.qq.com/community/develop/doc/00040e5a0846706e893dcc24256009)，大体积音频应放 **CDN**，在 `config/media.js` 配置 `TRAIN_BGM_URL`。

未配置 URL 时，使用分包 `packageTrain/assets/audio/bgm_train.m4a`（须 **<2MB**，建议压缩）。
