import { DIFF_ID, DIFF_KIND, NS, VIEW_ID } from './constants.js'
import { DiffTitle, createDiffView, diffDefinition } from './diff-view.js'
import { en, zh } from './i18n.js'
import { diffResourceAddress } from './utils.js'
import { createView } from './worktree-view.js'

/** Client entry: register locales, right-sidebar diff tab, and conversation view. */
export function apply(ctx) {
  const t = ctx.locale.bind(NS)

  /** Register a single client capability while isolating host errors. */
  const register = (label, start) => {
    try {
      ctx.effect(() => {
        try {
          return start()
        } catch (error) {
          console.error('[git-diff] ' + label + ' failed', error)
          return undefined
        }
      }, label)
    } catch (error) {
      console.error('[git-diff] ' + label + ' failed', error)
    }
  }

  register('git-diff: dictionaries', () => ctx.locale.register(NS, { zh, en }))

  /** Open or reveal a working-tree file diff tab in the right sidebar. */
  const openWorktreeDiff = (repo, scope, file) => {
    const address = diffResourceAddress(repo, scope, file)
    ctx.sidebarRight.openResource(address, {
      kind: DIFF_KIND,
      params: { repo, scope, file },
    })
  }

  register('git-diff: diff type', () => ctx.sidebarRightTabs.register(diffDefinition(t)))
  register('git-diff: diff body', () =>
    ctx.slots.inject('sidebar.right.pane.tab', () =>
      ctx.slots.register(
        { name: 'sidebar.right.pane.tab', key: DIFF_ID, locale: NS },
        createDiffView(t),
      ),
    ),
  )
  register('git-diff: diff title', () =>
    ctx.slots.inject('sidebar.right.pane.tab.title', () =>
      ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key: DIFF_ID }, DiffTitle),
    ),
  )

  /** Read the optional DSH 0.4.0 workspaces service for multi-directory environment resolution. */
  const getWorkspaces = () => (typeof ctx.get === 'function' ? ctx.get('workspaces', false) : ctx.workspaces)

  register('git-diff: view', () =>
    ctx.slots.inject('conversation.view', () =>
      ctx.slots.register(
        {
          name: 'conversation.view',
          id: VIEW_ID,
          order: 20,
          label: () => t('view.label'),
        },
        createView(t, openWorktreeDiff, getWorkspaces),
      ),
    ),
  )
}

export const inject = ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight']
