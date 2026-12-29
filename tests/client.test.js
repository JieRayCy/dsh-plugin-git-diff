import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const NS = 'gitDiff'

function sameDeps(left, right) {
  if (left === undefined || right === undefined) return false
  if (left.length !== right.length) return false
  return left.every((value, index) => Object.is(value, right[index]))
}

class HookRenderer {
  constructor(component, props) {
    this.component = component
    this.props = props
    this.hooks = []
    this.hookIndex = 0
    this.pendingEffects = []
    this.needsRender = false
    this.tree = null
  }
  useState(initial) {
    const index = this.hookIndex++
    if (!(index in this.hooks)) this.hooks[index] = typeof initial === 'function' ? initial() : initial
    const setState = (value) => {
      const next = typeof value === 'function' ? value(this.hooks[index]) : value
      if (Object.is(next, this.hooks[index])) return
      this.hooks[index] = next
      this.needsRender = true
    }
    return [this.hooks[index], setState]
  }
  useRef(initial) {
    const index = this.hookIndex++
    if (!(index in this.hooks)) this.hooks[index] = { current: initial }
    return this.hooks[index]
  }
  useMemo(factory, deps) {
    const index = this.hookIndex++
    const previous = this.hooks[index]
    if (previous !== undefined && sameDeps(previous.deps, deps)) return previous.value
    const value = factory()
    this.hooks[index] = { deps, value }
    return value
  }
  useCallback(callback, deps) {
    return this.useMemo(() => callback, deps)
  }
  useEffect(effect, deps) {
    const index = this.hookIndex++
    const previous = this.hooks[index]
    const changed = previous === undefined || !sameDeps(previous.deps, deps)
    this.hooks[index] = { deps, cleanup: previous?.cleanup }
    if (changed) this.pendingEffects.push({ index, effect })
  }
  render() {
    this.hookIndex = 0
    this.pendingEffects = []
    HookRenderer.current = this
    this.tree = this.component(this.props)
    HookRenderer.current = null
    for (const { index, effect } of this.pendingEffects) {
      const previous = this.hooks[index]
      previous.cleanup?.()
      previous.cleanup = effect()
    }
    return this.tree
  }
  async flush() {
    for (let index = 0; index < 40; index += 1) {
      await Promise.resolve()
      await Promise.resolve()
      if (!this.needsRender) continue
      this.needsRender = false
      this.render()
    }
    assert.equal(this.needsRender, false, 'hook renderer did not settle')
    return this.tree
  }
  unmount() {
    for (const hook of this.hooks) hook?.cleanup?.()
  }
}

function createReact() {
  return {
    createElement(type, props, ...children) {
      return {
        type,
        props: props ?? {},
        children: children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false),
      }
    },
    useState: (initial) => HookRenderer.current.useState(initial),
    useRef: (initial) => HookRenderer.current.useRef(initial),
    useMemo: (factory, deps) => HookRenderer.current.useMemo(factory, deps),
    useCallback: (callback, deps) => HookRenderer.current.useCallback(callback, deps),
    useEffect: (effect, deps) => HookRenderer.current.useEffect(effect, deps),
  }
}

function textContent(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  return (node.children ?? []).map(textContent).join('')
}

function findAll(node, predicate, result = []) {
  if (node === null || node === undefined || typeof node === 'string' || typeof node === 'number') return result
  if (predicate(node)) result.push(node)
  for (const child of node.children ?? []) findAll(child, predicate, result)
  return result
}

function loadClient(fetchImpl) {
  const React = createReact()
  const registrations = new Map()
  const openedResources = []
  const tabDefinitions = []
  const dictionaries = new Map()
  let client
  const store = new Map()
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(module) {
          assert.equal(module.id, 'dsh-plugin-git-diff')
          client = module.factory((name) => {
            if (name === 'react') return React
            throw new Error('unexpected module: ' + name)
          })
        },
      },
    },
    console,
    fetch: fetchImpl,
    localStorage: {
      getItem(key) { return store.has(key) ? store.get(key) : null },
      setItem(key, value) { store.set(key, String(value)) },
    },
    Response,
    URL,
    URLSearchParams,
    AbortController,
    setTimeout,
    clearTimeout,
  }
  vm.runInNewContext(source, sandbox, { filename: 'client.js' })
  assert.ok(client, 'client module did not load')
  const translate = (key) => dictionaries.get(NS)?.zh?.[key] ?? key
  const ctx = {
    get(name) { return ctx[name] },
    inject(_deps, callback) { return callback({ get: (name) => ctx[name], effect: (start) => start() }) },
    effect(start) { return start() },
    locale: {
      bind: () => translate,
      register: (namespace, value) => { dictionaries.set(namespace, value); return undefined },
    },
    sidebarRightTabs: { register: (def) => { tabDefinitions.push(def); return undefined } },
    sidebarRight: {
      openResource: (address, options) => { openedResources.push({ address, options }) },
    },
    slots: {
      inject(_name, start) { return start() },
      register(meta, component) { registrations.set(meta.name, component); return undefined },
    },
  }
  client.apply(ctx)
  return { registrations, openedResources, tabDefinitions, dictionaries, ctx }
}

