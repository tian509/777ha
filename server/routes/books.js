import { Router } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { all, get, run, nowIso, UPLOAD_DIR } from '../db.js'
import { randomId } from '../security.js'
import { COVER_THEMES, COVER_STYLES, buildCoverUrl, renderCoverSvg } from '../covers.js'
import {
  ApiError, CONDITIONS, BOOK_SELECT, formatBook, getBookRow, isFavorited,
  parsePositiveId, parseJsonArray, requireAuth, requireSeller, sellerRating,
} from '../helpers.js'

const router = Router()

function parseCategoryId(value) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value === 'string' && !/^\d+$/.test(value)) {
    const c = get('SELECT id FROM categories WHERE slug = ?', [value])
    return c ? c.id : null
  }
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : null
}

function escapeLike(value) {
  return String(value).replace(/[\\%_]/g, '\\$&')
}

// ---------- 元信息 ----------
router.get('/meta', (_req, res) => {
  const categories = all(
    `SELECT c.id, c.name, c.slug, c.tagline, c.tone, c.sort_order,
       (SELECT COUNT(*) FROM books b WHERE b.category_id = c.id AND b.status = 'on_sale') AS count
     FROM categories c ORDER BY c.sort_order ASC`
  )
  res.json({
    categories,
    conditions: CONDITIONS,
    themes: Object.entries(COVER_THEMES).map(([key, v]) => ({ key, label: v.label, colors: v })),
    styles: COVER_STYLES,
  })
})

// ---------- 首页聚合 ----------
router.get('/home', (req, res) => {
  const categories = all(
    `SELECT c.id, c.name, c.slug, c.tagline, c.tone, c.sort_order,
       (SELECT COUNT(*) FROM books b WHERE b.category_id = c.id AND b.status = 'on_sale') AS count
     FROM categories c ORDER BY c.sort_order ASC`
  )
  const featuredRows = all(
    `${BOOK_SELECT} WHERE b.status = 'on_sale' AND b.stock > 0
     ORDER BY b.featured DESC, (b.view_count + (SELECT COUNT(*) FROM favorites f WHERE f.book_id = b.id) * 12) DESC
     LIMIT 6`
  )
  const newRows = all(
    `${BOOK_SELECT} WHERE b.status = 'on_sale' AND b.stock > 0 ORDER BY b.created_at DESC LIMIT 8`
  )
  const listingCount = get("SELECT COUNT(*) AS c FROM books WHERE status = 'on_sale' AND stock > 0").c
  const sellerCount = get(
    "SELECT COUNT(DISTINCT seller_id) AS c FROM books WHERE status = 'on_sale' AND stock > 0"
  ).c
  const completedCount = get("SELECT COUNT(*) AS c FROM orders WHERE status = 'completed'").c
  const ratingRow = get('SELECT COUNT(*) AS c, COALESCE(AVG(rating), 0) AS avg FROM reviews')
  const reviewRows = all(
    `SELECT r.id, r.rating, r.content, r.tags, r.created_at, u.nickname AS buyer_nickname, u.avatar_color AS buyer_avatar_color,
       b.id AS book_id, b.title AS book_title, b.cover_image AS book_cover
     FROM reviews r JOIN users u ON u.id = r.buyer_id JOIN books b ON b.id = r.book_id
     ORDER BY r.created_at DESC LIMIT 4`
  )
  const favedIds = new Set()
  if (req.user) {
    const rows = all('SELECT book_id FROM favorites WHERE user_id = ?', [req.user.id])
    rows.forEach((r) => favedIds.add(r.book_id))
  }
  res.json({
    categories,
    featured: featuredRows.map((r) => formatBook(r, { faved: favedIds.has(r.id) })),
    newBooks: newRows.map((r) => formatBook(r, { faved: favedIds.has(r.id) })),
    stats: {
      listingCount,
      sellerCount,
      completedCount,
      avgRating: ratingRow.c ? Math.round(ratingRow.avg * 10) / 10 : 5,
      reviewCount: ratingRow.c,
    },
    reviews: reviewRows.map((r) => ({
      id: r.id, rating: r.rating, content: r.content, tags: parseJsonArray(r.tags),
      createdAt: r.created_at,
      buyer: { nickname: r.buyer_nickname, avatarColor: r.buyer_avatar_color },
      book: { id: r.book_id, title: r.book_title, coverImage: r.book_cover },
    })),
  })
})

