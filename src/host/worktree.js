import { MAX_CHANGE_ENTRIES, WORKTREE_CACHE_BYTE_LIMIT, WORKTREE_CACHE_LIMIT, WORKTREE_CACHE_TTL } from './constants.js'
import { discoverReposAcrossRoots, repoDisplayName } from './discovery.js'
import { filterRepoRoots, git, readOnlyConfigNeutralisers } from './git.js'
import { parseBranchHeader, parseNumstatZ, parseStatusV1Z } from './parsers.js'
import { jsonResponse } from './response.js'
import { boundedMap, resolveRequestRoots } from './workspace.js'

/** Worktree response cache keyed by workspace roots and scan depth. */
const worktreeCache = new Map()

/** Remove expired entries from the cache. */
function pruneCache(cache, ttl) {
  const now = Date.now()
  for (const [key, entry] of cache) {
    if (now - entry.at >= ttl) cache.delete(key)
  }
}

/** Insert a cache entry while enforcing item count and byte size limits. */
function setBoundedCache(cache, key, value, limit, byteLimit = Infinity) {
  const serialized = Number.isFinite(byteLimit) ? JSON.stringify(value) : null
  const bytes = serialized === null ? 0 : Buffer.byteLength(serialized)
  if (bytes > byteLimit) return
  cache.delete(key)
  cache.set(key, { at: Date.now(), value: serialized === null ? value : JSON.parse(serialized), bytes })
  let totalBytes = [...cache.values()].reduce((total, entry) => total + (entry.bytes ?? 0), 0)
  while (cache.size > limit || totalBytes > byteLimit) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    totalBytes -= cache.get(oldest).bytes ?? 0
    cache.delete(oldest)
  }
}

/** Cap the four change groups to MAX_CHANGE_ENTRIES in priority order. */
function capChangeEntries(detail) {
  let remaining = MAX_CHANGE_ENTRIES
  let truncated = false
  for (const group of [detail.conflicted, detail.staged, detail.unstaged, detail.untracked]) {
    if (group.length <= remaining) {
      remaining -= group.length
      continue
    }
    group.length = remaining
    remaining = 0
    truncated = true
  }
  return truncated
}

/**
 * Read uncommitted working-tree changes for a single repository (read-only).
 * @param {string} repo Absolute repository path.
 * @param {string} root Workspace root used for fallback display names.
 */
async function readWorktreeRepo(repo, root, signal, ctx, displayName) {
  const detail = {
    name: typeof displayName === 'string' && displayName !== '' ? displayName : repoDisplayName(root, repo),
    path: repo,
    branch: '',
    upstream: null,
    unborn: false,
    error: null,
    staged: [],
    unstaged: [],
    untracked: [],
    conflicted: [],
    totals: { insertions: 0, deletions: 0 },
    filesTruncated: false,
  }
  const neutralisers = await readOnlyConfigNeutralisers(repo, signal, ctx)
  if (!neutralisers.ok) return { ...detail, error: neutralisers.message }
  const options = { signal, ctx, config: neutralisers.config }
  const [statusResult, stagedNumstat, unstagedNumstat] = await Promise.all([
    git(
      ['status', '--porcelain=v1', '-z', '--untracked-files=normal', '--ignore-submodules=all', '--no-renames', '--branch'],
      repo,
      options,
    ),
    git(['diff', '--cached', '--numstat', '-z', '--no-renames', '--ignore-submodules=all'], repo, options),
    git(['diff', '--numstat', '-z', '--no-renames', '--ignore-submodules=all'], repo, options),
  ])
  if (!statusResult.ok) detail.error = statusResult.message.slice(0, 300)
  else if (!stagedNumstat.ok) detail.error = stagedNumstat.message.slice(0, 300)
  else if (!unstagedNumstat.ok) detail.error = unstagedNumstat.message.slice(0, 300)
  const parsed = statusResult.ok ? parseStatusV1Z(statusResult.stdout) : { header: '', entries: [] }
  const branch = parseBranchHeader(parsed.header)
  detail.branch = branch.branch
  detail.upstream = branch.upstream
  detail.unborn = branch.unborn
  const stagedCounts = stagedNumstat.ok ? parseNumstatZ(stagedNumstat.stdout) : new Map()
  const unstagedCounts = unstagedNumstat.ok ? parseNumstatZ(unstagedNumstat.stdout) : new Map()
  const countFor = (counts, file) => {
    const count = counts.get(file)
    if (count === undefined) return { insertions: 0, deletions: 0, binary: false }
    return { insertions: count.insertions, deletions: count.deletions, binary: count.binary }
  }
  for (const entry of parsed.entries) {
    const { x, y } = entry
    if (x === '?' && y === '?') {
      detail.untracked.push({ path: entry.path, status: '?', directory: entry.path.endsWith('/') })
      continue
    }
    if (x === 'U' || y === 'U' || (x === 'A' && y === 'A') || (x === 'D' && y === 'D')) {
      detail.conflicted.push({ path: entry.path, status: 'U' })
      continue
    }
    if (x !== ' ' && x !== '?') {
      detail.staged.push({ path: entry.path, status: x, ...countFor(stagedCounts, entry.path) })
    }
    if (y !== ' ' && y !== '?') {
      detail.unstaged.push({ path: entry.path, status: y, ...countFor(unstagedCounts, entry.path) })
    }
  }
  for (const group of [detail.staged, detail.unstaged, detail.untracked, detail.conflicted]) {
    group.sort((left, right) => left.path.localeCompare(right.path))
  }
  detail.filesTruncated = capChangeEntries(detail)
  for (const group of [detail.staged, detail.unstaged]) {
    for (const entry of group) {
      if (typeof entry.insertions === 'number') detail.totals.insertions += entry.insertions
      if (typeof entry.deletions === 'number') detail.totals.deletions += entry.deletions
    }
  }
  return detail
}

