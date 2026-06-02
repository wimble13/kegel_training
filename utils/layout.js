/**
 * 布局度量：适配 iPhone 全面屏 / 灵动岛 / 底部 Home 指示条
 * 设计基准宽 750rpx = windowWidth
 */
function getLayoutMetrics() {
  let win = {}
  try {
    win = wx.getWindowInfo()
  } catch (e) {
    win = wx.getSystemInfoSync()
  }

  const windowWidth = win.windowWidth || 390
  const windowHeight = win.windowHeight || 844
  const screenHeight = win.screenHeight || windowHeight
  const safeArea = win.safeArea || {
    bottom: screenHeight,
    top: win.statusBarHeight || 44,
  }

  const safeBottomPx = Math.max(0, screenHeight - safeArea.bottom)
  const pxToRpx = 750 / windowWidth

  const windowHRpx = Math.floor(windowHeight * pxToRpx)
  const safeBottomRpx = Math.ceil(safeBottomPx * pxToRpx)
  const safeBottomPxFinal = safeBottomPx || 34

  // 阶段页：导航栏下方留给时段选择器 + 底链 + 安全区
  const stageChromeRpx = 320 + safeBottomRpx
  const stageCardHeightRpx = Math.max(
    480,
    Math.min(680, windowHRpx - stageChromeRpx)
  )

  // 首页：四张卡片均分剩余高度
  const homeHeaderRpx = 200
  const homeCardGapRpx = 24
  const homeListRpx = windowHRpx - homeHeaderRpx - safeBottomRpx - 24
  const homeCardHeightRpx = Math.max(
    152,
    Math.floor((homeListRpx - homeCardGapRpx * 3) / 4)
  )

  const statusBarPx = win.statusBarHeight || 44
  const statusBarRpx = Math.ceil(statusBarPx * pxToRpx)
  const navBarRpx = statusBarRpx + 88

  return {
    windowWidth,
    windowHeight,
    windowHRpx,
    statusBarRpx,
    navBarRpx,
    safeBottomPx: safeBottomPxFinal,
    safeBottomRpx,
    stageCardHeightRpx,
    homeCardHeightRpx,
    pagePaddingBottom: `calc(24rpx + ${safeBottomPxFinal}px)`,
    isIOS: (win.platform || '').toLowerCase() === 'ios',
  }
}

function applyPageSafeArea(page, extra = {}) {
  const m = getLayoutMetrics()
  page.setData({
    layout: m,
    safeBottomRpx: m.safeBottomRpx,
    statusBarRpx: m.statusBarRpx,
    navBarRpx: m.navBarRpx,
    homeCardHeightRpx: m.homeCardHeightRpx,
    stageCardHeightRpx: m.stageCardHeightRpx,
    ...extra,
  })
  return m
}

/**
 * 自定义顶栏：标题落在胶囊/灵动岛下方（iPhone 14+ / 16 等）
 */
function getCapsuleMetrics(windowWidth) {
  const width = windowWidth || 390
  const pxToRpx = 750 / width
  let win = {}
  try {
    win = wx.getWindowInfo()
  } catch (e) {
    win = wx.getSystemInfoSync()
  }

  const safeTop =
    (win.safeArea && win.safeArea.top) || win.statusBarHeight || 44

  let menuBottom = safeTop + 32
  let capsulePadPx = 96
  try {
    const menu = wx.getMenuButtonBoundingClientRect()
    if (menu && menu.bottom > 0) menuBottom = menu.bottom
    if (menu && menu.left > 0) capsulePadPx = width - menu.left + 8
  } catch (e) {
    /* 开发者工具可能无胶囊 */
  }

  const navTopPx = Math.max(menuBottom + 10, safeTop + 16)
  return {
    navTopRpx: Math.ceil(navTopPx * pxToRpx),
    capsulePadRpx: Math.ceil(capsulePadPx * pxToRpx),
  }
}

module.exports = {
  getLayoutMetrics,
  applyPageSafeArea,
  getCapsuleMetrics,
}
