const { load, getTotalDurationText } = require('../../utils/storage')
const { formatDate, getTrainedDatesFromLog } = require('../../utils/calendar')
const { applyPageSafeArea } = require('../../utils/layout')
const { applyPageTheme } = require('../../utils/theme')
const { enableKeepScreenOn } = require('../../utils/screen')

Page({
  data: {
    durationText: '0min',
    sessions: 0,
    days: 0,
    xp: 0,
    title: '',
    year: 2026,
    month: 5,
    trainedDates: [],
    todayStr: '',
    collapsed: false,
    safeBottomRpx: 34,
    theme: 'night',
  },

  onLoad() {
    applyPageSafeArea(this)
  },

  onShow() {
    enableKeepScreenOn()
    applyPageSafeArea(this)
    applyPageTheme(this, { navTitle: '训练记录' })
    const data = load()
    const now = new Date()
    const todayStr = formatDate(now)
    const trainedDates = getTrainedDatesFromLog(data.dailyLog)
    this.setData({
      durationText: getTotalDurationText(data.totals),
      sessions: data.totals.sessions || 0,
      days: data.totals.days || 0,
      xp: data.totals.xp || 0,
      title: data.title || '初习之路',
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      trainedDates,
      todayStr,
    })
  },

  onCalendarToggle() {
    this.setData({ collapsed: !this.data.collapsed })
  },
})
