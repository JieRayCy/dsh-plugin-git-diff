import { lstatSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { PATCH_LINE_CHARS, PATCH_LINE_LIMIT, UNTRACKED_READ_LIMIT } from './constants.js'
import { git, isGitRepoRoot, readOnlyConfigNeutralisers } from './git.js'
import { hasGitDirSegment, parseStatusV1Z, parseUnifiedDiff, safeRelativePath } from './parsers.js'
import { jsonResponse, readFailure } from './response.js'
import { canonicalPath, isInsideDirectory, isInsideWorkspace, resolveWorkspaceRoot } from './workspace.js'

/**
 * Synthesize a local diff preview for an untracked file confirmed by git,
 * rejecting `.git` segments and symlinks escaping the repository.
 */
async function readUntrackedPreview(repo, file, options) {
  if (hasGitDirSegment(file)) return jsonResponse(404, { error: 'patch-not-found', file })
  const target = path.join(repo, file)
  let stats
  try {
    stats = lstatSync(target)
  } catch {
    return jsonResponse(404, { error: 'patch-not-found', file })
  }
  if (!stats.isSymbolicLink() && !stats.isFile()) return jsonResponse(400, { error: 'invalid-file', file })
  const normalizedFile = file.split('\\').join('/')
  const statusResult = await git(
    ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=all', '--', normalizedFile],
    repo,
    options,
  )
  if (!statusResult.ok) return readFailure(statusResult, 'patch-not-found')
  const parsed = parseStatusV1Z(statusResult.stdout)
  const isUntracked = parsed.entries.some(
    (entry) => entry.x === '?' && entry.y === '?' && entry.path === normalizedFile,
  )
  if (!isUntracked) return jsonResponse(404, { error: 'patch-not-found', file })
  if (stats.isSymbolicLink()) {
    return jsonResponse(200, {
      file, binary: false, truncated: false, additions: 0, deletions: 0, hunks: [], symbolicLink: true,
    })
  }
  const real = canonicalPath(target)
  if (real === null || !isInsideDirectory(repo, real)) {
    return jsonResponse(404, { error: 'patch-not-found', file })
  }
  if (stats.size > UNTRACKED_READ_LIMIT) {
    return jsonResponse(200, {
      file, binary: false, truncated: true, additions: 0, deletions: 0, hunks: [], tooLarge: true,
    })
  }
  let buffer
  try {
    buffer = readFileSync(real)
  } catch {
    return jsonResponse(404, { error: 'patch-not-found', file })
  }
  if (buffer.length > UNTRACKED_READ_LIMIT) {
    return jsonResponse(200, {
      file, binary: false, truncated: true, additions: 0, deletions: 0, hunks: [], tooLarge: true,
    })
  }
  if (buffer.includes(0)) {
    return jsonResponse(200, {
      file, binary: true, truncated: false, additions: 0, deletions: 0, hunks: [],
    })
  }
  let text = buffer.toString('utf8')
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  const rawLines = text.split('\n')
  if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') rawLines.pop()
  const lines = []
  let truncated = false
  for (const rawLine of rawLines) {
    if (lines.length >= PATCH_LINE_LIMIT) {
      truncated = true
      break
    }
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine
    lines.push({ type: 'add', text: line.length > PATCH_LINE_CHARS ? line.slice(0, PATCH_LINE_CHARS) + '…' : line })
  }
  return jsonResponse(200, {
    file,
    binary: false,
    truncated,
    additions: rawLines.length,
    deletions: 0,
    hunks: lines.length === 0 ? [] : [{ header: '@@ -0,0 +1,' + rawLines.length + ' @@', lines }],
  })
}

/** Handle HTTP requests for a single file's working-tree diff. */
export async function handleDiff(request, ctx) {
  const url = new URL(request.url)
  const requested = url.searchParams.get('repo')
  const repo = resolveWorkspaceRoot(requested)
  const scope = url.searchParams.get('scope') ?? ''
  const file = url.searchParams.get('file') ?? ''
  if (repo === null) return jsonResponse(400, { error: 'invalid-repo', repo: requested ?? '' })
  if (!isInsideWorkspace(ctx, repo)) return jsonResponse(403, { error: 'outside-workspace', repo })
  if (scope !== 'staged' && scope !== 'unstaged' && scope !== 'untracked') {
    return jsonResponse(400, { error: 'invalid-scope', scope })
  }
  const fileError = safeRelativePath(file)
  if (fileError !== null) return jsonResponse(400, { error: fileError, file })
  if (hasGitDirSegment(file)) return jsonResponse(400, { error: 'invalid-file', file })
  if (!(await isGitRepoRoot(repo, ctx, request.signal))) {
    return jsonResponse(400, { error: 'invalid-repo', repo })
  }
  const neutralisers = await readOnlyConfigNeutralisers(repo, request.signal, ctx)
  if (!neutralisers.ok) return readFailure(neutralisers, 'unsafe-config')
  const gitOptions = { signal: request.signal, ctx, config: neutralisers.config }
  if (scope === 'untracked') return readUntrackedPreview(repo, file, gitOptions)
  const result = await git(
    [
      'diff',
      ...(scope === 'staged' ? ['--cached'] : []),
      '-U3',
      '--no-color',
      '--no-renames',
      '--ignore-submodules=all',
      '--',
      file,
    ],
    repo,
    gitOptions,
  )
  if (!result.ok) return readFailure(result, 'patch-not-found')
  return jsonResponse(200, { scope, file, ...parseUnifiedDiff(result.stdout) })
}
