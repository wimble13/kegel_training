export function parseHash() {
  const raw = window.location.hash || ''
  const h = raw.startsWith('#') ? raw.slice(1) : raw
  const [pathPart, queryPart] = h.split('?')
  const path = (pathPart || '/home').startsWith('/')
    ? pathPart || '/home'
    : `/${pathPart || 'home'}`
  const params = new URLSearchParams(queryPart || '')
  const query = {}
  for (const [k, v] of params.entries()) query[k] = v
  return { path, query }
}

export function navigate(path, query = {}) {
  const params = new URLSearchParams()
  Object.entries(query).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return
    params.set(k, String(v))
  })
  const q = params.toString()
  window.location.hash = q ? `#${path}?${q}` : `#${path}`
}

