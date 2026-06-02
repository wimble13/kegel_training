const {
  getStageById,
  getStageGradient,
  SLOT_LABELS,
  parseDurationDisplay,
} = require('../../config/training')
const { load, isSlotComplete, isDayCompleteForStage } = require('../../utils/storage')
const { formatDate } = require('../../utils/calendar')
const { applyPageSafeArea } = require('../../utils/layout')
const { applyPageTheme, getTimeTheme } = require('../../utils/theme')
const {
  isStageUnlocked,
  getUnlockRulesText,
} = require('../../utils/unlock')
const { enableKeepScreenOn } = require('../../utils/screen')

Page({
  data: {
    stage: null,
    slot: 'morning',
    cardTitle: '',
    durationText: '',
    recommendDays: '',
    trainedDays: 0,
    completed: {},
    todayComplete: false,
    stageCardHeightRpx: 560,
    safeBottomRpx: 34,
    theme: 'night',
  },

  onLoad(options) {
    applyPageSafeArea(this)
    const id = (options && options.id) || ''
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 500)
      return
    }
    const data = load()
    if (!isStageUnlocked(id, data)) {
      const stage = getStageById(id)
      wx.showModal({
        title: `${stage.name} · 未解锁`,
        content: getUnlockRulesText(id, data),
        showCancel: false,
        confirmText: '知道了',
        complete: () => wx.navigateBack(),
      })
      return
    }
    const stage = getStageById(id)
    this.stageId = id
    this.setData({
      stage,
      slot: stage.slots[0],
      recommendDays: stage.recommendDays,
    })
    this.refresh()
  },

  onShow() {
    enableKeepScreenOn()
    if (!this.stageId) return
    applyPageSafeArea(this)
    const stage = getStageById(this.stageId)
    applyPageTheme(this, { navTitle: stage.name })
    this.refresh()
  },

  refresh() {
    if (!this.stageId) return
    const data = load()
    const stageId = this.stageId
    const stage = getStageById(stageId)
    const theme = getTimeTheme()
    const stageView = {
      ...stage,
      gradient: getStageGradient(stage, theme),
    }
    const slot = this.data.slot
    const date = formatDate(new Date())
    const day = data.dailyLog[date] || {}
    const stageDay = day[stageId] || {}
    const completed = {}
    stage.slots.forEach((s) => {
      completed[s] = isSlotComplete(data, date, stageId, s)
    })
    const sec = stage.durations[slot] || 0
    const trainedDays = (data.stages[stageId] && data.stages[stageId].trainedDays) || 0
    this.setData({
      stage: stageView,
      cardTitle: `${stage.name}·${SLOT_LABELS[slot]}`,
      durationText: parseDurationDisplay(sec),
      trainedDays,
      completed,
      todayComplete: isDayCompleteForStage(data, date, stageId),
      slotComplete: isSlotComplete(data, date, stageId, slot),
      plannedSec: sec,
    })
  },

  onSlotChange(e) {
    this.setData({ slot: e.detail.slot })
    this.refresh()
  },

  goRecord() {
    wx.navigateTo({ url: '/pages/record/record' })
  },

  onCardTap() {
    const { slot, plannedSec } = this.data
    if (!plannedSec) return
    wx.navigateTo({
      url: `/packageTrain/pages/train/train?stage=${this.stageId}&slot=${slot}&sec=${plannedSec}`,
    })
  },
})