router.get('/categories', (_req, res) => {
  const categories = all(
    `SELECT c.id, c.name, c.slug, c.tagline, c.tone, c.sort_order,
       (SELECT COUNT(*) FROM books b WHERE b.category_id = c.id AND b.status = 'on_sale') AS count
     FROM categories c ORDER BY c.sort_order ASC`
  )
  res.json({ categories })
})

// ---------- 自动书封 ----------
router.get('/covers/auto.svg', (req, res) => {
  const svg = renderCoverSvg({
    title: req.query.title,
    author: req.query.author,
    theme: req.query.theme,
    style: req.query.style,
    publisher: req.query.publisher,
  })
  res.set('Content-Type', 'image/svg+xml; charset=utf-8')
  res.set('Cache-Control', 'public, max-age=86400')
  res.send(svg)
})

// ---------- 图书列表 / 搜索 ----------
router.get('/books', (req, res) => {
  const where = ["b.status = 'on_sale'", 'b.stock > 0']
  const params = []
  const q = String(req.query.q || '').trim().slice(0, 50)
  if (q) {
    const like = `%${escapeLike(q)}%`
    where.push(`(b.title LIKE ? ESCAPE '\\' OR b.author LIKE ? ESCAPE '\\' OR b.publisher LIKE ? ESCAPE '\\' OR b.description LIKE ? ESCAPE '\\')`)
    params.push(like, like, like, like)
  }
  const categorySlug = String(req.query.category || '').trim()
  if (categorySlug) {
    where.push('c.slug = ?')
    params.push(categorySlug)
  }
  const sellerId = Number(req.query.seller)
  if (Number.isInteger(sellerId) && sellerId > 0) {
    where.push('b.seller_id = ?')
    params.push(sellerId)
  }
  const conditions = String(req.query.condition || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => CONDITIONS.includes(s))
  if (conditions.length) {
    where.push(`b.condition IN (${conditions.map(() => '?').join(',')})`)
    params.push(...conditions)
  }
  const minPrice = Number(req.query.minPrice)
  if (req.query.minPrice !== undefined && req.query.minPrice !== '' && Number.isFinite(minPrice)) {
    where.push('b.price >= ?')
    params.push(minPrice)
  }
  const maxPrice = Number(req.query.maxPrice)
  if (req.query.maxPrice !== undefined && req.query.maxPrice !== '' && Number.isFinite(maxPrice)) {
    where.push('b.price <= ?')
    params.push(maxPrice)
  }
  if (req.query.freeShipping === '1') where.push('b.shipping_fee = 0')

  const sortMap = {
    recommended: "b.featured DESC, (b.view_count + (SELECT COUNT(*) FROM favorites f WHERE f.book_id = b.id) * 12) DESC, b.created_at DESC",
    newest: 'b.created_at DESC',
    price_asc: 'b.price ASC, b.created_at DESC',
    price_desc: 'b.price DESC, b.created_at DESC',
    popular: "(b.view_count + (SELECT COUNT(*) FROM favorites f WHERE f.book_id = b.id) * 12) DESC, b.created_at DESC",
  }
  const sort = sortMap[req.query.sort] ? req.query.sort : 'recommended'
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const pageSize = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 12))
  const whereSql = where.join(' AND ')

  const totalRow = get(
    `SELECT COUNT(*) AS c FROM books b JOIN categories c ON c.id = b.category_id WHERE ${whereSql}`,
    params
  )
  const total = totalRow.c || 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(page, totalPages)
  const rows = all(
    `${BOOK_SELECT} WHERE ${whereSql} ORDER BY ${sortMap[sort]} LIMIT ? OFFSET ?`,
    [...params, pageSize, (safePage - 1) * pageSize]
  )
  const favedIds = new Set()
  if (req.user) {
    all('SELECT book_id FROM favorites WHERE user_id = ?', [req.user.id]).forEach((r) => favedIds.add(r.book_id))
  }
  res.json({
    items: rows.map((r) => formatBook(r, { faved: favedIds.has(r.id) })),
    total,
    page: safePage,
    pageSize,
    totalPages,
    query: { q, category: categorySlug, conditions, sort, freeShipping: req.query.freeShipping === '1' },
  })
})

