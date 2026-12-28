import { ROUTE_DIFF, ROUTE_WORKTREE } from './constants.js'
import { handleDiff } from './diff.js'
import { runRequest } from './http.js'
import { handleWorktree } from './worktree.js'

export const inject = ['connection', 'workspaceRegistry']

/** Host entry: register read-only endpoints on the authenticated connection router. */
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
