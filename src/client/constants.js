/** View registration ID under `conversation.view`. */
export const VIEW_ID = 'git-diff'
/** Locale namespace used by this plugin. */
export const NS = 'gitDiff'
/** Endpoint for listing working-tree changes. */
export const WORKTREE_URL = '/api/git-diff/worktree'
/** Endpoint for reading a single file diff. */
export const DIFF_URL = '/api/git-diff/diff'
/** Supported working-tree diff scopes. */
export const WORKTREE_SCOPES = ['staged', 'unstaged', 'untracked']
/** Mapping from change scope to locale badge key. */
export const WORKTREE_SCOPE_KEYS = {
  staged: 'changes.staged',
  unstaged: 'changes.unstaged',
  untracked: 'changes.untracked',
}
/** Diff tab registration ID. */
export const DIFF_ID = 'git-diff-diff'
/** Diff tab kind. */
export const DIFF_KIND = 'git-diff-diff'
/** Base URI for right-sidebar working-tree diff resources. */
export const DIFF_RESOURCE_PREFIX = 'dsh-resource://git-diff/worktree'
/** Glob pattern matching working-tree diff resource addresses. */
export const DIFF_RESOURCE_PATTERN = 'dsh-resource://git-diff/**'
/** Repository indicator colors assigned deterministically by repo path. */
export const PALETTE = [
  '#5b8ff9', '#5ad8a6', '#f6bd16', '#e8684a', '#6dc8ec', '#9270ca',
  '#ff9d4d', '#269a99', '#ff99c3', '#5d7092', '#bd8fe8', '#4e9b5f',
  '#c15c5c', '#3a9bd9', '#b8a04a', '#8f6bc4',
]
/** Maximum cached worktree snapshots across workspace switches. */
export const CHANGES_CACHE_LIMIT = 4
/** localStorage key for persisting diff tab parameters. */
export const TAB_PARAMS_KEY = 'dsh-git-diff:tab-params:v1'
/** Maximum number of diff tab parameter entries retained. */
export const TAB_PARAMS_LIMIT = 100
/** Maximum diff lines rendered in a single diff tab (server caps at 5000). */
export const DIFF_RENDER_LIMIT = 3000

/** Mapping from server error codes to locale keys. */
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