/** Collect uncommitted working-tree changes across all repositories in the workspace. */
async function collectWorktree(request) {
  const effectiveRoots = Array.isArray(request.roots) && request.roots.length > 0 ? request.roots : [request.root]
  const discovered = await discoverReposAcrossRoots(effectiveRoots, request.maxDepth, request.signal)
  const verified = await filterRepoRoots(discovered.repos, request.ctx, request.signal)
  const details = await boundedMap(
    verified.repos,
    (repo) => readWorktreeRepo(repo, request.root, request.signal, request.ctx, discovered.nameByRepo.get(repo)),
    request.signal,
  )
  const sorted = [...details].sort((left, right) => left.name.localeCompare(right.name))
  const changed = sorted.filter(
    (detail) =>
      detail.error !== null
      || detail.staged.length > 0
      || detail.unstaged.length > 0
      || detail.untracked.length > 0
      || detail.conflicted.length > 0,
  )
  let totalFiles = 0
  for (const detail of changed) {
    totalFiles += detail.staged.length + detail.unstaged.length + detail.untracked.length + detail.conflicted.length
  }
  const byteBudget = WORKTREE_CACHE_BYTE_LIMIT - 16 * 1024
  const repos = []
  let bytes = 0
  let truncated = false
  for (const detail of sorted) {
    const size = Buffer.byteLength(JSON.stringify(detail))
    if (bytes + size > byteBudget) {
      truncated = true
      break
    }
    bytes += size
    repos.push(detail)
  }
  return {
    root: request.root,
    ...(effectiveRoots.length > 1 ? { roots: effectiveRoots } : {}),
    scannedAt: new Date().toISOString(),
    totalRepos: details.length,
    dirtyRepos: changed.length,
    cleanRepos: details.length - changed.length,
    totalFiles,
    truncated,
    reposTruncated: discovered.truncated,
    reposSkipped: verified.skipped.length,
    repos,
  }
}

/** Handle HTTP requests for the multi-repository worktree changes endpoint. */
export async function handleWorktree(request, ctx) {
  const url = new URL(request.url)
  const resolved = resolveRequestRoots(url, ctx)
  if ('error' in resolved) return resolved.error
  const { root, roots } = resolved
  const maxDepth = Math.floor(Math.min(Math.max(Number(url.searchParams.get('depth') ?? 4) || 4, 1), 10))
  const cacheKey = roots.join('\0') + '|' + maxDepth
  pruneCache(worktreeCache, WORKTREE_CACHE_TTL)
  const cached = worktreeCache.get(cacheKey)
  if (cached !== undefined) return jsonResponse(200, cached.value)
  const value = await collectWorktree({ root, roots, maxDepth, signal: request.signal, ctx })
  if (!request.signal.aborted) {
    setBoundedCache(worktreeCache, cacheKey, value, WORKTREE_CACHE_LIMIT, WORKTREE_CACHE_BYTE_LIMIT)
  }
  return jsonResponse(200, value)
}
