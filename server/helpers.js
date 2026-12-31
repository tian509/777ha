import { get, all } from './db.js'
import { hashToken } from './security.js'

export class ApiError extends Error {
  constructor(status, message, code = 'error') {
    super(message)
    this.status = status
    this.code = code
  }
}

export const CONDITIONS = ['全新', '九成新', '八成新', '七成新', '六成新']
export const PAYMENT_METHODS = ['wechat', 'alipay', 'bank']
export const ORDER_STATUSES = ['pending_payment', 'pending_shipment', 'shipped', 'completed', 'cancelled', 'refunded']

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

export function parsePositiveId(value, label = '编号') {
  const n = Number(value)
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(400, `${label}不合法`)
  return n
}

export function parseCookies(req) {
  const header = req.headers.cookie || ''
  const out = {}
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    const val = part.slice(idx + 1).trim()
    if (key) out[key] = decodeURIComponent(val)
  }
  return out
}

export function publicUser(row, { includeAccount = false } = {}) {
  if (!row) return null
  const user = {
    id: row.id,
    nickname: row.nickname,
    role: row.role,
    canSell: Boolean(row.can_sell),
    avatarColor: row.avatar_color,
    city: row.city || '',
    bio: row.bio || '',
    createdAt: row.created_at,
  }
  if (includeAccount) user.account = row.account
  return user
}

