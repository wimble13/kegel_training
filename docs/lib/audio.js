/**
 * Web 版音频（5 段真实 mp3）：
 * - 背景音乐 bgm.mp3
 * - 开始音 start.mp3
 * - 结束音 finish.mp3
 * - 收/放提示 shou.mp3 / fang.mp3
 * 部署于 docs/assets/audio/
 */

let bgmAudio = null
let sfxAudio = null
let voiceAudio = null
let bgmEnabled = true
let pendingPlayResume = null

function isIOS() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
}

function ensurePendingPlay() {
  // iOS Safari 需要至少一次用户手势；我们用「进入训练页首次点击」来 resume
  if (!pendingPlayResume) {
    pendingPlayResume = () => {
      ;[bgmAudio, sfxAudio, voiceAudio].forEach((a) => {
        if (!a) return
        const p = a.play()
        if (p && typeof p.catch === 'function') p.catch(() => {})
        try {
          a.pause()
        } catch (e) {
          /* ignore */
        }
      })
      pendingPlayResume = null
    }
    document.addEventListener('pointerdown', pendingPlayResume, { once: true })
  }
}

function getOrCreateBgm() {
  if (bgmAudio) return bgmAudio
  bgmAudio = new Audio('./assets/audio/bgm.mp3')
  bgmAudio.loop = true
  bgmAudio.volume = 0.42
  bgmAudio.preload = 'auto'
  return bgmAudio
}

export async function setupSystemAudioOption() {
  // no-op
}

export async function playBgm() {
  if (!bgmEnabled) return
  const a = getOrCreateBgm()
  try {
    a.currentTime = 0
  } catch (e) {
    /* ignore */
  }
  try {
    const p = a.play()
    if (p && typeof p.catch === 'function') {
      p.catch(() => ensurePendingPlay())
    }
  } catch (e) {
    ensurePendingPlay()
  }
}

export function pauseBgm() {
  if (!bgmAudio) return
  try {
    bgmAudio.pause()
  } catch (e) {
    /* ignore */
  }
}

export function stopBgm() {
  if (!bgmAudio) return
  try {
    bgmAudio.pause()
    bgmAudio.currentTime = 0
  } catch (e) {
    /* ignore */
  }
}

function playOneShot(audio, onEnded) {
  try {
    audio.currentTime = 0
  } catch (e) {
    /* ignore */
  }
  const done = () => {
    audio.removeEventListener('ended', done)
    audio.removeEventListener('error', done)
    if (typeof onEnded === 'function') onEnded()
  }
  audio.addEventListener('ended', done)
  audio.addEventListener('error', done)
  try {
    const p = audio.play()
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        ensurePendingPlay()
        done()
      })
    }
  } catch (e) {
    ensurePendingPlay()
    done()
  }
}

export function playStartCue(enabled, onEnded) {
  if (!enabled) {
    if (typeof onEnded === 'function') onEnded()
    return
  }
  if (!sfxAudio) {
    sfxAudio = new Audio('./assets/audio/start.mp3')
    sfxAudio.preload = 'auto'
    sfxAudio.volume = 0.85
  }
  playOneShot(sfxAudio, onEnded)
}

export function playTrainFinishCue(enabled, onEnded) {
  if (!enabled) {
    if (typeof onEnded === 'function') onEnded()
    return
  }
  if (!sfxAudio) {
    sfxAudio = new Audio('./assets/audio/finish.mp3')
    sfxAudio.preload = 'auto'
    sfxAudio.volume = 0.9
  } else {
    sfxAudio.src = './assets/audio/finish.mp3'
  }
  sfxAudio.volume = 0.9
  playOneShot(sfxAudio, onEnded)
}

export function playVoiceCue(phaseLabel, enabled) {
  if (!enabled) return
  const label = String(phaseLabel || '')
  const src = label === '收'
    ? './assets/audio/shou.mp3'
    : label === '放'
      ? './assets/audio/fang.mp3'
      : null
  if (!src) return
  if (voiceAudio) {
    try {
      voiceAudio.pause()
    } catch (e) {
      /* ignore */
    }
  } else {
    voiceAudio = new Audio()
    voiceAudio.preload = 'auto'
  }
  voiceAudio.src = src
  voiceAudio.volume = 1
  try {
    const p = voiceAudio.play()
    if (p && typeof p.catch === 'function') p.catch(() => ensurePendingPlay())
  } catch (e) {
    ensurePendingPlay()
  }
}

export function stopStartCue() {
  if (!sfxAudio) return
  try {
    sfxAudio.pause()
    sfxAudio.currentTime = 0
  } catch (e) {
    /* ignore */
  }
}

export function stopVoice() {
  if (!voiceAudio) return
  try {
    voiceAudio.pause()
    voiceAudio.currentTime = 0
  } catch (e) {
    /* ignore */
  }
}

export function setBgmEnabled(enabled) {
  bgmEnabled = !!enabled
  if (!bgmEnabled) pauseBgm()
}

export function preloadAllAudio() {
  ;[
    './assets/audio/bgm.mp3',
    './assets/audio/start.mp3',
    './assets/audio/finish.mp3',
    './assets/audio/shou.mp3',
    './assets/audio/fang.mp3',
  ].forEach((src) => {
    const a = new Audio()
    a.preload = 'auto'
    a.src = src
  })
}

export const AUDIO_PATHS = {
  bgm: './assets/audio/bgm.mp3',
  start: './assets/audio/start.mp3',
  finish: './assets/audio/finish.mp3',
  shou: './assets/audio/shou.mp3',
  fang: './assets/audio/fang.mp3',
}

export const DEVICE_HINTS = { isIOS: isIOS() }
