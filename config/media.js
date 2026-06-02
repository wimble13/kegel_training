/**
 * 媒体资源（符合微信性能规范：单文件 <2MB，音频建议 >200KB 用 CDN）
 * @see https://developers.weixin.qq.com/community/develop/doc/00040e5a0846706e893dcc24256009
 */

/** 训练 BGM 网络地址；留空则使用分包内 bgm_train.m4a */
const TRAIN_BGM_URL = ''

module.exports = {
  TRAIN_BGM_URL,
}