export function attachUser(req, _res, next) {
  const cookies = parseCookies(req)
  const token = cookies.sj_session
  req.user = null
  req.sessionTokenHash = null
  if (token) {
    const tokenHash = hashToken(token)
    const row = get(
      `SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
      [tokenHash]
    )
    if (row && row.expires_at > new Date().toISOString()) {
      req.user = row
      req.sessionTokenHash = tokenHash
    }
  }
  next()
}

export function requireAuth(req, _res, next) {
  if (!req.user) throw new ApiError(401, '请先登录后再继续', 'unauthorized')
  next()
}

export function requireSeller(req, _res, next) {
  if (!req.user) throw new ApiError(401, '请先登录后再继续', 'unauthorized')
  if (!req.user.can_sell) throw new ApiError(403, '开通卖家身份后才能发布图书', 'not_seller')
  next()
}

export function isSeller(user) {
  return Boolean(user && user.can_sell)
}

export function sellerRating(sellerId) {
  const row = get(
    'SELECT COUNT(*) AS count, COALESCE(AVG(rating), 0) AS avg FROM reviews WHERE seller_id = ?',
    [sellerId]
  )
  return {
    rating: row.count ? Math.round(row.avg * 10) / 10 : 0,
    reviewCount: row.count || 0,
  }
}

export function getUserSummary(userId) {
  if (!userId) return null
  const unread = get(
    `SELECT COUNT(*) AS c FROM messages m JOIN conversations c ON c.id = m.conversation_id
     WHERE m.type = 'text' AND m.read_at IS NULL AND m.sender_id != ?
       AND (c.buyer_id = ? OR c.seller_id = ?)`,
    [userId, userId, userId]
  )
  const cart = get('SELECT COALESCE(SUM(quantity), 0) AS c FROM cart_items WHERE user_id = ?', [userId])
  const fav = get('SELECT COUNT(*) AS c FROM favorites WHERE user_id = ?', [userId])
  const buyerPending = get(
    "SELECT COUNT(*) AS c FROM orders WHERE buyer_id = ? AND status IN ('pending_payment','pending_shipment','shipped')",
    [userId]
  )
  const sellerPending = get(
    "SELECT COUNT(*) AS c FROM orders WHERE seller_id = ? AND status = 'pending_shipment'",
    [userId]
  )
  const afterSales = get(
    "SELECT COUNT(*) AS c FROM after_sales WHERE seller_id = ? AND status = 'pending'",
    [userId]
  )
  return {
    unreadMessages: unread.c || 0,
    cartCount: cart.c || 0,
    favoriteCount: fav.c || 0,
    buyerPendingCount: buyerPending.c || 0,
    sellerPendingCount: sellerPending.c || 0,
    pendingAfterSales: afterSales.c || 0,
  }
}

// 统一的书籍查询字段（含分类、卖家与评价统计）
export const BOOK_SELECT = `
  SELECT b.*, c.name AS category_name, c.slug AS category_slug, c.tone AS category_tone,
    u.nickname AS seller_nickname, u.avatar_color AS seller_avatar_color, u.city AS seller_city,
    u.bio AS seller_bio, u.can_sell AS seller_can_sell,
    (SELECT COUNT(*) FROM reviews r WHERE r.seller_id = b.seller_id) AS seller_review_count,
    (SELECT COALESCE(AVG(r.rating), 0) FROM reviews r WHERE r.seller_id = b.seller_id) AS seller_rating,
    (SELECT COUNT(*) FROM favorites f WHERE f.book_id = b.id) AS favorite_count,
    (SELECT COUNT(*) FROM orders o WHERE o.seller_id = b.seller_id AND o.status = 'completed') AS seller_completed_count
  FROM books b
  JOIN categories c ON c.id = b.category_id
  JOIN users u ON u.id = b.seller_id
`

export function formatBook(row, { faved = false } = {}) {
  if (!row) return null
  let images = []
  try {
    const parsed = JSON.parse(row.images || '[]')
    if (Array.isArray(parsed) && parsed.length) images = parsed
  } catch { /* ignore */ }
  if (!images.length && row.cover_image) images = [row.cover_image]
  const reviewCount = row.seller_review_count || 0
  return {
    id: row.id,
    sellerId: row.seller_id,
    title: row.title,
    author: row.author,
    publisher: row.publisher || '',
    publishYear: row.publish_year || null,
    category: { id: row.category_id, name: row.category_name, slug: row.category_slug, tone: row.category_tone },
    condition: row.condition,
    conditionNote: row.condition_note || '',
    description: row.description || '',
    originalPrice: row.original_price,
    price: row.price,
    stock: row.stock,
    shippingFee: row.shipping_fee,
    coverImage: row.cover_image,
    images,
    coverTheme: row.cover_theme,
    coverStyle: row.cover_style,
    city: row.city || '',
    status: row.status,
    featured: Boolean(row.featured),
    viewCount: row.view_count,
    favoriteCount: row.favorite_count || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    favorited: Boolean(faved),
    seller: {
      id: row.seller_id,
      nickname: row.seller_nickname,
      avatarColor: row.seller_avatar_color,
      city: row.seller_city || '',
      bio: row.seller_bio || '',
      rating: reviewCount ? Math.round(row.seller_rating * 10) / 10 : 0,
      reviewCount,
      completedCount: row.seller_completed_count || 0,
      canSell: Boolean(row.seller_can_sell),
    },
  }
}

export function getBookRow(id) {
  return get(`${BOOK_SELECT} WHERE b.id = ?`, [id])
}

export function isFavorited(userId, bookId) {
  if (!userId) return false
  return Boolean(get('SELECT 1 AS x FROM favorites WHERE user_id = ? AND book_id = ?', [userId, bookId]))
}

export function getOrderItems(orderIds) {
  if (!orderIds.length) return new Map()
  const placeholders = orderIds.map(() => '?').join(',')
  const rows = all(
    `SELECT oi.*, b.status AS book_status, b.stock AS book_stock
     FROM order_items oi LEFT JOIN books b ON b.id = oi.book_id
     WHERE oi.order_id IN (${placeholders}) ORDER BY oi.id ASC`,
    orderIds
  )
  const map = new Map()
  for (const r of rows) {
    const mapped = {
      id: r.id,
      bookId: r.book_id,
      title: r.title,
      author: r.author,
      coverImage: r.cover_image,
      condition: r.condition,
      price: r.price,
      quantity: r.quantity,
      shippingFee: r.shipping_fee,
      bookStatus: r.book_status || 'on_sale',
    }
    if (!map.has(r.order_id)) map.set(r.order_id, [])
    map.get(r.order_id).push(mapped)
  }
  return map
}

export function parseJsonArray(value, fallback = []) {
  try {
    const parsed = JSON.parse(value || 'null')
    return Array.isArray(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}
