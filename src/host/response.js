/** Build a non-cacheable JSON response. */
export function jsonResponse(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/** Map a read-only git failure into a standardized HTTP error response. */
export function readFailure(result, fallback) {
  const error = result.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
    ? 'resource-limit'
    : /unable to read|missing|could not fetch|not allowed|bad (?:object|tree object)/i.test(result.message)
      ? 'offline-object-missing'
      : fallback
  return jsonResponse(error === 'resource-limit' ? 413 : 404, { error, message: result.message.slice(0, 300) })
}
