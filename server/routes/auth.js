import { Router } from 'express'
import { get, run, nowIso } from '../db.js'
import { hashPassword, verifyPassword, newSessionToken } from '../security.js'
import { ApiError, publicUser, getUserSummary, requireAuth } from '../helpers.js'

const router = Router()
const COOKIE_NAME = 'sj_session'
const SESSION_MS = 30 * 24 * 3600 * 1000
const AVATAR_COLORS = ['#1F4638', '#C25A38', '#3E5C76', '#9B4D6B', '#B8753E', '#5B6E4F', '#8A5A2B', '#4C6B7A']

function validateAccount(account) {
  const value = String(account || '').trim()
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
  const isPhone = /^1[3-9]\d{9}$/.test(value)
  if (!isEmail && !isPhone) throw new ApiError(400, '请输入正确的邮箱或 11 位手机号')
  return value.toLowerCase()
}

function issueSession(res, userId) {
  run('DELETE FROM sessions WHERE expires_at <= ?', [nowIso()])
  const { token, tokenHash } = newSessionToken()
  const now = new Date()
  const expires = new Date(now.getTime() + SESSION_MS)
  run('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?,?,?,?)', [
    tokenHash, userId, expires.toISOString(), now.toISOString(),
  ])
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MS,
  })
}

function authPayload(userRow) {
  return {
    user: publicUser(userRow, { includeAccount: true }),
    summary: getUserSummary(userRow.id),
  }
}

router.post('/auth/register', (req, res) => {
  const account = validateAccount(req.body?.account)
  const nickname = String(req.body?.nickname || '').trim()
  const password = String(req.body?.password || '')
  const role = ['buyer', 'seller', 'both'].includes(req.body?.role) ? req.body.role : 'buyer'

  if (nickname.length < 2 || nickname.length > 20) throw new ApiError(400, '昵称长度需要在 2–20 个字符之间')
  if (password.length < 6 || password.length > 32) throw new ApiError(400, '密码长度需要在 6–32 位之间')

  const exists = get('SELECT id FROM users WHERE account = ? COLLATE NOCASE', [account])
  if (exists) throw new ApiError(409, '这个账号已经注册过了，直接登录吧')

  const now = nowIso()
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]
  const canSell = role === 'buyer' ? 0 : 1
  const result = run(
    `INSERT INTO users (account, password_hash, nickname, role, can_sell, avatar_color, city, bio, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [account, hashPassword(password), nickname, role, canSell, color, '', '', now, now]
  )
  const user = get('SELECT * FROM users WHERE id = ?', [Number(result.lastInsertRowid)])
  issueSession(res, user.id)
  res.status(201).json(authPayload(user))
})

router.post('/auth/login', (req, res) => {
  const account = String(req.body?.account || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  if (!account || !password) throw new ApiError(400, '请输入账号和密码')
  const user = get('SELECT * FROM users WHERE account = ? COLLATE NOCASE', [account])
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new ApiError(401, '账号或密码不正确')
  }
  issueSession(res, user.id)
  res.json(authPayload(user))
})

router.post('/auth/logout', (req, res) => {
  if (req.sessionTokenHash) run('DELETE FROM sessions WHERE token_hash = ?', [req.sessionTokenHash])
  res.clearCookie(COOKIE_NAME, { path: '/' })
  res.json({ ok: true })
})

router.get('/auth/me', (req, res) => {
  if (!req.user) return res.json({ user: null, summary: null })
  res.json(authPayload(req.user))
})

router.patch('/me', requireAuth, (req, res) => {
  const current = get('SELECT * FROM users WHERE id = ?', [req.user.id])
  const body = req.body || {}
  const nickname = body.nickname === undefined ? current.nickname : String(body.nickname).trim()
  const bio = body.bio === undefined ? current.bio : String(body.bio).trim()
  const city = body.city === undefined ? current.city : String(body.city).trim()
  const avatarColor = body.avatarColor === undefined ? current.avatar_color : String(body.avatarColor)

  if (nickname.length < 2 || nickname.length > 20) throw new ApiError(400, '昵称长度需要在 2–20 个字符之间')
  if (bio.length > 200) throw new ApiError(400, '个人简介不能超过 200 字')
  if (city.length > 20) throw new ApiError(400, '城市名称不能超过 20 个字')
  if (!/^#[0-9A-Fa-f]{6}$/.test(avatarColor)) throw new ApiError(400, '头像颜色不合法')

  run(
    'UPDATE users SET nickname = ?, bio = ?, city = ?, avatar_color = ?, updated_at = ? WHERE id = ?',
    [nickname, bio, city, avatarColor, nowIso(), current.id]
  )
  const user = get('SELECT * FROM users WHERE id = ?', [current.id])
  res.json({ user: publicUser(user, { includeAccount: true }) })
})

router.post('/me/password', requireAuth, (req, res) => {
  const oldPassword = String(req.body?.oldPassword || '')
  const newPassword = String(req.body?.newPassword || '')
  const current = get('SELECT * FROM users WHERE id = ?', [req.user.id])
  if (!verifyPassword(oldPassword, current.password_hash)) throw new ApiError(400, '当前密码不正确')
  if (newPassword.length < 6 || newPassword.length > 32) throw new ApiError(400, '新密码长度需要在 6–32 位之间')
  if (newPassword === oldPassword) throw new ApiError(400, '新密码不能与当前密码相同')
  run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [hashPassword(newPassword), nowIso(), current.id])
  if (req.sessionTokenHash) {
    run('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?', [current.id, req.sessionTokenHash])
  }
  res.json({ ok: true })
})

router.post('/me/seller', requireAuth, (req, res) => {
  const current = get('SELECT * FROM users WHERE id = ?', [req.user.id])
  if (!current.can_sell) {
    const nextRole = current.role === 'buyer' ? 'both' : current.role
    run('UPDATE users SET can_sell = 1, role = ?, updated_at = ? WHERE id = ?', [nextRole, nowIso(), current.id])
  }
  const user = get('SELECT * FROM users WHERE id = ?', [current.id])
  res.json({ user: publicUser(user, { includeAccount: true }), summary: getUserSummary(user.id) })
})

router.get('/me/summary', requireAuth, (req, res) => {
  res.json({ summary: getUserSummary(req.user.id) })
})

export default router
