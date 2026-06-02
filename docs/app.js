import {
  STAGES,
  SLOT_LABELS,
  getStageById,
  getStageGradient,
  parseDurationDisplay,
  getMinRequiredSec,
  isSessionQualified,
} from './lib/training.js'
import {
  load,
  refresh,
  completeSession,
  isSlotComplete,
  isDayCompleteForStage,
  saveSessionFeedback,
  getTotalDurationText,
  isSlotCompleteSync,
  isDayCompleteForStageSync,
} from './lib/storage.js'
import { getTimeTheme, applyThemeToBody } from './lib/theme.js'
import {
  formatDate,
  WEEK_LABELS,
  buildMonthGrid,
  getTrainedDatesFromLog,
} from './lib/calendar.js'
import {
  isStageUnlocked,
  getUnlockRulesText,
  getStageProgress,
} from './lib/unlock.js'
import * as audio from './lib/audio.js'
import { enableKeepScreenOn, releaseKeepScreenOn } from './lib/screen.js'
import { showModal, showToast } from './lib/ui.js'
import { parseHash, navigate } from './lib/router.js'
import {
  REPO_CONFIG,
  getRepoConfig,
  setRepoConfig,
  TOKEN_KEY,
  USER_KEY,
  getToken,
  setToken,
  getUserName,
  setUserName,
} from './lib/config.js'
import { testConnection, clearCache } from './lib/api.js'

const appEl = document.getElementById('app')
let cleanupCurrent = null

function setTitle(t) {
  document.title = t || 'PC肌训练'
}

function render(html) {
  appEl.innerHTML = html
}

function qs(sel) {
  return appEl.querySelector(sel)
}
function qsa(sel) {
  return Array.from(appEl.querySelectorAll(sel))
}

function getTheme() {
  return applyThemeToBody(getTimeTheme())
}

function stageStars(difficulty) {
  const stars = []
  for (let i = 1; i <= 5; i++) {
    const on = i <= (difficulty || 0)
    stars.push(
      `<span class="stage-card__star ${on ? 'stage-card__star--on' : ''}">★</span>`
    )
  }
  return stars.join('')
}

function slotItems(slots, active, completed) {
  const ICONS = { morning: '☀︎', noon: '◎', night: '☽' }
  return (slots || [])
    .map((id) => {
      const isActive = active === id
      const done = completed && completed[id]
      const major = id === 'morning' || id === 'night'
      return `
        <button class="picker__item ${isActive ? 'picker__item--active' : ''} ${major ? 'picker__item--major' : ''}" data-slot="${id}">
          <span class="picker__icon">${ICONS[id] || '•'}</span>
          <span class="picker__label">${SLOT_LABELS[id] || id}</span>
          ${done ? `<span class="picker__done">✓</span>` : ''}
          ${isActive ? `<span class="picker__line"></span>` : ''}
        </button>
      `
    })
    .join('')
}

// ===================== 登录 / 设置 =====================
function ensureUser() {
  if (getUserName()) return Promise.resolve(true)
  return new Promise((resolve) => {
    render(`
      <div class="onboard">
        <div class="onboard__card">
          <div class="onboard__title">开始训练</div>
          <div class="onboard__desc">
            请输入昵称，训练数据将保存在 GitHub 仓库 <b>${REPO_CONFIG.owner}/${REPO_CONFIG.repo}</b> 的 <code>${REPO_CONFIG.path}</code>。
          </div>
          <label class="onboard__label">昵称</label>
          <input id="nickInput" class="onboard__input" type="text" autocomplete="off" maxlength="32" placeholder="例如：小明" />
          <label class="onboard__label">GitHub Token（Contents: Read/Write）</label>
          <input id="tokenInput" class="onboard__input" type="password" autocomplete="off" placeholder="ghp_..." />
          <div class="onboard__hint">
            Token 仅保存在你的浏览器 localStorage，不会上传到任何地方。可点下方按钮跳过，仅用本地缓存。
          </div>
          <button id="enterBtn" class="onboard__primary">进入训练</button>
          <button id="skipBtn" class="onboard__ghost">暂不连接服务器（仅本地缓存）</button>
        </div>
      </div>
    `)
    const ok = async () => {
      const nick = (qs('#nickInput')?.value || '').trim()
      const tok = (qs('#tokenInput')?.value || '').trim()
      if (!nick) {
        showToast('请输入昵称')
        return
      }
      if (!tok) {
        showToast('请输入 GitHub Token')
        return
      }
      setUserName(nick)
      setToken(tok)
      try {
        await testConnection()
        clearCache()
        showToast('连接成功')
        setTimeout(() => resolve(true), 200)
      } catch (e) {
        showToast('Token 校验失败：' + (e?.message || '未知错误'))
        // 仍然允许进入（无服务器时仍可使用本地缓存）
        setTimeout(() => resolve(true), 200)
      }
    }
    qs('#enterBtn')?.addEventListener('click', ok)
    qs('#skipBtn')?.addEventListener('click', () => {
      const nick = (qs('#nickInput')?.value || '').trim()
      if (!nick) {
        showToast('请先输入昵称')
        return
      }
      setUserName(nick)
      resolve(true)
    })
    qs('#tokenInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') ok()
    })
    qs('#nickInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') qs('#tokenInput')?.focus()
    })
  })
}

