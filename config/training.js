/** PC肌训练 — 阶段、时长、解锁、XP 配置 */

/** 完成计划时长的比例下限，达到才计为 1 次训练 */
const MIN_COMPLETE_RATIO = 0.9

const STAGES = [
  {
    id: 'basic',
    name: '基础阶段',
    nameEn: 'BASIC',
    difficulty: 2,
    slots: ['morning', 'night'],
    recommendDays: '20-40',
    unlock: { type: 'default' },
    xpMultiplier: 1.0,
    durations: { morning: 300, noon: 0, night: 450 },
    rules: '每日完成晨间、晚间各 1 次训练。\n累计 20 个有效训练日后解锁「提升阶段」。',
    gradient: 'linear-gradient(135deg, #5c4a28 0%, #3d3420 100%)',
    gradientDay: 'linear-gradient(135deg, #fffdf5 0%, #f0e4b8 100%)',
    bg: '/assets/stages/stage-basic.svg',
  },
  {
    id: 'improve',
    name: '提升阶段',
    nameEn: 'IMPROVE',
    difficulty: 3,
    slots: ['morning', 'noon', 'night'],
    recommendDays: '30-90',
    unlock: { type: 'prevCumulative', stage: 'basic', days: 20 },
    xpMultiplier: 1.2,
    durations: { morning: 600, noon: 720, night: 600 },
    rules: '每日完成晨、中、晚各 1 次。\n连续 30 个有效训练日，或本阶段累计 90 天，解锁「强化阶段」。',
    gradient: 'linear-gradient(135deg, #1e5c48 0%, #123828 100%)',
    gradientDay: 'linear-gradient(135deg, #f0faf6 0%, #a8dcc4 100%)',
    bg: '/assets/stages/stage-improve.svg',
  },
  {
    id: 'strengthen',
    name: '强化阶段',
    nameEn: 'STRENGTHEN',
    difficulty: 4,
    slots: ['morning', 'noon', 'night'],
    recommendDays: '60-180',
    unlock: {
      type: 'prevStreakOrCumulative',
      stage: 'improve',
      streak: 30,
      cumulative: 90,
    },
    xpMultiplier: 1.5,
    durations: { morning: 720, noon: 900, night: 720 },
    rules: '每日完成晨、中、晚各 1 次。\n连续 60 天或累计 180 天解锁「达人阶段」。',
    gradient: 'linear-gradient(135deg, #8c4018 0%, #5c2808 100%)',
    gradientDay: 'linear-gradient(135deg, #fff5eb 0%, #ffb878 100%)',
    bg: '/assets/stages/stage-strengthen.svg',
  },
  {
    id: 'expert',
    name: '达人阶段',
    nameEn: 'EXPERT',
    difficulty: 5,
    slots: ['morning', 'noon', 'night'],
    recommendDays: '180+',
    unlock: {
      type: 'prevStreakOrCumulative',
      stage: 'strengthen',
      streak: 60,
      cumulative: 180,
    },
    xpMultiplier: 2.0,
    durations: { morning: 927, noon: 1227, night: 927 },
    rules: '每日完成晨、中、晚各 1 次。\n最高阶段，坚持维持训练习惯。',
    gradient: 'linear-gradient(135deg, #4a3270 0%, #2a1848 100%)',
    gradientDay: 'linear-gradient(135deg, #f8f2fc 0%, #c8b0e0 100%)',
    bg: '/assets/stages/stage-expert.svg',
  },
]

function getStageGradient(stage, themeId) {
  if (themeId === 'day' && stage.gradientDay) return stage.gradientDay
  return stage.gradient
}

const SLOT_LABELS = {
  morning: '晨间',
  noon: '午间',
  night: '晚间',
}

const TITLES = [
  { minXp: 0, name: '初习之路' },
  { minXp: 500, name: '稳步前行' },
  { minXp: 1500, name: '精进不休' },
  { minXp: 3000, name: '凌云壮志' },
  { minXp: 4500, name: '达人风范' },
]

const STORAGE_KEY = 'pcmuscle_v1'

function getStageById(id) {
  return STAGES.find((s) => s.id === id) || STAGES[0]
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}分${String(s).padStart(2, '0')}秒`
}

function parseDurationDisplay(sec) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m > 0 && s > 0) return `${m}分${s}秒`
  if (m > 0) return `${m}分`
  return `${s}秒`
}

function isSessionQualified(actualSec, plannedSec) {
  if (!plannedSec || plannedSec <= 0) return false
  return actualSec >= Math.ceil(plannedSec * MIN_COMPLETE_RATIO)
}

function getMinRequiredSec(plannedSec) {
  return Math.ceil(plannedSec * MIN_COMPLETE_RATIO)
}

module.exports = {
  STAGES,
  SLOT_LABELS,
  TITLES,
  STORAGE_KEY,
  MIN_COMPLETE_RATIO,
  isSessionQualified,
  getMinRequiredSec,
  getStageById,
  getStageGradient,
  formatDuration,
  parseDurationDisplay,
}
