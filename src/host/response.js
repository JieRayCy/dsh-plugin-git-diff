/** 构造 JSON 响应。 */
export function jsonResponse(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/** 把 git 只读失败归类成统一 HTTP 错误响应。 */
export function readFailure(result, fallback) {
  const error = result.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
    ? 'resource-limit'
    : /unable to read|missing|could not fetch|not allowed|bad (?:object|tree object)/i.test(result.message)
      ? 'offline-object-missing'
      : fallback
  return jsonResponse(error === 'resource-limit' ? 413 : 404, { error, message: result.message.slice(0, 300) })
}
