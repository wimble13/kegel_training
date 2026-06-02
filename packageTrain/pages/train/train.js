const {
  getStageById,
  SLOT_LABELS,
  getMinRequiredSec,
  isSessionQualified,
} = require('../../../config/training')
const { load, completeSession, isSlotComplete } = require('../../../utils/storage')
const { formatDate } = require('../../../utils/calendar')
const audio = require('../../../utils/audio')
const { applyPageSafeArea, getCapsuleMetrics } = require('../../../utils/layout')
const { applyPageTheme } = require('../../../utils/theme')
const {
  DEFAULT_SOUND_ON,
  DEFAULT_HAPTIC_ON,
  getToggleLabel,
  triggerHapticOn,
} = require('../../../utils/feedback')
const { enableKeepScreenOn } = require('../../../utils/screen')

const ACTION_PHASES = [
  { key: '收', label: '收', durMs: 2200 },
  { key: '放', label: '放', durMs: 2800 },
]

Page({
  data: {
    navTitle: '',
    remain: 0,
    display: '00:00',
    progressPercent: 0,
    actionPhase: '准备',
    paused: false,
    safeBottomRpx: 34,
    navTopRpx: 100,
    theme: 'night',
    soundOn: DEFAULT_SOUND_ON,
    soundLabel: getToggleLabel(DEFAULT_SOUND_ON),
    hapticOn: DEFAULT_HAPTIC_ON,
    hapticLabel: getToggleLabel(DEFAULT_HAPTIC_ON),
    capsulePadRpx: 200,
    isResting: false,
    restRemain: 0,
  },

  onLoad(options) {
    const m = applyPageSafeArea(this)
    this.applyTrainNavLayout(m.windowWidth)
    this.stageId = options.stage || 'basic'
    this.slot = options.slot || 'morning'
    this.plannedSec = parseInt(options.sec, 10) || 300
    this._phaseIndex = 0
    this._midRestTriggered = false
    this._remainDeadline = 0
    this._nextPhaseAt = null
    this._restUntil = 0
    this._pauseStartedAt = 0
    this._trainingStarted = false
    const today = formatDate(new Date())
    this.slotAlreadyComplete = isSlotComplete(
      load(),
      today,
      this.stageId,
      this.slot
    )
    const stage = getStageById(this.stageId)
    this.setData({
      navTitle: stage.name,
      remain: this.plannedSec,
    })
    this.updateDisplay(this.plannedSec)
    this._startCueToken = (this._startCueToken || 0) + 1
    const token = this._startCueToken
    audio.playStartCue(this.data.soundOn, () => {
      if (token !== this._startCueToken) return
      this.beginTraining()
    })
  },

  /** 开训前旁白结束后再启动倒计时与收/放（旁白不计入训练时长） */
  beginTraining() {
    if (this._trainingStarted) return
    this._trainingStarted = true
    this._remainDeadline = Date.now() + this.plannedSec * 1000
    this.firePhaseAt(Date.now())
    this.startTimer()
    this.tick()
  },

  playPhaseVoice(label) {
    if (!this.data.soundOn) return
    audio.playVoiceCue(label, true)
  },

  applySound(on) {
    this.setData({
      soundOn: on,
      soundLabel: getToggleLabel(on),
    })
    audio.setupSystemAudioOption()
    audio.setBgmEnabled(on)
    if (on && !this.data.paused) {
      audio.playBgm()
    } else {
      audio.pauseBgm()
    }
  },

  applyHaptic(on, preview) {
    this.setData({
      hapticOn: on,
      hapticLabel: getToggleLabel(on),
    })
    if (preview && on) triggerHapticOn()
  },

  applyTrainNavLayout(windowWidth) {
    const { navTopRpx, capsulePadRpx } = getCapsuleMetrics(windowWidth)
    this.setData({ navTopRpx, capsulePadRpx })
  },

  onShow() {
    applyPageTheme(this, { navTitle: '' })
    try {
      const win = wx.getWindowInfo()
      this.applyTrainNavLayout(win.windowWidth)
    } catch (e) {
      /* ignore */
    }
    audio.setupSystemAudioOption()
    if (typeof wx.hideHomeButton === 'function') {
      wx.hideHomeButton()
    }
    enableKeepScreenOn()
    this.applySound(this.data.soundOn)
    if (this._trainingStarted) {
      this.startTimer()
      this.tick()
    }
  },

  onHide() {
    // 息屏/切后台：不清理墙钟锚点，亮屏后 onShow + tick 自动追平
  },

  onUnload() {
    this._startCueToken = (this._startCueToken || 0) + 1
    this.clearTimer()
    audio.stopBgm()
    audio.stopStartCue()
    audio.stopVoice()
  },

  updateDisplay(sec) {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    const elapsed = this.plannedSec - sec
    const progressPercent =
      this.plannedSec > 0
        ? Math.min(100, Math.round((elapsed / this.plannedSec) * 100))
        : 0
    this.setData({
      display: `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
      remain: sec,
      progressPercent,
    })
  },

  /** 用户手动暂停：延后所有截止时间 */
  shiftDeadlines(ms) {
    if (!ms || ms <= 0) return
    this._remainDeadline += ms
    if (this._nextPhaseAt) this._nextPhaseAt += ms
    if (this._restUntil) this._restUntil += ms
  },

  firePhaseAt(now) {
    const phase = ACTION_PHASES[this._phaseIndex]
    this.setData({ actionPhase: phase.label })
    this.playPhaseVoice(phase.label)
    if (this.data.hapticOn) triggerHapticOn()
    this._nextPhaseAt = now + phase.durMs
    this._phaseIndex = (this._phaseIndex + 1) % ACTION_PHASES.length
  },

  syncPhases(now) {
    if (this.data.paused || this.data.isResting) return
    let guard = 0
    while (this._nextPhaseAt && now >= this._nextPhaseAt && guard < 20) {
      this.firePhaseAt(now)
      guard += 1
    }
  },

  tick() {
    if (!this._trainingStarted) return
    if (this.data.paused) return

    const now = Date.now()

    if (this._restUntil && now < this._restUntil) {
      const restRemain = Math.max(1, Math.ceil((this._restUntil - now) / 1000))
      this.setData({
        isResting: true,
        restRemain,
        actionPhase: `休息${restRemain}s`,
      })
      return
    }

    if (this._restUntil && now >= this._restUntil) {
      this._restUntil = 0
      this.setData({ isResting: false, restRemain: 0 })
      this._phaseIndex = 0
      this.firePhaseAt(now)
    }

    const remain = Math.max(0, Math.ceil((this._remainDeadline - now) / 1000))
    this.updateDisplay(remain)

    const elapsed = this.plannedSec - remain
    const mid = Math.floor(this.plannedSec / 2)
    if (
      !this._midRestTriggered &&
      this.plannedSec >= 2 &&
      elapsed >= mid &&
      !this._restUntil
    ) {
      this._midRestTriggered = true
      this._restUntil = now + 8000
      this._remainDeadline += 8000
      this.setData({
        isResting: true,
        restRemain: 8,
        actionPhase: '休息8s',
      })
      return
    }

    if (remain <= 0) {
      if (!this._ending) {
        this._ending = true
        this.finish(true)
      }
      return
    }

    this.syncPhases(now)
  },

  startTimer() {
    if (this._timer) return
    if (!this._remainDeadline) return
    this.setData({ paused: false })
    this._timer = setInterval(() => this.tick(), 1000)
  },

  clearTimer() {
    if (this._timer) {
      clearInterval(this._timer)
      this._timer = null
    }
  },

  togglePause() {
    if (!this._trainingStarted) return
    const paused = !this.data.paused
    const now = Date.now()
    if (paused) {
      this._pauseStartedAt = now
      this.setData({ paused: true })
      audio.pauseBgm()
      return
    }
    if (this._pauseStartedAt) {
      this.shiftDeadlines(now - this._pauseStartedAt)
      this._pauseStartedAt = 0
    }
    this.setData({ paused: false })
    if (this.data.soundOn) audio.playBgm()
    this.tick()
  },

  toggleVolume() {
    const on = !this.data.soundOn
    this.applySound(on)
    wx.showToast({
      title: on ? '声音已开 · 请用音量键调节' : '声音已关',
      icon: 'none',
      duration: 1600,
    })
  },

  toggleHaptic() {
    const on = !this.data.hapticOn
    this.applyHaptic(on, true)
    wx.showToast({
      title: on ? '震动已开' : '震动已关',
      icon: 'none',
      duration: 900,
    })
  },

  onPauseLongPress() {
    this.onFinishEarly()
  },

  onFinishEarly() {
    const minSec = getMinRequiredSec(this.plannedSec)
    const self = this
    wx.showModal({
      title: '结束训练',
      content: `需完成计划时长的 90% 以上才算 1 次训练（至少 ${Math.ceil(minSec / 60)} 分钟）。确定结束？`,
      success(res) {
        if (res.confirm) self.finish(false)
      },
    })
  },

  getElapsedSec() {
    if (!this._remainDeadline) {
      return Math.max(0, this.plannedSec - (this.data.remain || 0))
    }
    const remain = Math.max(
      0,
      Math.ceil((this._remainDeadline - Date.now()) / 1000)
    )
    return Math.max(0, this.plannedSec - remain)
  },

  finish(auto) {
    this.clearTimer()
    this._pauseStartedAt = 0
    this._restUntil = 0
    audio.stopBgm()
    const actualSec = auto ? this.plannedSec : this.getElapsedSec()

    if (!isSessionQualified(actualSec, this.plannedSec)) {
      const minSec = getMinRequiredSec(this.plannedSec)
      const minMin = Math.ceil(minSec / 60)
      wx.showModal({
        title: '未达到训练要求',
        content: `本次已练 ${Math.floor(actualSec / 60)} 分 ${actualSec % 60} 秒，需至少完成计划的 90%（约 ${minMin} 分钟）才计为 1 次训练。`,
        showCancel: false,
        confirmText: '继续加油',
        complete: () => wx.navigateBack(),
      })
      return
    }

    const result = completeSession(load(), {
      stageId: this.stageId,
      slot: this.slot,
      plannedSec: this.plannedSec,
      actualSec,
    })
    if (!result.ok) {
      wx.showToast({ title: '保存失败', icon: 'none' })
      return
    }
    const xp = Math.round(result.xpGain || 0)
    const url = `/packageTrain/pages/feedback/feedback?stage=${this.stageId}&slot=${this.slot}&xp=${xp}`
    const goFeedback = () => {
      wx.redirectTo({ url })
    }
    audio.playTrainFinishCue(this.data.soundOn, goFeedback)
  },
})
