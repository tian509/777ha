export async function api(path, { method = 'GET', body, signal } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    const networkError = new Error('网络连接不太稳定，请检查网络后重试')
    networkError.isNetworkError = true
    throw networkError
  }

  const text = await res.text()
  let data = null
  if (text) {
    try { data = JSON.parse(text) } catch { data = null }
  }
  if (!res.ok) {
    const error = new Error(data?.error || `请求失败（${res.status}）`)
    error.status = res.status
    error.code = data?.code
    throw error
  }
  return data
}

export function uploadImages(images) {
  return api('/uploads', { method: 'POST', body: { images } })
}
