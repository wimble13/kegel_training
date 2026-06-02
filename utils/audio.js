const { TRAIN_BGM_URL } = require('../config/media')

let bgm = null
let sfx = null
let voice = null
let bgmCachePath = ''
let bgmEnabled = true

const VOICE_SRC = {
  收: '/assets/audio/voice_shou.wav',
  持: '/assets/audio/voice_chi.wav',
  放: '/assets/audio/voice_fang.wav',
}

const START_SFX_SRC = '/assets/audio/start_chime.wav'
const TRAIN_FINISH_SFX = '/packageTrain/assets/audio/train_finish.m4a'
const BGM_SRC_LOCAL = '/packageTrain/assets/audio/bgm_train.m4a'
const BGM_VOLUME = 0.42

function setupSystemAudioOption() {
  if (typeof wx.setInnerAudioOption !== 'function') return
  try {
    wx.setInnerAudioOption({
      obeyMuteSwitch: true,
      speakerOn: true,
    })
  } catch (e) {
    console.warn('setInnerAudioOption', e)
  }
}

function getBgm() {
  if (!bgm) {
    bgm = wx.createInnerAudioContext()
    bgm.loop = true
    bgm.autoplay = false
    bgm.obeyMuteSwitch = true
  }
  return bgm
}

function startBgmPlayback(filePath) {
  if (!filePath || !bgmEnabled) return
  const ctx = getBgm()
  ctx.volume = BGM_VOLUME
  if (ctx.src !== filePath) {
    ctx.src = filePath
  }
  try {
    ctx.play()
  } catch (e) {
    console.warn('bgm play', e)
  }
}

function playBgmLocal() {
  startBgmPlayback(BGM_SRC_LOCAL)
}

function playBgmRemote(url) {
  if (bgmCachePath) {
    startBgmPlayback(bgmCachePath)
    return
  }
  wx.downloadFile({
    url,
    success(res) {
      if (res.statusCode === 200 && res.tempFilePath) {
        bgmCachePath = res.tempFilePath
        startBgmPlayback(bgmCachePath)
      } else {
        playBgmLocal()
      }
    },
    fail(err) {
      console.warn('bgm download', err)
      playBgmLocal()
    },
  })
}

function playBgm(src) {
  if (!bgmEnabled) return
  if (src) {
    startBgmPlayback(src)
    return
  }
  if (TRAIN_BGM_URL) {
    playBgmRemote(TRAIN_BGM_URL)
    return
  }
  playBgmLocal()
}

function pauseBgm() {
  if (bgm) {
    try {
      bgm.pause()
    } catch (e) {
      console.warn('bgm pause', e)
    }
  }
}

function stopBgm() {
  if (bgm) {
    try {
      bgm.stop()
    } catch (e) {
      /* ignore */
    }
    bgm.destroy()
    bgm = null
  }
}

function playSfx(src) {
  if (sfx) {
    sfx.destroy()
    sfx = null
  }
  if (!src) return
  sfx = wx.createInnerAudioContext()
  sfx.src = src
  sfx.volume = 0.8
  try {
    sfx.play()
  } catch (e) {
    console.warn('sfx play', e)
  }
}

function stopStartCue() {
  if (sfx) {
    try {
      sfx.stop()
    } catch (e) {
      /* ignore */
    }
    sfx.destroy()
    sfx = null
  }
}

/** 训练开始旁白；结束后调用 onEnded（无声时立即调用） */
function playStartCue(enabled, onEnded) {
  const done = () => {
    if (typeof onEnded === 'function') onEnded()
  }
  if (!enabled) {
    done()
    return
  }
  stopStartCue()
  sfx = wx.createInnerAudioContext()
  sfx.src = START_SFX_SRC
  sfx.volume = 0.8
  sfx.obeyMuteSwitch = true
  sfx.onEnded(done)
  sfx.onError((e) => {
    console.warn('start cue', e)
    stopStartCue()
    done()
  })
  try {
    sfx.play()
  } catch (e) {
    console.warn('start cue play', e)
    stopStartCue()
    done()
  }
}

/** 训练结束提示音；播完后执行 onEnded（声音关时立即执行） */
function playTrainFinishCue(enabled, onEnded) {
  const done = () => {
    if (typeof onEnded === 'function') onEnded()
  }
  if (!enabled) {
    done()
    return
  }
  if (sfx) {
    sfx.destroy()
    sfx = null
  }
  sfx = wx.createInnerAudioContext()
  sfx.src = TRAIN_FINISH_SFX
  sfx.volume = 0.9
  sfx.obeyMuteSwitch = true
  sfx.onEnded(done)
  sfx.onError((e) => {
    console.warn('train finish cue', e)
    if (sfx) {
      sfx.destroy()
      sfx = null
    }
    done()
  })
  try {
    sfx.play()
  } catch (e) {
    console.warn('train finish cue play', e)
    if (sfx) {
      sfx.destroy()
      sfx = null
    }
    done()
  }
}

function setBgmEnabled(enabled) {
  bgmEnabled = enabled
  const ctx = bgm || getBgm()
  ctx.volume = enabled ? BGM_VOLUME : 0
  if (!enabled && bgm) {
    pauseBgm()
  }
}

function playVoiceCue(phaseLabel, enabled) {
  const src = VOICE_SRC[phaseLabel]
  if (!src) return
  if (!enabled) return
  if (voice) {
    voice.stop()
    voice.destroy()
    voice = null
  }
  voice = wx.createInnerAudioContext()
  voice.src = src
  voice.volume = 1
  try {
    voice.play()
  } catch (e) {
    console.warn('voice play', e)
  }
  voice.onEnded(() => {
    if (voice) {
      voice.destroy()
      voice = null
    }
  })
}

function stopVoice() {
  if (voice) {
    voice.stop()
    voice.destroy()
    voice = null
  }
}

module.exports = {
  setupSystemAudioOption,
  playBgm,
  pauseBgm,
  stopBgm,
  playSfx,
  playStartCue,
  stopStartCue,
  playTrainFinishCue,
  TRAIN_FINISH_SFX,
  playVoiceCue,
  stopVoice,
  setBgmEnabled,
  VOICE_SRC,
  BGM_SRC_LOCAL,
  BGM_VOLUME,
}
