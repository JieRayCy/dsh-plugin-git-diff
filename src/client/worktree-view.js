import { CHANGES_CACHE_LIMIT, PALETTE, WORKTREE_SCOPE_KEYS, WORKTREE_URL } from './constants.js'
import { failureMessage, text } from './i18n.js'
import { CaretGlyph, RefreshGlyph } from './icons.js'
import { STYLE } from './styles.js'
import {
  appendRootParams,
  changeRepoFiles,
  changesCache,
  paletteIndex,
  readEnvironmentResources,
  remember,
} from './utils.js'

/** Top toolbar with view title, changed-only filter toggle, and refresh action. */
function renderToolbar({ t, loading, onlyDirty, hasRepos, onToggleOnlyDirty, onRefresh }) {
  return h(
    'div',
    { className: 'gm-toolbar' },
    h('div', { className: 'gm-heading' }, h('span', { className: 'gm-heading-text' }, t('view.label'))),
    h('span', { className: 'gm-spacer' }),
    hasRepos
      ? h(
          'button',
          {
            type: 'button',
            className: onlyDirty ? 'gm-tool gm-tool-active' : 'gm-tool',
            title: t('changes.onlyDirtyHint'),
            'aria-pressed': onlyDirty ? 'true' : 'false',
            'data-gm-action': 'only-dirty',
            onClick: onToggleOnlyDirty,
          },
          (onlyDirty ? '✓ ' : '') + t('changes.onlyDirty'),
        )
      : null,
    h(
      'button',
      {
        type: 'button',
        className: 'gm-tool',
        title: t('changes.refreshHint'),
        'aria-label': t('changes.refreshHint'),
        'aria-busy': loading ? 'true' : 'false',
        disabled: loading,
        onClick: onRefresh,
      },
      h(RefreshGlyph),
      t('action.refresh'),
    ),
  )
}

/** Render a single changed file row inside a repository scope group. */
function renderChangeRow(t, repo, scope, file, onOpenWorktreeDiff) {
  const filePath = typeof file.path === 'string' ? file.path : ''
  const rawStatus = typeof file.status === 'string' && file.status !== '' ? file.status.charAt(0) : ''
  const status = rawStatus !== '' ? rawStatus : scope === 'untracked' ? '?' : '•'
  const isDirectory = scope === 'untracked' && file.directory === true
  const disabled = scope === 'conflicted' || isDirectory
  const slash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'))
  const dirPart = slash > 0 ? filePath.slice(0, slash + 1) : ''
  const basePart = slash >= 0 ? filePath.slice(slash + 1) : filePath
  const counts = []
  if ((scope === 'staged' || scope === 'unstaged') && file.binary === true) {
    counts.push(h('span', { className: 'gm-wt-bin', key: 'bin' }, 'bin'))
  } else if (scope === 'staged' || scope === 'unstaged') {
    if (typeof file.insertions === 'number') counts.push(h('span', { className: 'gm-wt-add', key: 'add' }, '+' + file.insertions))
    if (typeof file.deletions === 'number') counts.push(h('span', { className: 'gm-wt-del', key: 'del' }, '−' + file.deletions))
  }
  const activate = () => onOpenWorktreeDiff(repo.path || repo.name, scope, filePath)
  const rowProps = {
    className: disabled ? 'gm-wt-row gm-wt-row-disabled' : 'gm-wt-row',
    key: scope + ':' + filePath,
    'data-gm-wt-file': filePath,
    'data-gm-wt-scope': scope,
  }
  if (disabled) {
    rowProps['aria-disabled'] = true
    rowProps.title = scope === 'conflicted' ? t('changes.conflictUnsupported') : t('changes.directory')
  } else {
    rowProps.role = 'button'
    rowProps.tabIndex = 0
    rowProps.title = t('changes.openDiff')
    rowProps.onClick = activate
    rowProps.onKeyDown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        activate()
      }
    }
  }
  return h(
    'div',
    rowProps,
    h('span', { className: /^[A-Z]$/.test(status) ? 'gm-wt-status gm-wt-status-' + status : 'gm-wt-status' }, status),
    h(
      'span',
      { className: 'gm-wt-path' },
      dirPart === '' ? null : h('span', { className: 'gm-wt-dir' }, dirPart),
      h('span', { className: 'gm-wt-file' }, basePart),
    ),
    h('span', { className: 'gm-wt-counts' }, counts),
  )
}

