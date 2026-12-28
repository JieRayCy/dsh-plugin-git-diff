import { ROUTE_DIFF, ROUTE_WORKTREE } from './constants.js'
import { handleDiff } from './diff.js'
import { runRequest } from './http.js'
import { handleWorktree } from './worktree.js'

export const inject = ['connection', 'workspaceRegistry']

/** Host 半：在 Connection 的 authenticated exact route registry 上注册只读接口。 */
export function apply(ctx) {
  ctx.effect(
    () =>
      ctx.connection.fetch.register({
        path: ROUTE_WORKTREE,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: (request) => runRequest(request, ctx, handleWorktree),
      }),
    'git-diff: worktree route',
  )
  ctx.effect(
    () =>
      ctx.connection.fetch.register({
        path: ROUTE_DIFF,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: (request) => runRequest(request, ctx, handleDiff),
      }),
    'git-diff: file diff route',
  )
}
