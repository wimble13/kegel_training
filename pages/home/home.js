const { STAGES, getStageById, getStageGradient } = require('../../config/training')
const { load, getTotalDurationText } = require('../../utils/storage')
const { applyPageSafeArea } = require('../../utils/layout')
const {
  isStageUnlocked,
  getUnlockRulesText,
  getStageProgress,
} = require('../../utils/unlock')
const { applyPageTheme, getTimeTheme } = require('../../utils/theme')
const { enableKeepScreenOn } = require('../../utils/screen')

Page({
  data: {
    totalDurationText: '0min',
    stages: [],
    progressMap: {},
    homeCardHeightRpx: 168,
    safeBottomRpx: 34,
    theme: 'night',
  },

  onLoad() {
    applyPageSafeArea(this)
  },

  onShow() {
    enableKeepScreenOn()
    applyPageSafeArea(this)
    applyPageTheme(this, { navTitle: 'PC肌训练' })
    this.refresh()
  },

  refresh() {
    const data = load()
    const progressMap = {}
    STAGES.forEach((s) => {
      progressMap[s.id] = getStageProgress(s.id, data)
    })
    const theme = getTimeTheme()
    const stages = STAGES.map((s) => ({
      ...s,
      locked: !isStageUnlocked(s.id, data),
      gradient: getStageGradient(s, theme),
    }))
    this.setData({
      totalDurationText: getTotalDurationText(data.totals),
      stages,
      progressMap,
      _data: data,
    })
  },

  goRecord() {
    wx.navigateTo({ url: '/pages/record/record' })
  },

  onStageTap(e) {
    const stageId = e.detail && e.detail.stageId
    if (!stageId) return
    const data = this.data._data || load()
    if (!isStageUnlocked(stageId, data)) {
      this.showUnlockModal(stageId, data)
      return
    }
    wx.navigateTo({ url: `/pages/stage/stage?id=${stageId}` })
  },

  onStageLocked(e) {
    const stageId = e.detail && e.detail.stageId
    if (!stageId) return
    const data = this.data._data || load()
    this.showUnlockModal(stageId, data)
  },

  showUnlockModal(stageId, data) {
    const stage = getStageById(stageId)
    wx.showModal({
      title: `${stage.name} · 未解锁`,
      content: getUnlockRulesText(stageId, data),
      showCancel: false,
      confirmText: '知道了',
    })
  },
})
