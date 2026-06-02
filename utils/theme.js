/** 按本地时间区分白天 / 夜间主题（6:00–18:00 为白天） */
const DAY_START = 6
const DAY_END = 18

const THEMES = {
  day: {
    id: 'day',
    pageBg: '#faf6ed',
    navBg: '#faf6ed',
    navFront: '#000000',
    textPrimary: '#3d3428',
    textSecondary: 'rgba(61, 52, 40, 0.65)',
    textMuted: 'rgba(61, 52, 40, 0.45)',
    accent: '#c17f24',
    accentBlue: '#8b6914',
    cardOverlay: 'rgba(255, 252, 245, 0.55)',
    cardOverlayLocked: 'rgba(245, 238, 220, 0.75)',
    slotActive: '#d97706',
    trainBg: '#fff9eb',
    stageCardGlow: 'linear-gradient(180deg, rgba(255, 236, 180, 0.5) 0%, transparent 100%)',
    stageCardBottom: 'rgba(255, 250, 235, 0.92)',
  },
  night: {
    id: 'night',
    pageBg: '#121820',
    navBg: '#121820',
    navFront: '#ffffff',
    textPrimary: '#ffffff',
    textSecondary: 'rgba(255, 255, 255, 0.65)',
    textMuted: 'rgba(255, 255, 255, 0.4)',
    accent: '#e85d5d',
    accentBlue: '#6eb5ff',
    cardOverlay: 'rgba(0, 0, 0, 0.35)',
    cardOverlayLocked: 'rgba(0, 0, 0, 0.55)',
    slotActive: '#e85d5d',
    trainBg: '#0a0e14',
    stageCardGlow: 'linear-gradient(180deg, rgba(255, 200, 120, 0.25) 0%, transparent 100%)',
    stageCardBottom: 'rgba(0, 0, 0, 0.5)',
  },
}

function getTimeTheme() {
  const h = new Date().getHours()
  return h >= DAY_START && h < DAY_END ? 'day' : 'night'
}

function getThemeTokens(themeId) {
  return THEMES[themeId] || THEMES.night
}

function applyPageTheme(page, options = {}) {
  const themeId = options.themeId || getTimeTheme()
  const t = getThemeTokens(themeId)
  const navTitle = options.navTitle

  if (navTitle) {
    wx.setNavigationBarTitle({ title: navTitle })
  }
  wx.setNavigationBarColor({
    frontColor: t.navFront,
    backgroundColor: t.navBg,
    animation: { duration: 200, timingFunc: 'easeIn' },
  })

  page.setData({
    theme: themeId,
    themeTokens: t,
  })
  return t
}

module.exports = {
  getTimeTheme,
  getThemeTokens,
  applyPageTheme,
  THEMES,
}
