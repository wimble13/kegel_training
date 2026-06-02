const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六']

function pad(n) {
  return String(n).padStart(2, '0')
}

function formatDate(d) {
  const y = d.getFullYear()
  const m = pad(d.getMonth() + 1)
  const day = pad(d.getDate())
  return `${y}-${m}-${day}`
}

function buildMonthGrid(year, month, trainedDates, todayStr) {
  const first = new Date(year, month - 1, 1)
  const last = new Date(year, month, 0)
  const daysInMonth = last.getDate()
  const startWeekday = first.getDay()
  const cells = []
  for (let i = 0; i < startWeekday; i++) {
    cells.push({ empty: true })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${pad(month)}-${pad(d)}`
    cells.push({
      empty: false,
      day: d,
      dateStr,
      trained: trainedDates.indexOf(dateStr) >= 0,
      isToday: dateStr === todayStr,
    })
  }
  return cells
}

function getTrainedDatesFromLog(dailyLog) {
  const dates = []
  Object.keys(dailyLog || {}).forEach((date) => {
    const day = dailyLog[date]
    const any = Object.keys(day).some((stageId) => {
      const slots = day[stageId]
      if (!slots) return false
      return Object.values(slots).some(Boolean)
    })
    if (any) dates.push(date)
  })
  return dates
}

module.exports = {
  WEEK_LABELS,
  formatDate,
  buildMonthGrid,
  getTrainedDatesFromLog,
}
