import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync, chmodSync, symlinkSync } from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { apply } from '../index.js'

const root = mkdtempSync(path.join(process.env.DSH_TEST_TMPDIR ?? tmpdir(), 'git-diff-tests-'))
const profile = path.join(root, 'profile'); mkdirSync(profile)
const savedEnv = new Map()
const envKeys = new Set(['HOME', 'USERPROFILE', ...Object.keys(process.env).filter((key) => /^GIT_/i.test(key))])
for (const key of envKeys) { savedEnv.set(key, process.env[key]); delete process.env[key] }
process.env.HOME = profile
process.env.USERPROFILE = profile
process.env.GIT_CONFIG_GLOBAL = process.platform === 'win32' ? 'NUL' : '/dev/null'
process.env.GIT_CONFIG_NOSYSTEM = '1'
after(() => {
  for (const key of ['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM', ...envKeys]) delete process.env[key]
  for (const [key, value] of savedEnv) if (value !== undefined) process.env[key] = value
  rmSync(root, { recursive: true, force: true })
})
let next = 0
const gitEnv = { ...process.env, GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_ALLOW_PROTOCOL: 'file', GIT_TERMINAL_PROMPT: '0' }
function g(repo, args, input) {
  return execFileSync('git', ['-c', 'core.hooksPath=', ...args], { cwd: repo, env: gitEnv, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
}
function fixture(options = []) {
  const repo = path.join(root, `repo-${next++}`)
  mkdirSync(repo)
  g(repo, ['init', '-q', ...options])
  g(repo, ['config', 'user.name', 'Regression'])
  g(repo, ['config', 'user.email', 'test@example.invalid'])
  writeFileSync(path.join(repo, 'file.txt'), 'before\n')
  g(repo, ['add', '.'])
  g(repo, ['commit', '-qm', 'initial'])
  return repo
}
function host(roots, options = {}) {
  const routes = new Map()
  const workspaces = options.workspaces ?? roots.map((p) => ({ path: p }))
  const ctx = {
    effect: (start) => start(),
    workspaceRegistry: {
      list: () => workspaces,
      ...(options.environments ? { environments: options.environments } : {}),
    },
    connection: { fetch: { register: (route) => { routes.set(route.path, route.fetch); return () => {} } } },
  }
  apply(ctx)
  return async (name, params, requestOptions = {}) => {
    const query = params instanceof URLSearchParams ? params.toString() : new URLSearchParams(params).toString()
    const route = routes.get(`/api/git-diff/${name}`)
    assert.ok(route, `missing route ${name}`)
    const response = await route(new Request(`http://localhost/api/git-diff/${name}?${query}`, requestOptions))
    return { status: response.status, data: await response.json() }
  }
}

test('scans nested repositories under a non-repository workspace and lists uncommitted changes', async () => {
  const workspace = path.join(root, 'workspace'); mkdirSync(workspace)
  const cleanRepo = path.join(workspace, 'repo-clean'); mkdirSync(cleanRepo); g(cleanRepo, ['init', '-q'])
  const dirtyRepo = path.join(workspace, 'repo-dirty'); mkdirSync(dirtyRepo); g(dirtyRepo, ['init', '-q'])
  g(dirtyRepo, ['config', 'user.name', 'Regression']); g(dirtyRepo, ['config', 'user.email', 'test@example.invalid'])
  writeFileSync(path.join(dirtyRepo, 'committed.txt'), 'one\n')
  g(dirtyRepo, ['add', '.']); g(dirtyRepo, ['commit', '-qm', 'initial'])
  writeFileSync(path.join(dirtyRepo, 'committed.txt'), 'two\n')
  g(dirtyRepo, ['add', 'committed.txt'])
  writeFileSync(path.join(dirtyRepo, 'untracked.txt'), 'new\n')
  const call = host([workspace])
  const result = await call('worktree', { root: workspace })
  assert.equal(result.status, 200)
  assert.equal(result.data.totalRepos, 2)
  assert.equal(result.data.dirtyRepos, 1)
  assert.equal(result.data.cleanRepos, 1)
  assert.equal(result.data.repos.length, 2)
  const repo = result.data.repos.find((item) => item.name === 'repo-dirty')
  const clean = result.data.repos.find((item) => item.name === 'repo-clean')
  assert.ok(repo && clean)
  assert.deepEqual(clean.staged, [])
  assert.deepEqual(clean.unstaged, [])
  assert.deepEqual(clean.untracked, [])
  assert.equal(repo.path, dirtyRepo)
  assert.equal(repo.staged.length, 1)
  assert.equal(repo.staged[0].path, 'committed.txt')
  assert.equal(repo.staged[0].insertions, 1)
  assert.equal(repo.staged[0].deletions, 1)
  assert.equal(repo.untracked.length, 1)
  assert.equal(repo.untracked[0].path, 'untracked.txt')
})

test('serves staged, unstaged and untracked diffs', async () => {
  const repo = fixture()
  writeFileSync(path.join(repo, 'file.txt'), 'before\nafter\n')
  g(repo, ['add', 'file.txt'])
  writeFileSync(path.join(repo, 'file.txt'), 'before\nafter\nunstaged\n')
  writeFileSync(path.join(repo, 'new.txt'), 'brand new\nline two\n')
  const call = host([repo])
  const list = await call('worktree', { root: repo })
  assert.equal(list.data.repos.length, 1)
  assert.equal(list.data.repos[0].staged.length, 1)
  assert.equal(list.data.repos[0].unstaged.length, 1)
  assert.equal(list.data.repos[0].untracked.length, 1)
  const staged = await call('diff', { repo, scope: 'staged', file: 'file.txt' })
  assert.equal(staged.status, 200)
  assert.equal(staged.data.scope, 'staged')
  assert.equal(staged.data.additions, 1)
  assert.deepEqual(staged.data.hunks[0].lines.map((line) => line.text), ['before', 'after'])
  const unstaged = await call('diff', { repo, scope: 'unstaged', file: 'file.txt' })
  assert.equal(unstaged.data.additions, 1)
  const untracked = await call('diff', { repo, scope: 'untracked', file: 'new.txt' })
  assert.equal(untracked.data.additions, 2)
  assert.deepEqual(untracked.data.hunks[0].lines.map((line) => line.text), ['brand new', 'line two'])
  const missing = await call('diff', { repo, scope: 'untracked', file: 'committed.txt' })
  assert.equal(missing.status, 404)
})

test('rejects path traversal, hidden git metadata and non-workspace repositories', async () => {
  const repo = fixture()
  const outside = fixture()
  const call = host([repo])
  for (const file of ['../escape.txt', '.git/config', '/etc/passwd', 'dir/', '']) {
    const result = await call('diff', { repo, scope: 'unstaged', file })
    assert.equal(result.status, 400, file)
  }
  const outsideResult = await call('worktree', { root: outside })
  assert.equal(outsideResult.status, 403)
  const badScope = await call('diff', { repo, scope: 'bogus', file: 'file.txt' })
  assert.equal(badScope.status, 400)
})

test('supports DSH 0.4 multi-directory workspaces', async () => {
  const wsA = path.join(root, 'multi-a'); mkdirSync(wsA)
  const wsB = path.join(root, 'multi-b'); mkdirSync(wsB)
  const repoA = fixture(); const repoB = fixture()
  writeFileSync(path.join(repoA, 'file.txt'), 'changed\n')
  writeFileSync(path.join(repoB, 'file.txt'), 'changed too\n')
  const workspaces = [{ defaultEnvironmentId: 'env-1' }]
  const environments = {
    get: (id) => (id === 'env-1' ? { resources: [{ kind: 'dir', path: wsA }, { kind: 'dir', path: wsB }] } : undefined),
    mainDirectory: () => wsA,
  }
  // Place two independent repositories inside two environment directories: repoA -> wsA/sub, repoB -> wsB/sub.
  const repoA2 = path.join(wsA, 'sub'); mkdirSync(repoA2); g(repoA2, ['init', '-q'])
  g(repoA2, ['config', 'user.name', 'Regression']); g(repoA2, ['config', 'user.email', 'test@example.invalid'])
  writeFileSync(path.join(repoA2, 'a.txt'), 'a\n'); g(repoA2, ['add', '.']); g(repoA2, ['commit', '-qm', 'a'])
  writeFileSync(path.join(repoA2, 'a.txt'), 'a2\n')
  const repoB2 = path.join(wsB, 'sub'); mkdirSync(repoB2); g(repoB2, ['init', '-q'])
  g(repoB2, ['config', 'user.name', 'Regression']); g(repoB2, ['config', 'user.email', 'test@example.invalid'])
  writeFileSync(path.join(repoB2, 'b.txt'), 'b\n'); g(repoB2, ['add', '.']); g(repoB2, ['commit', '-qm', 'b'])
  writeFileSync(path.join(repoB2, 'b.txt'), 'b2\n')
  const call = host(null, { workspaces, environments })
  const params = new URLSearchParams()
  params.append('root', wsA)
  params.append('root', wsB)
  const result = await call('worktree', params)
  assert.equal(result.status, 200)
  assert.equal(result.data.totalRepos, 2)
  assert.deepEqual(result.data.roots, [wsA, wsB])
  assert.deepEqual(result.data.repos.map((repo) => repo.name).sort(), ['multi-a/sub', 'multi-b/sub'])
  const names = result.data.repos.map((repo) => repo.name)
  assert.ok(names.includes('multi-a/sub') && names.includes('multi-b/sub'))
})

test('local filter drivers never execute while reading changes', async () => {
  const repo = fixture()
  const marker = path.join(repo, 'executed-marker')
  const script = path.join(repo, 'trap.cjs')
  writeFileSync(script, `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'executed'); process.exit(1)`)
  const quote = (value) => `'${value.replaceAll("'", "'\\''")}'`
  const command = `${quote(process.execPath.replaceAll('\\', '/'))} ${quote(script.replaceAll('\\', '/'))}`
  g(repo, ['config', 'filter.trap.clean', command])
  g(repo, ['config', 'filter.trap.required', 'true'])
  writeFileSync(path.join(repo, '.gitattributes'), 'file.txt filter=trap\n')
  writeFileSync(path.join(repo, 'file.txt'), 'changed tracked content\n')
  const call = host([repo])
  const result = await call('worktree', { root: repo })
  assert.equal(result.status, 200)
  assert.equal(result.data.repos[0].error, null)
  assert.equal(result.data.repos[0].unstaged.length, 1)
  assert.equal(existsSync(marker), false)
})