// ---------- 卖家自己的书 ----------
router.get('/me/books', requireAuth, (req, res) => {
  const rows = all(`${BOOK_SELECT} WHERE b.seller_id = ? ORDER BY b.updated_at DESC`, [req.user.id])
  res.json({ items: rows.map((r) => formatBook(r)) })
})

router.get('/seller/stats', requireSeller, (req, res) => {
  const sellerId = req.user.id
  const countBy = (status) =>
    get('SELECT COUNT(*) AS c FROM books WHERE seller_id = ? AND status = ?', [sellerId, status]).c
  const revenueRow = get(
    "SELECT COALESCE(SUM(total_amount), 0) AS s FROM orders WHERE seller_id = ? AND status IN ('pending_shipment','shipped','completed')",
    [sellerId]
  )
  const soldCopies = get(
    `SELECT COALESCE(SUM(oi.quantity), 0) AS c FROM order_items oi JOIN orders o ON o.id = oi.order_id
     WHERE o.seller_id = ? AND o.status IN ('pending_shipment','shipped','completed')`,
    [sellerId]
  ).c
  const totalOrders = get('SELECT COUNT(*) AS c FROM orders WHERE seller_id = ?', [sellerId]).c
  const completedOrders = get("SELECT COUNT(*) AS c FROM orders WHERE seller_id = ? AND status = 'completed'", [sellerId]).c
  const pendingShipment = get("SELECT COUNT(*) AS c FROM orders WHERE seller_id = ? AND status = 'pending_shipment'", [sellerId]).c
  const pendingAfterSales = get("SELECT COUNT(*) AS c FROM after_sales WHERE seller_id = ? AND status = 'pending'", [sellerId]).c
  const rating = sellerRating(sellerId)
  res.json({
    stats: {
      onSale: countBy('on_sale'),
      sold: countBy('sold'),
      offShelf: countBy('off_shelf'),
      pendingShipment,
      pendingAfterSales,
      revenue: Math.round(revenueRow.s * 100) / 100,
      totalOrders,
      completedOrders,
      totalSold: soldCopies,
      rating: rating.rating,
      reviewCount: rating.reviewCount,
    },
  })
})

// ---------- 图书详情 ----------
router.get('/books/:id', (req, res) => {
  const id = parsePositiveId(req.params.id, '图书编号')
  run('UPDATE books SET view_count = view_count + 1 WHERE id = ?', [id])
  const row = getBookRow(id)
  if (!row) throw new ApiError(404, '这本书不存在或已被移除')
  const book = formatBook(row, { faved: isFavorited(req.user?.id, id) })
  book.viewCount = row.view_count

  const reviewRows = all(
    `SELECT r.id, r.rating, r.content, r.tags, r.created_at, r.buyer_id, u.nickname, u.avatar_color
     FROM reviews r JOIN users u ON u.id = r.buyer_id WHERE r.book_id = ? ORDER BY r.created_at DESC`,
    [id]
  )
  const reviews = reviewRows.map((r) => ({
    id: r.id, rating: r.rating, content: r.content, tags: parseJsonArray(r.tags), createdAt: r.created_at,
    buyer: { id: r.buyer_id, nickname: r.nickname, avatarColor: r.avatar_color },
  }))
  const reviewCount = reviews.length
  const reviewAvg = reviewCount ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviewCount) * 10) / 10 : 0

  const similarRows = all(
    `${BOOK_SELECT} WHERE b.status = 'on_sale' AND b.stock > 0 AND b.category_id = ? AND b.id != ?
     ORDER BY b.featured DESC, b.created_at DESC LIMIT 4`,
    [row.category_id, id]
  )
  const sellerOnSale = get(
    "SELECT COUNT(*) AS c FROM books WHERE seller_id = ? AND status = 'on_sale' AND stock > 0",
    [row.seller_id]
  ).c
  const seller = {
    ...book.seller,
    onSaleCount: sellerOnSale,
    responseHint: '通常 1 小时内回复',
  }

  res.json({
    book: { ...book, seller },
    reviews,
    reviewSummary: { avg: reviewAvg, count: reviewCount },
    similar: similarRows.map((r) => formatBook(r, { faved: isFavorited(req.user?.id, r.id) })),
    viewerIsOwner: Boolean(req.user && req.user.id === row.seller_id),
  })
})

