/** 视图标识，即 conversation.view 的注册 id。 */
export const VIEW_ID = 'git-diff'
/** 本插件文案命名空间。 */
export const NS = 'gitDiff'
/** 工作区未提交改动路由。 */
export const WORKTREE_URL = '/api/git-diff/worktree'
/** 工作区单文件差异路由。 */
export const DIFF_URL = '/api/git-diff/diff'
/** 工作区 diff 支持的改动范围。 */
export const WORKTREE_SCOPES = ['staged', 'unstaged', 'untracked']
/** 改动范围到徽标文案键的映射。 */
export const WORKTREE_SCOPE_KEYS = {
  staged: 'changes.staged',
  unstaged: 'changes.unstaged',
  untracked: 'changes.untracked',
}
/** 差异页签的实现标识。 */
export const DIFF_ID = 'git-diff-diff'
/** 差异页签的 kind。 */
export const DIFF_KIND = 'git-diff-diff'
/** 仓库配色，按仓库路径稳定分配。 */
export const PALETTE = [
  '#5b8ff9', '#5ad8a6', '#f6bd16', '#e8684a', '#6dc8ec', '#9270ca',
  '#ff9d4d', '#269a99', '#ff99c3', '#5d7092', '#bd8fe8', '#4e9b5f',
  '#c15c5c', '#3a9bd9', '#b8a04a', '#8f6bc4',
]
/** 缓存条目上限。 */
export const CHANGES_CACHE_LIMIT = 4
/** 差异页签参数持久化键。 */
export const TAB_PARAMS_KEY = 'dsh-git-diff:tab-params:v1'
/** 最多记住多少个差异页签的定位参数。 */
export const TAB_PARAMS_LIMIT = 100
/** 单个差异页签最多渲染的 diff 行数（服务端上限 5000，这里再兜一层）。 */
export const DIFF_RENDER_LIMIT = 3000

/** 服务端错误码到文案键的映射。 */
export const ERROR_CODE_KEYS = {
  'outside-workspace': 'error.outsideWorkspace',
  'invalid-root': 'error.invalidRoot',
  'invalid-repo': 'error.invalidRepo',
  'invalid-file': 'error.invalidFile',
  'patch-not-found': 'error.patchNotFound',
  'unsupported-object-format': 'error.unsupportedObjectFormat',
  'repository-boundary': 'error.repositoryBoundary',
  'unsafe-config': 'error.unsafeConfig',
  'offline-object-missing': 'error.offlineObjectMissing',
  'resource-limit': 'error.resourceLimit',
  busy: 'error.busy',
  'unsupported-git-version': 'error.unsupportedGitVersion',
  'request-cancelled': 'error.requestCancelled',
  'request-failed': 'error.requestFailed',
}
