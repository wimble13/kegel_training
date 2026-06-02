let wakeLock = null

export async function enableKeepScreenOn() {
  try {
    if (!('wakeLock' in navigator) || !navigator.wakeLock?.request) return
    wakeLock = await navigator.wakeLock.request('screen')
  } catch (e) {
    // iOS Safari 目前通常不支持 Wake Lock；忽略即可
  }
}

export async function releaseKeepScreenOn() {
  try {
    if (wakeLock) {
      await wakeLock.release()
    }
  } catch (e) {
    // ignore
  } finally {
    wakeLock = null
  }
}