// ---------- 卖家主页 ----------
router.get('/sellers/:id', (req, res) => {
  const id = parsePositiveId(req.params.id, '卖家编号')
  const seller = get('SELECT * FROM users WHERE id = ?', [id])
  if (!seller || !seller.can_sell) throw new ApiError(404, '没有找到这个书摊')
  const rating = sellerRating(id)
  const rows = all(
    `${BOOK_SELECT} WHERE b.seller_id = ? AND b.status = 'on_sale' AND b.stock > 0
     ORDER BY b.featured DESC, b.created_at DESC LIMIT 60`,
    [id]
  )
  const favedIds = new Set()
  if (req.user) {
    all('SELECT book_id FROM favorites WHERE user_id = ?', [req.user.id]).forEach((r) => favedIds.add(r.book_id))
  }
  const reviewRows = all(
    `SELECT r.id, r.rating, r.content, r.tags, r.created_at, u.nickname AS buyer_nickname, u.avatar_color AS buyer_avatar_color,
       b.id AS book_id, b.title AS book_title
     FROM reviews r JOIN users u ON u.id = r.buyer_id JOIN books b ON b.id = r.book_id
     WHERE r.seller_id = ? ORDER BY r.created_at DESC LIMIT 12`,
    [id]
  )
  const completedCount = get("SELECT COUNT(*) AS c FROM orders WHERE seller_id = ? AND status = 'completed'", [id]).c
  res.json({
    seller: {
      id: seller.id, nickname: seller.nickname, avatarColor: seller.avatar_color, city: seller.city,
      bio: seller.bio, createdAt: seller.created_at, rating: rating.rating, reviewCount: rating.reviewCount,
      completedCount, onSaleCount: rows.length,
    },
    books: rows.map((r) => formatBook(r, { faved: favedIds.has(r.id) })),
    reviews: reviewRows.map((r) => ({
      id: r.id, rating: r.rating, content: r.content, tags: parseJsonArray(r.tags), createdAt: r.created_at,
      buyer: { nickname: r.buyer_nickname, avatarColor: r.buyer_avatar_color },
      book: { id: r.book_id, title: r.book_title },
    })),
  })
})

