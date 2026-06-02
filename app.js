const { STORAGE_KEY } = require('./config/training')
const { load, createEmptyData, save, setUserCode } = require('./utils/storage')
const { getTimeTheme, getThemeTokens } = require('./utils/theme')
const { setupSystemAudioOption } = require('./utils/audio')
const { releaseKeepScreenOn } = require('./utils/screen')

App({
  onLaunch() {
    setupSystemAudioOption()
    try {
      load()
    } catch (e) {
      console.warn('app launch load', e)
      try {
        save(createEmptyData())
      } catch (err) {
        console.warn('app launch save', err)
      }
    }

    const t = getThemeTokens(getTimeTheme())
    wx.setNavigationBarColor({
      frontColor: t.navFront,
      backgroundColor: t.navBg,
    })

    wx.login({
      success: (res) => {
        if (res.code) {
          const data = load()
          setUserCode(data, res.code)
        }
      },
    })
  },

  onShow() {
    // 从后台回到小程序时，由当前页 onShow 再次开启常亮
  },

  onHide() {
    releaseKeepScreenOn()
  },

  globalData: {
    userInfo: null,
  },
})
