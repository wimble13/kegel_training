const {
  STORAGE_KEY,
  getStageById,
  TITLES,
  isSessionQualified,
} = require('../config/training')
const { updateStreak } = require('./streak')
const { formatDate } = require('./calendar')

function createEmptyData() {
  const stages = {}
  ;['basic', 'improve', 'strengthen', 'expert'].forEach((id) => {
    stages[id] = {
      trainedDays: 0,
      consecutive: 0,
      graceUsed: false,
      lastValidDate: null,
    }
  })
  return {
    user: { code: '', nickName: '', avatarUrl: '' },
    totals: { totalSec: 0, minutes: 0, sessions: 0, days: 0, xp: 0 },
    title: TITLES[0].name,
    stages,
    dailyLog: {},
    sessions: [],
  }
}

function safeNum(v, fallback) {
  const n = Number(v)
  return isNaN(n) ? fallback : n
}

function ensureTotals(data) {
  if (!data.totals || typeof data.totals !== 'object') {
    data.totals = { totalSec: 0, minutes: 0, sessions: 0, days: 0, xp: 0 }
  }
  const t = data.totals
  t.totalSec = safeNum(t.totalSec, 0)
  t.minutes = safeNum(t.minutes, 0)
  t.sessions = safeNum(t.sessions, 0)
  t.days = safeNum(t.days, 0)
  t.xp = safeNum(t.xp, 0)
  syncMinutesFromTotalSec(t)
  return t
}

/** 累计分钟以 totalSec 为准，避免旧数据 minutes 与 totalSec 不一致 */
function syncMinutesFromTotalSec(totals) {
  const sec = safeNum(totals.totalSec, 0)
  totals.minutes = Math.floor(sec / 60)
  return totals.minutes
}

/** 首页/记录页展示用 */
function getTotalDurationText(totals) {
  const t = totals && typeof totals === 'object' ? totals : {}
  const sec = safeNum(t.totalSec, 0)
  if (sec <= 0) {
    const legacyMin = safeNum(t.minutes, 0)
    return legacyMin > 0 ? `${legacyMin}min` : '0min'
  }
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m > 0) return s > 0 ? `${m}min` : `${m}min`
  return `${s}秒`
}

function getDisplayMinutes(totals) {
  const t = totals && typeof totals === 'object' ? totals : {}
  const sec = safeNum(t.totalSec, 0)
  if (sec > 0) return Math.floor(sec / 60)
  return safeNum(t.minutes, 0)
}

/** 修复损坏的本地存档，避免 load 抛错导致页面白屏 */
function ensureDataStructure(data) {
  const empty = createEmptyData()
  if (!data.stages || typeof data.stages !== 'object') {
    data.stages = empty.stages
  } else {
    ;['basic', 'improve', 'strengthen', 'expert'].forEach((id) => {
      if (!data.stages[id] || typeof data.stages[id] !== 'object') {
        data.stages[id] = { ...empty.stages[id] }
      } else {
        const s = data.stages[id]
        s.trainedDays = safeNum(s.trainedDays, 0)
        s.consecutive = safeNum(s.consecutive, 0)
        s.graceUsed = !!s.graceUsed
        if (s.lastValidDate === undefined) s.lastValidDate = null
      }
    })
  }
  if (!data.dailyLog || typeof data.dailyLog !== 'object') {
    data.dailyLog = {}
  }
  if (!Array.isArray(data.sessions)) {
    data.sessions = []
  }
  if (!data.user || typeof data.user !== 'object') {
    data.user = empty.user
  }
  if (!data.title) data.title = empty.title
  ensureTotals(data)
  return data
}

function recomputeTotalsFromSessions(data) {
  ensureDataStructure(data)
  const sessions = data.sessions
  let totalSec = 0
  let xp = 0
  sessions.forEach((s) => {
    if (!s || typeof s !== 'object') return
    const sec = safeNum(s.actualSec, 0)
    totalSec += sec
    const stage = getStageById(s.stageId)
    xp += Math.round(sec / 60) * (stage.xpMultiplier || 1)
  })
  data.totals.totalSec = totalSec
  syncMinutesFromTotalSec(data.totals)
  data.totals.sessions = sessions.length
  data.totals.xp = Math.round(xp)
  data.totals.days = countGlobalTrainedDays(data)
  data.title = getTitleByXp(data.totals.xp)
  return data
}

function getTitleByXp(xp) {
  let title = TITLES[0].name
  TITLES.forEach((t) => {
    if (xp >= t.minXp) title = t.name
  })
  return title
}