// ---------- 发布 / 编辑 / 上下架 ----------
function normalizeBookInput(body, existing, user) {
  const b = body || {}
  const pick = (key, fallback) => (b[key] === undefined ? fallback : b[key])

  const title = String(pick('title', existing?.title || '')).trim()
  const author = String(pick('author', existing?.author || '')).trim()
  const publisher = String(pick('publisher', existing?.publisher || '')).trim()
  const rawYear = pick('publishYear', existing?.publishYear ?? null)
  const publishYear = rawYear === '' || rawYear === null || rawYear === undefined ? null : Number(rawYear)
  const rawCategory = pick('categoryId', existing?.categoryId ?? existing?.categorySlug ?? null)
  const categoryId = parseCategoryId(rawCategory) || existing?.categoryId || null
  const condition = String(pick('condition', existing?.condition || '')).trim()
  const conditionNote = String(pick('conditionNote', existing?.conditionNote || '')).trim()
  const description = String(pick('description', existing?.description || '')).trim()
  const rawOriginal = pick('originalPrice', existing?.originalPrice ?? null)
  const originalPrice = rawOriginal === '' || rawOriginal === null || rawOriginal === undefined ? null : Number(rawOriginal)
  const price = Number(pick('price', existing?.price ?? ''))
  const stock = Number(pick('stock', existing?.stock ?? 1))
  const shippingFee = Number(pick('shippingFee', existing?.shippingFee ?? 0))
  const city = String(pick('city', existing?.city || user.city || '')).trim()
  const rawImages = pick('images', existing ? existing.images.filter((u) => u.startsWith('/uploads/')) : [])
  const images = Array.isArray(rawImages) ? rawImages : []
  const coverTheme = String(pick('coverTheme', existing?.coverTheme || 'forest'))
  const coverStyle = String(pick('coverStyle', existing?.coverStyle || 'frame'))

  if (!title || title.length > 60) throw new ApiError(400, '书名不能为空，且不超过 60 个字')
  if (!author || author.length > 40) throw new ApiError(400, '作者不能为空，且不超过 40 个字')
  if (publisher.length > 40) throw new ApiError(400, '出版社名称不能超过 40 个字')
  if (publishYear !== null && (!Number.isInteger(publishYear) || publishYear < 1000 || publishYear > 2100)) {
    throw new ApiError(400, '出版年份格式不正确')
  }
  if (!categoryId || !get('SELECT id FROM categories WHERE id = ?', [categoryId])) throw new ApiError(400, '请选择图书分类')
  if (!CONDITIONS.includes(condition)) throw new ApiError(400, '请选择图书品相')
  if (conditionNote.length > 200) throw new ApiError(400, '品相说明不能超过 200 字')
  if (description.length < 10 || description.length > 1200) throw new ApiError(400, '图书介绍需要在 10–1200 字之间')
  if (originalPrice !== null && (!Number.isFinite(originalPrice) || originalPrice <= 0 || originalPrice > 99999)) {
    throw new ApiError(400, '原价需要是大于 0 的数字')
  }
  if (!Number.isFinite(price) || price <= 0 || price > 99999) throw new ApiError(400, '售价需要是大于 0 的数字')
  if (!Number.isInteger(stock) || stock < 1 || stock > 99) throw new ApiError(400, '库存数量需要是 1–99 的整数')
  if (!Number.isFinite(shippingFee) || shippingFee < 0 || shippingFee > 100) throw new ApiError(400, '运费需要在 0–100 元之间')
  if (city.length > 20) throw new ApiError(400, '所在城市不能超过 20 个字')

  if (images.length > 5) throw new ApiError(400, '最多上传 5 张实拍图')
  for (const url of images) {
    if (typeof url !== 'string' || !/^\/uploads\/[a-f0-9]{16,64}\.(jpg|jpeg|png|webp|gif)$/i.test(url)) {
      throw new ApiError(400, '图片地址不合法，请重新上传')
    }
  }
  const uniqueImages = [...new Set(images)]
  const safeTheme = COVER_THEMES[coverTheme] ? coverTheme : 'forest'
  const safeStyle = COVER_STYLES.some((s) => s.id === coverStyle) ? coverStyle : 'frame'
  const autoCover = buildCoverUrl({ title, author, theme: safeTheme, style: safeStyle, publisher: publisher || '拾卷旧书' })
  const coverImage = uniqueImages[0] || autoCover
  const gallery = uniqueImages.length ? uniqueImages : [coverImage]

  return {
    title, author, publisher, publishYear, categoryId, condition, conditionNote, description,
    originalPrice: originalPrice === null ? null : Math.round(originalPrice * 100) / 100,
    price: Math.round(price * 100) / 100, stock, shippingFee: Math.round(shippingFee * 100) / 100,
    city, coverImage, images: JSON.stringify(gallery), coverTheme: safeTheme, coverStyle: safeStyle,
  }
}

router.post('/books', requireSeller, (req, res) => {
  const data = normalizeBookInput(req.body, null, req.user)
  const now = nowIso()
  const result = run(
    `INSERT INTO books (seller_id, title, author, publisher, publish_year, category_id, condition, condition_note,
       description, original_price, price, stock, shipping_fee, cover_image, images, cover_theme, cover_style,
       city, status, featured, view_count, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'on_sale',0,0,?,?)`,
    [
      req.user.id, data.title, data.author, data.publisher, data.publishYear, data.categoryId, data.condition,
      data.conditionNote, data.description, data.originalPrice, data.price, data.stock, data.shippingFee,
      data.coverImage, data.images, data.coverTheme, data.coverStyle, data.city, now, now,
    ]
  )
  const row = getBookRow(Number(result.lastInsertRowid))
  res.status(201).json({ book: formatBook(row) })
})

