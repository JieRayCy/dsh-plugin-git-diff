import { DIFF_ID, DIFF_KIND, NS, VIEW_ID } from './constants.js'
import { DiffTitle, createDiffView, diffDefinition } from './diff-view.js'
import { en, zh } from './i18n.js'
import { createView } from './worktree-view.js'

/** Client 半：注册字典、差异页签与顶部 Conversation 视图。 */
export function apply(ctx) {
  const t = ctx.locale.bind(NS)

  /** 注册一个客户端能力；单个注册失败只记录错误，不拖垮宿主。 */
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

  /** 在右侧栏打开一个工作区改动文件的差异页签。 */
  const openWorktreeDiff = (repo, scope, file) => {
    ctx.sidebarRight.openTab(DIFF_KIND, { params: { repo, scope, file } })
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

  /** 读取可选的 DSH 0.4.0 workspaces 服务，用于解析多目录工作区的环境目录列表。 */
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
