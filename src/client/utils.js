import { PALETTE, TAB_PARAMS_KEY, TAB_PARAMS_LIMIT } from './constants.js'

/** 工作区改动缓存：重挂载时先用旧数据渲染。 */
export const changesCache = new Map()

/** 写入有上限的缓存，超出时淘汰最旧的条目。 */
export function remember(cache, key, value, limit) {
  cache.delete(key)
  cache.set(key, value)
  while (cache.size > limit) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

/** 按仓库路径稳定分配配色。 */
export function paletteIndex(value) {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash % PALETTE.length
}

/** 记住一个差异页签的定位参数，供同源页面重载后恢复。 */
export function rememberTabParams(contentId, params) {
  if (contentId === '' || typeof localStorage === 'undefined') return
  try {
    const raw = localStorage.getItem(TAB_PARAMS_KEY)
    const parsed = raw === null ? {} : JSON.parse(raw)
    const map = typeof parsed === 'object' && parsed !== null ? parsed : {}
    map[contentId] = params
    const keys = Object.keys(map)
    while (keys.length > TAB_PARAMS_LIMIT) {
      const oldest = keys.shift()
      if (oldest !== undefined) delete map[oldest]
    }
    localStorage.setItem(TAB_PARAMS_KEY, JSON.stringify(map))
  } catch {
    // 隐私模式或存储配额不足时放弃持久化。
  }
}

/** 读取一个差异页签记住的定位参数。 */
export function recallTabParams(contentId) {
  if (contentId === '' || typeof localStorage === 'undefined') return undefined
  try {
    const raw = localStorage.getItem(TAB_PARAMS_KEY)
    if (raw === null) return undefined
    const parsed = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return undefined
    const params = parsed[contentId]
    return typeof params === 'object' && params !== null ? params : undefined
  } catch {
    return undefined
  }
}

/** Empty navigation parameters are also used by the host on restoration. */
export function tabParams(tab) {
  const params = tab.navigation?.params
  if (params !== null && typeof params === 'object' && Object.keys(params).length > 0) return params
  const contentId = typeof tab.contentId === 'string' ? tab.contentId : ''
  return recallTabParams(contentId) ?? {}
}

/** 解析 hunk 头里的新旧起始行号与行数。 */
export function hunkInfo(header) {
  const match = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(header)
  if (match === null) return { oldLine: 1, oldCount: 0, newLine: 1, newCount: 0 }
  return {
    oldLine: Number(match[1]),
    oldCount: match[2] === undefined ? 1 : Number(match[2]),
    newLine: Number(match[3]),
    newCount: match[4] === undefined ? 1 : Number(match[4]),
  }
}

/** 汇总一个仓库四类改动的文件数。 */
export function changeRepoFiles(repo) {
  const count = (list) => (Array.isArray(list) ? list.length : 0)
  return count(repo.conflicted) + count(repo.staged) + count(repo.unstaged) + count(repo.untracked)
}

/** 从 DSH 0.4.0 workspaces.environments 快照中查找指定环境的资源列表。 */
export function readEnvironmentResources(getWorkspaces, environmentId) {
  if (typeof environmentId !== 'string' || environmentId === '') return null
  const environments = getWorkspaces?.()?.environments
  if (typeof environments?.getSnapshot !== 'function') return null
  const list = environments.getSnapshot()
  if (!Array.isArray(list)) return null
  const match = list.find((item) => item?.environmentId === environmentId)
  return Array.isArray(match?.resources) ? match.resources : null
}

/** 把当前工作区的一个或多个根目录追加为 URL 查询参数。 */
export function appendRootParams(params, roots) {
  for (const root of roots) params.append('root', root)
  return params
}