/** Render the multi-repository working-tree changes view. */
function renderWorktreeChanges({
  t,
  rootRef,
  listRef,
  toolbar,
  diffErrorBanner,
  changesState,
  changesData,
  changeRepos,
  changeGroups,
  changeTotals,
  repoExpandOverrides,
  onlyDirty,
  skippedExpanded,
  colors,
  onToggleChangeRepo,
  onToggleSkippedDetail,
  onOpenWorktreeDiff,
}) {
  const changeItems = []
  for (const group of changeGroups) {
    const repo = group.repo
    const repoKey = repo.path ?? repo.name
    const fileCount = changeRepoFiles(repo)
    const isClean = !group.repoError && fileCount === 0
    const collapsed = Object.prototype.hasOwnProperty.call(repoExpandOverrides, repoKey)
      ? !repoExpandOverrides[repoKey]
      : isClean
    const color = colors.get(repo.name) ?? PALETTE[0]
    const upstream = repo.upstream
    const totals = repo.totals ?? {}
    const hasUpstream =
      upstream !== null && upstream !== undefined && (upstream.ahead > 0 || upstream.behind > 0)
    const headChildren = [
      h(CaretGlyph, { key: 'caret', collapsed }),
      h('span', { className: 'gm-chip-dot', key: 'dot', style: { background: color } }),
      h('span', { className: 'gm-wt-name', key: 'name', title: repo.name }, repo.name),
    ]
    if (repo.unborn === true) {
      headChildren.push(h('span', { className: 'gm-badge', key: 'unborn' }, t('changes.unborn')))
    } else if (typeof repo.branch === 'string' && repo.branch !== '') {
      headChildren.push(h('span', { className: 'gm-branch', key: 'branch', title: repo.branch }, repo.branch))
    }
    headChildren.push(h('span', { className: 'gm-grow', key: 'grow' }))
    if (hasUpstream) {
      const diverged = upstream.behind > 0
      headChildren.push(
        h(
          'span',
          { className: 'gm-wt-track', key: 'track' },
          upstream.ahead > 0
            ? h(
                'span',
                {
                  className: diverged ? 'gm-up' : 'gm-up gm-up-ahead',
                  title: text(t, 'upstream.ahead', { count: upstream.ahead }),
                },
                '↑' + upstream.ahead,
              )
            : null,
          upstream.behind > 0
            ? h(
                'span',
                { className: 'gm-up', title: text(t, 'upstream.behind', { count: upstream.behind }) },
                '↓' + upstream.behind,
              )
            : null,
        ),
      )
    }
    if (isClean) {
      if (hasUpstream) headChildren.push(h('span', { className: 'gm-wt-sep', key: 'sep' }, '·'))
      headChildren.push(h('span', { className: 'gm-wt-clean-tag', key: 'clean' }, t('changes.cleanTag')))
    } else {
      headChildren.push(
        h(
          'span',
          { className: 'gm-wt-counts', key: 'totals' },
          h('span', { className: 'gm-wt-add' }, '+' + (typeof totals.insertions === 'number' ? totals.insertions : 0)),
          h('span', { className: 'gm-wt-del' }, '−' + (typeof totals.deletions === 'number' ? totals.deletions : 0)),
        ),
        h('span', { className: 'gm-wt-files', key: 'files' }, text(t, 'changes.repoSummary', { files: fileCount })),
      )
    }
    changeItems.push(
      h(
        'div',
        {
          className: group.repoError ? 'gm-wt-repo gm-wt-error' : isClean ? 'gm-wt-repo gm-wt-repo-clean' : 'gm-wt-repo',
          key: repoKey,
          'data-gm-wt-repo': repo.name,
          'data-gm-wt-state': group.repoError ? 'error' : isClean ? 'clean' : 'dirty',
        },
        h(
          'div',
          {
            className: 'gm-wt-head',
            role: 'button',
            tabIndex: 0,
            'aria-expanded': !collapsed,
            title: typeof repo.path === 'string' ? repo.path : repo.name,
            onClick: () => onToggleChangeRepo(repoKey, collapsed),
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onToggleChangeRepo(repoKey, collapsed)
              }
            },
          },
          headChildren,
        ),
        group.repoError ? h('div', { className: 'gm-wt-error-msg' }, t('repo.error') + ': ' + repo.error) : null,
        collapsed
          ? null
          : ['conflicted', 'staged', 'unstaged', 'untracked'].map((scope) => {
              const files = group[scope]
              if (!Array.isArray(files) || files.length === 0) return null
              const labelKey = scope === 'conflicted' ? 'changes.conflicted' : WORKTREE_SCOPE_KEYS[scope]
              return h(
                'div',
                { className: 'gm-wt-group', key: repoKey + '#' + scope, 'data-gm-wt-group': scope },
                h('div', { className: 'gm-wt-group-title' }, t(labelKey), h('span', { className: 'gm-wt-group-count' }, String(files.length))),
                files.map((file) => renderChangeRow(t, repo, scope, file, onOpenWorktreeDiff)),
              )
            }),
        !collapsed && isClean
          ? h('div', { className: 'gm-wt-note-clean' }, t('changes.cleanRepo'))
          : null,
        !collapsed && !group.repoError && repo.filesTruncated === true
          ? h('div', { className: 'gm-wt-note' }, t('changes.repoTruncated'))
          : null,
      ),
    )
  }

  const hasDiffCounts = changeTotals.insertions > 0 || changeTotals.deletions > 0
  const changesSummaryParts = [
    h(
      'span',
      { className: 'gm-summary-part', key: 'summary' },
      hasDiffCounts
        ? text(t, 'changes.summary', {
            repos: changeTotals.dirty,
            files: changeTotals.files,
            insertions: changeTotals.insertions,
            deletions: changeTotals.deletions,
          })
        : text(t, 'changes.summaryNoDiff', {
            repos: changeTotals.dirty,
            files: changeTotals.files,
          }),
    ),
  ]

  if (changeTotals.clean > 0) {
    changesSummaryParts.push(
      h('span', { className: 'gm-summary-part', key: 'clean' }, text(t, 'changes.cleanCount', { count: changeTotals.clean })),
    )
  }

  const changesWarnings = []
  if (changesData?.reposTruncated === true) {
    changesWarnings.push(h('span', { className: 'gm-meta gm-meta-warn', key: 'repos-truncated' }, t('state.reposTruncated')))
  }
  if ((changesData?.reposSkipped ?? 0) > 0) {
    changesWarnings.push(
      h(
        'button',
        {
          type: 'button',
          className: 'gm-summary-link',
          key: 'repos-skipped',
          title: t('state.reposSkippedDetail'),
          'aria-expanded': skippedExpanded ? 'true' : 'false',
          'data-gm-action': 'skipped-detail',
          onClick: onToggleSkippedDetail,
        },
        text(t, 'state.reposSkippedShort', { count: changesData.reposSkipped }) + (skippedExpanded ? ' ▴' : ' ▾'),
      ),
    )
  }
  if (changesData?.truncated === true) {
    changesWarnings.push(h('span', { className: 'gm-meta gm-meta-warn', key: 'truncated' }, t('changes.truncated')))
  }
  if (changesState.status === 'loading' && changesData !== null) {
    changesWarnings.push(h('span', { className: 'gm-meta', key: 'loading' }, t('changes.loading')))
  }

  const changesBar = h(
    'div',
    { className: 'gm-bar' },
    h('div', { className: 'gm-meta gm-summary' }, changesData === null ? null : changesSummaryParts),
    changesWarnings,
    skippedExpanded && (changesData?.reposSkipped ?? 0) > 0
      ? h('div', { className: 'gm-skipped-detail' }, t('state.reposSkippedDetail'))
      : null,
  )

  let changesBody
  if (changesState.status === 'error') {
    changesBody = h(
      'div',
      { className: 'gm-status gm-status-error', 'data-gm-state': 'error' },
      text(t, 'changes.error', { message: changesState.failure ?? '' }),
    )
  } else if ((changesState.status === 'loading' || changesState.status === 'idle') && changesData === null) {
    changesBody = h('div', { className: 'gm-status', 'data-gm-state': 'loading' }, t('changes.loading'))
  } else if (changeRepos.length === 0) {
    const emptyKey = changesData !== null && changesData.totalRepos === 0 ? 'state.empty' : 'changes.empty'
    changesBody = h('div', { className: 'gm-status', 'data-gm-state': 'empty' }, t(emptyKey))
  } else if (onlyDirty && changeGroups.length === 0) {
    changesBody = h('div', { className: 'gm-status', 'data-gm-state': 'empty' }, t('changes.empty'))
  } else {
    changesBody = h('div', { className: 'gm-list gm-changes', 'data-gm-count': changeGroups.length, ref: listRef }, changeItems)
  }

  return h(
    'div',
    { className: 'gm-root', 'data-gm-status': changesState.status, ref: rootRef },
    h('style', null, STYLE),
    toolbar,
    diffErrorBanner,
    changesBar,
    changesBody,
  )
}

