import { execFile } from 'node:child_process'
import { accessSync, constants as fsConstants, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { MAX_BUFFER, READ_CONFIG_OVERRIDES, READ_ENV_KEYS, UNSAFE_CONFIG_KEY } from './constants.js'
import { boundedMap, canonicalPath, repositoryStorage } from './workspace.js'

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
/** 检测当前环境的 Git 版本是否满足最小安全要求。 */
export function supportsGit() {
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

/** 在工作区边界约束下安全执行只读 git 命令。 */
export async function git(args, cwd, options = {}) {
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
export async function readOnlyConfigNeutralisers(repo, signal, ctx) {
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

/** 判断目录自身是否就是一个有效仓库的根（含链接工作树）。 */
export async function isGitRepoRoot(repo, ctx, signal) {
  const expected = canonicalPath(repo)
  if (expected === null) return false
  const result = await git(['rev-parse', '--show-toplevel'], repo, { timeout: 10000, ctx, signal })
  if (!result.ok) return false
  const actual = canonicalPath(result.stdout.trim())
  return actual !== null && actual === expected
}

/** 过滤掉看似仓库、实际会回退到父仓库的目录，并保留被跳过项供界面提示。 */
export async function filterRepoRoots(repos, ctx, signal) {
  const checked = await boundedMap(repos, async (repo) => ({ repo, root: await isGitRepoRoot(repo, ctx, signal) }), signal)
  return {
    repos: checked.filter((item) => item.root).map((item) => item.repo),
    skipped: checked.filter((item) => !item.root).map((item) => item.repo),
  }
}
