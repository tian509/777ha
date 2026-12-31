import { get, run, nowIso } from './db.js'

export function ensureConversation(bookId, buyerId, sellerId, ts = nowIso()) {
  const existing = get(
    'SELECT id FROM conversations WHERE book_id = ? AND buyer_id = ? AND seller_id = ?',
    [bookId, buyerId, sellerId]
  )
  if (existing) {
    run(
      'UPDATE conversations SET updated_at = CASE WHEN updated_at < ? THEN ? ELSE updated_at END WHERE id = ?',
      [ts, ts, existing.id]
    )
    return existing.id
  }
  const result = run(
    'INSERT INTO conversations (book_id, buyer_id, seller_id, created_at, updated_at) VALUES (?,?,?,?,?)',
    [bookId, buyerId, sellerId, ts, ts]
  )
  return Number(result.lastInsertRowid)
}

export function addSystemMessage(bookId, buyerId, sellerId, content, ts = nowIso()) {
  const convId = ensureConversation(bookId, buyerId, sellerId, ts)
  run(
    "INSERT INTO messages (conversation_id, sender_id, type, content, created_at, read_at) VALUES (?, NULL, 'system', ?, ?, ?)",
    [convId, content, ts, ts]
  )
  run(
    'UPDATE conversations SET updated_at = CASE WHEN updated_at < ? THEN ? ELSE updated_at END WHERE id = ?',
    [ts, ts, convId]
  )
  return convId
}