function load() {
  try {
    const raw = wx.getStorageSync(STORAGE_KEY)
    if (raw && typeof raw === 'object' && raw.stages) {
      ensureDataStructure(raw)
      if (raw.sessions.length > 0) {
        const prevSec = safeNum(raw.totals.totalSec, -1)
        recomputeTotalsFromSessions(raw)
        if (safeNum(raw.totals.totalSec, 0) !== prevSec) {
          save(raw)
        }
      } else {
        syncMinutesFromTotalSec(raw.totals)
      }
      return raw
    }
  } catch (e) {
    console.warn('load storage', e)
  }
  const empty = createEmptyData()
  try {
    save(empty)
  } catch (err) {
    console.warn('save empty storage', err)
  }
  return empty
}

function save(data) {
  wx.setStorageSync(STORAGE_KEY, data)
}

function ensureDayLog(data, date) {
  if (!data.dailyLog[date]) data.dailyLog[date] = {}
  return data.dailyLog[date]
}

function getSlotsForStage(stageId) {
  return getStageById(stageId).slots
}

function isSlotComplete(data, date, stageId, slot) {
  const day = data.dailyLog[date]
  if (!day || typeof day !== 'object' || !day[stageId]) return false
  return !!day[stageId][slot]
}

function isDayCompleteForStage(data, date, stageId) {
  const slots = getSlotsForStage(stageId)
  return slots.every((slot) => isSlotComplete(data, date, stageId, slot))
}

function countGlobalTrainedDays(data) {
  const set = new Set()
  Object.keys(data.dailyLog || {}).forEach((date) => {
    const day = data.dailyLog[date]
    if (!day || typeof day !== 'object') return
    Object.keys(day).forEach((stageId) => {
      if (isDayCompleteForStage(data, date, stageId)) set.add(date)
    })
  })
  return set.size
}

function recomputeStageTrainedDays(data, stageId) {
  let count = 0
  Object.keys(data.dailyLog || {}).forEach((date) => {
    if (isDayCompleteForStage(data, date, stageId)) count++
  })
  if (data.stages[stageId]) {
    data.stages[stageId].trainedDays = count
  }
}

function onValidDayAdded(data, stageId, date) {
  const st = data.stages[stageId]
  if (!st) return
  const { consecutive, graceUsed } = updateStreak(
    st.consecutive || 0,
    st.graceUsed || false,
    st.lastValidDate,
    date
  )
  st.consecutive = consecutive
  st.graceUsed = graceUsed
  st.lastValidDate = date
  recomputeStageTrainedDays(data, stageId)
}

function completeSession(data, { stageId, slot, plannedSec, actualSec }) {
  if (!isSessionQualified(actualSec, plannedSec)) {
    return { data, ok: false, reason: 'insufficient_duration' }
  }

  ensureDataStructure(data)
  const date = formatDate(new Date())
  const day = ensureDayLog(data, date)
  if (!day[stageId]) {
    day[stageId] = { morning: false, noon: false, night: false }
  }
  const wasDayComplete = isDayCompleteForStage(data, date, stageId)
  const slotAlreadyDone = !!day[stageId][slot]
  if (!slotAlreadyDone) {
    day[stageId][slot] = true
  }

  const sec = Math.max(0, Math.floor(safeNum(actualSec, 0)))
  data.sessions.push({
    date,
    stageId,
    slot,
    plannedSec,
    actualSec: sec,
    completedAt: Date.now(),
  })

  const stage = getStageById(stageId)
  const xpGain = Math.round(sec / 60) * stage.xpMultiplier
  const totals = data.totals
  totals.sessions += 1
  totals.totalSec += sec
  syncMinutesFromTotalSec(totals)
  totals.xp += xpGain
  data.title = getTitleByXp(totals.xp)

  const nowDayComplete = isDayCompleteForStage(data, date, stageId)
  if (nowDayComplete && !wasDayComplete) {
    onValidDayAdded(data, stageId, date)
  }

  data.totals.days = countGlobalTrainedDays(data)
  save(data)
  return { data, ok: true, xpGain }
}

function saveSessionFeedback(data, { rating, note }) {
  ensureDataStructure(data)
  if (!data.sessions.length) return data
  const last = data.sessions[data.sessions.length - 1]
  last.feedback = {
    rating,
    note: (note || '').trim(),
    submittedAt: Date.now(),
  }
  save(data)
  return data
}

function setUserCode(data, code) {
  ensureDataStructure(data)
  data.user.code = code || ''
  save(data)
}

module.exports = {
  createEmptyData,
  load,
  save,
  ensureTotals,
  ensureDataStructure,
  syncMinutesFromTotalSec,
  getTotalDurationText,
  getDisplayMinutes,
  recomputeTotalsFromSessions,
  getTitleByXp,
  isSlotComplete,
  isDayCompleteForStage,
  completeSession,
  saveSessionFeedback,
  isSessionQualified,
  setUserCode,
  countGlobalTrainedDays,
}
