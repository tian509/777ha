// 第 12 组 · 原版验收测试公共启动器
// 纪律：不改原版代码（server/ 与 src/ 与基线逐文件哈希一致），
// 测试只通过真实 HTTP 入口打原版服务；每个测试文件启动前重置种子库、起一个独立端口的原版进程。
import { spawn, spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PORT = Number(process.env.SJ_TEST_PORT || 3411)
export const BASE = `http://127.0.0.1:${PORT}`

let child = null

export async function startServer() {
  const reset = spawnSync(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', 'server/reset.js'],
    { cwd: ROOT, encoding: 'utf8' }
  )
  if (reset.status !== 0) {
    throw new Error(`重置种子库失败：${reset.stderr || reset.stdout}`)
  }
  child = spawn(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', 'server/index.js'],
    {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT), SJ_HOST: '127.0.0.1', SJ_OPEN: '0' },
      stdio: 'pipe',
    }
  )
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`${BASE}/api/meta`)
      if (r.ok) return
    } catch { /* 还没起来 */ }
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error('原版服务在 12 秒内没有就绪')
}

export function stopServer() {
  if (child) {
    child.kill()
    child = null
  }
}

/** 打真实 HTTP 入口；cookie 传整行 `sj_session=...` 即可带上登录态。 */
export function api(method, pathname, { body, cookie } = {}) {
  const headers = {}
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (cookie) headers.cookie = cookie
  return fetch(`${BASE}${pathname}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** 登录并返回可复用的 Cookie 头（原版用 httpOnly 的 sj_session）。 */
export async function login(account, password = '123456') {
  const res = await api('POST', '/api/auth/login', { body: { account, password } })
  if (res.status !== 200) throw new Error(`登录失败 ${account}: ${res.status}`)
  const raw = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie')]
  const line = raw.filter(Boolean).map((s) => s.split(';')[0]).join('; ')
  if (!line) throw new Error('登录响应没有下发 Cookie')
  return line
}
