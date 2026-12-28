window.__ModuleLoader__.load({
  id: 'dsh-plugin-git-diff',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    /** 视图标识，即 conversation.view 的注册 id。 */
    const VIEW_ID = 'git-diff'
    /** 本插件文案命名空间。 */
    const NS = 'gitDiff'
    /** 工作区未提交改动路由。 */
    const WORKTREE_URL = '/api/git-diff/worktree'
    /** 工作区单文件差异路由。 */
    const DIFF_URL = '/api/git-diff/diff'
    /** 工作区 diff 支持的改动范围。 */
    const WORKTREE_SCOPES = ['staged', 'unstaged', 'untracked']
    /** 改动范围到徽标文案键的映射。 */
    const WORKTREE_SCOPE_KEYS = {
      staged: 'changes.staged',
      unstaged: 'changes.unstaged',
      untracked: 'changes.untracked',
    }
    /** 差异页签的实现标识。 */
    const DIFF_ID = 'git-diff-diff'
    /** 差异页签的 kind。 */
    const DIFF_KIND = 'git-diff-diff'
    /** 仓库配色，按仓库路径稳定分配。 */
    const PALETTE = [
      '#5b8ff9', '#5ad8a6', '#f6bd16', '#e8684a', '#6dc8ec', '#9270ca',
      '#ff9d4d', '#269a99', '#ff99c3', '#5d7092', '#bd8fe8', '#4e9b5f',
      '#c15c5c', '#3a9bd9', '#b8a04a', '#8f6bc4',
    ]

    /** 中文文案。 */
    const zh = {
      'view.label': 'Git Diff',
      'action.dismiss': '关闭',
      title: '多仓库 Git 工作区改动',
      'action.refresh': '刷新',
      'action.fetch': '拉取',
      'action.fetching': '拉取中…',
      'action.fetchHint': '从所有仓库的远程拉取最新状态，不会合并代码或改动工作区文件',
      'fetch.ok': '已从远程更新 {count} 个仓库',
      'fetch.partial': '{count} 个仓库没拉取成功',
      'fetch.error': '拉取失败：{message}',
      'fetch.doneTitle': '拉取完成',
      'fetch.partialTitle': '部分仓库没拉取成功',
      'fetch.errorTitle': '拉取失败',
      'fetch.timeoutTitle': '拉取超时',
      'fetch.dismiss': '关闭',
      'fetch.details': '查看详情（{count}）',
      'fetch.hideDetails': '收起详情',
      'fetch.skippedRoot': '不是有效仓库根，已跳过',
      'fetch.untriedNote': '超时前尚未开始的仓库没有尝试拉取。',
      'fetch.unknownError': '未知错误',
      'fetch.timeoutWithFailures': '等待超时，超时前有 {count} 个仓库没拉取成功，剩下的仓库先跳过了',
      'chat.add': '添加到对话',
      'chat.addHint': '把该提交的引用插入对话输入框，再输入你的问题',
      'chat.menuLabel': '提交操作',
      'chat.menuHint': '右键添加到对话',
      'upstream.ahead': '领先远程 {count} 个提交（本地未推送）',
      'upstream.behind': '落后远程 {count} 个提交（需要拉取）',
      'branch.current': '当前分支',
      'branch.currentHint': '每个仓库只取当前检出分支的提交（git log）',
      'branch.all': '所有分支',
      'branch.allHint': '包含所有本地与远程跟踪分支（git log --branches --remotes）',
      'state.loading': '正在读取仓库…',
      'state.empty': '该目录下没有找到 git 仓库。',
      'state.noWorkspace': '当前会话还没有工作目录。',
      'state.error': '读取失败：{message}',
      'state.noMatch': '没有匹配的提交。',
      'filter.placeholder': '筛选提交信息 / 作者 / 仓库 / 哈希 / 文件名',
      'list.loadMore': '加载更多提交',
      'list.loadingMore': '正在加载更多…',
      'list.allLoaded': '已加载全部提交',
      'summary.repos': '{count} 个仓库',
      'summary.commits': '{count} 条提交',
      'summary.dirty': '{count} 个有未提交改动',
      'summary.clean': '全部干净',
      'summary.unknown': '{count} 个仓库状态未知',
      'summary.filtered': '筛出 {count} 条',
      'summary.hidden': '已隐藏 {count} 个',
      'chip.showAll': '全部显示',
      'repo.error': '读取失败',
      'detail.loading': '正在读取提交…',
      'detail.error': '提交详情读取失败：{message}',
      'detail.hash': '哈希',
      'detail.author': '作者',
      'detail.authorDate': '作者时间',
      'detail.commitDate': '提交时间',
      'detail.committer': '提交者',
      'detail.merge': '合并 {count} 个父提交',
      'detail.mergeIntroduced': '本次合并引入 {count} 个提交',
      'detail.mergeTruncated': '已截断',
      'detail.mergeNone': '没有引入额外提交',
      'range.all': '全部时间',
      'range.today': '今天',
      'range.3d': '近 3 天',
      'range.7d': '近 7 天',
      'range.label': '时间范围',
      'diff.title': '文件差异',
      'diff.loading': '正在读取差异…',
      'diff.error': '差异读取失败：{message}',
      'diff.binary': '二进制文件，无法预览差异。',
      'diff.empty': '该文件在此提交中没有可显示的差异。',
      'diff.truncated': '差异过长，已截断。',
      'diff.open': '在右侧栏打开差异',
      'diff.gap': '⋯ 省略 {count} 行未修改 ⋯',
      'badge.head': 'HEAD',
      'badge.headHint': '本地当前 HEAD 位置',
      'badge.remote': '远程未合并',
      'badge.remoteHint': '只在远程分支上，本地尚未同步',
      'layout.tree': '提交树',
      'layout.timeline': '时间线',
      'layout.hint': '切换提交历史展示模式',
      'layout.treeHint': '按仓库分组并显示分支拓扑提交树',
      'layout.timelineHint': '按时间混排所有仓库的提交',
      'tree.repoCommits': '{count} 条提交',
      'tree.dirty': '有改动',
      'tree.dirtyHint': '查看该仓库的未提交改动',
      'action.gotoHead': '回到 HEAD',
      'action.gotoTop': '回到顶部',
      'action.gotoHeadMissing': '当前列表中找不到本地 HEAD 行（请点刷新，或检查取数是否被截断）',
      'section.remote': '未合并的远程提交 · {count}',
      'section.local': '本地提交历史',
      'section.all': '所有分支提交',
      'detail.refs': '引用',
      'detail.parents': '父提交',
      'detail.stat': '统计',
      'detail.statValue': '{files} 个文件  +{insertions}  −{deletions}',
      'detail.files': '变更文件',
      'detail.noFiles': '没有文件变更',
      'detail.expand': '点击展开提交详情',
      'diff.missingParams': '差异页签缺少定位参数，请回到改动列表重新打开。',
      'diff.openFailed': '打开差异页签失败：{message}',
      'fetch.confirm': '会为 {count} 个仓库拉取最新的远程状态；不会合并代码，也不会改动你工作区里的文件。',
      'fetch.confirmTitle': '要同步远程更新吗？',
      'fetch.confirmNote': '仅在本页会话内：同一工作区确认后 10 分钟内不再询问，刷新页面后重新确认。',
      'fetch.confirmYes': '开始拉取',
      'fetch.confirmNo': '取消',
      'fetch.timedOut': '等待超时，剩下的仓库先跳过了',
      'state.reposTruncated': '仓库数量已达扫描上限，部分仓库未列出',
      'state.reposSkipped': '{count} 个目录不是有效仓库根，已跳过',
      'state.reposSkippedShort': '已跳过 {count} 个目录',
      'state.reposSkippedDetail': '非有效 Git 仓库根或位于工作区边界外的目录已自动跳过（例如包含多个独立仓库的父级目录）。',
      'state.truncated': '结果已截断，仅显示部分提交',
      'error.busy': '请求过于频繁，请稍后再试',
      'detail.retry': '重试',
      'detail.filesTruncated': '文件列表过大，仅显示前 {count} 个',
      'error.http': '请求失败（HTTP {status}）',
      'error.outsideWorkspace': '该目录不在已注册的工作区内',
      'error.invalidRoot': '工作区目录无效',
      'error.invalidRepo': '不是有效的 git 仓库',
      'error.invalidHash': '提交哈希无效',
      'error.invalidFile': '文件路径无效',
      'error.fetchInProgress': '已有拉取任务在进行，请稍后再试',
      'error.commitNotFound': '找不到该提交',
      'error.patchNotFound': '找不到该文件的差异',
      'error.unsupportedObjectFormat': '该仓库使用了暂不支持的 Git 对象格式',
      'error.repositoryBoundary': '仓库元数据超出当前工作区边界',
      'error.unsafeConfig': '仓库配置无法安全读取',
      'error.offlineObjectMissing': '缺少对象；只读查看不会联网补取',
      'error.resourceLimit': '仓库规模超过本次读取上限',
      'error.unsupportedGitVersion': 'Git 版本过低，无法安全读取',
      'error.requestCancelled': '读取请求已取消',
      'error.requestFailed': '读取请求失败',
      'mode.history': '提交历史',
      'mode.changes': '工作区改动',
      'mode.hint': '在提交历史与工作区改动之间切换',
      'mode.historyHint': '按提交时间线查看各仓库历史',
      'mode.changesHint': '查看各仓库未提交的工作区改动',
      'changes.filterPlaceholder': '筛选文件路径 / 仓库名',
      'changes.empty': '所有仓库都没有未提交改动。',
      'changes.cleanRepo': '没有未提交改动。',
      'changes.cleanTag': '无改动',
      'changes.onlyDirty': '仅看改动',
      'changes.onlyDirtyHint': '仅显示有未提交改动的仓库',
      'changes.cleanCount': '{count} 个仓库无改动',
      'changes.staged': '暂存',
      'changes.unstaged': '未暂存',
      'changes.untracked': '未跟踪',
      'changes.conflicted': '冲突未解决',
      'changes.binary': '二进制文件，无法预览差异。',
      'changes.tooLarge': '差异过大，无法预览。',
      'changes.symbolicLink': '符号链接，无法预览差异。',
      'changes.directory': '目录：暂不展开逐个文件',
      'changes.conflictUnsupported': '冲突文件的差异暂不支持预览',
      'changes.loading': '正在读取工作区改动…',
      'changes.error': '工作区改动读取失败：{message}',
      'changes.truncated': '改动文件过多，仅显示部分结果',
      'changes.summary': '{repos} 个仓库有改动 · {files} 个文件 · +{insertions} −{deletions}',
      'changes.summaryNoDiff': '{repos} 个仓库有改动 · {files} 个文件',
      'changes.repoSummary': '{files} 个文件',
      'changes.openDiff': '在右侧栏打开差异',
      'changes.noMatch': '没有匹配的改动文件。',
      'changes.refreshHint': '重新读取工作区改动',
      'changes.unborn': '尚无提交',
      'changes.repoTruncated': '该仓库文件过多，仅显示部分文件',
      'changes.diffEmpty': '该文件没有可显示的差异。',
    }

    /** 英文文案。 */
    const en = {
      'view.label': 'Git Diff',
      'action.dismiss': 'Dismiss',
      title: 'Working-tree changes across Git repositories',
      'action.refresh': 'Refresh',
      'action.fetch': 'Fetch',
      'action.fetching': 'Fetching…',
      'action.fetchHint': 'Fetch the latest remote state for every repository without merging or touching your working files',
      'fetch.ok': 'Updated {count} repositories from their remotes',
      'fetch.partial': '{count} repositories could not be fetched',
      'fetch.error': 'Fetch failed: {message}',
      'fetch.doneTitle': 'Fetch complete',
      'fetch.partialTitle': 'Some repositories could not be fetched',
      'fetch.errorTitle': 'Fetch failed',
      'fetch.timeoutTitle': 'Fetch timed out',
      'fetch.dismiss': 'Dismiss',
      'fetch.details': 'Show details ({count})',
      'fetch.hideDetails': 'Hide details',
      'fetch.skippedRoot': 'Not a repository root; skipped',
      'fetch.untriedNote': 'Repositories not reached before the timeout were not attempted.',
      'fetch.unknownError': 'Unknown error',
      'fetch.timeoutWithFailures': 'Timed out; {count} repositories had failed before the remaining ones were skipped',
      'chat.add': 'Add to chat',
      'chat.addHint': 'Insert a reference to this commit into the chat input, then write your question',
      'chat.menuLabel': 'Commit actions',
      'chat.menuHint': 'Right-click to add to chat',
      'upstream.ahead': '{count} commits ahead of upstream (not pushed)',
      'upstream.behind': '{count} commits behind upstream (needs fetch)',
      'branch.current': 'Current branch',
      'branch.currentHint': 'Only commits on each repository current branch (git log)',
      'branch.all': 'All branches',
      'branch.allHint': 'Include every local and remote-tracking branch (git log --branches --remotes)',
      'state.loading': 'Reading repositories…',
      'state.empty': 'No git repository found under this directory.',
      'state.noWorkspace': 'This session has no working directory.',
      'state.error': 'Read failed: {message}',
      'state.noMatch': 'No commit matches this filter.',
      'filter.placeholder': 'Filter message, author, repository, hash or file name',
      'list.loadMore': 'Load more commits',
      'list.loadingMore': 'Loading more…',
      'list.allLoaded': 'All commits loaded',
      'summary.repos': '{count} repos',
      'summary.commits': '{count} commits',
      'summary.dirty': '{count} with uncommitted changes',
      'summary.clean': 'All clean',
      'summary.unknown': '{count} repositories have unknown status',
      'summary.filtered': '{count} shown',
      'summary.hidden': '{count} hidden',
      'chip.showAll': 'Show all',
      'repo.error': 'Read failed',
      'detail.loading': 'Reading commit…',
      'detail.error': 'Commit detail failed: {message}',
      'detail.hash': 'Hash',
      'detail.author': 'Author',
      'detail.authorDate': 'Authored',
      'detail.commitDate': 'Committed',
      'detail.committer': 'Committer',
      'detail.merge': 'Merge of {count} parents',
      'detail.mergeIntroduced': 'This merge brought in {count} commits',
      'detail.mergeTruncated': 'truncated',
      'detail.mergeNone': 'No additional commits',
      'range.all': 'All time',
      'range.today': 'Today',
      'range.3d': 'Last 3 days',
      'range.7d': 'Last 7 days',
      'range.label': 'Time range',
      'diff.title': 'File diff',
      'diff.loading': 'Reading diff…',
      'diff.error': 'Diff failed: {message}',
      'diff.binary': 'Binary file, no diff preview available.',
      'diff.empty': 'This commit shows no diff for that file.',
      'diff.truncated': 'Diff truncated.',
      'diff.open': 'Open diff in the right sidebar',
      'diff.gap': '⋯ {count} unchanged lines ⋯',
      'badge.head': 'HEAD',
      'badge.headHint': 'Current local HEAD',
      'badge.remote': 'remote',
      'badge.remoteHint': 'Only on the remote branch; not synced locally yet',
      'layout.tree': 'Commit tree',
      'layout.timeline': 'Timeline',
      'layout.hint': 'Switch commit history layout',
      'layout.treeHint': 'Group commits by repository with a branch topology graph',
      'layout.timelineHint': 'Merge commits from all repositories into one chronological timeline',
      'tree.repoCommits': '{count} commits',
      'tree.dirty': 'dirty',
      'tree.dirtyHint': 'Inspect uncommitted changes in this repository',
      'action.gotoHead': 'Go to HEAD',
      'action.gotoTop': 'Back to top',
      'action.gotoHeadMissing': 'No local HEAD row in the current list (refresh or check truncation)',
      'section.remote': 'Unmerged remote commits · {count}',
      'section.local': 'Local commit history',
      'section.all': 'All branch commits',
      'detail.refs': 'Refs',
      'detail.parents': 'Parents',
      'detail.stat': 'Stat',
      'detail.statValue': '{files} files  +{insertions}  −{deletions}',
      'detail.files': 'Changed files',
      'detail.noFiles': 'No file changed',
      'detail.expand': 'Click to expand commit detail',
      'diff.missingParams': 'Diff tab is missing its target; reopen it from the changes list.',
      'diff.openFailed': 'Cannot open the diff tab: {message}',
      'fetch.confirm': '{count} repositories will fetch their latest remote state. Nothing is merged, and your working files stay untouched.',
      'fetch.confirmTitle': 'Sync remote updates?',
      'fetch.confirmNote': 'For this page session only: the same workspace will not be asked again for 10 minutes, and a page reload asks again.',
      'fetch.confirmYes': 'Start fetch',
      'fetch.confirmNo': 'Cancel',
      'fetch.timedOut': 'Timed out; the remaining repositories were skipped',
      'state.reposTruncated': 'Repository scan hit its limit; some repositories are not listed',
      'state.reposSkipped': '{count} directories are not valid repository roots and were skipped',
      'state.reposSkippedShort': '{count} skipped',
      'state.reposSkippedDetail': 'Directories that are not valid Git repository roots or lie outside the workspace boundary were skipped automatically (for example, a parent directory containing multiple repositories).',
      'state.truncated': 'Results were truncated; only part of the history is shown',
      'error.busy': 'Too many requests at once; try again in a moment',
      'detail.retry': 'Retry',
      'detail.filesTruncated': 'File list limited; showing the first {count}',
      'error.http': 'Request failed (HTTP {status})',
      'error.outsideWorkspace': 'This directory is outside the registered workspace',
      'error.invalidRoot': 'Invalid workspace directory',
      'error.invalidRepo': 'Not a valid git repository',
      'error.invalidHash': 'Invalid commit hash',
      'error.invalidFile': 'Invalid file path',
      'error.fetchInProgress': 'A fetch is already running; try again later',
      'error.commitNotFound': 'Commit not found',
      'error.patchNotFound': 'No diff found for this file',
      'error.unsupportedObjectFormat': 'This repository uses an unsupported Git object format',
      'error.repositoryBoundary': 'Repository metadata is outside the workspace boundary',
      'error.unsafeConfig': 'Repository configuration could not be read safely',
      'error.offlineObjectMissing': 'Object is missing; read-only viewing will not fetch it',
      'error.resourceLimit': 'Repository size exceeds the read limit',
      'error.unsupportedGitVersion': 'Git is too old for safe read-only access',
      'error.requestCancelled': 'The read request was cancelled',
      'error.requestFailed': 'The read request failed',
      'mode.history': 'Commit history',
      'mode.changes': 'Working tree',
      'mode.hint': 'Switch between commit history and working-tree changes',
      'mode.historyHint': 'Browse each repository history as a commit timeline',
      'mode.changesHint': 'Inspect uncommitted working-tree changes per repository',
      'changes.filterPlaceholder': 'Filter file path or repository',
      'changes.empty': 'No repository has uncommitted changes.',
      'changes.cleanRepo': 'No uncommitted changes.',
      'changes.cleanTag': 'Clean',
      'changes.onlyDirty': 'Changed only',
      'changes.onlyDirtyHint': 'Show only repositories with uncommitted changes',
      'changes.cleanCount': '{count} clean repositories',
      'changes.staged': 'Staged',
      'changes.unstaged': 'Unstaged',
      'changes.untracked': 'Untracked',
      'changes.conflicted': 'Unresolved conflicts',
      'changes.binary': 'Binary file, no diff preview available.',
      'changes.tooLarge': 'Diff too large to preview.',
      'changes.symbolicLink': 'Symbolic link, no diff preview available.',
      'changes.directory': 'Directory: expanding its files is not supported yet',
      'changes.conflictUnsupported': 'Diff preview for conflicted files is not supported yet',
      'changes.loading': 'Reading working-tree changes…',
      'changes.error': 'Working-tree changes failed: {message}',
      'changes.truncated': 'Too many changed files; only part of the result is shown',
      'changes.summary': '{repos} repos with changes · {files} files · +{insertions} −{deletions}',
      'changes.summaryNoDiff': '{repos} repos with changes · {files} files',
      'changes.repoSummary': '{files} files',
      'changes.openDiff': 'Open diff in the right sidebar',
      'changes.noMatch': 'No changed file matches this filter.',
      'changes.refreshHint': 'Reload working-tree changes',
      'changes.unborn': 'No commits yet',
      'changes.repoTruncated': 'Too many files in this repository; only part of them is shown',
      'changes.diffEmpty': 'No diff preview available for this file.',
    }


    /** 插件样式，随视图渲染。 */
    const STYLE = `
.gm-root{height:100%;min-height:0;display:flex;flex-direction:column;position:relative;z-index:1;color:var(--dsw-alias-label-primary);font-size:var(--dsh-content-font-size-secondary,13px);line-height:1.5;box-sizing:border-box}
.gm-toolbar{flex:none;position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:8px;min-height:44px;padding:4px 10px 4px 20px;flex-wrap:wrap;border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base)}
.gm-heading{flex:none;display:flex;align-items:baseline;gap:10px;max-width:26%;overflow:hidden}
.gm-heading-text{flex:none;font-size:14px;font-weight:600;white-space:nowrap}
.gm-spacer{flex:auto;min-width:0}
.gm-seg{flex:none;display:inline-flex;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);overflow:hidden;background:var(--dsw-alias-bg-layer-1)}
.gm-seg button{border:0;background:0 0;font:inherit;font-size:12px;color:var(--dsw-alias-label-secondary);padding:4px 9px;cursor:pointer;white-space:nowrap;transition:background .12s ease,color .12s ease}
.gm-seg button+button{border-left:.5px solid var(--dsw-alias-border-l1)}
.gm-seg button:hover{color:var(--dsw-alias-label-primary)}
.gm-seg button[aria-pressed=true]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 15%,transparent);color:var(--dsw-alias-label-primary);font-weight:600}
.gm-seg button[aria-pressed=true]:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 20%,transparent)}
.gm-seg button[disabled]{opacity:.5;cursor:default}
.gm-tool{height:28px;flex:none;display:inline-flex;align-items:center;justify-content:center;gap:5px;border:0;background:0 0;padding:0 8px;border-radius:var(--dsw-radius-sm,4px);color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;font-size:12px;white-space:nowrap}
.gm-tool:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16));color:var(--dsw-alias-label-primary)}
.gm-tool-active{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);font-weight:600}
.gm-tool-active:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent);color:var(--dsw-alias-brand-primary)}
.gm-tool[disabled]{opacity:.45;cursor:default}
.gm-tool[aria-busy=true]{color:var(--dsw-alias-brand-primary)}
.gm-tool svg{width:15px;height:15px;display:block;flex:none}
.gm-bar{flex:none;display:flex;align-items:center;gap:14px;padding:8px 20px;flex-wrap:wrap;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.gm-bar-right{margin-left:auto;display:flex;align-items:center;gap:10px;flex:none}
.gm-meta{flex:none;display:flex;align-items:center;gap:14px;color:var(--dsw-alias-label-secondary);font-size:12px}
.gm-meta-warn{color:var(--dsw-alias-state-warn-primary)}
.gm-meta-ok{color:var(--dsw-alias-state-success-primary)}
.gm-search{flex:none;width:320px;max-width:45vw;min-width:160px}
.gm-search input{width:100%;box-sizing:border-box;font:inherit;font-size:12px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);padding:5px 9px;outline:none}
.gm-search input:focus{border-color:var(--dsw-alias-brand-primary)}
.gm-search input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.7}
.gm-chips{flex:none;display:flex;align-items:center;gap:6px;padding:8px 20px 10px;flex-wrap:wrap;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.gm-chip{display:inline-flex;align-items:center;gap:5px;font:inherit;font-size:11px;line-height:1.4;padding:2px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border:.5px solid var(--dsw-alias-border-l1);cursor:pointer;white-space:nowrap}
.gm-chip:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.gm-chip[aria-pressed=false]{opacity:.38}
.gm-chip-dot{width:7px;height:7px;border-radius:50%;flex:none}
.gm-chip-dirty{color:var(--dsw-alias-state-warn-primary)}
.gm-chip-unknown{color:var(--dsw-alias-state-warn-primary)}
.gm-chip-error{color:var(--dsw-alias-state-error-primary)}
.gm-chip-track{display:inline-flex;gap:4px;font-size:10px;font-variant-numeric:tabular-nums}
.gm-up{color:var(--dsw-alias-state-warn-primary)}
.gm-up-ahead{color:var(--dsw-alias-brand-primary)}
.gm-down{color:var(--dsw-alias-label-secondary)}
.gm-dialog-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.42)}
.gm-dialog{width:min(440px,100%);box-sizing:border-box;display:flex;flex-direction:column;gap:10px;padding:18px 20px 16px;border:.5px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base);box-shadow:0 16px 48px rgba(0,0,0,.28);color:var(--dsw-alias-label-primary)}
.gm-dialog-title{margin:0;font-size:14px;font-weight:600;line-height:1.4}
.gm-dialog-text{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.6}
.gm-dialog-note{margin:0;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.5;opacity:.85}
.gm-dialog-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:6px}
.gm-dialog-btn{height:30px;padding:0 13px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);background:0 0;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.gm-dialog-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-dialog-btn:focus{outline:none}
.gm-dialog-btn:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent);outline-offset:2px}
.gm-dialog-btn-primary{border-color:transparent;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent);color:var(--dsw-alias-brand-primary);font-weight:600}
.gm-dialog-btn-primary:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 17%,transparent)}
.gm-fetch-toast{position:absolute;top:52px;left:50%;transform:translateX(-50%);z-index:20;display:flex;align-items:flex-start;gap:10px;width:min(560px,calc(100% - 32px));max-height:60%;overflow:auto;box-sizing:border-box;padding:12px 14px;border:.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);box-shadow:0 8px 24px rgba(0,0,0,.18);font-size:12px;color:var(--dsw-alias-label-primary)}
.gm-fetch-toast-ok{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 55%,transparent)}
.gm-fetch-toast-partial,.gm-fetch-toast-timeout{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,transparent)}
.gm-fetch-toast-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 55%,transparent)}
.gm-fetch-toast-icon{flex:none;display:flex;margin-top:1px;color:var(--dsw-alias-label-secondary)}
.gm-fetch-toast-ok .gm-fetch-toast-icon{color:var(--dsw-alias-state-success-primary)}
.gm-fetch-toast-partial .gm-fetch-toast-icon{color:var(--dsw-alias-state-warn-primary)}
.gm-fetch-toast-timeout .gm-fetch-toast-icon{color:var(--dsw-alias-state-warn-primary)}
.gm-fetch-toast-error .gm-fetch-toast-icon{color:var(--dsw-alias-state-error-primary)}
.gm-fetch-toast-body{flex:auto;min-width:0;display:flex;flex-direction:column;gap:2px}
.gm-fetch-toast-title{font-weight:600}
.gm-fetch-toast-text{color:var(--dsw-alias-label-secondary);line-height:1.5;word-break:break-word}
.gm-fetch-toast-close{flex:none;border:0;background:0 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:15px;line-height:1;padding:2px 5px;border-radius:3px;cursor:pointer}
.gm-fetch-toast-close:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16));color:var(--dsw-alias-label-primary)}
.gm-fetch-toast-close:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);outline-offset:2px}
.gm-fetch-toast-more{align-self:flex-start;margin-top:4px;padding:0;border:0;background:0 0;font:inherit;font-size:11px;line-height:1.5;color:var(--dsw-alias-brand-primary);cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.gm-fetch-toast-more:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);outline-offset:2px;border-radius:2px}
.gm-fetch-toast-details{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:4px;max-height:180px;overflow:auto}
.gm-fetch-toast-detail{display:flex;gap:6px;font-size:11px;line-height:1.4;color:var(--dsw-alias-label-secondary);word-break:break-word}
.gm-fetch-toast-repo{flex:none;font-weight:600;color:var(--dsw-alias-label-primary)}
.gm-fetch-toast-msg{flex:auto;min-width:0}
.gm-fetch-toast-detail-skip .gm-fetch-toast-msg{opacity:.75}
.gm-menu-layer{position:fixed;inset:0;z-index:1000}
.gm-menu{position:fixed;min-width:160px;padding:4px;border:.5px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-base);box-shadow:0 8px 24px rgba(0,0,0,.18);display:flex;flex-direction:column}
.gm-menu-item{display:flex;align-items:center;border:0;background:0 0;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1.6;padding:6px 10px;border-radius:4px;cursor:pointer;text-align:left;white-space:nowrap}
.gm-menu-item:hover,.gm-menu-item:focus-visible{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16));outline:none}
.gm-list{flex:auto;min-height:0;overflow:auto;padding:2px 0 24px;position:relative}
.gm-list::-webkit-scrollbar-track{margin:2px}
.gm-row{display:flex;align-items:flex-start;gap:10px;padding:4px 20px;cursor:pointer;outline:none;scroll-margin-top:56px}
.gm-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-row-remote{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,transparent)}
.gm-row-remote:hover{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent)}
.gm-row-remote .gm-rail{opacity:.35}
.gm-divider{display:flex;align-items:center;gap:10px;padding:8px 20px;color:var(--dsw-alias-state-warn-primary);font-size:11px;white-space:nowrap;scroll-margin-top:56px}
.gm-section{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;border:0;border-top:.5px solid var(--dsw-alias-border-l1);border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font:inherit;font-size:11px;white-space:nowrap;text-align:left;padding:7px 20px;margin-top:6px;cursor:pointer;color:var(--dsw-alias-label-secondary);scroll-margin-top:56px}
.gm-section:hover{color:var(--dsw-alias-label-primary)}
.gm-section::after{content:'';flex:auto;height:1px;background:currentColor;opacity:.25}
.gm-section-remote{color:var(--dsw-alias-state-warn-primary)}
.gm-section-remote:hover{color:var(--dsw-alias-state-warn-primary);opacity:.85}
.gm-caret{flex:none;display:block;opacity:.75}
.gm-divider::before,.gm-divider::after{content:'';flex:auto;height:1px;background:currentColor;opacity:.3}
.gm-row:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-row-open{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-row-graph{min-height:42px;padding-top:0;padding-bottom:0;align-items:stretch}
.gm-row-graph .gm-main{padding:4px 0;justify-content:center}
.gm-graph{flex:none;position:relative;display:flex;flex-direction:column;align-items:stretch;align-self:stretch;overflow:hidden}
.gm-graph-core{display:block;flex:none;width:100%;height:42px}
.gm-graph-ext{position:relative;flex:1 1 0;min-height:0;width:100%;overflow:hidden;pointer-events:none}
.gm-graph-ext-full{position:relative;flex:1 1 auto;width:100%;height:100%;overflow:hidden;pointer-events:none}
.gm-graph-track{position:absolute;top:0;bottom:0;width:2px;border-radius:0}
.gm-graph-continuation{flex:none;display:flex;flex-direction:column;align-items:stretch;align-self:stretch;overflow:hidden}
.gm-detail-row{display:flex;align-items:stretch}
.gm-detail-row-graph{padding:0 20px;gap:10px}
.gm-detail-row-graph .gm-detail{flex:1;min-width:0;margin:0 0 10px}
.gm-tree-list{padding:4px 0 24px}
.gm-tree-repo{margin:8px 16px 6px;border:.5px solid var(--dsw-alias-border-l1);border-radius:6px;overflow:hidden;background:var(--dsw-alias-bg-base)}
.gm-tree-head{display:flex;align-items:center;gap:8px;padding:7px 14px;cursor:pointer;outline:none;user-select:none;background:var(--dsw-alias-bg-layer-1);border-bottom:.5px solid var(--dsw-alias-border-l1)}
.gm-tree-repo-collapsed .gm-tree-head{border-bottom:0}
.gm-tree-head:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-tree-head:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-tree-name{flex:none;max-width:240px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gm-tree-count{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.gm-tree-dirty{flex:none;border:.5px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent);color:var(--dsw-alias-state-warn-primary);border-radius:3px;padding:0 6px;font:inherit;font-size:10px;line-height:1.5;cursor:pointer}
.gm-tree-dirty:hover{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 18%,transparent)}
.gm-tree-body{padding:2px 0}
.gm-tree-body .gm-row{padding-left:14px;padding-right:14px}
.gm-tree-body .gm-detail-row-graph{padding-left:14px;padding-right:14px}
.gm-tree-empty{padding:12px 14px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.gm-rail{flex:none;width:3px;border-radius:2px;align-self:stretch;margin:3px 0}
.gm-main{flex:auto;min-width:0;display:flex;flex-direction:column;gap:1px}
.gm-line1{display:flex;align-items:baseline;gap:8px;min-width:0}
.gm-line2{display:flex;align-items:baseline;gap:10px;min-width:0;font-size:11px;color:var(--dsw-alias-label-secondary)}
.gm-repo{flex:none;max-width:180px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gm-subject{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gm-branch{flex:none;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-brand-primary);font-size:11px}
.gm-refs{flex:none;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-brand-primary);font-size:11px;opacity:.85}
.gm-author{flex:none;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gm-time{flex:none;margin-left:auto;padding-left:8px;color:var(--dsw-alias-label-primary);font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.gm-hash{flex:none;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);opacity:.85}
.gm-row-pending{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent)}
.gm-row-busy{flex:none;align-self:center;width:10px;height:10px;border:1.5px solid var(--dsw-alias-label-secondary);border-top-color:transparent;border-radius:50%;animation:gm-spin .8s linear infinite}
@keyframes gm-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.gm-row-busy{animation:none}}
.gm-merge{flex:none;font-size:10px;line-height:1.5;padding:0 5px;border-radius:3px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.gm-badge{flex:none;font-size:10px;line-height:1.5;padding:0 5px;border-radius:3px;border:.5px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.gm-badge-head{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.gm-badge-remote{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.gm-merge-block{margin:10px 0 0;border:.5px solid var(--dsw-alias-border-l1);border-radius:4px;background:var(--dsw-alias-bg-base);overflow:hidden}
.gm-merge-summary{padding:5px 10px;cursor:pointer;color:var(--dsw-alias-brand-primary);font-size:11px;user-select:none}
.gm-merge-list{margin:0;padding:0 10px 6px;list-style:none;max-height:220px;overflow:auto}
.gm-merge-item{display:flex;align-items:baseline;gap:8px;padding:1px 0;font-size:11px}
.gm-merge-date{flex:none;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.gm-merge-subject{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gm-merge-hash{flex:none;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);color:var(--dsw-alias-label-secondary);opacity:.85}
.gm-range{flex:none;font:inherit;font-size:12px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);padding:4px 6px;outline:none;cursor:pointer}
.gm-detail{margin:0 20px 10px 33px;padding:10px 14px;border:.5px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);font-size:12px;line-height:1.6}
.gm-detail-loading{color:var(--dsw-alias-label-secondary);min-height:56px;display:flex;align-items:center;justify-content:center}
.gm-detail-error{color:var(--dsw-alias-state-error-primary)}
.gm-detail-grid{display:grid;grid-template-columns:64px minmax(0,1fr);gap:3px 12px;align-items:baseline}
.gm-detail-key{color:var(--dsw-alias-label-secondary);font-size:11px}
.gm-detail-mono{font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:11px;word-break:break-all;user-select:all}
.gm-detail-message{margin:10px 0 0;padding:8px 10px;background:var(--dsw-alias-bg-base);border-radius:4px;border:.5px solid var(--dsw-alias-border-l1);white-space:pre-wrap;word-break:break-word;font-family:inherit;font-size:12px;line-height:1.65;max-height:200px;overflow:auto}
.gm-detail-files-head{margin:12px 0 4px;color:var(--dsw-alias-label-secondary);font-size:11px}
.gm-detail-empty{color:var(--dsw-alias-label-secondary);font-size:11px}
.gm-detail-files{margin:0;padding:0;list-style:none;max-height:240px;overflow:auto}
.gm-file{display:flex;align-items:baseline;gap:8px;padding:1px 0;font-size:11px}
.gm-file-status{flex:none;width:16px;text-align:center;font-weight:600}
.gm-file-A{color:var(--dsw-alias-state-success-primary)}
.gm-file-D{color:var(--dsw-alias-state-error-primary)}
.gm-file-M,.gm-file-R{color:var(--dsw-alias-state-warn-primary)}
.gm-file-path{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace)}
.gm-file-open{border:0;background:0 0;padding:0;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}
.gm-file-open:hover{color:var(--dsw-alias-brand-primary);text-decoration:underline}
.gm-file-num,.gm-file-del{flex:none;font-variant-numeric:tabular-nums;font-size:11px}
.gm-file-num{color:var(--dsw-alias-state-success-primary)}
.gm-file-del{color:var(--dsw-alias-state-error-primary)}
.gm-status{padding:28px 20px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.7}
.gm-status-error{color:var(--dsw-alias-state-error-primary)}
.gm-confirm{flex:none;display:flex;align-items:center;gap:10px;padding:8px 20px;border-bottom:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);font-size:12px}
.gm-confirm-text{flex:auto;min-width:0;color:var(--dsw-alias-label-secondary);line-height:1.5}
.gm-confirm-error{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent)}
.gm-confirm-error .gm-confirm-text{color:var(--dsw-alias-state-error-primary)}
.gm-retry{margin-left:10px;font:inherit;font-size:11px;padding:1px 8px;border-radius:3px;border:.5px solid var(--dsw-alias-border-l1);background:0 0;color:var(--dsw-alias-brand-primary);cursor:pointer}
.gm-retry:hover{border-color:var(--dsw-alias-brand-primary)}
.gm-load-more{display:flex;justify-content:center;padding:12px 20px 20px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.gm-load-more-btn{font:inherit;font-size:12px;padding:4px 16px;border-radius:4px;border:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-brand-primary);cursor:pointer}
.gm-load-more-btn:hover{border-color:var(--dsw-alias-brand-primary)}
.gm-load-more-btn:disabled{cursor:default;opacity:.6}
.gm-mode{flex:none;display:inline-flex;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);overflow:hidden;background:var(--dsw-alias-bg-layer-1)}
.gm-mode-btn{border:0;background:0 0;font:inherit;font-size:12px;color:var(--dsw-alias-label-secondary);padding:4px 11px;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;transition:background .12s ease,color .12s ease}
.gm-mode-btn+.gm-mode-btn{border-left:.5px solid var(--dsw-alias-border-l1)}
.gm-mode-btn:hover{color:var(--dsw-alias-label-primary)}
.gm-mode-btn[aria-selected=true]{background:color-mix(in srgb,var(--dsw-alias-label-primary) 15%,transparent);color:var(--dsw-alias-label-primary);font-weight:600}
.gm-mode-btn:focus-visible{outline:none;box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-mode-badge{font-size:10px;line-height:1.5;padding:0 5px;border-radius:3px;border:.5px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);color:var(--dsw-alias-brand-primary);font-variant-numeric:tabular-nums}
.gm-summary{gap:8px;flex-wrap:wrap}
.gm-summary-part+.gm-summary-part::before{content:'·';margin-right:8px;opacity:.45}
.gm-summary-link{border:0;background:0 0;padding:0;font:inherit;font-size:12px;cursor:pointer;color:var(--dsw-alias-state-warn-primary);text-decoration:underline;text-decoration-style:dashed;text-underline-offset:3px}
.gm-summary-link:hover{color:var(--dsw-alias-label-primary)}
.gm-summary-link:focus-visible{outline:none;border-radius:2px;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-skipped-detail{flex-basis:100%;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);padding:6px 10px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm,4px);background:var(--dsw-alias-bg-layer-1)}
.gm-grow{flex:auto;min-width:0}
.gm-changes{padding:4px 16px 24px}
.gm-wt-repo{margin:6px 0 2px;border:.5px solid var(--dsw-alias-border-l1);border-radius:6px;overflow:hidden;background:var(--dsw-alias-bg-base)}
.gm-wt-head{display:flex;align-items:center;gap:8px;padding:6px 12px;cursor:pointer;outline:none;user-select:none;background:var(--dsw-alias-bg-layer-1)}
.gm-wt-head:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-wt-repo-clean .gm-wt-head{background:var(--dsw-alias-bg-base);padding-top:7px;padding-bottom:7px}
.gm-wt-repo-clean .gm-wt-head:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-wt-head:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-wt-name{flex:none;max-width:240px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gm-wt-track{flex:none;display:inline-flex;gap:4px;font-size:10px;font-variant-numeric:tabular-nums}
.gm-wt-files{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.gm-wt-clean-tag{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);opacity:.78}
.gm-wt-sep{flex:none;color:var(--dsw-alias-border-l2);font-size:11px;user-select:none}
.gm-wt-group{border-top:.5px solid var(--dsw-alias-border-l1)}
.gm-wt-group-title{display:flex;align-items:center;gap:6px;padding:4px 12px 3px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.gm-wt-group-count{flex:none;font-size:10px;line-height:1.5;padding:0 5px;border-radius:3px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1);font-variant-numeric:tabular-nums}
.gm-wt-row{display:flex;align-items:baseline;gap:8px;padding:3px 12px 3px 24px;outline:none;cursor:pointer}
.gm-wt-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.16))}
.gm-wt-row:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.gm-wt-row-disabled{cursor:default;opacity:.55}
.gm-wt-row-disabled:hover{background:0 0}
.gm-wt-status{flex:none;width:16px;text-align:center;font-weight:600;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace)}
.gm-wt-status-A{color:var(--dsw-alias-state-success-primary)}
.gm-wt-status-D{color:var(--dsw-alias-state-error-primary)}
.gm-wt-status-M,.gm-wt-status-R,.gm-wt-status-U{color:var(--dsw-alias-state-warn-primary)}
.gm-wt-path{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:11px}
.gm-wt-dir{color:var(--dsw-alias-label-secondary);opacity:.85}
.gm-wt-file{color:inherit}
.gm-wt-counts{flex:none;margin-left:auto;padding-left:8px;display:inline-flex;gap:6px;font-variant-numeric:tabular-nums;font-size:11px}
.gm-wt-add{color:var(--dsw-alias-state-success-primary)}
.gm-wt-del{color:var(--dsw-alias-state-error-primary)}
.gm-wt-bin{color:var(--dsw-alias-label-secondary)}
.gm-wt-empty{padding:24px 20px;color:var(--dsw-alias-label-secondary)}
.gm-wt-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent)}
.gm-wt-error .gm-wt-head{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent)}
.gm-wt-error .gm-wt-name{color:var(--dsw-alias-state-error-primary)}
.gm-wt-error-msg{padding:4px 12px 6px;font-size:11px;color:var(--dsw-alias-state-error-primary);word-break:break-word}
.gm-wt-note{padding:4px 12px 6px;font-size:11px;color:var(--dsw-alias-state-warn-primary)}
.gm-wt-note-clean{padding:6px 12px 8px 28px;font-size:12px;color:var(--dsw-alias-label-secondary);border-top:.5px solid var(--dsw-alias-border-l1)}
.gm-summary-filtered{min-width:76px;text-align:right;white-space:nowrap;color:var(--dsw-alias-label-secondary)}
/* The Git log tab is a full-surface inspection view: while it is mounted the
   conversation composer is hidden so the timeline can use the whole height. The
   style tag lives inside this view, so it disappears when the user switches back
   to Chat or Trajectory. :has() keeps the rules scoped to the conversation that
   actually contains this view, so a second pane is never affected. */
[data-conversation-scroll]:has(.gm-root)>*:first-child,
[data-conversation-scroll]:has(.gm-root)>*:first-child>*:first-child{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
[data-conversation-scroll]:has(.gm-root) [data-composer-seat]{display:none!important}
@media (max-width:900px){.gm-author{display:none}}
@media (max-width:700px){.gm-branch{max-width:150px}.gm-refs{display:none}}
`

    /** 差异页签样式。 */
    const DIFF_STYLE = `
.gd-root{height:100%;min-height:0;display:flex;flex-direction:column;color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.5;box-sizing:border-box}
.gd-head{flex:none;display:flex;align-items:center;gap:8px;height:38px;padding:0 12px;border-bottom:.5px solid var(--dsw-alias-border-l3)}
.gd-name{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}
.gd-add{flex:none;color:var(--dsw-alias-file-diff-added-marker);font-variant-numeric:tabular-nums}
.gd-del{flex:none;color:var(--dsw-alias-file-diff-deleted-marker);font-variant-numeric:tabular-nums}
.gd-body{flex:auto;min-height:0;overflow:auto;font-family:var(--dsh-code-font-family,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:12px;line-height:22px;padding:8px 0 16px}
.gd-hunk{color:var(--dsw-alias-label-tertiary);padding:4px 12px;white-space:pre;overflow:hidden;text-overflow:ellipsis;margin-top:6px}
.gd-gap{padding:2px 12px;color:var(--dsw-alias-label-tertiary);font-size:11px;text-align:center}
.gd-row{display:flex;white-space:pre;min-height:22px}
.gd-num{flex:none;width:46px;text-align:right;padding-right:8px;color:var(--dsw-alias-label-tertiary);user-select:none}
.gd-sign{flex:none;width:14px;text-align:center;user-select:none}
.gd-text{flex:auto;min-width:0;padding-right:12px;white-space:pre-wrap;word-break:break-all}
.gd-context-row .gd-text{color:var(--dsw-alias-label-secondary)}
.gd-add-row{background:var(--dsw-alias-file-diff-added-bg);--gd-gutter:var(--dsw-alias-file-diff-added-gutter);--gd-marker:var(--dsw-alias-file-diff-added-marker)}
.gd-del-row{background:var(--dsw-alias-file-diff-deleted-bg);--gd-gutter:var(--dsw-alias-file-diff-deleted-gutter);--gd-marker:var(--dsw-alias-file-diff-deleted-marker)}
.gd-add-row .gd-num,.gd-del-row .gd-num{background:var(--gd-gutter);color:var(--gd-marker);box-shadow:inset 3px 0 0 var(--gd-marker)}
.gd-add-row .gd-sign,.gd-del-row .gd-sign{color:var(--gd-marker)}
.gd-status{padding:14px 12px;color:var(--dsw-alias-label-secondary);font-size:12px}
.gd-error{color:var(--dsw-alias-state-error-primary)}
.gd-scope{flex:none;font-size:10px;line-height:1.6;padding:0 6px;border-radius:3px;border:.5px solid var(--dsw-alias-border-l3);color:var(--dsw-alias-label-secondary);white-space:nowrap}
`


    /**
     * 渲染带占位符的文案。
     * @param {(key: string) => string} t 翻译函数。
     * @param {string} key 文案键。
     * @param {Record<string, string|number>} [values] 占位值。
     */
    function text(t, key, values) {
      let value = t(key)
      if (values === undefined) return value
      for (const name of Object.keys(values)) {
        value = value.split('{' + name + '}').join(String(values[name]))
      }
      return value
    }

    /** 折叠箭头图标。 */
    function CaretGlyph({ collapsed }) {
      return h(
        'svg',
        { viewBox: '0 0 12 12', width: 12, height: 12, className: 'gm-caret', 'aria-hidden': true },
        h('path', {
          d: collapsed ? 'M4.2 2.6 7.6 6l-3.4 3.4' : 'M2.6 4.2 6 7.6l3.4-3.4',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      )
    }

    /** 刷新图标。 */
    function RefreshGlyph() {
      return h(
        'svg',
        { viewBox: '0 0 16 16', width: 15, height: 15, 'aria-hidden': true, fill: 'none' },
        h('path', {
          d: 'M13 8a5 5 0 1 1-1.6-3.7M13 2.6V6h-3.4',
          stroke: 'currentColor',
          strokeWidth: 1.3,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      )
    }

    /** 工作区改动缓存：重挂载时先用旧数据渲染。 */
    const changesCache = new Map()
    /** 缓存条目上限。 */
    const CHANGES_CACHE_LIMIT = 4

    /** 写入有上限的缓存，超出时淘汰最旧的条目。 */
    function remember(cache, key, value, limit) {
      cache.delete(key)
      cache.set(key, value)
      while (cache.size > limit) {
        const oldest = cache.keys().next().value
        if (oldest === undefined) break
        cache.delete(oldest)
      }
    }

    /** 按仓库路径稳定分配配色。 */
    function paletteIndex(value) {
      let hash = 0
      for (let index = 0; index < value.length; index += 1) {
        hash = (hash * 31 + value.charCodeAt(index)) >>> 0
      }
      return hash % PALETTE.length
    }

    /** 差异页签参数持久化键。 */
    const TAB_PARAMS_KEY = 'dsh-git-diff:tab-params:v1'
    /** 最多记住多少个差异页签的定位参数。 */
    const TAB_PARAMS_LIMIT = 100
    /** 单个差异页签最多渲染的 diff 行数（服务端上限 5000，这里再兜一层）。 */
    const DIFF_RENDER_LIMIT = 3000

    /** 记住一个差异页签的定位参数，供同源页面重载后恢复。 */
    function rememberTabParams(contentId, params) {
      if (contentId === '' || typeof localStorage === 'undefined') return
      try {
        const raw = localStorage.getItem(TAB_PARAMS_KEY)
        const parsed = raw === null ? {} : JSON.parse(raw)
        const map = typeof parsed === 'object' && parsed !== null ? parsed : {}
        map[contentId] = params
        const keys = Object.keys(map)
        while (keys.length > TAB_PARAMS_LIMIT) {
          const oldest = keys.shift()
          if (oldest !== undefined) delete map[oldest]
        }
        localStorage.setItem(TAB_PARAMS_KEY, JSON.stringify(map))
      } catch {
        // 隐私模式或存储配额不足时放弃持久化。
      }
    }

    /** 读取一个差异页签记住的定位参数。 */
    function recallTabParams(contentId) {
      if (contentId === '' || typeof localStorage === 'undefined') return undefined
      try {
        const raw = localStorage.getItem(TAB_PARAMS_KEY)
        if (raw === null) return undefined
        const parsed = JSON.parse(raw)
        if (typeof parsed !== 'object' || parsed === null) return undefined
        const params = parsed[contentId]
        return typeof params === 'object' && params !== null ? params : undefined
      } catch {
        return undefined
      }
    }

    /** Empty navigation parameters are also used by the host on restoration. */
    function tabParams(tab) {
      const params = tab.navigation?.params
      if (params !== null && typeof params === 'object' && Object.keys(params).length > 0) return params
      const contentId = typeof tab.contentId === 'string' ? tab.contentId : ''
      return recallTabParams(contentId) ?? {}
    }

    /** 服务端错误码到文案键的映射。 */
    const ERROR_CODE_KEYS = {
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

    /** 把失败响应转换成可读文案：优先按服务端错误码本地化，否则回退到 HTTP 状态。 */
    async function failureMessage(response, t) {
      let code = ''
      try {
        const body = await response.clone().json()
        if (typeof body?.error === 'string') code = body.error
      } catch {
        // 非 JSON 响应按 HTTP 状态兜底。
      }
      const key = ERROR_CODE_KEYS[code]
      if (key !== undefined) return t(key)
      return text(t, 'error.http', { status: response.status })
    }

    /** 差异页签类型定义。 */
    function diffDefinition(t) {
      return {
        id: DIFF_ID,
        kind: DIFF_KIND,
        priority: 'builtin',
        multiple: true,
        title: () => t('diff.title'),
      }
    }

    /** 解析 hunk 头里的新旧起始行号与行数。 */
    function hunkInfo(header) {
      const match = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(header)
      if (match === null) return { oldLine: 1, oldCount: 0, newLine: 1, newCount: 0 }
      return {
        oldLine: Number(match[1]),
        oldCount: match[2] === undefined ? 1 : Number(match[2]),
        newLine: Number(match[3]),
        newCount: match[4] === undefined ? 1 : Number(match[4]),
      }
    }

    /** 构造工作区改动文件的差异页签组件。 */
    function createDiffView(t) {
      return function DiffView({ useTabInfo }) {
        const { tab } = useTabInfo()
        const contentId = typeof tab.contentId === 'string' ? tab.contentId : ''
        const params = tabParams(tab)
        const repo = typeof params.repo === 'string' ? params.repo : ''
        const file = typeof params.file === 'string' ? params.file : ''
        const scope = WORKTREE_SCOPES.includes(params.scope) ? params.scope : ''
        const [state, setState] = useState({ status: 'loading' })

        useEffect(() => {
          if (contentId === '' || repo === '' || scope === '' || file === '') return
          rememberTabParams(contentId, { repo, scope, file })
        }, [contentId, repo, file, scope])

        useEffect(() => {
          if (repo === '' || scope === '' || file === '') {
            setState({ status: 'error', message: t('diff.missingParams') })
            return undefined
          }
          const controller = new AbortController()
          setState({ status: 'loading' })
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
              setState({
                status: 'error',
                message: error instanceof Error ? error.message : String(error),
              })
            })
          return () => controller.abort()
        }, [repo, file, scope])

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

    /** 差异页签的标题：文件名。 */
    function DiffTitle({ useTabInfo }) {
      const { tab } = useTabInfo()
      const params = tabParams(tab)
      const file = typeof params.file === 'string' ? params.file : ''
      const name = file.split(/[/\\]/).pop() ?? ''
      return h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, name)
    }

    /** 视图顶部工具条：标题、过滤与刷新。 */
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

    /** 绘制工作区改动视图：按仓库分组列出改动文件，点文件在右侧栏查看差异。 */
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
      changeRepoFiles,
      onToggleChangeRepo,
      onToggleSkippedDetail,
      onOpenWorktreeDiff,
    }) {
      const renderChangeRow = (repo, scope, file) => {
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
                    files.map((file) => renderChangeRow(repo, scope, file)),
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

    /** 构造视图组件；t 以闭包传入。 */
    function createView(t, openWorktreeDiff, getWorkspaces) {
      /** 汇总一个仓库四类改动的文件数。 */
      const changeRepoFiles = (repo) => {
        const count = (list) => (Array.isArray(list) ? list.length : 0)
        return count(repo.conflicted) + count(repo.staged) + count(repo.unstaged) + count(repo.untracked)
      }
      /** 从 DSH 0.4.0 workspaces.environments 快照中查找指定环境的资源列表。 */
      const readEnvironmentResources = (environmentId) => {
        if (typeof environmentId !== 'string' || environmentId === '') return null
        const environments = getWorkspaces?.()?.environments
        if (typeof environments?.getSnapshot !== 'function') return null
        const list = environments.getSnapshot()
        if (!Array.isArray(list)) return null
        const match = list.find((item) => item?.environmentId === environmentId)
        return Array.isArray(match?.resources) ? match.resources : null
      }
      /** 把当前工作区的一个或多个根目录追加为 URL 查询参数。 */
      const appendRootParams = (params, roots) => {
        for (const root of roots) params.append('root', root)
        return params
      }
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
        const [envResources, setEnvResources] = useState(() => readEnvironmentResources(defaultEnvironmentId))

        useEffect(() => {
          const sync = () => {
            const next = readEnvironmentResources(defaultEnvironmentId)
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

        /** 打开工作区差异页签；失败时把原因显示在视图里而不是抛出。 */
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

        // 视图实例可能在会话工作目录切换时复用：取消旧请求并清空旧工作区状态。
        useEffect(() => {
          changesAbortRef.current?.abort()
          changesAbortRef.current = null
          setOpenDiffError(null)
          setRepoExpandOverrides({})
          setOnlyDirty(false)
          setSkippedExpanded(false)
          setChangesState({ status: 'idle', data: null, failure: null, key: '' })
        }, [workspaceKey])

        // 读取工作区改动：切换工作区或刷新时 abort 旧请求，并先用缓存渲染。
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

        /** 汇总改动文件数与增删行数，供摘要栏使用。 */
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

        /** 按仓库分组的改动：错误仓库最前，有改动的仓库置顶展开，无改动仓库默认折叠在后。 */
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
          changeRepoFiles,
          onToggleChangeRepo: toggleChangeRepo,
          onToggleSkippedDetail: toggleSkippedDetail,
          onOpenWorktreeDiff: openChangeDiffSafe,
        })
      }
    }

    /** Client 半：注册字典、差异页签与顶部 Conversation 视图。 */
    function apply(ctx) {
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

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight'],
      apply,
    }
  },
})