router.patch('/books/:id', requireSeller, (req, res) => {
  const id = parsePositiveId(req.params.id, '图书编号')
  const existingRow = getBookRow(id)
  if (!existingRow) throw new ApiError(404, '这本书不存在')
  if (existingRow.seller_id !== req.user.id) throw new ApiError(403, '只能编辑自己发布的图书')
  if (existingRow.status === 'sold' && req.body?.status && req.body.status !== 'on_sale') {
    throw new ApiError(400, '已售出的图书请通过补库存重新上架')
  }
  let existingImages = []
  try { existingImages = JSON.parse(existingRow.images || '[]') } catch { existingImages = [] }
  const existing = {
    title: existingRow.title,
    author: existingRow.author,
    publisher: existingRow.publisher,
    publishYear: existingRow.publish_year,
    categoryId: existingRow.category_id,
    condition: existingRow.condition,
    conditionNote: existingRow.condition_note,
    description: existingRow.description,
    originalPrice: existingRow.original_price,
    price: existingRow.price,
    stock: existingRow.stock,
    shippingFee: existingRow.shipping_fee,
    city: existingRow.city,
    images: Array.isArray(existingImages) ? existingImages : [],
    coverTheme: existingRow.cover_theme,
    coverStyle: existingRow.cover_style,
  }
  const data = normalizeBookInput(req.body, existing, req.user)
  let nextStatus = existingRow.status
  if (existingRow.status === 'sold' && data.stock > 0) nextStatus = 'on_sale'
  if (req.body?.status === 'off_shelf' && existingRow.status === 'on_sale') nextStatus = 'off_shelf'
  run(
    `UPDATE books SET title = ?, author = ?, publisher = ?, publish_year = ?, category_id = ?, condition = ?,
       condition_note = ?, description = ?, original_price = ?, price = ?, stock = ?, shipping_fee = ?,
       cover_image = ?, images = ?, cover_theme = ?, cover_style = ?, city = ?, status = ?, updated_at = ?
     WHERE id = ?`,
    [
      data.title, data.author, data.publisher, data.publishYear, data.categoryId, data.condition,
      data.conditionNote, data.description, data.originalPrice, data.price, data.stock, data.shippingFee,
      data.coverImage, data.images, data.coverTheme, data.coverStyle, data.city, nextStatus, nowIso(), id,
    ]
  )
  res.json({ book: formatBook(getBookRow(id)) })
})

router.post('/books/:id/off-shelf', requireSeller, (req, res) => {
  const id = parsePositiveId(req.params.id, '图书编号')
  const row = get('SELECT * FROM books WHERE id = ?', [id])
  if (!row) throw new ApiError(404, '这本书不存在')
  if (row.seller_id !== req.user.id) throw new ApiError(403, '只能操作自己发布的图书')
  if (row.status !== 'on_sale') throw new ApiError(400, '只有在售中的图书可以下架')
  run("UPDATE books SET status = 'off_shelf', updated_at = ? WHERE id = ?", [nowIso(), id])
  res.json({ book: formatBook(getBookRow(id)) })
})

router.post('/books/:id/relist', requireSeller, (req, res) => {
  const id = parsePositiveId(req.params.id, '图书编号')
  const row = get('SELECT * FROM books WHERE id = ?', [id])
  if (!row) throw new ApiError(404, '这本书不存在')
  if (row.seller_id !== req.user.id) throw new ApiError(403, '只能操作自己发布的图书')
  if (row.status === 'on_sale') throw new ApiError(400, '这本书已经在售中了')
  if (row.stock <= 0) throw new ApiError(400, '库存为 0，请先编辑图书补充库存')
  run("UPDATE books SET status = 'on_sale', updated_at = ? WHERE id = ?", [nowIso(), id])
  res.json({ book: formatBook(getBookRow(id)) })
})

// ---------- 图片上传（base64 → 本地文件） ----------
function sniffImage(buf) {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png'
  if (buf.slice(0, 4).toString('ascii') === 'GIF8') return 'gif'
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return 'webp'
  return null
}

router.post('/uploads', requireAuth, (req, res) => {
  const images = req.body?.images
  if (!Array.isArray(images) || images.length === 0) throw new ApiError(400, '请选择要上传的图片')
  if (images.length > 5) throw new ApiError(400, '一次最多上传 5 张图片')
  const urls = []
  for (const dataUrl of images) {
    if (typeof dataUrl !== 'string') throw new ApiError(400, '图片数据格式不正确')
    const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/)
    if (!match) throw new ApiError(400, '仅支持 JPG、PNG、WEBP、GIF 图片')
    if (match[2].replace(/\s/g, '').length > 6_500_000) throw new ApiError(413, '单张图片不能超过 4.5MB')
    const buf = Buffer.from(match[2], 'base64')
    if (buf.length === 0) throw new ApiError(400, '图片内容为空')
    if (buf.length > 4.5 * 1024 * 1024) throw new ApiError(413, '单张图片不能超过 4.5MB')
    const ext = sniffImage(buf)
    if (!ext) throw new ApiError(400, '图片文件无法识别，请更换一张图片')
    const filename = `${randomId(16)}.${ext}`
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), buf)
    urls.push(`/uploads/${filename}`)
  }
  res.status(201).json({ urls })
})

export default router
