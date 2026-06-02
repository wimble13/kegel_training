let toastTimer = null

export function showToast(message, { duration = 1600 } = {}) {
  const el = document.getElementById('toast')
  if (!el) return
  el.textContent = message || ''
  el.classList.add('toast--on')
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    el.classList.remove('toast--on')
  }, duration)
}

export function showModal({
  title = '',
  content = '',
  showCancel = false,
  confirmText = '知道了',
  cancelText = '取消',
} = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root')
    if (!root) {
      resolve({ confirm: true, cancel: false })
      return
    }
    root.innerHTML = ''
    const backdrop = document.createElement('div')
    backdrop.className = 'modal-backdrop'
    const modal = document.createElement('div')
    modal.className = 'modal'
    const t = document.createElement('div')
    t.className = 'modal__title'
    t.textContent = title
    const c = document.createElement('div')
    c.className = 'modal__content'
    c.textContent = content
    const actions = document.createElement('div')
    actions.className = 'modal__actions'
    const cleanup = (result) => {
      root.innerHTML = ''
      resolve(result)
    }
    if (showCancel) {
      const cancelBtn = document.createElement('button')
      cancelBtn.className = 'modal__btn'
      cancelBtn.textContent = cancelText
      cancelBtn.addEventListener('click', () =>
        cleanup({ confirm: false, cancel: true })
      )
      actions.appendChild(cancelBtn)
    }
    const okBtn = document.createElement('button')
    okBtn.className = 'modal__btn modal__btn--primary'
    okBtn.textContent = confirmText
    okBtn.addEventListener('click', () =>
      cleanup({ confirm: true, cancel: false })
    )
    actions.appendChild(okBtn)
    modal.appendChild(t)
    modal.appendChild(c)
    modal.appendChild(actions)
    backdrop.appendChild(modal)
    root.appendChild(backdrop)
  })
}

