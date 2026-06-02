/**
 * 通过 GitHub Contents API 读写 docs/server/data/users.json
 *
 * 公共方法：
 *   fetchAll()    - 拉取整个 JSON（包含所有用户的汇总）
 *   upsertUser(summary) - 写入或更新当前用户的汇总，返回 { ok, data, error }
 *   testConnection()     - 用当前 token 试读仓库，验证 token 有效
 */

import { getRepoConfig, getToken } from './config.js'

function apiBase() {
  const c = getRepoConfig()
  return `https://api.github.com/repos/${c.owner}/${c.repo}`
}

function filePath() {
  return getRepoConfig().path
}

function branchName() {
  return getRepoConfig().branch
}

function authHeaders() {
  const t = getToken()
  if (!t) throw new Error('未设置 GitHub Token')
  return {
    Authorization: `Bearer ${t}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

async function ghGetContents() {
  const url = `${apiBase()}/contents/${filePath()}?ref=${encodeURIComponent(branchName())}`
  const res = await fetch(url, { headers: authHeaders() })
  if (res.status === 404) {
    // 文件不存在：返回空 users
    return { exists: false, sha: null, content: { users: {} } }
  }
  if (!res.ok) {
    const txt = await res.text()
    throw new Error(`读取失败: ${res.status} ${txt}`)
  }
  const json = await res.json()
  let content = { users: {} }
  try {
    const raw = atob(json.content.replace(/\n/g, ''))
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      if (parsed.users && typeof parsed.users === 'object') content = parsed
      else {
        // 兼容：旧版直接是 dict
        content = { users: parsed }
      }
    }
  } catch (e) {
    content = { users: {} }
  }
  return { exists: true, sha: json.sha, content }
}

async function ghPutContents(newContent, sha) {
  const c = getRepoConfig()
  const body = {
    message: `kegel-training: update users.json`,
    content: btoa(unescape(encodeURIComponent(JSON.stringify(newContent, null, 2)))),
    branch: c.branch,
    ...(sha ? { sha } : {}),
    ...(c.commitAuthor
      ? { committer: c.commitAuthor, author: c.commitAuthor }
      : {}),
  }
  const url = `${apiBase()}/contents/${filePath()}`
  const res = await fetch(url, {
    method: 'PUT',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const txt = await res.text()
    throw new Error(`保存失败: ${res.status} ${txt}`)
  }
  const json = await res.json()
  return { sha: json.content.sha, content: newContent }
}

export async function testConnection() {
  const url = `${apiBase()}?per_page=1`
  const res = await fetch(url, { headers: authHeaders() })
  if (res.status === 401) throw new Error('Token 无效或权限不足')
  if (!res.ok) throw new Error(`校验失败: ${res.status}`)
  return true
}

export async function fetchAll() {
  const { content } = await ghGetContents()
  return content && typeof content === 'object' ? content : { users: {} }
}

let memCache = null

export async function loadSummary() {
  const name = (getUserName() || '').trim()
  if (!name) return null
  if (!memCache) memCache = await fetchAll()
  const users = (memCache && memCache.users) || memCache || {}
  return users[name] || null
}

export async function saveSummary(summary) {
  const name = (getUserName() || '').trim()
  if (!name) throw new Error('未设置用户昵称')
  const { exists, sha, content } = await ghGetContents()
  const data = content && typeof content === 'object' ? { ...content } : { users: {} }
  if (!data.users || typeof data.users !== 'object') data.users = {}
  data.users[name] = summary
  const { sha: newSha } = await ghPutContents(data, exists ? sha : null)
  memCache = data
  return { ok: true, sha: newSha, data }
}

export function clearCache() {
  memCache = null
}
