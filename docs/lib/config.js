/**
 * 服务端配置：GitHub Contents API
 *
 * - 通过 PUT/GET /repos/{owner}/{repo}/contents/{path} 读写 users.json
 * - 需要在 GitHub 创建一个 PAT（Personal Access Token），最小权限：Contents: Read and write
 * - token 只能由用户在页面里手动输入，存在 localStorage，不进仓库
 * - 首次接入时需要在仓库里手动创建一个 users.json 空文件（内容：{}），后续由本前端写入
 */

const DEFAULT_REPO = {
  owner: 'pengbihao',
  repo: 'kegel_training',
  branch: 'main',
  path: 'docs/server/data/users.json',
  commitAuthor: {
    name: 'kegel-training-web',
    email: '[email protected]',
  },
}

export const REPO_CONFIG = {
  ...DEFAULT_REPO,
}

export function getRepoConfig() {
  // 允许用户/开发者覆盖：localStorage 中可写 kegel_repo_override
  try {
    const raw = localStorage.getItem('kegel_repo_override')
    if (!raw) return REPO_CONFIG
    const obj = JSON.parse(raw)
    return { ...REPO_CONFIG, ...obj }
  } catch (e) {
    return REPO_CONFIG
  }
}

export function setRepoConfig(patch) {
  try {
    const cur = getRepoConfig()
    const next = { ...cur, ...patch }
    localStorage.setItem('kegel_repo_override', JSON.stringify(next))
  } catch (e) {
    /* ignore */
  }
}

export const TOKEN_KEY = 'kegel_github_token'
export const USER_KEY = 'kegel_user_name'

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch (e) {
    return ''
  }
}

export function setToken(t) {
  try {
    localStorage.setItem(TOKEN_KEY, t || '')
  } catch (e) {
    /* ignore */
  }
}

export function getUserName() {
  try {
    return localStorage.getItem(USER_KEY) || ''
  } catch (e) {
    return ''
  }
}

export function setUserName(name) {
  try {
    localStorage.setItem(USER_KEY, name || '')
  } catch (e) {
    /* ignore */
  }
}
