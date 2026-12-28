import path from 'node:path'
import { FIELD_SEP, PATCH_LINE_CHARS, PATCH_LINE_LIMIT } from './constants.js'

/**
 * Validate a relative file path from an incoming request.
 * Rejects empty values, NUL bytes, absolute paths, `..` segments, and trailing slashes.
 * @param {string} file Request file parameter.
 * @returns {string | null} Null if valid, otherwise an error code.
 */
export function safeRelativePath(file) {
  if (typeof file !== 'string' || file === '') return 'invalid-file'
  if (file.includes('\u0000')) return 'invalid-file'
  if (path.isAbsolute(file) || file.split(/[\\/]/).includes('..')) return 'invalid-file'
  if (file.endsWith('/') || file.endsWith('\\')) return 'invalid-file'
  return null
}

/** Return true if a relative path contains a `.git` segment (case-insensitive). */
export function hasGitDirSegment(file) {
  return file.split(/[\\/]/).some((segment) => segment.toLowerCase() === '.git')
}

/**
 * Parse the branch header line from `git status --porcelain=v1 --branch`.
 * @param {string} header Header line starting with `## `.
 */
export function parseBranchHeader(header) {
  const result = { branch: '', upstream: null, upstreamRef: '', unborn: false }
  if (typeof header !== 'string' || !header.startsWith('## ')) return result
  const rest = header.slice(3).replace(/\r$/, '').trim()
  const unbornMatch = /^(?:No commits yet|Initial commit) on (.+)$/.exec(rest)
  if (unbornMatch !== null) {
    result.branch = unbornMatch[1]
    result.unborn = true
    return result
  }
  const tracked = /^(.*?)\.\.\.(.*?)(?:\s\[(.*)\])?$/.exec(rest)
  if (tracked !== null) {
    result.branch = tracked[1]
    result.upstreamRef = tracked[2]
    const track = tracked[3] ?? ''
    const ahead = /ahead (\d+)/.exec(track)
    const behind = /behind (\d+)/.exec(track)
    if (ahead !== null || behind !== null) {
      result.upstream = { ahead: ahead === null ? 0 : Number(ahead[1]), behind: behind === null ? 0 : Number(behind[1]) }
    }
    return result
  }
  if (rest !== '') result.branch = rest === 'HEAD' || rest.startsWith('HEAD (') ? 'HEAD' : rest
  return result
}

/**
 * Parse NUL-delimited output from `git status --porcelain=v1 -z --branch`.
 * @param {string} stdout Raw git stdout.
 */
export function parseStatusV1Z(stdout) {
  const records = typeof stdout === 'string' ? stdout.split(FIELD_SEP) : []
  let header = ''
  let index = 0
  if (records.length > 0 && records[0].startsWith('## ')) {
    header = records[0]
    index = 1
  }
  const entries = []
  for (; index < records.length; index += 1) {
    const record = records[index]
    if (record.length < 4 || record[2] !== ' ') continue
    entries.push({ x: record[0], y: record[1], path: record.slice(3) })
  }
  return { header, entries }
}

/**
 * Parse `git diff --numstat -z` output. Binary files report `-`, normalized to null with `binary: true`.
 * @param {string} stdout Raw git stdout.
 */
export function parseNumstatZ(stdout) {
  const counts = new Map()
  if (typeof stdout !== 'string') return counts
  for (const record of stdout.split(FIELD_SEP)) {
    const match = /^(\d+|-)\t(\d+|-)\t([\s\S]+)$/.exec(record)
    if (match === null) continue
    counts.set(
      match[3],
      match[1] === '-'
        ? { insertions: null, deletions: null, binary: true }
        : { insertions: Number(match[1]), deletions: Number(match[2]), binary: false },
    )
  }
  return counts
}

/**
 * Parse unified diff output (`git diff`) into binary flag, hunks, and typed lines.
 * @param {string} raw Raw unified diff text.
 */
export function parseUnifiedDiff(raw) {
  const rawLines = (typeof raw === 'string' ? raw : '').split('\n')
  const binary = rawLines.some((line) => line.startsWith('Binary files ') || line.startsWith('GIT binary patch'))
  const hunks = []
  let current = null
  let additions = 0
  let deletions = 0
  let emitted = 0
  let truncated = false
  for (const rawLine of rawLines) {
    if (emitted >= PATCH_LINE_LIMIT) {
      truncated = true
      break
    }
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine
    if (line.startsWith('@@')) {
      if (current !== null) hunks.push(current)
      current = { header: line, lines: [] }
      emitted += 1
      continue
    }
    if (current === null || line === '') continue
    if (line.startsWith('\\')) continue
    let type = 'context'
    let text = line
    if (line.startsWith('+')) {
      type = 'add'
      text = line.slice(1)
      additions += 1
    } else if (line.startsWith('-')) {
      type = 'del'
      text = line.slice(1)
      deletions += 1
    } else if (line.startsWith(' ')) {
      text = line.slice(1)
    } else {
      continue
    }
    current.lines.push({ type, text: text.length > PATCH_LINE_CHARS ? text.slice(0, PATCH_LINE_CHARS) + '…' : text })
    emitted += 1
  }
  if (current !== null) hunks.push(current)
  return { binary, truncated, additions, deletions, hunks }
}
