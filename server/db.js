import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { hashPassword } from './security.js'
import { buildCoverUrl } from './covers.js'
import {
  seedUsers, seedCategories, seedBooks, seedOrders, seedBuyerOrders,
  seedAddresses, seedFavorites, seedCart, seedThreads,
} from './seed-data.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const ROOT_DIR = path.resolve(__dirname, '..')
export const DATA_DIR = path.join(ROOT_DIR, 'data')
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads')
export const DB_PATH = path.join(DATA_DIR, 'shijuan.db')

fs.mkdirSync(UPLOAD_DIR, { recursive: true })

const db = new DatabaseSync(DB_PATH)
db.exec('PRAGMA foreign_keys = ON;')
db.exec('PRAGMA journal_mode = WAL;')

export function all(sql, params = []) {
  return db.prepare(sql).all(...params)
}
export function get(sql, params = []) {
  return db.prepare(sql).get(...params)
}
export function run(sql, params = []) {
  return db.prepare(sql).run(...params)
}
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    try { db.exec('ROLLBACK') } catch { /* ignore */ }
    throw err
  }
}

export function nowIso() {
  return new Date().toISOString()
}
export function hoursAgoIso(hours) {
  return new Date(Date.now() - Number(hours) * 3600 * 1000).toISOString()
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  nickname TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer','seller','both')),
  can_sell INTEGER NOT NULL DEFAULT 0,
  avatar_color TEXT NOT NULL DEFAULT '#2F5D50',
  city TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  tagline TEXT NOT NULL DEFAULT '',
  tone TEXT NOT NULL DEFAULT '#1F4638',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  publisher TEXT NOT NULL DEFAULT '',
  publish_year INTEGER,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  condition TEXT NOT NULL CHECK (condition IN ('全新','九成新','八成新','七成新','六成新')),
  condition_note TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  original_price REAL,
  price REAL NOT NULL,
  stock INTEGER NOT NULL DEFAULT 1,
  shipping_fee REAL NOT NULL DEFAULT 0,
  cover_image TEXT NOT NULL,
  images TEXT NOT NULL DEFAULT '[]',
  cover_theme TEXT NOT NULL DEFAULT 'forest',
  cover_style TEXT NOT NULL DEFAULT 'frame',
  city TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'on_sale' CHECK (status IN ('on_sale','sold','off_shelf')),
  featured INTEGER NOT NULL DEFAULT 0,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_books_status ON books(status, created_at);
CREATE INDEX IF NOT EXISTS idx_books_seller ON books(seller_id);
CREATE INDEX IF NOT EXISTS idx_books_category ON books(category_id);

CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  region TEXT NOT NULL,
  detail TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL REFERENCES books(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  seller_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (book_id, buyer_id, seller_id)
);
CREATE INDEX IF NOT EXISTS idx_conversations_buyer ON conversations(buyer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_seller ON conversations(seller_id);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id INTEGER REFERENCES users(id),
  type TEXT NOT NULL DEFAULT 'text' CHECK (type IN ('text','system')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, id);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT NOT NULL UNIQUE,
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  seller_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('pending_payment','pending_shipment','shipped','completed','cancelled','refunded')),
  goods_amount REAL NOT NULL,
  shipping_fee REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL,
  receiver_name TEXT NOT NULL,
  receiver_phone TEXT NOT NULL,
  receiver_region TEXT NOT NULL,
  receiver_detail TEXT NOT NULL,
  buyer_note TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT 'wechat',
  tracking_company TEXT NOT NULL DEFAULT '',
  tracking_no TEXT NOT NULL DEFAULT '',
  cancel_reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  paid_at TEXT,
  shipped_at TEXT,
  completed_at TEXT,
  cancelled_at TEXT,
  refunded_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_id, created_at);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id),
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  cover_image TEXT NOT NULL,
  condition TEXT NOT NULL,
  price REAL NOT NULL,
  quantity INTEGER NOT NULL,
  shipping_fee REAL NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  seller_id INTEGER NOT NULL REFERENCES users(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  content TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_book ON reviews(book_id);
CREATE INDEX IF NOT EXISTS idx_reviews_seller ON reviews(seller_id);

CREATE TABLE IF NOT EXISTS after_sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  seller_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('refund','return_refund')),
  reason TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reply TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_after_sales_order ON after_sales(order_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_seller ON after_sales(seller_id);
`

db.exec(SCHEMA)

function seed() {
  const existing = get('SELECT COUNT(*) AS c FROM users')
  if (existing && existing.c > 0) return

  db.exec('BEGIN IMMEDIATE')
  try {
    const userIds = new Map()
    const baseTime = hoursAgoIso(24 * 60)
    for (const u of seedUsers) {
      const r = run(
        `INSERT INTO users (account, password_hash, nickname, role, can_sell, avatar_color, city, bio, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [u.account, hashPassword(u.password), u.nickname, u.role, u.canSell, u.avatarColor, u.city, u.bio, baseTime, baseTime]
      )
      userIds.set(u.account, Number(r.lastInsertRowid))
    }

    const categoryIds = new Map()
    for (const c of seedCategories) {
      const r = run(
        'INSERT INTO categories (name, slug, tagline, tone, sort_order) VALUES (?,?,?,?,?)',
        [c.name, c.slug, c.tagline, c.tone, c.sortOrder]
      )
      categoryIds.set(c.slug, Number(r.lastInsertRowid))
    }

    const bookByTitle = new Map()
    for (const b of seedBooks) {
      const coverUrl = buildCoverUrl({ title: b.title, author: b.author, theme: b.theme, style: b.style, publisher: b.publisher })
      const createdAt = hoursAgoIso(b.hoursAgo)
      const r = run(
        `INSERT INTO books (seller_id, title, author, publisher, publish_year, category_id, condition, condition_note,
          description, original_price, price, stock, shipping_fee, cover_image, images, cover_theme, cover_style,
          city, status, featured, view_count, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          userIds.get(b.seller), b.title, b.author, b.publisher, b.publishYear, categoryIds.get(b.category),
          b.condition, b.conditionNote, b.description, b.originalPrice, b.price, b.stock, b.shippingFee,
          coverUrl, JSON.stringify([coverUrl]), b.theme, b.style, b.city, 'on_sale', b.featured, b.views,
          createdAt, createdAt,
        ]
      )
      bookByTitle.set(b.title, {
        id: Number(r.lastInsertRowid),
        seller_id: userIds.get(b.seller),
        title: b.title,
        author: b.author,
        cover_image: coverUrl,
        condition: b.condition,
        price: b.price,
        shipping_fee: b.shippingFee,
      })
    }

    function makeOrderNo(createdAt) {
      const d = new Date(createdAt)
      const pad = (n) => String(n).padStart(2, '0')
      const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}`
      const rand = String(Math.floor(Math.random() * 9000) + 1000)
      return `SJ${stamp}${rand}`
    }

    function insertOrderRecord({
      buyerAccount, book, status, createdAt, paidAt, shippedAt, completedAt, cancelledAt,
      address, note = '', paymentMethod = 'wechat', trackingCompany = '', trackingNo = '',
    }) {
      const buyerId = userIds.get(buyerAccount)
      const orderNo = makeOrderNo(createdAt)
      const r = run(
        `INSERT INTO orders (order_no, buyer_id, seller_id, status, goods_amount, shipping_fee, total_amount,
          receiver_name, receiver_phone, receiver_region, receiver_detail, buyer_note, payment_method,
          tracking_company, tracking_no, created_at, paid_at, shipped_at, completed_at, cancelled_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          orderNo, buyerId, book.seller_id, status, book.price, book.shipping_fee, book.price + book.shipping_fee,
          address.name, address.phone, address.region, address.detail, note, paymentMethod,
          trackingCompany, trackingNo, createdAt, paidAt || null, shippedAt || null, completedAt || null, cancelledAt || null,
        ]
      )
      const orderId = Number(r.lastInsertRowid)
      run(
        `INSERT INTO order_items (order_id, book_id, title, author, cover_image, condition, price, quantity, shipping_fee)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [orderId, book.id, book.title, book.author, book.cover_image, book.condition, book.price, 1, book.shipping_fee]
      )
      run('UPDATE books SET stock = stock - 1 WHERE id = ? AND stock > 0', [book.id])
      const remaining = get('SELECT stock FROM books WHERE id = ?', [book.id])
      if (remaining && remaining.stock <= 0) {
        run("UPDATE books SET status = 'sold' WHERE id = ?", [book.id])
      }
      return { orderId, orderNo, buyerId, sellerId: book.seller_id, total: book.price + book.shipping_fee }
    }

    function ensureConversation(bookId, buyerId, sellerId, ts) {
      const existingConv = get(
        'SELECT id, updated_at FROM conversations WHERE book_id = ? AND buyer_id = ? AND seller_id = ?',
        [bookId, buyerId, sellerId]
      )
      if (existingConv) {
        if (String(existingConv.updated_at) < String(ts)) {
          run('UPDATE conversations SET updated_at = ? WHERE id = ?', [ts, existingConv.id])
        }
        return existingConv.id
      }
      const r = run(
        'INSERT INTO conversations (book_id, buyer_id, seller_id, created_at, updated_at) VALUES (?,?,?,?,?)',
        [bookId, buyerId, sellerId, ts, ts]
      )
      return Number(r.lastInsertRowid)
    }

    function addMessage(convId, senderId, type, content, ts, readAt = null) {
      run(
        'INSERT INTO messages (conversation_id, sender_id, type, content, created_at, read_at) VALUES (?,?,?,?,?,?)',
        [convId, senderId, type, content, ts, readAt]
      )
      run(
        'UPDATE conversations SET updated_at = CASE WHEN updated_at < ? THEN ? ELSE updated_at END WHERE id = ?',
        [ts, ts, convId]
      )
    }

    // 历史已完成订单 + 评价
    for (const o of seedOrders) {
      const book = bookByTitle.get(o.bookTitle)
      if (!book) continue
      const createdAt = hoursAgoIso(o.hoursAgo)
      const paidAt = hoursAgoIso(o.hoursAgo - 0.2)
      const shippedAt = hoursAgoIso(o.hoursAgo - o.shipAfterHours)
      const completedAt = hoursAgoIso(o.hoursAgo - o.completeAfterHours)
      const rec = insertOrderRecord({
        buyerAccount: o.buyer, book, status: 'completed', createdAt, paidAt, shippedAt, completedAt,
        address: o.address, trackingCompany: o.shipCompany, trackingNo: o.shipNo,
      })
      if (o.review) {
        run(
          'INSERT INTO reviews (order_id, book_id, buyer_id, seller_id, rating, content, tags, created_at) VALUES (?,?,?,?,?,?,?,?)',
          [rec.orderId, book.id, rec.buyerId, rec.sellerId, o.review.rating, o.review.content, JSON.stringify(o.review.tags), hoursAgoIso(o.review.hoursAgo)]
        )
      }
      const convId = ensureConversation(book.id, rec.buyerId, rec.sellerId, paidAt)
      addMessage(convId, null, 'system', `买家已付款，订单号 ${rec.orderNo}，等待卖家发货。`, paidAt, paidAt)
      addMessage(convId, null, 'system', `卖家已发货（${o.shipCompany} ${o.shipNo}），等待买家收货。`, shippedAt, shippedAt)
      addMessage(convId, null, 'system', '买家已确认收货，订单完成。', completedAt, completedAt)
    }

    // 买家演示账号的待发货订单
    for (const o of seedBuyerOrders) {
      const book = bookByTitle.get(o.bookTitle)
      if (!book) continue
      const createdAt = hoursAgoIso(o.hoursAgo)
      const paidAt = hoursAgoIso(o.hoursAgo - 0.2)
      const rec = insertOrderRecord({
        buyerAccount: o.buyer, book, status: o.status, createdAt, paidAt, address: o.address,
        note: o.note || '', paymentMethod: o.paymentMethod || 'wechat',
      })
      const convId = ensureConversation(book.id, rec.buyerId, rec.sellerId, paidAt)
      addMessage(convId, null, 'system', `买家已付款，订单号 ${rec.orderNo}，等待卖家发货。`, paidAt, paidAt)
    }

    // 收货地址
    for (const a of seedAddresses) {
      run(
        'INSERT INTO addresses (user_id, name, phone, region, detail, is_default, created_at) VALUES (?,?,?,?,?,?,?)',
        [userIds.get(a.user), a.name, a.phone, a.region, a.detail, a.isDefault, baseTime]
      )
    }

    // 收藏与购物车
    for (const f of seedFavorites) {
      const book = bookByTitle.get(f.bookTitle)
      if (book) run('INSERT OR IGNORE INTO favorites (user_id, book_id, created_at) VALUES (?,?,?)', [userIds.get(f.user), book.id, hoursAgoIso(20)])
    }
    for (const c of seedCart) {
      const book = bookByTitle.get(c.bookTitle)
      if (book) {
        run(
          'INSERT OR IGNORE INTO cart_items (user_id, book_id, quantity, created_at, updated_at) VALUES (?,?,?,?,?)',
          [userIds.get(c.user), book.id, c.quantity, hoursAgoIso(30), hoursAgoIso(30)]
        )
      }
    }

    // 聊天记录
    for (const t of seedThreads) {
      const book = bookByTitle.get(t.bookTitle)
      if (!book) continue
      const buyerId = userIds.get(t.buyer)
      const sellerId = userIds.get(t.seller)
      const firstTs = hoursAgoIso(Math.max(...t.messages.map((m) => m.hoursAgo)) + 0.2)
      const convId = ensureConversation(book.id, buyerId, sellerId, firstTs)
      for (const m of t.messages) {
        const ts = hoursAgoIso(m.hoursAgo)
        const senderId = m.from === 'buyer' ? buyerId : sellerId
        const readAt = m.read ? new Date(new Date(ts).getTime() + 60000).toISOString() : null
        addMessage(convId, senderId, 'text', m.text, ts, readAt)
      }
    }

    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

seed()

export default db
