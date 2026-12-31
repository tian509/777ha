import { Router } from 'express'
import { all, get, run, nowIso } from '../db.js'
import { ApiError, getUserSummary, parsePositiveId, requireAuth } from '../helpers.js'
import { ensureConversation } from '../chat-service.js'

const router = Router()

function getParticipantConversation(id, userId) {
  const conv = get('SELECT * FROM conversations WHERE id = ?', [id])
  if (!conv) throw new ApiError(404, '会话不存在')
  if (conv.buyer_id !== userId && conv.seller_id !== userId) throw new ApiError(403, '无权访问这个会话')
  return conv
}

function miniBook(bookId) {
  const b = get('SELECT id, seller_id, title, author, cover_image, price, original_price, condition, status, stock, shipping_fee FROM books WHERE id = ?', [bookId])
  if (!b) return null
  return {
    id: b.id, sellerId: b.seller_id, title: b.title, author: b.author, coverImage: b.cover_image,
    price: b.price, originalPrice: b.original_price, condition: b.condition, status: b.status,
    stock: b.stock, shippingFee: b.shipping_fee,
  }
}

function miniUser(userId) {
  const u = get('SELECT id, nickname, avatar_color, city, bio, can_sell FROM users WHERE id = ?', [userId])
  if (!u) return null
  return { id: u.id, nickname: u.nickname, avatarColor: u.avatar_color, city: u.city, bio: u.bio, canSell: Boolean(u.can_sell) }
}

router.get('/conversations', requireAuth, (req, res) => {
  const uid = req.user.id
  const rows = all(
    'SELECT * FROM conversations WHERE buyer_id = ? OR seller_id = ? ORDER BY updated_at DESC, id DESC',
    [uid, uid]
  )
  const items = rows.map((c) => {
    const book = miniBook(c.book_id)
    const otherId = c.buyer_id === uid ? c.seller_id : c.buyer_id
    const other = miniUser(otherId)
    const last = get('SELECT * FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 1', [c.id])
    const unread = get(
      "SELECT COUNT(*) AS c FROM messages WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL AND type = 'text'",
      [c.id, uid]
    ).c
    return {
      id: c.id,
      book,
      other,
      lastMessage: last ? {
        id: last.id, type: last.type, content: last.content, senderId: last.sender_id,
        createdAt: last.created_at, isMine: last.sender_id === uid,
      } : null,
      unreadCount: unread,
      updatedAt: c.updated_at,
      iAmBuyer: c.buyer_id === uid,
      canBuy: c.buyer_id === uid && book && book.status === 'on_sale' && book.stock > 0,
    }
  })
  res.json({ items })
})

router.post('/conversations', requireAuth, (req, res) => {
  const uid = req.user.id
  const bookId = parsePositiveId(req.body?.bookId, '图书编号')
  const book = get('SELECT * FROM books WHERE id = ?', [bookId])
  if (!book) throw new ApiError(404, '这本书不存在，无法发起咨询')

  let buyerId
  const sellerId = book.seller_id
  if (sellerId === uid) {
    // 卖家主动联系买家（通常来自订单详情）
    buyerId = parsePositiveId(req.body?.buyerId, '买家编号')
    if (buyerId === uid) throw new ApiError(400, '不能和自己发起会话')
    if (!get('SELECT id FROM users WHERE id = ?', [buyerId])) throw new ApiError(404, '买家不存在')
  } else {
    buyerId = uid
  }
  const convId = ensureConversation(bookId, buyerId, sellerId, nowIso())
  res.status(201).json({ id: convId, conversationId: convId })
})

router.get('/conversations/:id/messages', requireAuth, (req, res) => {
  const uid = req.user.id
  const convId = parsePositiveId(req.params.id, '会话编号')
  const conv = getParticipantConversation(convId, uid)
  const after = Math.max(0, Number.parseInt(req.query.after, 10) || 0)
  const rows = all(
    `SELECT m.*, u.nickname, u.avatar_color FROM messages m LEFT JOIN users u ON u.id = m.sender_id
     WHERE m.conversation_id = ? AND m.id > ? ORDER BY m.id ASC LIMIT 300`,
    [convId, after]
  )
  const book = miniBook(conv.book_id)
  const messages = rows.map((m) => ({
    id: m.id, type: m.type, content: m.content, createdAt: m.created_at, readAt: m.read_at,
    senderId: m.sender_id, isMine: m.sender_id === uid,
    sender: m.sender_id ? { id: m.sender_id, nickname: m.nickname, avatarColor: m.avatar_color } : null,
  }))
  res.json({
    conversation: {
      id: conv.id, book, buyer: miniUser(conv.buyer_id), seller: miniUser(conv.seller_id),
      iAmBuyer: conv.buyer_id === uid,
      canBuy: conv.buyer_id === uid && book && book.status === 'on_sale' && book.stock > 0,
      createdAt: conv.created_at, updatedAt: conv.updated_at,
    },
    messages,
  })
})

router.post('/conversations/:id/messages', requireAuth, (req, res) => {
  const uid = req.user.id
  const convId = parsePositiveId(req.params.id, '会话编号')
  getParticipantConversation(convId, uid)
  const content = String(req.body?.content || '').trim()
  if (!content) throw new ApiError(400, '消息内容不能为空')
  if (content.length > 500) throw new ApiError(400, '消息内容不能超过 500 字')
  const now = nowIso()
  const result = run(
    "INSERT INTO messages (conversation_id, sender_id, type, content, created_at) VALUES (?,?, 'text', ?, ?)",
    [convId, uid, content, now]
  )
  run('UPDATE conversations SET updated_at = ? WHERE id = ?', [now, convId])
  const msgId = Number(result.lastInsertRowid)
  res.status(201).json({
    message: {
      id: msgId, type: 'text', content, createdAt: now, readAt: null, senderId: uid, isMine: true,
      sender: { id: uid, nickname: req.user.nickname, avatarColor: req.user.avatar_color },
    },
  })
})

router.post('/conversations/:id/read', requireAuth, (req, res) => {
  const uid = req.user.id
  const convId = parsePositiveId(req.params.id, '会话编号')
  getParticipantConversation(convId, uid)
  run(
    "UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL AND type = 'text'",
    [nowIso(), convId, uid]
  )
  res.json({ ok: true, summary: getUserSummary(uid) })
})

export default router
