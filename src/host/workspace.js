import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import { MAX_ROOTS, SCAN_CONCURRENCY } from './constants.js'
import { jsonResponse } from './response.js'

/** Resolve the canonical realpath, or return null if resolution fails. */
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

/** Return true if canonical path `resolved` is equal to or inside canonical `base`. */
export function isPathInside(base, resolved) {
  const relative = path.relative(base, resolved)
  return relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))
}

/** Return true if `target` is strictly inside `base` (not equal to `base`). */
export function isInsideDirectory(base, target) {
  const relative = path.relative(base, target)
  return (
    relative !== ''
    && relative !== '..'
    && !relative.startsWith('..' + path.sep)
    && !path.isAbsolute(relative)
  )
}

/** Collect all canonical local directories associated with a registered workspace. */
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
      // Ignore malformed environment entries and fall back to legacy workspace fields.
    }
  }
  if (typeof workspace?.path === 'string' && workspace.path !== '') add(workspace.path)
  return dirs
}

/** Return true if `target` resolves inside any registered workspace directory. */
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

/** Validate and canonicalize an absolute workspace root directory. */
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

/** Verify that git metadata and object directories belong to registered workspaces. */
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

/** Parse and validate one or more `root` query parameters (DSH 0.4.0 multi-directory support). */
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

/** Map items asynchronously with bounded concurrency. */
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
