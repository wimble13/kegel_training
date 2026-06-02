const { getStageById, STAGES } = require('../config/training')

function isStageUnlocked(stageId, data) {
  const stage = getStageById(stageId)
  const u = stage.unlock
  if (!u || u.type === 'default') return true
  if (u.type === 'prevCumulative') {
    const prev = data.stages[u.stage] || {}
    return (prev.trainedDays || 0) >= u.days
  }
  if (u.type === 'prevStreakOrCumulative') {
    const prev = data.stages[u.stage] || {}
    return (
      (prev.consecutive || 0) >= u.streak ||
      (prev.trainedDays || 0) >= u.cumulative
    )
  }
  return false
}

function getUnlockRulesText(stageId, data) {
  const stage = getStageById(stageId)
  const hint = getUnlockHint(stageId, data)
  const lines = [hint, '', '本阶段训练规则：', stage.rules]
  return lines.filter(Boolean).join('\n')
}

function getUnlockHint(stageId, data) {
  const stage = getStageById(stageId)
  const u = stage.unlock
  if (!u || u.type === 'default') return ''
  if (u.type === 'prevCumulative') {
    const prev = data.stages[u.stage] || {}
    const left = Math.max(0, u.days - (prev.trainedDays || 0))
    const prevName = getStageById(u.stage).name
    return `完成${prevName}累计 ${u.days} 天（还差 ${left} 天）`
  }
  if (u.type === 'prevStreakOrCumulative') {
    const prev = data.stages[u.stage] || {}
    const prevName = getStageById(u.stage).name
    const s = prev.consecutive || 0
    const c = prev.trainedDays || 0
    return `${prevName}连续 ${u.streak} 天或累计 ${u.cumulative} 天（当前连续 ${s} / 累计 ${c}）`
  }
  return '完成上一阶段后解锁'
}

function getStageProgress(stageId, data) {
  const stage = getStageById(stageId)
  const st = data.stages[stageId] || {}
  const trained = st.trainedDays || 0
  const u = stage.unlock
  if (!isStageUnlocked(stageId, data) && u && u.type === 'prevCumulative') {
    const prev = data.stages[u.stage] || {}
    return `解锁进度 ${prev.trainedDays || 0}/${u.days} 天`
  }
  if (!isStageUnlocked(stageId, data) && u && u.type === 'prevStreakOrCumulative') {
    const prev = data.stages[u.stage] || {}
    return `连续${prev.consecutive || 0} · 累计${prev.trainedDays || 0}`
  }
  return `已练 ${trained} 天`
}

function getUnlockedMap(data) {
  const map = {}
  STAGES.forEach((s) => {
    map[s.id] = isStageUnlocked(s.id, data)
  })
  return map
}

module.exports = {
  isStageUnlocked,
  getUnlockHint,
  getUnlockRulesText,
  getStageProgress,
  getUnlockedMap,
}
