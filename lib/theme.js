/** 按本地时间区分白天 / 夜间主题（6:00–18:00 为白天） */
const DAY_START = 6
const DAY_END = 18

export function getTimeTheme() {
  const h = new Date().getHours()
  return h >= DAY_START && h < DAY_END ? 'day' : 'night'
}

export function applyThemeToBody(themeId) {
  const t = themeId || getTimeTheme()
  document.body.classList.toggle('theme-day', t === 'day')
  document.body.classList.toggle('theme-night', t !== 'day')
  return t
}

