/**
 * Nginx returns an HTML 413 when a file exceeds client_max_body_size,
 * before Laravel can send a JSON validation error.
 */
export function uploadErrorMessage (error: unknown, fallback: string) {
  const err = error as {
    status?: number
    statusCode?: number
    message?: string
    data?: string | { message?: string; errors?: Record<string, string[]> }
  }
  const status = err?.statusCode || err?.status
  const data = err?.data
  const body = typeof data === 'string' ? data : ''
  const tooLarge = status === 413
    || /Request Entity Too Large/i.test(body)
    || /Request Entity Too Large/i.test(err?.message || '')

  if (tooLarge) {
    return 'This file is too large for the server to accept. Save a smaller PDF or photo and try again.'
  }

  if (data && typeof data === 'object') {
    const first = data.errors ? Object.values(data.errors)[0]?.[0] : null
    return first || data.message || fallback
  }

  return fallback
}
