const { WEEK_LABELS, buildMonthGrid } = require('../../utils/calendar')

Component({
  properties: {
    year: { type: Number, value: 2026 },
    month: { type: Number, value: 5 },
    trainedDates: { type: Array, value: [] },
    todayStr: { type: String, value: '' },
    collapsed: { type: Boolean, value: false },
  },
  data: {
    weekLabels: WEEK_LABELS,
    cells: [],
    dateLabel: '',
  },
  observers: {
    'year, month, trainedDates, todayStr': function () {
      const { year, month, trainedDates, todayStr } = this.properties
      const cells = buildMonthGrid(year, month, trainedDates || [], todayStr)
      const pad = (n) => String(n).padStart(2, '0')
      this.setData({
        cells,
        dateLabel: todayStr || `${year}-${pad(month)}-01`,
      })
    },
  },
  methods: {
    toggle() {
      this.triggerEvent('toggle')
    },
  },
})
