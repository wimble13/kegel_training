/**
 * 训练数据存储（v3）：
 * - 全部保存在浏览器 localStorage，不再上传任何服务器
 * - 数据字段（每个昵称一个 summary）：
 *   {
 *     name, updatedAt,
 *     totalSec, minutes, sessions, days, xp,
 *     title,
 *     stages: { basic:{trainedDays,consecutive,lastValidDate}, improve:..., strengthen:..., expert:... },
 *     dailyLog: { 'YYYY-MM-DD': { stageId: { morning, noon, night } } }
 *   }
 */

import { STORAGE_KEY } from './training.js'
import { formatDate } from './calendar.js'
import { updateStreak } from './streak.js'
import { getUserName } from './config.js'

const LOCAL_KEY = STORAGE_KEY || 'kegel_data_v1'

function emptyStages() {
  return ['basic', 'improve', 'strengthen', 'expert'].reduce((acc, id) => {
    acc[id] = {
      trainedDays: 0,
      consecutive: 0,
      graceUsed: false,
      lastValidDate: null,
    }
    return acc
  }, {})
}

export function createEmptySummary(name) {
  return {
    name,
    updatedAt: 0,
    totalSec: 0,
    minutes: 0,
    sessions: 0,
    days: 0,
    xp: 0,
    title: '初习之路',
    stages: emptyStages(),
    dailyLog: {},
  }
}

function safeNum(v, fb) {
  const n = Number(v)
  return Number.isNaN(n) ? fb : n
}

export function ensureSummary(summary, name) {
  const base = createEmptySummary(name)
  if (!summary || typeof summary !== 'object') return base
  const out = { ...base, ...summary }
  out.totalSec = safeNum(out.totalSec, 0)
  out.minutes = Math.floor(out.totalSec / 60)
  out.sessions = safeNum(out.sessions, 0)
  out.days = safeNum(out.days, 0)
  out.xp = safeNum(out.xp, 0)
  if (!out.stages || typeof out.stages !== 'object') out.stages = base.stages
  ;['basic', 'improve', 'strengthen', 'expert'].forEach((id) => {
    if (!out.stages[id] || typeof out.stages[id] !== 'object') {
      out.stages[id] = { ...base.stages[id] }
    } else {
      const s = out.stages[id]
      s.trainedDays = safeNum(s.trainedDays, 0)
      s.consecutive = safeNum(s.consecutive, 0)
      s.graceUsed = !!s.graceUsed
      if (s.lastValidDate === undefined) s.lastValidDate = null
    }
  })
  if (!out.dailyLog || typeof out.dailyLog !== 'object') out.dailyLog = {}
  if (!out.title) out.title = '初习之路'
  return out
}

function readLocal(name) {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    if (!raw) return null
    const obj = JSON.parse(raw)
    if (obj && obj.users && obj.users[name]) return obj.users[name]
  } catch (e) {
    /* ignore */
  }
  return null
}

function writeLocal(name, summary) {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    const base = raw ? safeParse(raw) : { users: {} }
    if (!base.users || typeof base.users !== 'object') base.users = {}
    base.users[name] = summary
    base.updatedAt = Date.now()
    localStorage.setItem(LOCAL_KEY, JSON.stringify(base))
  } catch (e) {
    /* ignore */
  }
}

function safeParse(raw) {
  try {
    const obj = JSON.parse(raw)
    return obj && typeof obj === 'object' ? obj : { users: {} }
  } catch (e) {
    return { users: {} }
  }
}

function countGlobalTrainedDays(summary) {
  const set = new Set()
  Object.keys(summary.dailyLog || {}).forEach((date) => {
    const day = summary.dailyLog[date]
    if (!day || typeof day !== 'object') return
    Object.keys(day).forEach((stageId) => {
      if (isDayCompleteForStage(summary, date, stageId)) set.add(date)
    })
  })
  return set.size
}

function isDayCompleteForStage(summary, date, stageId) {
  return getSlotsForStage(stageId).every((slot) => isSlotComplete(summary, date, stageId, slot))
}

function isSlotComplete(summary, date, stageId, slot) {
  const day = summary.dailyLog[date]
  if (!day || !day[stageId]) return false
  return !!day[stageId][slot]
}

function getSlotsForStage(stageId) {
  return {
    basic: ['morning', 'night'],
    improve: ['morning', 'noon', 'night'],
    strengthen: ['morning', 'noon', 'night'],
    expert: ['morning', 'noon', 'night'],
  }[stageId] || []
}