const worktreePayload = {
  root: '/ws',
  scannedAt: '2026-01-01T00:00:00Z',
  totalRepos: 3,
  dirtyRepos: 1,
  cleanRepos: 2,
  totalFiles: 1,
  truncated: false,
  reposTruncated: false,
  reposSkipped: 1,
  repos: [{
    name: 'alpha-repo',
    path: '/ws/alpha-repo',
    branch: 'feature/demo',
    upstream: { ahead: 1, behind: 0 },
    unborn: false,
    error: null,
    staged: [],
    unstaged: [],
    untracked: [],
    conflicted: [],
    totals: { insertions: 0, deletions: 0 },
    filesTruncated: false,
  }, {
    name: 'beta-repo',
    path: '/ws/beta-repo',
    branch: 'main',
    upstream: { ahead: 1, behind: 1 },
    unborn: false,
    error: null,
    staged: [],
    unstaged: [{ path: 'src/main.cpp', status: 'M', insertions: 2, deletions: 1, binary: false }],
    untracked: [],
    conflicted: [],
    totals: { insertions: 2, deletions: 1 },
    filesTruncated: false,
  }],
}

test('registers view and renders per-repository working-tree changes with click-through diff', async () => {
  const requests = []
  const harness = loadClient((url) => {
    const parsed = new URL(url, 'http://localhost')
    requests.push(parsed)
    assert.equal(parsed.pathname, '/api/git-diff/worktree')
    assert.deepEqual(parsed.searchParams.getAll('root'), ['/ws'])
    return Promise.resolve(new Response(JSON.stringify(worktreePayload), { status: 200, headers: { 'content-type': 'application/json' } }))
  })
  const view = harness.registrations.get('conversation.view')
  assert.ok(view)
  assert.ok(harness.registrations.get('sidebar.right.pane.tab'))
  assert.ok(harness.registrations.get('sidebar.right.pane.tab.title'))
  assert.ok(harness.dictionaries.get(NS)?.zh && harness.dictionaries.get(NS)?.en)
  const renderer = new HookRenderer(view, {
    sessionId: 's1',
    useSessions: (select) => select({ byId: { s1: { cwd: '/ws' } } }),
  })
  renderer.render()
  assert.match(textContent(renderer.tree), /正在读取工作区改动/)
  await renderer.flush()
  const text = textContent(renderer.tree)
  assert.match(text, /beta-repo/)
  assert.match(text, /src\/main\.cpp/)
  assert.match(text, /1 个仓库有改动/)
  assert.match(text, /无改动/)
  assert.doesNotMatch(text, /没有未提交改动/)
  assert.match(text, /已跳过 1 个目录/)

  const repoCards = findAll(renderer.tree, (node) => typeof node.props?.['data-gm-wt-repo'] === 'string')
  assert.deepEqual(repoCards.map((node) => node.props['data-gm-wt-repo']), ['beta-repo', 'alpha-repo'])

  const aheadOnly = findAll(repoCards[1], (node) => typeof node.props?.className === 'string' && node.props.className.includes('gm-up-ahead'))
  assert.equal(aheadOnly.length, 1)

  const cleanHead = findAll(repoCards[1], (node) => node.props?.className === 'gm-wt-head')[0]
  assert.ok(cleanHead)
  assert.equal(cleanHead.props['aria-expanded'], false)
  cleanHead.props.onClick()
  await renderer.flush()
  assert.match(textContent(renderer.tree), /没有未提交改动/)

  const skippedBtn = findAll(renderer.tree, (node) => node.props?.['data-gm-action'] === 'skipped-detail')[0]
  assert.ok(skippedBtn)
  skippedBtn.props.onClick()
  await renderer.flush()
  assert.match(textContent(renderer.tree), /非有效 Git 仓库根/)

  const onlyDirtyBtn = findAll(renderer.tree, (node) => node.props?.['data-gm-action'] === 'only-dirty')[0]
  assert.ok(onlyDirtyBtn)
  onlyDirtyBtn.props.onClick()
  await renderer.flush()
  const filteredCards = findAll(renderer.tree, (node) => typeof node.props?.['data-gm-wt-repo'] === 'string')
  assert.deepEqual(filteredCards.map((node) => node.props['data-gm-wt-repo']), ['beta-repo'])

  const row = findAll(renderer.tree, (node) => node.props?.['data-gm-wt-file'] === 'src/main.cpp')[0]
  assert.ok(row, 'missing changed file row')
  row.props.onClick()
  row.props.onClick()
  const expectedAddress = 'dsh-resource://git-diff/worktree?' + new URLSearchParams({
    repo: '/ws/beta-repo',
    scope: 'unstaged',
    file: 'src/main.cpp',
  }).toString()
  assert.deepEqual(JSON.parse(JSON.stringify(harness.openedResources)), [
    {
      address: expectedAddress,
      options: { kind: 'git-diff-diff', params: { repo: '/ws/beta-repo', scope: 'unstaged', file: 'src/main.cpp' } },
    },
    {
      address: expectedAddress,
      options: { kind: 'git-diff-diff', params: { repo: '/ws/beta-repo', scope: 'unstaged', file: 'src/main.cpp' } },
    },
  ])
  assert.equal(harness.tabDefinitions.length, 1)
  assert.equal(harness.tabDefinitions[0].multiple, undefined)
  assert.equal(harness.tabDefinitions[0].title(expectedAddress), 'main.cpp')
  const refresh = findAll(
    renderer.tree,
    (node) => node.type === 'button' && node.props?.className === 'gm-tool' && node.props?.['data-gm-action'] !== 'only-dirty',
  )[0]
  assert.ok(refresh)
  refresh.props.onClick()
  await renderer.flush()
  assert.equal(requests.length, 2)
  renderer.unmount()
})

