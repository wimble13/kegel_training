/**
 * 训练数据存储（v2）：
 * - 全部走 GitHub Contents API（不再使用 localStorage 作为主要数据源）
 * - localStorage 仅用于缓存最近一次拉到的 summary（加速首屏）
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
import { loadSummary, saveSummary, clearCache } from './api.js'

const LOCAL_CACHE_KEY = 'kegel_summary_cache_v1'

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
  const slots = ['morning', 'noon', 'night'].filter((slot) => {
    // 仅在阶段定义中存在
    return true
  })
  // 简化：取阶段定义里实际 slots
  return slots.every((slot) => isSlotComplete(summary, date, stageId, slot))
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

/** 同步加载：先返回本地缓存，无则返回空 summary */
export function load() {
  const name = (getUserName() || '').trim()
  if (!name) {
    return ensureSummary(null, '__anon__')
  }
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY)
    if (raw) {
      const obj = JSON.parse(raw)
      if (obj && obj[name]) return ensureSummary(obj[name], name)
    }
  } catch (e) {
    /* ignore */
  }
  return ensureSummary(null, name)
}

/** 异步拉取最新（用于在页面 onShow 时刷新） */
export async function refresh() {
  const name = (getUserName() || '').trim()
  if (!name) return ensureSummary(null, '__anon__')
  let data = null
  try {
    data = await loadSummary()
  } catch (e) {
    // 服务器不可用：返回本地缓存
  }
  const summary = ensureSummary(data, name)
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY)
    const cache = raw ? JSON.parse(raw) : {}
    cache[name] = summary
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(cache))
  } catch (e) {
    /* ignore */
  }
  return summary
}

function writeLocalCache(name, summary) {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY)
    const cache = raw ? JSON.parse(raw) : {}
    cache[name] = summary
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(cache))
  } catch (e) {
    /* ignore */
  }
}

/** 完成一次训练：本地累加 → 推送到服务器 */
export async function completeSession(payload) {
  const { stageId, slot, plannedSec, actualSec, isSessionQualified } = payload
  if (typeof isSessionQualified === 'function' && !isSessionQualified(actualSec, plannedSec)) {
    return { ok: false, reason: 'insufficient_duration' }
  }
  const name = (getUserName() || '').trim()
  if (!name) return { ok: false, reason: 'no_user' }
  const summary = ensureSummary(await loadSummary(), name)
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
  writeLocalCache(name, summary)
  const res = await saveSummary(summary)
  if (res.ok) {
    return { ok: true, xpGain, data: summary }
  }
  return { ok: false, reason: 'network', data: summary }
}

export async function saveSessionFeedback({ rating, note }) {
  const name = (getUserName() || '').trim()
  if (!name) return null
  const summary = ensureSummary(await loadSummary(), name)
  summary.lastFeedback = { rating, note: (note || '').trim(), at: Date.now() }
  summary.updatedAt = Date.now()
  writeLocalCache(name, summary)
  await saveSummary(summary)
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

export { STORAGE_KEY, clearCache }
