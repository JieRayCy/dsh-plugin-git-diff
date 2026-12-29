import { DIFF_RESOURCE_PREFIX, PALETTE, TAB_PARAMS_KEY, TAB_PARAMS_LIMIT } from './constants.js'

/** In-memory worktree snapshot cache used to avoid blank flashes on remount. */
export const changesCache = new Map()

/** Insert an entry into a bounded LRU-like Map, evicting the oldest entries. */
export function remember(cache, key, value, limit) {
  cache.delete(key)
  cache.set(key, value)
  while (cache.size > limit) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

/** Deterministically pick a palette index from a repository path or name. */
export function paletteIndex(value) {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash % PALETTE.length
}

/** Persist diff tab parameters to localStorage for reload recovery. */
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
    // Ignore persistence errors in private browsing or when storage quota is exceeded.
  }
}

/** Recall persisted diff tab parameters by contentId. */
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

/** Build a deterministic right-sidebar resource URI for a working-tree file diff. */
export function diffResourceAddress(repo, scope, file) {
  const query = new URLSearchParams({ repo, scope, file })
  return DIFF_RESOURCE_PREFIX + '?' + query.toString()
}

/** Parse `{ repo, scope, file }` back from a diff resource URI, or return undefined. */
export function parseDiffResourceAddress(address) {
  if (typeof address !== 'string' || !address.startsWith(DIFF_RESOURCE_PREFIX)) return undefined
  try {
    const parsed = new URL(address)
    const repo = parsed.searchParams.get('repo') ?? ''
    const scope = parsed.searchParams.get('scope') ?? ''
    const file = parsed.searchParams.get('file') ?? ''
    if (repo === '' || scope === '' || file === '') return undefined
    return { repo, scope, file }
  } catch {
    return undefined
  }
}

/** Empty navigation parameters are also used by the host on restoration. */
export function tabParams(tab) {
  const params = tab.navigation?.params
  if (params !== null && typeof params === 'object' && Object.keys(params).length > 0) return params
  const contentId = typeof tab.contentId === 'string' ? tab.contentId : ''
  return recallTabParams(contentId) ?? parseDiffResourceAddress(contentId) ?? {}
}

/** Parse starting line numbers and line counts from a unified diff hunk header. */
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

/** Count total changed files across all four status buckets for a repository. */
export function changeRepoFiles(repo) {
  const count = (list) => (Array.isArray(list) ? list.length : 0)
  return count(repo.conflicted) + count(repo.staged) + count(repo.unstaged) + count(repo.untracked)
}

/** Read directory resources for a given environmentId from DSH 0.4.0 workspaces.environments. */
export function readEnvironmentResources(getWorkspaces, environmentId) {
  if (typeof environmentId !== 'string' || environmentId === '') return null
  const environments = getWorkspaces?.()?.environments
  if (typeof environments?.getSnapshot !== 'function') return null
  const list = environments.getSnapshot()
  if (!Array.isArray(list)) return null
  const match = list.find((item) => item?.environmentId === environmentId)
  return Array.isArray(match?.resources) ? match.resources : null
}

/** Append one or more workspace root paths as `root` URL query parameters. */
export function appendRootParams(params, roots) {
  for (const root of roots) params.append('root', root)
  return params
}
