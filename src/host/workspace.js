import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import { MAX_ROOTS, SCAN_CONCURRENCY } from './constants.js'
import { jsonResponse } from './response.js'

/** 解析真实路径；无法解析时返回 null。 */
export function canonicalPath(value) {
  try {
    return realpathSync.native(value)
  } catch {
    try {
      return realpathSync(value)
    } catch {
      return null
    }
  }
}

/** 判断规范化路径 resolved 是否位于规范化目录 base 之内（含相等）。 */
export function isPathInside(base, resolved) {
  const relative = path.relative(base, resolved)
  return relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))
}

/** 判断路径是否严格位于目录内部（不包含目录自身）。 */
export function isInsideDirectory(base, target) {
  const relative = path.relative(base, target)
  return (
    relative !== ''
    && relative !== '..'
    && !relative.startsWith('..' + path.sep)
    && !path.isAbsolute(relative)
  )
}

/** 读取单个已注册工作区关联的所有本地目录（规范化后的真实路径）。 */
export function workspaceDirectories(ctx, workspace) {
  const dirs = []
  const seen = new Set()
  const add = (candidate) => {
    if (typeof candidate !== 'string' || candidate === '') return
    const base = canonicalPath(candidate)
    if (base === null || seen.has(base)) return
    seen.add(base)
    dirs.push(base)
  }
  const envId = workspace?.defaultEnvironmentId
  const environments = ctx?.workspaceRegistry?.environments
  if (typeof envId === 'string' && envId !== '' && environments !== undefined && environments !== null) {
    try {
      const env = typeof environments.get === 'function' ? environments.get(envId) : undefined
      if (Array.isArray(env?.resources)) {
        for (const resource of env.resources) {
          if (resource?.kind === 'dir') add(resource.path)
        }
      }
      if (dirs.length === 0 && typeof environments.mainDirectory === 'function') {
        add(environments.mainDirectory(envId))
      }
    } catch {
      // 跳过异常环境记录，回退到兼容字段。
    }
  }
  if (typeof workspace?.path === 'string' && workspace.path !== '') add(workspace.path)
  return dirs
}

/** 判断目标路径是否位于某个已注册工作区之内。 */
export function isInsideWorkspace(ctx, target) {
  let workspaces
  try {
    workspaces = ctx.workspaceRegistry.list()
  } catch {
    return false
  }
  if (!Array.isArray(workspaces)) return false
  const resolved = canonicalPath(target)
  if (resolved === null) return false
  for (const workspace of workspaces) {
    for (const base of workspaceDirectories(ctx, workspace)) {
      if (isPathInside(base, resolved)) return true
    }
  }
  return false
}

/** 校验并规范化工作区根目录，返回解析过符号链接的真实路径。 */
export function resolveWorkspaceRoot(value) {
  if (typeof value !== 'string' || value.trim() === '') return null
  if (!path.isAbsolute(value)) return null
  if (!existsSync(value)) return null
  try {
    if (!statSync(value).isDirectory()) return null
    return canonicalPath(value)
  } catch {
    return null
  }
}

/** 校验 git 元数据与对象目录都归属于已注册的工作区。 */
export function repositoryStorage(repo, ctx) {
  if (!ctx || !isInsideWorkspace(ctx, repo)) return null
  const readPointer = (file) => {
    if (statSync(file).size > 8192) throw new Error('oversized Git pointer')
    return readFileSync(file, 'utf8').trim()
  }
  try {
    let gitDir = path.join(repo, '.git')
    if (statSync(gitDir).isFile()) {
      const pointer = readPointer(gitDir)
      if (!pointer.startsWith('gitdir: ')) return null
      gitDir = path.resolve(repo, pointer.slice(8))
    }
    gitDir = canonicalPath(gitDir)
    if (gitDir === null || !isInsideWorkspace(ctx, gitDir)) return null
    let commonDir = gitDir
    const commonFile = path.join(gitDir, 'commondir')
    if (existsSync(commonFile)) commonDir = canonicalPath(path.resolve(gitDir, readPointer(commonFile)))
    if (commonDir === null || !isInsideWorkspace(ctx, commonDir)) return null
    const objects = canonicalPath(path.join(commonDir, 'objects'))
    if (objects === null || !isInsideWorkspace(ctx, objects)) return null
    const alternates = path.join(objects, 'info', 'alternates')
    if (existsSync(alternates) && readPointer(alternates) !== '') return null
    return { gitDir, commonDir }
  } catch {
    return null
  }
}

/** 解析并校验请求中的一个或多个 root 查询参数（支持 DSH 0.4.0 多目录工作区）。 */
export function resolveRequestRoots(url, ctx) {
  const requested = url.searchParams.getAll('root')
  if (requested.length === 0) return { error: jsonResponse(400, { error: 'invalid-root', root: '' }) }
  const roots = []
  const seen = new Set()
  for (const candidate of requested) {
    const resolved = resolveWorkspaceRoot(candidate)
    if (resolved === null) return { error: jsonResponse(400, { error: 'invalid-root', root: candidate ?? '' }) }
    if (!isInsideWorkspace(ctx, resolved)) return { error: jsonResponse(403, { error: 'outside-workspace', root: resolved }) }
    if (seen.has(resolved)) continue
    seen.add(resolved)
    roots.push(resolved)
    if (roots.length >= MAX_ROOTS) break
  }
  return { root: roots[0], roots }
}

/** 按固定并发度异步映射列表。 */
export async function boundedMap(items, action, signal) {
  const results = new Array(items.length)
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(SCAN_CONCURRENCY, items.length) }, async () => {
    while (cursor < items.length) {
      signal?.throwIfAborted()
      const index = cursor++
      results[index] = await action(items[index], index)
    }
  }))
  return results
}
