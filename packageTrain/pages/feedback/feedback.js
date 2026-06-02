const { getStageById, SLOT_LABELS } = require('../../../config/training')
const { load, saveSessionFeedback } = require('../../../utils/storage')
const { applyPageSafeArea } = require('../../../utils/layout')
const audio = require('../../../utils/audio')

const RATINGS = [
  { id: 'easy', label: '十分轻松', face: '☺' },
  { id: 'moderate', label: '适中', face: '◔' },
  { id: 'hard', label: '十分困难', face: '☹' },
]

Page({
  data: {
    stageLine: '',
    xp: 0,
    ratings: RATINGS,
    rating: 'moderate',
    note: '',
    noteLen: 0,
    statusBarRpx: 44,
    safeBottomRpx: 34,
  },

  onLoad(options) {
    applyPageSafeArea(this)
    const stageId = options.stage || 'basic'
    const slot = options.slot || 'morning'
    const xp = parseInt(options.xp, 10) || 0
    const stage = getStageById(stageId)
    const slotLabel = SLOT_LABELS[slot] || slot
    this.stageId = stageId
    this.setData({
      stageLine: `${stage.name}·${slotLabel}`,
      xp,
    })
  },

  onShow() {
    audio.setupSystemAudioOption()
  },

  onUnload() {
    audio.stopBgm()
  },

  pickRating(e) {
    const rating = e.currentTarget.dataset.id
    if (!rating) return
    this.setData({ rating })
  },

  onNoteInput(e) {
    const note = (e.detail && e.detail.value) || ''
    this.setData({ note, noteLen: note.length })
  },

  onBack() {
    wx.redirectTo({ url: `/pages/stage/stage?id=${this.stageId}` })
  },

  onSubmit() {
    const { rating, note } = this.data
    if (!rating) {
      wx.showToast({ title: '请选择训练感受', icon: 'none' })
      return
    }
    const trimmed = (note || '').trim()
    if (trimmed.length > 0 && trimmed.length < 15) {
      wx.showToast({ title: '心得至少 15 个字', icon: 'none' })
      return
    }

    const data = load()
    saveSessionFeedback(data, { rating, note: trimmed })
    wx.redirectTo({ url: `/pages/stage/stage?id=${this.stageId}` })
  },
})
