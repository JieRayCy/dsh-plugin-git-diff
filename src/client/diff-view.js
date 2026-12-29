import {
  DIFF_ID,
  DIFF_KIND,
  DIFF_RENDER_LIMIT,
  DIFF_RESOURCE_PATTERN,
  DIFF_URL,
  WORKTREE_SCOPES,
  WORKTREE_SCOPE_KEYS,
} from './constants.js'
import { failureMessage, text } from './i18n.js'
import { DIFF_STYLE } from './styles.js'
import { hunkInfo, parseDiffResourceAddress, rememberTabParams, tabParams } from './utils.js'

/** Diff tab definition registered with `sidebarRightTabs`. */
export function diffDefinition(t) {
  return {
    id: DIFF_ID,
    kind: DIFF_KIND,
    priority: 'builtin',
    patterns: [DIFF_RESOURCE_PATTERN],
    title: (address) => {
      const parsed = parseDiffResourceAddress(address)
      const name = parsed?.file.split(/[/\\]/).pop() ?? ''
      return name !== '' ? name : t('diff.title')
    },
  }
}

/** Create the right-sidebar diff tab component. */
export function createDiffView(t) {
  return function DiffView({ useTabInfo }) {
    const { tab } = useTabInfo()
    const contentId = typeof tab.contentId === 'string' ? tab.contentId : ''
    const params = tabParams(tab)
    const repo = typeof params.repo === 'string' ? params.repo : ''
    const file = typeof params.file === 'string' ? params.file : ''
    const scope = WORKTREE_SCOPES.includes(params.scope) ? params.scope : ''
    const revision = typeof tab.navigation?.revision === 'number' ? tab.navigation.revision : 0
    const [state, setState] = useState({ status: 'loading' })
    const loadedTargetRef = useRef('')

    useEffect(() => {
      if (contentId === '' || repo === '' || scope === '' || file === '') return
      rememberTabParams(contentId, { repo, scope, file })
    }, [contentId, repo, file, scope])

    useEffect(() => {
      if (repo === '' || scope === '' || file === '') {
        loadedTargetRef.current = ''
        setState({ status: 'error', message: t('diff.missingParams') })
        return undefined
      }
      const targetKey = `${repo}\0${scope}\0${file}`
      const controller = new AbortController()
      if (loadedTargetRef.current !== targetKey) {
        loadedTargetRef.current = targetKey
        setState({ status: 'loading' })
      }
      const query = new URLSearchParams({ repo, scope, file })
      fetch(DIFF_URL + '?' + query.toString(), { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error(await failureMessage(response, t))
          return response.json()
        })
        .then((data) => {
          if (!controller.signal.aborted) setState({ status: 'ready', data })
        })
        .catch((error) => {
          if (controller.signal.aborted) return
          loadedTargetRef.current = ''
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : String(error),
          })
        })
      return () => controller.abort()
    }, [repo, file, scope, revision])

    const hasAdditions = state.status === 'ready' && typeof state.data.additions === 'number'
    const hasDeletions =
      state.status === 'ready' && scope !== 'untracked' && typeof state.data.deletions === 'number'
    const head = h(
      'div',
      { className: 'gd-head' },
      h('span', { className: 'gd-name', title: file }, file),
      h('span', { className: 'gd-scope' }, t(WORKTREE_SCOPE_KEYS[scope])),
      hasAdditions ? h('span', { className: 'gd-add' }, '+' + state.data.additions) : null,
      hasDeletions ? h('span', { className: 'gd-del' }, '−' + state.data.deletions) : null,
    )

    if (state.status !== 'ready') {
      return h(
        'div',
        { className: 'gd-root' },
        h('style', null, DIFF_STYLE),
        head,
        h(
          'div',
          { className: state.status === 'error' ? 'gd-status gd-error' : 'gd-status' },
          state.status === 'error' ? text(t, 'diff.error', { message: state.message }) : t('diff.loading'),
        ),
      )
    }

    const data = state.data
    const hunks = Array.isArray(data.hunks) ? data.hunks : []
    const rows = []
    let previousOldEnd = 0
    let rendered = 0
    let renderTruncated = false
    for (const hunk of hunks) {
      if (renderTruncated) break
      const info = hunkInfo(hunk.header)
      if (previousOldEnd > 0 && info.oldLine > previousOldEnd) {
        rows.push(
          h(
            'div',
            { className: 'gd-gap', key: 'g' + rows.length },
            text(t, 'diff.gap', { count: info.oldLine - previousOldEnd }),
          ),
        )
      }
      rows.push(h('div', { className: 'gd-hunk', key: 'h' + rows.length }, hunk.header))
      let oldLine = info.oldLine
      let newLine = info.newLine
      const hunkLines = Array.isArray(hunk.lines) ? hunk.lines : []
      for (const line of hunkLines) {
        if (rendered >= DIFF_RENDER_LIMIT) {
          renderTruncated = true
          break
        }
        let number
        if (line.type === 'add') {
          number = newLine
          newLine += 1
        } else if (line.type === 'del') {
          number = oldLine
          oldLine += 1
        } else {
          number = newLine
          oldLine += 1
          newLine += 1
        }
        rows.push(
          h(
            'div',
            { className: 'gd-row gd-' + line.type + '-row', key: 'l' + rows.length },
            h('span', { className: 'gd-num' }, String(number)),
            h('span', { className: 'gd-sign' }, line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' '),
            h('span', { className: 'gd-text' }, line.text),
          ),
        )
        rendered += 1
      }
      previousOldEnd = info.oldLine + info.oldCount
    }

    const notice = data.tooLarge
      ? t('changes.tooLarge')
      : data.symbolicLink
        ? t('changes.symbolicLink')
        : data.binary
          ? t('changes.binary')
          : ''
    const truncated = data.truncated || renderTruncated
    let body
    if (rows.length === 0) {
      body = h('div', { className: 'gd-status' }, notice !== '' ? notice : t('changes.diffEmpty'))
    } else body = h('div', { className: 'gd-body' }, rows)

    return h(
      'div',
      { className: 'gd-root' },
      h('style', null, DIFF_STYLE),
      head,
      notice !== '' && rows.length > 0 ? h('div', { className: 'gd-status' }, notice) : null,
      truncated ? h('div', { className: 'gd-status' }, t('diff.truncated')) : null,
      body,
    )
  }
}

/** Diff tab title showing the file's basename. */
export function DiffTitle({ useTabInfo }) {
  const { tab } = useTabInfo()
  const params = tabParams(tab)
  const file = typeof params.file === 'string' ? params.file : ''
  const name = file.split(/[/\\]/).pop() ?? ''
  return h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, name)
}
