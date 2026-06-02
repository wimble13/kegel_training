# 训练分包音频

`bgm_train.m4a`：训练页循环 BGM。

`train_finish.m4a`：训练倒计时结束后、跳转感受页前播放（约 4 秒）。

- 单文件不得超过 **2MB**（否则上传报 80051）
- 官方建议超过 **200KB** 时使用 CDN：在根目录 `config/media.js` 填写 `TRAIN_BGM_URL`

替换 BGM 后请重新编译；若仍超限，用较低码率导出或改用网络地址。