// ===================== Home =====================
function mountHome() {
  const theme = getTheme()
  setTitle('PC肌训练')
  enableKeepScreenOn()
  audio.preloadAllAudio && audio.preloadAllAudio()

  const data = load()
  const progressMap = {}
  STAGES.forEach((s) => {
    progressMap[s.id] = getStageProgress(s.id, data)
  })
  const stages = STAGES.map((s) => ({
    ...s,
    locked: !isStageUnlocked(s.id, data),
    gradient: getStageGradient(s, theme),
  }))

  render(`
    <div class="page page-fill home ${theme === 'day' ? 'theme-day' : 'theme-night'}">
      <div class="home__header">
        <span class="home__stat">您已累计锻炼: ${getTotalDurationText(data)}</span>
        <div class="home__row">
          <div>
            <span class="home__title">PC肌训练</span>
            <span class="home__sub">PC MUSCLE</span>
          </div>
          <button class="home__record" id="goRecord">记录</button>
        </div>
      </div>
      <div class="page-scroll home__list">
        ${stages
          .map(
            (s) => `
          <div class="stage-card ${s.locked ? 'stage-card--locked' : ''}" data-stage="${s.id}" style="background: ${s.gradient};">
            ${s.bg ? `<img class="stage-card__bg" alt="" src="${s.bg}" />` : ''}
            <div class="stage-card__overlay"></div>
            <div class="stage-card__body">
              <div>
                <div class="stage-card__title">${s.name}</div>
                ${!s.locked ? `<div class="stage-card__progress">${progressMap[s.id] || ''}</div>` : ''}
              </div>
              <div class="stage-card__diff">
                <span class="stage-card__diff-label">难度:</span>
                <span class="stage-card__stars">${stageStars(s.difficulty)}</span>
              </div>
            </div>
            ${s.locked ? `<div class="stage-card__lock"><span class="stage-card__lock-icon">🔒</span></div>` : ''}
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `)

  qs('#goRecord')?.addEventListener('click', () => navigate('/record'))

  qsa('.stage-card').forEach((card) => {
    card.addEventListener('click', async () => {
      const stageId = card.getAttribute('data-stage')
      if (!stageId) return
      const d = load()
      if (!isStageUnlocked(stageId, d)) {
        const stage = getStageById(stageId)
        await showModal({
          title: `${stage.name} · 未解锁`,
          content: getUnlockRulesText(stageId, d),
          showCancel: false,
          confirmText: '知道了',
        })
        return
      }
      navigate('/stage', { id: stageId })
    })
  })

  // 后台拉取一次最新 summary
  refresh().catch(() => {})

  return () => {
    releaseKeepScreenOn()
  }
}

// ===================== Stage =====================
function mountStage(stageId) {
  const theme = getTheme()
  const id = stageId || 'basic'
  const data = load()

  if (!id) {
    showToast('参数错误')
    navigate('/home')
    return () => {}
  }
  if (!isStageUnlocked(id, data)) {
    const stage = getStageById(id)
    showModal({
      title: `${stage.name} · 未解锁`,
      content: getUnlockRulesText(id, data),
      showCancel: false,
      confirmText: '知道了',
    }).then(() => navigate('/home'))
    return () => {}
  }

  enableKeepScreenOn()
  const stage = getStageById(id)
  setTitle(stage.name)
  let slot = stage.slots[0]

  const refreshStage = () => {
    const d = load()
    const stageNow = getStageById(id)
    const stageView = {
      ...stageNow,
      gradient: getStageGradient(stageNow, theme),
    }
    const date = formatDate(new Date())
    const completed = {}
    stageNow.slots.forEach((s) => {
      completed[s] = isSlotComplete(d, date, id, s)
    })
    const sec = stageNow.durations[slot] || 0
    const trainedDays = (d.stages[id] && d.stages[id].trainedDays) || 0
    const todayComplete = isDayCompleteForStage(d, date, id)
    const slotComplete = isSlotComplete(d, date, id, slot)

    render(`
      <div class="page page-fill stage ${theme === 'day' ? 'theme-day' : 'theme-night'}">
        <div class="stage__card-tap">
          <div class="stage__card" id="stageCard" style="background: ${stageView.gradient};">
            <div class="stage__card-img"></div>
            <div class="stage__card-overlay"></div>
            <div class="stage__card-top">
              <span class="stage__card-name">${stageNow.name}·${SLOT_LABELS[slot] || slot}</span>
              <span class="stage__card-dur">本次训练时长：${parseDurationDisplay(sec)}</span>
              ${
                todayComplete
                  ? `<span class="stage__card-hint">今日已达标 ✓，可继续加练</span>`
                  : slotComplete
                    ? `<span class="stage__card-hint stage__card-hint--slot">本时段已完成，可继续训练</span>`
                    : ''
              }
            </div>
            <div class="stage__card-stats">
              <div class="stage__card-stat">
                <span class="stage__card-stat-val stage__card-stat-val--green">${stageNow.recommendDays}</span>
                <span class="stage__card-stat-label">建议训练天数</span>
              </div>
              <div class="stage__card-stat">
                <span class="stage__card-stat-val stage__card-stat-val--yellow">${trainedDays}</span>
                <span class="stage__card-stat-label">已训练（天）</span>
              </div>
            </div>
          </div>
          <div class="stage__tap-tip">点击卡片开始 / 继续训练</div>
        </div>
        <div class="stage__bottom">
          <div class="picker">
            ${slotItems(stageNow.slots, slot, completed)}
          </div>
          <button class="stage__footer-link" id="goRecord">查看训练记录</button>
        </div>
      </div>
    `)

    qs('#goRecord')?.addEventListener('click', () => navigate('/record'))
    qs('#stageCard')?.addEventListener('click', () => {
      if (!sec) return
      navigate('/train', { stage: id, slot, sec })
    })
    qsa('.picker__item').forEach((b) => {
      b.addEventListener('click', () => {
        const next = b.getAttribute('data-slot')
        if (!next) return
        slot = next
        refreshStage()
      })
    })
  }

  refreshStage()
  refresh().catch(() => {})

  return () => {
    releaseKeepScreenOn()
  }
}

// ===================== Record =====================
function mountRecord() {
  const theme = getTheme()
  setTitle('训练记录')
  enableKeepScreenOn()

  const renderPage = (data, todayStr, trainedDates) => {
    let collapsed = false
    const renderInner = () => {
      const now = new Date()
      const year = now.getFullYear()
      const month = now.getMonth() + 1
      const cells = buildMonthGrid(year, month, trainedDates || [], todayStr)
      render(`
        <div class="page page-fill record ${theme === 'day' ? 'theme-day' : 'theme-night'}">
          <div class="record__hero">
            <div class="record__label">累计锻炼时长</div>
            <div class="record__row">
              <div class="record__min">${getTotalDurationText(data)}</div>
              <div class="record__title">${data.title || '初习之路'}</div>
            </div>
            <div class="record__stats">
              <div class="record__stat">
                <span class="record__stat-val">${data.sessions || 0}</span>
                <span class="record__stat-label">完成(次)</span>
              </div>
              <div class="record__stat">
                <span class="record__stat-val">${data.days || 0}</span>
                <span class="record__stat-label">累计(天)</span>
              </div>
              <div class="record__stat">
                <span class="record__stat-val">${data.xp || 0}</span>
                <span class="record__stat-label">获得(经验)</span>
              </div>
            </div>
          </div>
          <div class="page-scroll record__scroll">
            <div class="cal">
              ${collapsed ? '' : `<span class="cal__date">${todayStr}</span>`}
              ${
                collapsed
                  ? ''
                  : `
                <div class="cal__week">
                  ${WEEK_LABELS.map((w) => `<div class="cal__week-cell">${w}</div>`).join('')}
                </div>
                <div class="cal__grid">
                  ${cells
                    .map((it) => {
                      if (it.empty) return `<div class="cal__cell"></div>`
                      const cls = ['cal__day']
                      if (it.trained) cls.push('cal__day--trained')
                      if (it.isToday) cls.push('cal__day--today')
                      return `
                        <div class="cal__cell">
                          <div class="${cls.join(' ')}">${it.day}</div>
                        </div>
                      `
                    })
                    .join('')}
                </div>
              `
              }
              <button class="cal__toggle" id="toggleCal">${collapsed ? '展开日历 ∨' : '收起日历 ∧'}</button>
            </div>
          </div>
        </div>
      `)
      qs('#toggleCal')?.addEventListener('click', () => {
        collapsed = !collapsed
        renderInner()
      })
    }
    renderInner()
  }

  const data = load()
  const now = new Date()
  const todayStr = formatDate(now)
  const trainedDates = getTrainedDatesFromLog(data.dailyLog)
  renderPage(data, todayStr, trainedDates)
  refresh()
    .then((d) => {
      renderPage(d, todayStr, getTrainedDatesFromLog(d.dailyLog))
    })
    .catch(() => {})

  return () => {
    releaseKeepScreenOn()
  }
}

// ===================== Train =====================
function vibrateShort() {
  try {
    if (navigator.vibrate) navigator.vibrate(40)
  } catch (e) {
    /* ignore */
  }
}

function mountTrain({ stageId, slot, plannedSec }) {
  const theme = getTheme()
  enableKeepScreenOn()
  audio.setupSystemAudioOption()
  audio.preloadAllAudio && audio.preloadAllAudio()

  const stage = getStageById(stageId || 'basic')
  setTitle(stage.name)

  const ACTION_PHASES = [
    { key: '收', label: '收', durMs: 2200 },
    { key: '放', label: '放', durMs: 2800 },
  ]
  let soundOn = true
  let hapticOn = true
  let paused = false
  let phaseIndex = 0
  let midRestTriggered = false
  let remainDeadline = 0
  let nextPhaseAt = null
  let restUntil = 0
  let pauseStartedAt = 0
  let trainingStarted = false
  let ending = false
  let timer = null
  const secTotal = Math.max(1, Number.parseInt(plannedSec, 10) || 300)
  let remain = secTotal
  let progressPercent = 0
  let actionPhase = '准备'

  function updateDisplay(sec) {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    const elapsed = secTotal - sec
    progressPercent =
      secTotal > 0 ? Math.min(100, Math.round((elapsed / secTotal) * 100)) : 0
    remain = sec
    const display = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    const pctEl = qs('.ring-pct')
    const liquid = qs('.ring-liquid')
    const timerEl = qs('.dock-timer')
    const actionEl = qs('.train__action')
    if (pctEl) pctEl.textContent = `${progressPercent}%`
    if (liquid) liquid.style.height = `${progressPercent}%`
    if (timerEl) timerEl.textContent = display
    if (actionEl) actionEl.textContent = `动作细节:${actionPhase}`
  }

  function shiftDeadlines(ms) {
    if (!ms || ms <= 0) return
    remainDeadline += ms
    if (nextPhaseAt) nextPhaseAt += ms
    if (restUntil) restUntil += ms
  }
  function firePhaseAt(now) {
    const phase = ACTION_PHASES[phaseIndex]
    actionPhase = phase.label
    if (soundOn) audio.playVoiceCue(phase.label, true)
    if (hapticOn) vibrateShort()
    nextPhaseAt = now + phase.durMs
    phaseIndex = (phaseIndex + 1) % ACTION_PHASES.length
  }
  function syncPhases(now) {
    if (paused || restUntil) return
    let guard = 0
    while (nextPhaseAt && now >= nextPhaseAt && guard < 20) {
      firePhaseAt(now)
      guard += 1
    }
  }
  function clearTimer() {
    if (timer) {
      window.clearInterval(timer)
      timer = null
    }
  }
  function tick() {
    if (!trainingStarted) return
    if (paused) return
    const now = Date.now()
    if (restUntil && now < restUntil) {
      const restRemain = Math.max(1, Math.ceil((restUntil - now) / 1000))
      actionPhase = `休息${restRemain}s`
      updateDisplay(Math.max(0, Math.ceil((remainDeadline - now) / 1000)))
      return
    }
    if (restUntil && now >= restUntil) {
      restUntil = 0
      phaseIndex = 0
      firePhaseAt(now)
    }
    const r = Math.max(0, Math.ceil((remainDeadline - now) / 1000))
    updateDisplay(r)
    const elapsed = secTotal - r
    const mid = Math.floor(secTotal / 2)
    if (!midRestTriggered && secTotal >= 2 && elapsed >= mid && !restUntil) {
      midRestTriggered = true
      restUntil = now + 8000
      remainDeadline += 8000
      actionPhase = '休息8s'
      updateDisplay(r)
      return
    }
    if (r <= 0) {
      if (!ending) {
        ending = true
        finish(true)
      }
      return
    }
    syncPhases(now)
  }
  function startTimer() {
    if (timer) return
    if (!remainDeadline) return
    timer = window.setInterval(() => tick(), 1000)
  }
  function getElapsedSec() {
    if (!remainDeadline) return Math.max(0, secTotal - (remain || 0))
    const r = Math.max(0, Math.ceil((remainDeadline - Date.now()) / 1000))
    return Math.max(0, secTotal - r)
  }

  async function finish(auto) {
    clearTimer()
    pauseStartedAt = 0
    restUntil = 0
    audio.stopBgm()
    audio.stopVoice()
    const actualSec = auto ? secTotal : getElapsedSec()
    if (!isSessionQualified(actualSec, secTotal)) {
      const minSec = getMinRequiredSec(secTotal)
      const minMin = Math.ceil(minSec / 60)
      await showModal({
        title: '未达到训练要求',
        content: `本次已练 ${Math.floor(actualSec / 60)} 分 ${actualSec % 60} 秒，需至少完成计划的 90%（约 ${minMin} 分钟）才计为 1 次训练。`,
        showCancel: false,
        confirmText: '继续加油',
      })
      navigate('/stage', { id: stageId })
      return
    }
    showToast('保存中…')
    const result = await completeSession({
      stageId,
      slot,
      plannedSec: secTotal,
      actualSec,
      isSessionQualified,
    })
    if (!result.ok) {
      showToast('保存失败：' + (result.reason || ''))
      return
    }
    const xp = Math.round(result.xpGain || 0)
    const goFeedback = () => navigate('/feedback', { stage: stageId, slot, xp })
    audio.playTrainFinishCue(soundOn, goFeedback)
  }

  function beginTraining() {
    if (trainingStarted) return
    trainingStarted = true
    remainDeadline = Date.now() + secTotal * 1000
    firePhaseAt(Date.now())
    startTimer()
    tick()
  }
  function applySound(on) {
    soundOn = !!on
    audio.setBgmEnabled(soundOn)
    if (soundOn && !paused) audio.playBgm()
    else audio.pauseBgm()
    const btn = qs('#btnSound')
    if (btn) {
      btn.querySelector('.dock-side__label').textContent = soundOn ? '开' : '关'
      const icon = btn.querySelector('.icon-volume')
      icon?.classList.toggle('icon-volume--off', !soundOn)
      icon?.classList.toggle('icon-volume--on', soundOn)
    }
  }
  function applyHaptic(on, preview) {
    hapticOn = !!on
    if (preview && hapticOn) vibrateShort()
    const btn = qs('#btnHaptic')
    if (btn) {
      btn.querySelector('.dock-side__label').textContent = hapticOn ? '开' : '关'
      const icon = btn.querySelector('.icon-vibrate')
      icon?.classList.toggle('icon-vibrate--off', !hapticOn)
      icon?.classList.toggle('icon-vibrate--on', hapticOn)
    }
  }
  function togglePause() {
    if (!trainingStarted) return
    const now = Date.now()
    paused = !paused
    const btn = qs('#btnPause')
    if (paused) {
      pauseStartedAt = now
      audio.pauseBgm()
      btn.innerHTML = `<div class="play-tri"></div>`
      return
    }
    if (pauseStartedAt) {
      shiftDeadlines(now - pauseStartedAt)
      pauseStartedAt = 0
    }
    btn.innerHTML = `<div class="pause-bars"><div class="pause-bar"></div><div class="pause-bar"></div></div>`
    if (soundOn) audio.playBgm()
    tick()
  }
  async function finishEarly() {
    const minSec = getMinRequiredSec(secTotal)
    const res = await showModal({
      title: '结束训练',
      content: `需完成计划时长的 90% 以上才算 1 次训练（至少 ${Math.ceil(minSec / 60)} 分钟）。确定结束？`,
      showCancel: true,
      confirmText: '确定',
      cancelText: '继续训练',
    })
    if (res.confirm) finish(false)
  }

  render(`
    <div class="train ${theme === 'day' ? 'theme-day' : 'theme-night'}">
      <div class="train__nav">
        <div class="train__title">${stage.name}</div>
      </div>
      <div class="train__main">
        <div class="ring-box">
          <div class="ring-outer">
            <div class="ring-inner">
              <div class="ring-liquid" style="height: 0%;">
                <div class="ring-wave ring-wave--1"></div>
                <div class="ring-wave ring-wave--2"></div>
              </div>
              <div class="ring-pct">0%</div>
            </div>
          </div>
        </div>
        <div class="train__action">动作细节:准备</div>
      </div>
      <div class="train__dock">
        <button class="dock-side" id="btnSound">
          <div class="icon-volume icon-volume--on">
            <div class="icon-volume__glyph"></div>
          </div>
          <div class="dock-side__label">开</div>
        </button>
        <div class="dock-center">
          <button class="dock-pause" id="btnPause" aria-label="暂停/继续">
            <div class="pause-bars"><div class="pause-bar"></div><div class="pause-bar"></div></div>
          </button>
          <div class="dock-timer">00:00</div>
        </div>
        <button class="dock-side" id="btnHaptic">
          <div class="icon-vibrate icon-vibrate--on">
            <div class="icon-vibrate__side">
              <div class="icon-vibrate__tick icon-vibrate__tick--3"></div>
              <div class="icon-vibrate__tick icon-vibrate__tick--2"></div>
              <div class="icon-vibrate__tick icon-vibrate__tick--1"></div>
            </div>
            <div class="icon-vibrate__phone"></div>
            <div class="icon-vibrate__side">
              <div class="icon-vibrate__tick icon-vibrate__tick--1"></div>
              <div class="icon-vibrate__tick icon-vibrate__tick--2"></div>
              <div class="icon-vibrate__tick icon-vibrate__tick--3"></div>
            </div>
          </div>
          <div class="dock-side__label">开</div>
        </button>
      </div>
    </div>
  `)

  updateDisplay(secTotal)
  const startToken = Symbol('start')
  let token = startToken
  audio.playStartCue(soundOn, async () => {
    if (token !== startToken) return
    await audio.playBgm()
    beginTraining()
  })

  qs('#btnSound')?.addEventListener('click', async () => {
    const next = !soundOn
    applySound(next)
    showToast(next ? '声音已开 · 请用音量键调节' : '声音已关', { duration: 1600 })
    if (next) await audio.playBgm()
  })
  qs('#btnHaptic')?.addEventListener('click', () => {
    const next = !hapticOn
    applyHaptic(next, true)
    showToast(next ? '震动已开' : '震动已关', { duration: 900 })
  })
  const pauseBtn = qs('#btnPause')
  pauseBtn?.addEventListener('click', togglePause)

  let lpTimer = null
  const startLP = () => {
    if (lpTimer) return
    lpTimer = window.setTimeout(() => {
      lpTimer = null
      finishEarly()
    }, 650)
  }
  const cancelLP = () => {
    if (lpTimer) {
      window.clearTimeout(lpTimer)
      lpTimer = null
    }
  }
  pauseBtn?.addEventListener('touchstart', startLP, { passive: true })
  pauseBtn?.addEventListener('touchend', cancelLP)
  pauseBtn?.addEventListener('touchcancel', cancelLP)
  pauseBtn?.addEventListener('mousedown', startLP)
  pauseBtn?.addEventListener('mouseup', cancelLP)
  pauseBtn?.addEventListener('mouseleave', cancelLP)

  const onVis = () => {
    if (!document.hidden && trainingStarted && !paused) {
      tick()
      startTimer()
    }
  }
  document.addEventListener('visibilitychange', onVis)

  return () => {
    token = Symbol('cancel')
    document.removeEventListener('visibilitychange', onVis)
    clearTimer()
    audio.stopBgm()
    audio.stopVoice()
    releaseKeepScreenOn()
  }
}

// ===================== Feedback =====================
function mountFeedback({ stageId, slot, xp }) {
  setTitle('训练结束')
  enableKeepScreenOn()

  const stage = getStageById(stageId || 'basic')
  const slotLabel = SLOT_LABELS[slot] || slot || ''
  let rating = 'moderate'
  let note = ''

  const RATINGS = [
    { id: 'easy', label: '十分轻松', face: '☺' },
    { id: 'moderate', label: '适中', face: '◔' },
    { id: 'hard', label: '十分困难', face: '☹' },
  ]

  const renderPage = () => {
    render(`
      <div class="feedback">
        <div class="feedback__hero">
          <div class="feedback__top">
            <button class="feedback__back" id="backBtn" aria-label="返回">‹</button>
            <div class="feedback__title">训练结束</div>
            <div style="width: 48px;"></div>
          </div>
          <div class="feedback__stage">${stage.name}·${slotLabel}完成</div>
          <div class="feedback__xp">
            <div class="feedback__star-wrap">★</div>
            <div class="feedback__xp-text">+${Number.parseInt(xp, 10) || 0} 经验值</div>
          </div>
        </div>

        <div class="feedback__scroll">
          <div class="card">
            <div class="card__title">请问您对本次训练的感受如何？</div>
            <div class="feel-row">
              ${RATINGS.map((r) => {
                const on = rating === r.id
                return `
                  <div class="feel-item ${on ? 'feel-item--on' : ''}" data-rating="${r.id}">
                    <div class="feel-item__icon">${r.face}</div>
                    <div class="feel-item__label">${r.label}</div>
                  </div>
                `
              }).join('')}
            </div>
            <div style="margin-top: 12px; font-size: 12px; color: #999; line-height: 1.5;">
              我们会根据您的选择更有针对性的调整接下来的方案
            </div>
          </div>

          <div class="card">
            <div class="card__title">训练心得</div>
            <div class="note-box">
              <div class="note-box__edit">✎</div>
              <textarea class="note-box__input" id="noteInput" placeholder="请记录个人的心得体会~(最少15个字)" maxlength="500">${note}</textarea>
            </div>
          </div>

          <div class="warm-tip">
            <span class="warm-tip__label">温馨提示：</span>
            <span class="warm-tip__body">训练结束之后，建议起来活动一下身体，建议做几次深呼吸</span>
          </div>
        </div>

        <div class="feedback__footer">
          <button class="submit-btn" id="submitBtn">提交</button>
        </div>
      </div>
    `)

    qs('#backBtn')?.addEventListener('click', () => navigate('/stage', { id: stageId }))
    qsa('.feel-item').forEach((it) => {
      it.addEventListener('click', () => {
        const id = it.getAttribute('data-rating')
        if (!id) return
        rating = id
        renderPage()
      })
    })
    qs('#noteInput')?.addEventListener('input', (e) => {
      note = e.target.value || ''
    })
    qs('#submitBtn')?.addEventListener('click', async () => {
      if (!rating) {
        showToast('请选择训练感受')
        return
      }
      const trimmed = (note || '').trim()
      if (trimmed.length > 0 && trimmed.length < 15) {
        showToast('心得至少 15 个字')
        return
      }
      showToast('保存中…')
      await saveSessionFeedback({ rating, note: trimmed })
      navigate('/stage', { id: stageId })
    })
  }

  renderPage()
  return () => {
    releaseKeepScreenOn()
  }
}

// ===================== Router =====================
function onRoute() {
  if (cleanupCurrent) {
    try {
      cleanupCurrent()
    } catch (e) {
      /* ignore */
    }
    cleanupCurrent = null
  }
  const { path, query } = parseHash()
  const guard = async () => {
    if (path === '/' || path === '/home') {
      cleanupCurrent = mountHome()
    } else if (path === '/record') {
      cleanupCurrent = mountRecord()
    } else if (path === '/stage') {
      cleanupCurrent = mountStage(query.id)
    } else if (path === '/train') {
      cleanupCurrent = mountTrain({
        stageId: query.stage || 'basic',
        slot: query.slot || 'morning',
        plannedSec: query.sec || '300',
      })
    } else if (path === '/feedback') {
      cleanupCurrent = mountFeedback({
        stageId: query.stage || 'basic',
        slot: query.slot || 'morning',
        xp: query.xp || '0',
      })
    } else {
      navigate('/home')
    }
  }
  if (!getUserName()) {
    ensureUser().then(guard)
  } else {
    guard()
  }
}

function ensureHash() {
  if (!window.location.hash) window.location.hash = '#/home'
}

window.addEventListener('hashchange', onRoute)
window.addEventListener('pageshow', () => {
  ensureHash()
  onRoute()
})

applyThemeToBody(getTimeTheme())
ensureHash()
onRoute()
