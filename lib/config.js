/**
 * 本地用户配置
 *
 * - 训练数据只保存在浏览器 localStorage（不再上传到任何服务器）
 * - 仅保留用户昵称作为本地标识，写入 localStorage
 */

export const USER_KEY = 'kegel_user_name'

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
