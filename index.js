import { execFile } from 'node:child_process'
import { accessSync, constants as fsConstants, existsSync, lstatSync, realpathSync, statSync, readFileSync } from 'node:fs'
import { opendir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

/** 工作区未提交改动列表路由。 */
const ROUTE_WORKTREE = '/api/git-diff/worktree'
/** 未提交单个文件的差异路由。 */
const ROUTE_DIFF = '/api/git-diff/diff'

/** git 输出字段分隔符；NUL 不会出现在路径中，无法用内容伪造字段。 */
const FIELD_SEP = '\u0000'
/** 单条 git 命令的最大输出缓冲。 */
const MAX_BUFFER = 2 * 1024 * 1024
/** 单次扫描最多访问的目录条目数。 */
const MAX_ENTRIES = 50000
/** 单次扫描最多发现的仓库数。 */
const MAX_REPOS = 100
/** 单次扫描最多访问的目录数。 */
const MAX_DIRS = 20000
/** 单次请求最多扫描的工作区目录数（对应 DSH 0.4.0 多目录工作区）。 */
const MAX_ROOTS = 32
const REQUEST_TIMEOUT_MS = 120000
/** 同时处理的读取请求上限。 */
const MAX_CONCURRENT_REQUESTS = 4
/** 扫描仓库的并发数，避免同时拉起大量 git 进程。 */
const SCAN_CONCURRENCY = 6
/** 扫描时跳过的目录名（构建产物与依赖目录）。 */
const SKIP_DIRS = new Set(['node_modules', 'bin', 'obj', 'dist', 'target', '.vs', '.svn', '.idea'])
/**
 * 读取类 git 命令的安全覆盖项：压住仓库本地 config 中可能执行外部程序的键。
 * filter/diff driver 的键名因仓库而异，由 readOnlyConfigNeutralisers() 另外枚举。
 */
const READ_CONFIG_OVERRIDES = [
  '-c', 'color.ui=false',
  '-c', 'core.fsmonitor=false',
  '-c', 'core.quotepath=false',
  '-c', 'log.showSignature=false',
  '-c', 'gpg.program=',
  '-c', 'diff.external=',
  '-c', 'protocol.ext.allow=never',
  '-c', 'protocol.allow=never',
  '-c', 'core.sshCommand=',
  '-c', 'core.gitProxy=',
  '-c', 'credential.helper=',
  '-c', 'core.hooksPath=' + (process.platform === 'win32' ? 'NUL' : '/dev/null'),
]
/** 仓库本地 filter/diff 执行键的匹配模式。 */
const UNSAFE_CONFIG_KEY = /^(filter\..*\.(clean|smudge|process|required)|diff\..*\.(command|textconv)|diff\.external)$/
/** 未跟踪文件预览的最大读取字节数。 */
const UNTRACKED_READ_LIMIT = 512 * 1024
/** 单个文件差异的最大行数与单行最大字符数。 */
const PATCH_LINE_LIMIT = 5000
const PATCH_LINE_CHARS = 2000
/** 工作区改动列表缓存参数。 */
const WORKTREE_CACHE_TTL = 2000
const WORKTREE_CACHE_LIMIT = 8
const WORKTREE_CACHE_BYTE_LIMIT = 8 * 1024 * 1024
/** 每个仓库最多返回的改动条目数（跨四组合计）。 */
const MAX_CHANGE_ENTRIES = 2000

/** 工作区改动缓存，键为 roots 加扫描深度。 */
const worktreeCache = new Map()

export const inject = ['connection', 'workspaceRegistry']

/**
 * 清掉缓存中已过期的条目。
 * @param {Map<string, { at: number, value: unknown }>} cache 目标缓存。
 * @param {number} ttl 有效期。
 */
function pruneCache(cache, ttl) {
  const now = Date.now()
  for (const [key, entry] of cache) {
    if (now - entry.at >= ttl) cache.delete(key)
  }
}

/**
 * 写入缓存并淘汰最旧的条目。
 * @param {Map<string, { at: number, value: unknown }>} cache 目标缓存。
 * @param {string} key 键。
 * @param {unknown} value 值。
 * @param {number} limit 条目上限。
 */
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

/**
 * 校验请求里的单文件相对路径。
 * 拒绝空值、NUL、绝对路径、`..` 段与目录尾斜杠。
 * @param {string} file 请求参数。
 * @returns {string | null} 合法返回 null，否则返回错误码。
 */
function safeRelativePath(file) {
  if (typeof file !== 'string' || file === '') return 'invalid-file'
  if (file.includes('\u0000')) return 'invalid-file'
  if (path.isAbsolute(file) || file.split(/[\\/]/).includes('..')) return 'invalid-file'
  if (file.endsWith('/') || file.endsWith('\\')) return 'invalid-file'
  return null
}

/** 判断相对路径是否包含 `.git` 目录段（不区分大小写）。 */
function hasGitDirSegment(file) {
  return file.split(/[\\/]/).some((segment) => segment.toLowerCase() === '.git')
}

/**
 * 解析 `git status --porcelain=v1 --branch` 的分支头行。
 * @param {string} header `## ` 开头的头行。
 */
function parseBranchHeader(header) {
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
 * 解析 `git status --porcelain=v1 -z --branch` 的 NUL 分隔输出。
 * @param {string} stdout git 输出。
 */
function parseStatusV1Z(stdout) {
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
 * 解析 `git diff --numstat -z` 输出。二进制文件的增删行数为 `-`，规范为 null 并标记 binary。
 * @param {string} stdout git 输出。
 */
function parseNumstatZ(stdout) {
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
 * 解析 unified diff 输出（`git diff`）：提取二进制标记、hunk 与逐行标记。
 * @param {string} raw git 原文。
 */
function parseUnifiedDiff(raw) {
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

/** 读取类命令继承的环境变量白名单，避免把宿主进程里的凭据交给 git 子进程。 */
const READ_ENV_KEYS = [
  'PATH', 'PATHEXT', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'TEMP', 'TMP', 'TMPDIR',
  'HOME', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA',
  'LANG', 'LC_ALL', 'LC_CTYPE',
]

/** 只读命令的环境变量：白名单 + 固定的 git 变量；不继承凭据类变量，也不允许联网。 */
function readEnv() {
  const env = {}
  for (const key of READ_ENV_KEYS) {
    const value = process.env[key]
    if (value !== undefined) env[key] = value
  }
  env.GIT_TERMINAL_PROMPT = '0'
  env.GIT_OPTIONAL_LOCKS = '0'
  env.GIT_ALLOW_PROTOCOL = ''
  env.GIT_NO_LAZY_FETCH = '1'
  env.LC_ALL = 'C'
  env.GIT_LITERAL_PATHSPECS = '1'
  return env
}

/** 从绝对 PATH 项解析一次 git 可执行文件。 */
let gitExecutable
function resolveGitExecutable() {
  if (gitExecutable !== undefined) return gitExecutable
  gitExecutable = null
  const names = process.platform === 'win32' ? ['git.exe'] : ['git']
  for (const raw of (process.env.PATH ?? '').split(path.delimiter)) {
    const directory = raw.trim().replace(/^"(.*)"$/, '$1')
    if (directory === '' || !path.isAbsolute(directory)) continue
    for (const name of names) {
      const candidate = path.join(directory, name)
      try {
        accessSync(candidate, fsConstants.X_OK)
        if (typeof statSync === 'function' && !statSync(candidate).isFile()) continue
        gitExecutable = candidate
        return gitExecutable
      } catch {
        // Try the next PATH entry.
      }
    }
  }
  return gitExecutable
}

/**
 * 执行一条 git 命令，失败不抛出。
 * @param {string[]} args 参数数组，不经过 shell。
 * @param {string} cwd 仓库目录。
 * @param {{ timeout?: number, signal?: AbortSignal, config?: string[][], maxBuffer?: number }} [options]
 */
function runGit(args, cwd, options = {}) {
  const executable = resolveGitExecutable()
  if (executable === null) {
    return Promise.resolve({ ok: false, code: 'git-not-found', message: 'Git executable not found on PATH' })
  }
  const env = readEnv()
  const config = options.config ?? []
  env.GIT_CONFIG_COUNT = String(config.length)
  config.forEach(([key, value], index) => {
    env['GIT_CONFIG_KEY_' + index] = key
    env['GIT_CONFIG_VALUE_' + index] = value
  })
  return new Promise((resolve) => {
    execFile(
      executable,
      ['--no-pager', ...READ_CONFIG_OVERRIDES, ...args],
      {
        cwd,
        encoding: 'utf8',
        maxBuffer: options.maxBuffer ?? MAX_BUFFER,
        windowsHide: true,
        timeout: options.timeout ?? 20000,
        signal: options.signal,
        env,
      },
      (error, stdout, stderr) => {
        if (error) resolve({ ok: false, code: error.code, message: String(stderr || error.message || error) })
        else resolve({ ok: true, stdout })
      },
    )
  })
}

let gitSupport
function supportsGit() {
  if (gitSupport !== undefined) return gitSupport
  const probe = runGit(['--version'], tmpdir()).then((result) => {
    const version = result.ok && /git version (\d+)\.(\d+)/.exec(result.stdout)
    const supported = Boolean(version && (Number(version[1]) > 2 || (Number(version[1]) === 2 && Number(version[2]) >= 31)))
    if (!result.ok && gitSupport === probe) gitSupport = undefined
    return supported
  })
  gitSupport = probe
  return probe
}
async function git(args, cwd, options = {}) {
  if (!(await supportsGit())) return { ok: false, code: 'unsupported-git-version', message: 'Git 2.36 or newer is required' }
  const storage = repositoryStorage(cwd, options.ctx)
  if (storage === null) return { ok: false, code: 'repository-boundary', message: 'repository-boundary: Git metadata must belong to registered workspaces; object alternates are not supported' }
  const safeArgs = ['log', 'show', 'diff'].includes(args[0])
    ? [args[0], '--no-textconv', '--no-ext-diff', ...args.slice(1)]
    : args
  return runGit(['--git-dir=' + storage.gitDir, '--work-tree=' + cwd, ...safeArgs], cwd, options)
}

/**
 * 中和仓库自带（local/worktree）的 filter/diff 执行面；
 * system/global 配置属于用户自己的受信配置（例如 git-lfs），予以保留。
 */
async function readOnlyConfigNeutralisers(repo, signal, ctx) {
  const result = await git(['config', '--list', '--null', '--show-scope', '--name-only', '--includes'], repo, {
    signal, ctx, timeout: 5000, maxBuffer: 256 * 1024,
  })
  if (!result.ok) return { ok: false, message: 'unsafe-config: unable to enumerate Git configuration' }
  const tokens = result.stdout.split('\0')
  const config = []
  for (let index = 0; index + 1 < tokens.length; index += 2) {
    const scope = tokens[index]
    const key = tokens[index + 1]
    if (scope !== 'local' && scope !== 'worktree') continue
    if (!UNSAFE_CONFIG_KEY.test(key)) continue
    config.push([key, key.endsWith('.required') ? 'false' : ''])
    if (config.length > 512) return { ok: false, message: 'unsafe-config: unsupported Git configuration keys' }
  }
  return { ok: true, config }
}

/** 解析真实路径；无法解析时返回 null。 */
function canonicalPath(value) {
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
function isPathInside(base, resolved) {
  const relative = path.relative(base, resolved)
  return relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))
}

/** 读取单个已注册工作区关联的所有本地目录（规范化后的真实路径）。 */
function workspaceDirectories(ctx, workspace) {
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
function isInsideWorkspace(ctx, target) {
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
function resolveWorkspaceRoot(value) {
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
function repositoryStorage(repo, ctx) {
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

/** 判断目录自身是否就是一个有效仓库的根（含链接工作树）。 */
async function isGitRepoRoot(repo, ctx, signal) {
  const expected = canonicalPath(repo)
  if (expected === null) return false
  const result = await git(['rev-parse', '--show-toplevel'], repo, { timeout: 10000, ctx, signal })
  if (!result.ok) return false
  const actual = canonicalPath(result.stdout.trim())
  return actual !== null && actual === expected
}

/** 过滤掉看似仓库、实际会回退到父仓库的目录，并保留被跳过项供界面提示。 */
async function filterRepoRoots(repos, ctx, signal) {
  const checked = await boundedMap(repos, async (repo) => ({ repo, root: await isGitRepoRoot(repo, ctx, signal) }), signal)
  return {
    repos: checked.filter((item) => item.root).map((item) => item.repo),
    skipped: checked.filter((item) => !item.root).map((item) => item.repo),
  }
}

async function boundedMap(items, action, signal) {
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

/** 收集工作区内所有 git 仓库，含根自身与嵌套仓库。 */
async function discoverRepos(root, maxDepth, signal) {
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

/** 仓库在工作区内的展示名：相对根目录的 POSIX 路径；仓库即根时用根目录名。 */
function repoDisplayName(root, repo) {
  const relative = path.relative(root, repo)
  return relative === '' ? path.basename(root) : relative.split(path.sep).join('/')
}

/** 为多目录工作区的每个根目录分配唯一且可读的前缀标签。 */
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

/** 在一个或多个工作区根目录下发现所有 git 仓库，去重并分配唯一展示名。 */
async function discoverReposAcrossRoots(roots, maxDepth, signal) {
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

/** 解析并校验请求中的一个或多个 root 查询参数（支持 DSH 0.4.0 多目录工作区）。 */
function resolveRequestRoots(url, ctx) {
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

/** 按固定优先级把四组改动裁剪到 MAX_CHANGE_ENTRIES 条以内。 */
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
 * 读取单个仓库的未提交改动（只读）。
 * @param {string} repo 仓库绝对路径。
 * @param {string} root 工作区根目录，用于生成展示名。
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

/** 收集工作区内所有仓库的未提交改动。 */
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

/** 构造 JSON 响应。 */
function jsonResponse(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function readFailure(result, fallback) {
  const error = result.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
    ? 'resource-limit'
    : /unable to read|missing|could not fetch|not allowed|bad (?:object|tree object)/i.test(result.message)
      ? 'offline-object-missing'
      : fallback
  return jsonResponse(error === 'resource-limit' ? 413 : 404, { error, message: result.message.slice(0, 300) })
}

/** HTTP 路由的并发计数器。 */
const inFlight = { count: 0 }

async function runRequest(request, ctx, handler) {
  if (inFlight.count >= MAX_CONCURRENT_REQUESTS) return jsonResponse(429, { error: 'busy' })
  inFlight.count += 1
  const control = new AbortController()
  const abort = () => control.abort()
  request.signal.addEventListener('abort', abort, { once: true })
  if (request.signal.aborted) abort()
  const deadline = setTimeout(abort, REQUEST_TIMEOUT_MS)
  try {
    control.signal.throwIfAborted()
    if (!(await supportsGit())) return jsonResponse(503, { error: 'unsupported-git-version' })
    const response = await handler(new Request(request, { signal: control.signal }), ctx)
    control.signal.throwIfAborted()
    return response
  } catch {
    if (control.signal.aborted) return jsonResponse(408, { error: 'request-cancelled' })
    return jsonResponse(500, { error: 'request-failed' })
  } finally {
    clearTimeout(deadline)
    request.signal.removeEventListener('abort', abort)
    inFlight.count -= 1
  }
}

/** 判断路径是否严格位于目录内部（不包含目录自身）。 */
function isInsideDirectory(base, target) {
  const relative = path.relative(base, target)
  return (
    relative !== ''
    && relative !== '..'
    && !relative.startsWith('..' + path.sep)
    && !path.isAbsolute(relative)
  )
}

/** 处理工作区改动列表请求。 */
async function handleWorktree(request, ctx) {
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

/**
 * 为未跟踪文件本地合成 diff（只接受 Git 确认的未跟踪文件，拒绝 .git 与符号链接逃逸）。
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

/** 处理单文件工作区差异请求。 */
async function handleDiff(request, ctx) {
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

/** Host 半：在 Connection 的 authenticated exact route registry 上注册只读接口。 */
export function apply(ctx) {
  ctx.effect(
    () =>
      ctx.connection.fetch.register({
        path: ROUTE_WORKTREE,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: (request) => runRequest(request, ctx, handleWorktree),
      }),
    'git-diff: worktree route',
  )
  ctx.effect(
    () =>
      ctx.connection.fetch.register({
        path: ROUTE_DIFF,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: (request) => runRequest(request, ctx, handleDiff),
      }),
    'git-diff: file diff route',
  )
}