function recomputeStageTrainedDays(summary, stageId) {
  let count = 0
  Object.keys(summary.dailyLog || {}).forEach((date) => {
    if (isDayCompleteForStage(summary, date, stageId)) count++
  })
  if (summary.stages[stageId]) summary.stages[stageId].trainedDays = count
}

function onValidDayAdded(summary, stageId, date) {
  const st = summary.stages[stageId]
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
  recomputeStageTrainedDays(summary, stageId)
}

function getTitleByXp(xp) {
  const tiers = [
    { minXp: 0, name: '初习之路' },
    { minXp: 500, name: '稳步前行' },
    { minXp: 1500, name: '精进不休' },
    { minXp: 3000, name: '凌云壮志' },
    { minXp: 4500, name: '达人风范' },
  ]
  let title = tiers[0].name
  tiers.forEach((t) => {
    if (xp >= t.minXp) title = t.name
  })
  return title
}

function getStageMultipliers() {
  return {
    basic: 1.0,
    improve: 1.2,
    strengthen: 1.5,
    expert: 2.0,
  }
}

function ensureDayLog(summary, date) {
  if (!summary.dailyLog[date]) summary.dailyLog[date] = {}
  return summary.dailyLog[date]
}

/** 同步加载：localStorage 读出，无则返回空 summary */
export function load() {
  const name = (getUserName() || '').trim() || '__anon__'
  return ensureSummary(readLocal(name), name)
}

/** 兼容历史命名：之前是异步刷新，现在直接走本地同步加载 */
export function refresh() {
  return load()
}

/** 完成一次训练：本地累加并写回 localStorage */
export function completeSession(payload) {
  const { stageId, slot, plannedSec, actualSec, isSessionQualified } = payload
  if (typeof isSessionQualified === 'function' && !isSessionQualified(actualSec, plannedSec)) {
    return { ok: false, reason: 'insufficient_duration' }
  }
  const name = (getUserName() || '').trim() || '__anon__'
  const summary = ensureSummary(readLocal(name), name)
  const date = formatDate(new Date())
  const day = ensureDayLog(summary, date)
  if (!day[stageId]) day[stageId] = { morning: false, noon: false, night: false }
  const wasDayComplete = isDayCompleteForStage(summary, date, stageId)
  if (!day[stageId][slot]) day[stageId][slot] = true
  const sec = Math.max(0, Math.floor(safeNum(actualSec, 0)))
  const multipliers = getStageMultipliers()
  const xpGain = Math.round(sec / 60) * (multipliers[stageId] || 1)
  summary.totalSec += sec
  summary.minutes = Math.floor(summary.totalSec / 60)
  summary.sessions += 1
  summary.xp += xpGain
  summary.title = getTitleByXp(summary.xp)
  if (!wasDayComplete && isDayCompleteForStage(summary, date, stageId)) {
    onValidDayAdded(summary, stageId, date)
  }
  summary.days = countGlobalTrainedDays(summary)
  summary.updatedAt = Date.now()
  writeLocal(name, summary)
  return { ok: true, xpGain, data: summary }
}

export function saveSessionFeedback({ rating, note }) {
  const name = (getUserName() || '').trim() || '__anon__'
  const summary = ensureSummary(readLocal(name), name)
  summary.lastFeedback = { rating, note: (note || '').trim(), at: Date.now() }
  summary.updatedAt = Date.now()
  writeLocal(name, summary)
  return summary
}

export function isSlotCompleteSync(summary, date, stageId, slot) {
  return isSlotComplete(summary, date, stageId, slot)
}

export function isDayCompleteForStageSync(summary, date, stageId) {
  return isDayCompleteForStage(summary, date, stageId)
}

// 兼容历史命名：app.js 中按同步名调用
export { isSlotCompleteSync as isSlotComplete }
export { isDayCompleteForStageSync as isDayCompleteForStage }

/** 展示用：累计时长文本 */
export function getTotalDurationText(totals) {
  if (!totals) return '0min'
  const sec = safeNum(totals.totalSec, 0)
  if (sec <= 0) {
    const m = safeNum(totals.minutes, 0)
    return m > 0 ? `${m}min` : '0min'
  }
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m > 0) return `${m}min`
  return `${s}秒`
}

export { STORAGE_KEY }
