import crypto from 'node:crypto'

// scrypt 密码哈希：格式 salt:hash（十六进制）
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password, stored) {
  try {
    const [salt, hash] = String(stored || '').split(':')
    if (!salt || !hash) return false
    const candidate = crypto.scryptSync(String(password), salt, 64)
    const expected = Buffer.from(hash, 'hex')
    if (candidate.length !== expected.length) return false
    return crypto.timingSafeEqual(candidate, expected)
  } catch {
    return false
  }
}

export function newSessionToken() {
  const token = crypto.randomBytes(32).toString('hex')
  return { token, tokenHash: hashToken(token) }
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex')
}

export function randomId(bytes = 12) {
  return crypto.randomBytes(bytes).toString('hex')
}
