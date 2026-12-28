import { existsSync } from 'node:fs'
import { opendir } from 'node:fs/promises'
import path from 'node:path'
import { MAX_DIRS, MAX_ENTRIES, MAX_REPOS, SKIP_DIRS } from './constants.js'
import { canonicalPath } from './workspace.js'

/** Compute a repository's display name relative to its workspace root (POSIX separators). */
export function repoDisplayName(root, repo) {
  const relative = path.relative(root, repo)
  return relative === '' ? path.basename(root) : relative.split(path.sep).join('/')
}

/** Discover all git repositories inside `root` up to `maxDepth`. */
export async function discoverRepos(root, maxDepth, signal) {
  const repos = []
  const seen = new Set()
  let visited = 0
  let truncated = false
  let entriesSeen = 0
  async function walk(dir, depth) {
    signal?.throwIfAborted()
    if (repos.length >= MAX_REPOS || visited >= MAX_DIRS) {
      truncated = true
      return
    }
    const current = path.resolve(dir)
    if (seen.has(current)) return
    seen.add(current)
    visited += 1
    if (existsSync(path.join(current, '.git'))) {
      repos.push(current)
      if (repos.length >= MAX_REPOS) {
        truncated = true
        return
      }
    }
    if (depth >= maxDepth) return
    let directory
    try {
      directory = await opendir(current)
    } catch {
      return
    }
    for await (const entry of directory) {
      signal?.throwIfAborted()
      entriesSeen += 1
      if (repos.length >= MAX_REPOS || visited >= MAX_DIRS || entriesSeen >= MAX_ENTRIES) {
        truncated = true
        return
      }
      if (!entry.isDirectory()) continue
      if (entry.name.startsWith('.') || SKIP_DIRS.has(entry.name)) continue
      await walk(path.join(current, entry.name), depth + 1)
    }
  }
  await walk(root, 0)
  return { repos, truncated }
}

/** Assign unique human-readable prefix labels for each root in a multi-root workspace. */
function buildRootLabels(roots) {
  const baseLabels = roots.map((root) => path.basename(root) || root)
  const counts = new Map()
  for (const label of baseLabels) counts.set(label, (counts.get(label) ?? 0) + 1)
  const used = new Set()
  return roots.map((root, index) => {
    let candidate = baseLabels[index]
    if ((counts.get(candidate) ?? 0) > 1) {
      const parent = path.basename(path.dirname(root))
      if (parent !== '' && parent !== candidate) candidate = parent + '/' + candidate
    }
    if (!used.has(candidate)) {
      used.add(candidate)
      return candidate
    }
    let suffix = 2
    while (used.has(candidate + ' (' + suffix + ')')) suffix += 1
    const unique = candidate + ' (' + suffix + ')'
    used.add(unique)
    return unique
  })
}

/** Discover git repositories across one or more workspace roots, deduplicated with unique display names. */
export async function discoverReposAcrossRoots(roots, maxDepth, signal) {
  if (roots.length === 1) {
    const discovered = await discoverRepos(roots[0], maxDepth, signal)
    const nameByRepo = new Map()
    for (const repo of discovered.repos) nameByRepo.set(repo, repoDisplayName(roots[0], repo))
    return { repos: discovered.repos, nameByRepo, truncated: discovered.truncated }
  }
  const labels = buildRootLabels(roots)
  const repos = []
  const seenRepos = new Set()
  const usedNames = new Set()
  const nameByRepo = new Map()
  let truncated = false
  for (let index = 0; index < roots.length; index += 1) {
    signal?.throwIfAborted()
    if (repos.length >= MAX_REPOS) {
      truncated = true
      break
    }
    const root = roots[index]
    const label = labels[index]
    const discovered = await discoverRepos(root, maxDepth, signal)
    if (discovered.truncated) truncated = true
    for (const repo of discovered.repos) {
      const canonical = canonicalPath(repo) ?? repo
      if (seenRepos.has(canonical)) continue
      if (repos.length >= MAX_REPOS) {
        truncated = true
        break
      }
      seenRepos.add(canonical)
      repos.push(repo)
      const relative = path.relative(root, repo)
      let name = relative === '' ? label : label + '/' + relative.split(path.sep).join('/')
      if (usedNames.has(name)) {
        let suffix = 2
        while (usedNames.has(name + ' (' + suffix + ')')) suffix += 1
        name = name + ' (' + suffix + ')'
      }
      usedNames.add(name)
      nameByRepo.set(repo, name)
    }
  }
  return { repos, nameByRepo, truncated }
}
