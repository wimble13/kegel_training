const { SLOT_LABELS } = require('../../config/training')

const ICONS = {
  morning: '☀︎',
  noon: '◎',
  night: '☽',
}

Component({
  properties: {
    slots: { type: Array, value: ['morning', 'night'] },
    active: { type: String, value: 'morning' },
    completed: { type: Object, value: {} },
    theme: { type: String, value: 'night' },
  },
  data: {
    items: [],
  },
  observers: {
    'slots, active, completed': function () {
      const slots = this.properties.slots || []
      const completed = this.properties.completed || {}
      const items = slots.map((id) => ({
        id,
        label: SLOT_LABELS[id],
        icon: ICONS[id] || '•',
        done: !!completed[id],
        major: id === 'morning' || id === 'night',
      }))
      this.setData({ items })
    },
  },
  methods: {
    onPick(e) {
      const id = e.currentTarget.dataset.id
      this.triggerEvent('change', { slot: id })
    },
  },
})
