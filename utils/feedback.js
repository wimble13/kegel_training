/**
 * 训练页音量 / 震动：开、关（图标固定；音量开时跟系统音量键）
 */
const DEFAULT_SOUND_ON = true
const DEFAULT_HAPTIC_ON = true
const HAPTIC_ON_TYPE = 'medium'

function getToggleLabel(on) {
  return on ? '开' : '关'
}

function triggerHapticOn() {
  try {
    wx.vibrateShort({ type: HAPTIC_ON_TYPE })
  } catch (e) {
    console.warn('vibrate', e)
  }
}

module.exports = {
  DEFAULT_SOUND_ON,
  DEFAULT_HAPTIC_ON,
  getToggleLabel,
  triggerHapticOn,
}