/** Create the main Git Diff conversation view component. */
export function createView(t, openWorktreeDiff, getWorkspaces) {
  return function GitDiffView({ sessionId, useSessions, useWorkspaces }) {
    const cwd = useSessions((sessions) => sessions.byId[sessionId]?.cwd)
    const defaultEnvironmentId =
      typeof useWorkspaces === 'function'
        ? useWorkspaces((snapshot) => {
            const items = snapshot?.items
            if (!Array.isArray(items)) return undefined
            const match = items.find(
              (item) => Array.isArray(item?.sessionIds) && item.sessionIds.includes(sessionId),
            )
            return typeof match?.defaultEnvironmentId === 'string' && match.defaultEnvironmentId !== ''
              ? match.defaultEnvironmentId
              : undefined
          })
        : undefined
    const [envResources, setEnvResources] = useState(() => readEnvironmentResources(getWorkspaces, defaultEnvironmentId))

    useEffect(() => {
      const sync = () => {
        const next = readEnvironmentResources(getWorkspaces, defaultEnvironmentId)
        setEnvResources((previous) => (previous === next ? previous : next))
      }
      sync()
      const environments = getWorkspaces?.()?.environments
      if (
        typeof defaultEnvironmentId !== 'string' ||
        defaultEnvironmentId === '' ||
        typeof environments?.subscribe !== 'function'
      ) {
        return undefined
      }
      return environments.subscribe(sync)
    }, [defaultEnvironmentId])

    const workspaceKey = (() => {
      const roots = []
      const seen = new Set()
      const add = (candidate) => {
        if (typeof candidate !== 'string' || candidate === '' || seen.has(candidate)) return
        seen.add(candidate)
        roots.push(candidate)
      }
      add(cwd)
      if (Array.isArray(envResources)) {
        for (const resource of envResources) {
          if (resource?.kind === 'dir') add(resource.path)
        }
      }
      return roots.join('\0')
    })()
    const workspaceRoots = useMemo(
      () => (workspaceKey === '' ? [] : workspaceKey.split('\0')),
      [workspaceKey],
    )

    const [changesState, setChangesState] = useState({ status: 'idle', data: null, failure: null, key: '' })
    const [repoExpandOverrides, setRepoExpandOverrides] = useState({})
    const [onlyDirty, setOnlyDirty] = useState(false)
    const [skippedExpanded, setSkippedExpanded] = useState(false)
    const [reloadToken, setReloadToken] = useState(0)
    const [openDiffError, setOpenDiffError] = useState(null)
    const changesAbortRef = useRef(null)
    const workspaceKeyRef = useRef(workspaceKey)
    workspaceKeyRef.current = workspaceKey
    const rootRef = useRef(null)
    const listRef = useRef(null)

    /** Open a working-tree diff tab in the right sidebar, surfacing errors inline. */
    const openChangeDiffSafe = useCallback(
      (repo, scope, file) => {
        try {
          openWorktreeDiff(repo, scope, file)
        } catch (error) {
          setOpenDiffError(error instanceof Error ? error.message : String(error))
        }
      },
      [openWorktreeDiff],
    )

    useEffect(
      () => () => {
        changesAbortRef.current?.abort()
      },
      [],
    )

    // Cancel pending requests and reset workspace-scoped UI state when switching workspaces.
    useEffect(() => {
      changesAbortRef.current?.abort()
      changesAbortRef.current = null
      setOpenDiffError(null)
      setRepoExpandOverrides({})
      setOnlyDirty(false)
      setSkippedExpanded(false)
      setChangesState({ status: 'idle', data: null, failure: null, key: '' })
    }, [workspaceKey])

    // Fetch working-tree changes on workspace change or refresh, rendering cached data immediately.
    useEffect(() => {
      if (workspaceRoots.length === 0) {
        changesAbortRef.current?.abort()
        changesAbortRef.current = null
        setChangesState({ status: 'no-workspace', data: null, failure: null, key: '' })
        return undefined
      }
      const controller = new AbortController()
      changesAbortRef.current?.abort()
      changesAbortRef.current = controller
      const slotKey = workspaceKey
      const cached = changesCache.get(slotKey)
      setChangesState({ status: 'loading', data: cached ?? null, failure: null, key: slotKey })
      const params = appendRootParams(new URLSearchParams(), workspaceRoots)
      fetch(WORKTREE_URL + '?' + params.toString(), { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error(await failureMessage(response, t))
          return response.json()
        })
        .then((value) => {
          if (controller.signal.aborted || workspaceKeyRef.current !== slotKey) return
          remember(changesCache, slotKey, value, CHANGES_CACHE_LIMIT)
          setChangesState({ status: 'ready', data: value, failure: null, key: slotKey })
        })
        .catch((error) => {
          if (controller.signal.aborted || workspaceKeyRef.current !== slotKey) return
          setChangesState({
            status: 'error',
            data: null,
            failure: error instanceof Error ? error.message : String(error),
            key: slotKey,
          })
        })
        .finally(() => {
          if (changesAbortRef.current === controller) changesAbortRef.current = null
        })
      return () => controller.abort()
    }, [workspaceKey, workspaceRoots, reloadToken])

    const changesCacheKey = workspaceKey
    const changesData =
      changesState.status === 'error'
        ? null
        : changesState.key === changesCacheKey
          ? changesState.data ?? changesCache.get(changesCacheKey) ?? null
          : changesCache.get(changesCacheKey) ?? null
    const changeRepos = Array.isArray(changesData?.repos) ? changesData.repos : []

    const colors = useMemo(() => {
      const map = new Map()
      for (const repo of changeRepos) map.set(repo.name, PALETTE[paletteIndex(repo.path ?? repo.name)])
      return map
    }, [changesData])

    /** Aggregate changed files, repositories, and line insertions/deletions for the summary bar. */
    const changeTotals = useMemo(() => {
      let insertions = 0
      let deletions = 0
      let files = 0
      let dirty = 0
      let clean = 0
      for (const repo of changeRepos) {
        const totals = repo.totals ?? {}
        if (typeof totals.insertions === 'number') insertions += totals.insertions
        if (typeof totals.deletions === 'number') deletions += totals.deletions
        const repoFiles = changeRepoFiles(repo)
        files += repoFiles
        const repoError = typeof repo.error === 'string' && repo.error !== ''
        if (!repoError) {
          if (repoFiles > 0) dirty += 1
          else clean += 1
        }
      }
      if (typeof changesData?.totalFiles === 'number') files = changesData.totalFiles
      if (typeof changesData?.dirtyRepos === 'number') dirty = changesData.dirtyRepos
      if (typeof changesData?.cleanRepos === 'number') clean = changesData.cleanRepos
      return { insertions, deletions, files, dirty, clean }
    }, [changesData])

    /** Group and order repositories: errors first, then dirty repos, then clean repos. */
    const changeGroups = useMemo(() => {
      const errors = []
      const dirty = []
      const clean = []
      for (const repo of changeRepos) {
        const repoError = typeof repo.error === 'string' && repo.error !== ''
        const lists = {
          conflicted: Array.isArray(repo.conflicted) ? repo.conflicted : [],
          staged: Array.isArray(repo.staged) ? repo.staged : [],
          unstaged: Array.isArray(repo.unstaged) ? repo.unstaged : [],
          untracked: Array.isArray(repo.untracked) ? repo.untracked : [],
        }
        const group = { repo, repoError, ...lists }
        if (repoError) {
          errors.push(group)
          continue
        }
        if (changeRepoFiles(repo) > 0) dirty.push(group)
        else if (!onlyDirty) clean.push(group)
      }
      return [...errors, ...dirty, ...clean]
    }, [changesData, onlyDirty])

    const refresh = useCallback(() => {
      setReloadToken((value) => value + 1)
    }, [])
    const toggleChangeRepo = useCallback((key, currentlyCollapsed) => {
      setRepoExpandOverrides((previous) => ({ ...previous, [key]: currentlyCollapsed }))
    }, [])
    const toggleOnlyDirty = useCallback(() => {
      setOnlyDirty((previous) => !previous)
    }, [])
    const toggleSkippedDetail = useCallback(() => {
      setSkippedExpanded((previous) => !previous)
    }, [])

    const toolbar = renderToolbar({
      t,
      loading: changesState.status === 'loading',
      onlyDirty,
      hasRepos: changeRepos.length > 0,
      onToggleOnlyDirty: toggleOnlyDirty,
      onRefresh: refresh,
    })

    const diffErrorBanner =
      openDiffError === null
        ? null
        : h(
            'div',
            { className: 'gm-confirm gm-confirm-error', role: 'alert' },
            h('span', { className: 'gm-confirm-text' }, text(t, 'diff.openFailed', { message: openDiffError })),
            h(
              'button',
              { type: 'button', className: 'gm-tool', onClick: () => setOpenDiffError(null) },
              t('action.dismiss'),
            ),
          )

    if (changesState.status === 'no-workspace') {
      return h(
        'div',
        { className: 'gm-root' },
        h('style', null, STYLE),
        toolbar,
        h('div', { className: 'gm-status', 'data-gm-state': 'no-workspace' }, t('state.noWorkspace')),
      )
    }

    return renderWorktreeChanges({
      t,
      rootRef,
      listRef,
      toolbar,
      diffErrorBanner,
      changesState,
      changesData,
      changeRepos,
      changeGroups,
      changeTotals,
      repoExpandOverrides,
      onlyDirty,
      skippedExpanded,
      colors,
      onToggleChangeRepo: toggleChangeRepo,
      onToggleSkippedDetail: toggleSkippedDetail,
      onOpenWorktreeDiff: openChangeDiffSafe,
    })
  }
}
