Component({
  properties: {
    stage: { type: Object, value: {} },
    locked: { type: Boolean, value: false },
    progressText: { type: String, value: '' },
    cardHeight: { type: Number, value: 168 },
    theme: { type: String, value: 'night' },
  },
  methods: {
    onTap() {
      const stageId = this.properties.stage.id
      if (this.properties.locked) {
        this.triggerEvent('lockedtap', { stageId })
        return
      }
      this.triggerEvent('cardtap', { stageId })
    },
  },
})
