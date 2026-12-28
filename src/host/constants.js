/** 工作区未提交改动列表路由。 */
export const ROUTE_WORKTREE = '/api/git-diff/worktree'
/** 未提交单个文件的差异路由。 */
export const ROUTE_DIFF = '/api/git-diff/diff'

/** git 输出字段分隔符；NUL 不会出现在路径中，无法用内容伪造字段。 */
export const FIELD_SEP = '\u0000'
/** 单条 git 命令的最大输出缓冲。 */
export const MAX_BUFFER = 2 * 1024 * 1024
/** 单次扫描最多访问的目录条目数。 */
export const MAX_ENTRIES = 50000
/** 单次扫描最多发现的仓库数。 */
export const MAX_REPOS = 100
/** 单次扫描最多访问的目录数。 */
export const MAX_DIRS = 20000
/** 单次请求最多扫描的工作区目录数（对应 DSH 0.4.0 多目录工作区）。 */
export const MAX_ROOTS = 32
export const REQUEST_TIMEOUT_MS = 120000
/** 同时处理的读取请求上限。 */
export const MAX_CONCURRENT_REQUESTS = 4
/** 扫描仓库的并发数，避免同时拉起大量 git 进程。 */
export const SCAN_CONCURRENCY = 6
/** 扫描时跳过的目录名（构建产物与依赖目录）。 */
export const SKIP_DIRS = new Set(['node_modules', 'bin', 'obj', 'dist', 'target', '.vs', '.svn', '.idea'])
/**
 * 读取类 git 命令的安全覆盖项：压住仓库本地 config 中可能执行外部程序的键。
 * filter/diff driver 的键名因仓库而异，由 readOnlyConfigNeutralisers() 另外枚举。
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
/** 仓库本地 filter/diff 执行键的匹配模式。 */
export const UNSAFE_CONFIG_KEY = /^(filter\..*\.(clean|smudge|process|required)|diff\..*\.(command|textconv)|diff\.external)$/
/** 未跟踪文件预览的最大读取字节数。 */
export const UNTRACKED_READ_LIMIT = 512 * 1024
/** 单个文件差异的最大行数与单行最大字符数。 */
export const PATCH_LINE_LIMIT = 5000
export const PATCH_LINE_CHARS = 2000
/** 工作区改动列表缓存参数。 */
export const WORKTREE_CACHE_TTL = 2000
export const WORKTREE_CACHE_LIMIT = 8
export const WORKTREE_CACHE_BYTE_LIMIT = 8 * 1024 * 1024
/** 每个仓库最多返回的改动条目数（跨四组合计）。 */
export const MAX_CHANGE_ENTRIES = 2000

/** 读取类命令继承的环境变量白名单，避免把宿主进程里的凭据交给 git 子进程。 */
export const READ_ENV_KEYS = [
  'PATH', 'PATHEXT', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'TEMP', 'TMP', 'TMPDIR',
  'HOME', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA',
  'LANG', 'LC_ALL', 'LC_CTYPE',
]
