/** 连续有效训练日 + 每 5 天可豁免 1 天 */
function daysBetween(dateStrA, dateStrB) {
  const a = new Date(dateStrA.replace(/-/g, '/'))
  const b = new Date(dateStrB.replace(/-/g, '/'))
  const diff = Math.round((b - a) / 86400000)
  return diff
}

/**
 * 在完成新的有效训练日后更新连续计数
 * @returns {{ consecutive: number, graceUsed: boolean }}
 */
function updateStreak(prevConsecutive, prevGraceUsed, lastValidDate, newDate) {
  if (!lastValidDate) {
    return { consecutive: 1, graceUsed: false }
  }
  const gap = daysBetween(lastValidDate, newDate)
  if (gap <= 0) {
    return { consecutive: prevConsecutive, graceUsed: prevGraceUsed }
  }
  if (gap === 1) {
    let streak = prevConsecutive + 1
    let graceUsed = prevGraceUsed
    if (streak > 0 && streak % 5 === 0) graceUsed = false
    return { consecutive: streak, graceUsed }
  }
  if (gap === 2 && !prevGraceUsed) {
    let streak = prevConsecutive + 1
    let graceUsed = true
    if (streak > 0 && streak % 5 === 0) graceUsed = false
    return { consecutive: streak, graceUsed }
  }
  return { consecutive: 1, graceUsed: false }
}

module.exports = { daysBetween, updateStreak }