test('renders file diff in the right sidebar tab', async () => {
  let fetchCount = 0
  let currentRevision = 1
  const currentTab = {
    contentId: 'dsh-resource://git-diff/worktree?' + new URLSearchParams({
      repo: '/ws/beta-repo',
      scope: 'unstaged',
      file: 'src/main.cpp',
    }).toString(),
    navigation: { revision: currentRevision },
  }
  const harness = loadClient((url) => {
    fetchCount += 1
    const parsed = new URL(url, 'http://localhost')
    assert.equal(parsed.pathname, '/api/git-diff/diff')
    assert.equal(parsed.searchParams.get('repo'), '/ws/beta-repo')
    assert.equal(parsed.searchParams.get('scope'), 'unstaged')
    assert.equal(parsed.searchParams.get('file'), 'src/main.cpp')
    return Promise.resolve(new Response(JSON.stringify({
      scope: 'unstaged',
      file: 'src/main.cpp',
      binary: false,
      truncated: false,
      additions: fetchCount,
      deletions: 1,
      hunks: [{ header: '@@ -1,1 +1,1 @@', lines: [{ type: 'del', text: 'old line' }, { type: 'add', text: fetchCount === 1 ? 'new line' : 'updated line' }] }],
    }), { status: 200, headers: { 'content-type': 'application/json' } }))
  })
  const diffView = harness.registrations.get('sidebar.right.pane.tab')
  const renderer = new HookRenderer(diffView, {
    useTabInfo: () => ({ tab: { ...currentTab, navigation: { revision: currentRevision } } }),
  })
  renderer.render()
  await renderer.flush()
  const text = textContent(renderer.tree)
  assert.match(text, /old line/)
  assert.match(text, /new line/)
  assert.match(text, /src\/main\.cpp/)
  assert.match(text, /未暂存/)
  assert.equal(fetchCount, 1)

  // Re-activating the same diff tab increments revision and refreshes without blanking to loading.
  currentRevision = 2
  renderer.render()
  assert.match(textContent(renderer.tree), /new line/)
  await renderer.flush()
  assert.match(textContent(renderer.tree), /updated line/)
  assert.equal(fetchCount, 2)
  renderer.unmount()
})
