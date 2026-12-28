import { MAX_CONCURRENT_REQUESTS, REQUEST_TIMEOUT_MS } from './constants.js'
import { supportsGit } from './git.js'
import { jsonResponse } from './response.js'

/** Active HTTP request counter for concurrency limiting. */
const inFlight = { count: 0 }

/** Wrap a read-only HTTP route with concurrency limits, Git version check, timeout, and error handling. */
export async function runRequest(request, ctx, handler) {
  if (inFlight.count >= MAX_CONCURRENT_REQUESTS) return jsonResponse(429, { error: 'busy' })
  inFlight.count += 1
  const control = new AbortController()
  const abort = () => control.abort()
  request.signal.addEventListener('abort', abort, { once: true })
  if (request.signal.aborted) abort()
  const deadline = setTimeout(abort, REQUEST_TIMEOUT_MS)
  try {
    control.signal.throwIfAborted()
    if (!(await supportsGit())) return jsonResponse(503, { error: 'unsupported-git-version' })
    const response = await handler(new Request(request, { signal: control.signal }), ctx)
    control.signal.throwIfAborted()
    return response
  } catch {
    if (control.signal.aborted) return jsonResponse(408, { error: 'request-cancelled' })
    return jsonResponse(500, { error: 'request-failed' })
  } finally {
    clearTimeout(deadline)
    request.signal.removeEventListener('abort', abort)
    inFlight.count -= 1
  }
}
