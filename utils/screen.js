/** 小程序前台使用时保持屏幕常亮（无法阻止用户手动锁屏） */
function enableKeepScreenOn() {
  if (typeof wx.setKeepScreenOn !== 'function') return
  try {
    wx.setKeepScreenOn({ keepScreenOn: true })
  } catch (e) {
    console.warn('setKeepScreenOn', e)
  }
}

function releaseKeepScreenOn() {
  if (typeof wx.setKeepScreenOn !== 'function') return
  try {
    wx.setKeepScreenOn({ keepScreenOn: false })
  } catch (e) {
    console.warn('setKeepScreenOn off', e)
  }
}

module.exports = {
  enableKeepScreenOn,
  releaseKeepScreenOn,
}
