/** HTTP route for listing uncommitted working-tree changes across repositories. */
export const ROUTE_WORKTREE = '/api/git-diff/worktree'
/** HTTP route for reading a single file's working-tree diff. */
export const ROUTE_DIFF = '/api/git-diff/diff'

/** NUL field separator for git output; NUL cannot appear in paths. */
export const FIELD_SEP = '\u0000'
/** Maximum stdout buffer per git command. */
export const MAX_BUFFER = 2 * 1024 * 1024
/** Maximum directory entries visited per workspace scan. */
export const MAX_ENTRIES = 50000
/** Maximum repositories discovered per workspace scan. */
export const MAX_REPOS = 100
/** Maximum directories visited per workspace scan. */
export const MAX_DIRS = 20000
/** Maximum workspace roots per request (DSH 0.4.0 multi-directory workspaces). */
export const MAX_ROOTS = 32
export const REQUEST_TIMEOUT_MS = 120000
/** Maximum concurrent read requests handled by the plugin. */
export const MAX_CONCURRENT_REQUESTS = 4
/** Concurrency limit when scanning repositories to avoid spawning too many git processes. */
export const SCAN_CONCURRENCY = 6
/** Directory names skipped during repository discovery (build outputs and dependencies). */
export const SKIP_DIRS = new Set(['node_modules', 'bin', 'obj', 'dist', 'target', '.vs', '.svn', '.idea'])
/**
 * Safe config overrides for read-only git commands: disables local hooks/drivers
 * that could execute external commands. Repo-specific filter/diff drivers are
 * additionally neutralized by readOnlyConfigNeutralisers().
 */
export const READ_CONFIG_OVERRIDES = [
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
/** Pattern matching local/worktree filter or diff driver execution keys. */
export const UNSAFE_CONFIG_KEY = /^(filter\..*\.(clean|smudge|process|required)|diff\..*\.(command|textconv)|diff\.external)$/
/** Maximum file size in bytes when synthesizing a preview for untracked files. */
export const UNTRACKED_READ_LIMIT = 512 * 1024
/** Maximum diff lines and characters per line returned for a single file. */
export const PATCH_LINE_LIMIT = 5000
export const PATCH_LINE_CHARS = 2000
/** Worktree response cache settings. */
export const WORKTREE_CACHE_TTL = 2000
export const WORKTREE_CACHE_LIMIT = 8
export const WORKTREE_CACHE_BYTE_LIMIT = 8 * 1024 * 1024
/** Maximum change entries returned per repository across all four groups. */
export const MAX_CHANGE_ENTRIES = 2000

/** Environment variable whitelist passed to git subprocesses (excludes credentials). */
export const READ_ENV_KEYS = [
  'PATH', 'PATHEXT', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'TEMP', 'TMP', 'TMPDIR',
  'HOME', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA',
  'LANG', 'LC_ALL', 'LC_CTYPE',
]
