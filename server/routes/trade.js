import { Router } from 'express'
import { all, get, run, tx, nowIso } from '../db.js'
import {
  ApiError, BOOK_SELECT, PAYMENT_METHODS, formatBook, getBookRow, getOrderItems,
  getUserSummary, parseJsonArray, parsePositiveId, requireAuth, roundMoney,
} from '../helpers.js'
import { addSystemMessage } from '../chat-service.js'

const router = Router()

// ============================================================
// 收藏
// ============================================================
router.get('/favorites', requireAuth, (req, res) => {
  const rows = all(
    `${BOOK_SELECT} JOIN favorites fav ON fav.book_id = b.id
     WHERE fav.user_id = ? ORDER BY fav.created_at DESC`,
    [req.user.id]
  )
  res.json({
    items: rows.map((r) => ({ ...formatBook(r, { faved: true }) })),
  })
})

router.post('/favorites', requireAuth, (req, res) => {
  const bookId = parsePositiveId(req.body?.bookId, '图书编号')
  const book = get('SELECT id, status FROM books WHERE id = ?', [bookId])
  if (!book) throw new ApiError(404, '这本书不存在')
  if (book.status !== 'on_sale') throw new ApiError(409, '这本书已下架或售罄，暂时无法收藏')
  run('INSERT OR IGNORE INTO favorites (user_id, book_id, created_at) VALUES (?,?,?)', [req.user.id, bookId, nowIso()])
  res.json({ favorited: true })
})

router.delete('/favorites/:bookId', requireAuth, (req, res) => {
  const bookId = parsePositiveId(req.params.bookId, '图书编号')
  run('DELETE FROM favorites WHERE user_id = ? AND book_id = ?', [req.user.id, bookId])
  res.json({ favorited: false })
})

// ============================================================
// 购物车
// ============================================================
function loadCart(userId) {
  const rows = all(
    `SELECT ci.id AS cart_item_id, ci.quantity, ci.created_at AS added_at, b.id AS book_id
     FROM cart_items ci JOIN books b ON b.id = ci.book_id
     WHERE ci.user_id = ? ORDER BY ci.created_at DESC, ci.id DESC`,
    [userId]
  )
  return rows.map((r) => {
    const book = formatBook(getBookRow(r.book_id))
    const onSale = book.status === 'on_sale' && book.stock > 0
    const shortage = !onSale || r.quantity > book.stock
    return {
      id: r.cart_item_id,
      quantity: r.quantity,
      addedAt: r.added_at,
      book,
      available: onSale,
      shortage,
      maxQuantity: Math.max(0, book.stock),
    }
  })
}

router.get('/cart', requireAuth, (req, res) => {
  res.json({ items: loadCart(req.user.id) })
})

router.post('/cart', requireAuth, (req, res) => {
  const bookId = parsePositiveId(req.body?.bookId, '图书编号')
  const quantity = req.body?.quantity === undefined ? 1 : Number(req.body.quantity)
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new ApiError(400, '购买数量不正确')
  const book = get('SELECT * FROM books WHERE id = ?', [bookId])
  if (!book) throw new ApiError(404, '这本书不存在')
  if (book.seller_id === req.user.id) throw new ApiError(400, '不能把自己发布的书加入购物车')
  if (book.status !== 'on_sale' || book.stock <= 0) throw new ApiError(409, '这本书已售罄或已下架')
  if (quantity > book.stock) throw new ApiError(409, `《${book.title}》库存不足，当前仅剩 ${book.stock} 本`)

  const existing = get('SELECT * FROM cart_items WHERE user_id = ? AND book_id = ?', [req.user.id, bookId])
  if (existing) {
    const next = existing.quantity + quantity
    if (next > book.stock) throw new ApiError(409, `购物车中已有 ${existing.quantity} 本，《${book.title}》库存仅剩 ${book.stock} 本`)
    run('UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?', [next, nowIso(), existing.id])
  } else {
    const now = nowIso()
    run(
      'INSERT INTO cart_items (user_id, book_id, quantity, created_at, updated_at) VALUES (?,?,?,?,?)',
      [req.user.id, bookId, quantity, now, now]
    )
  }
  res.status(201).json({ ok: true, summary: getUserSummary(req.user.id) })
})

router.patch('/cart/:id', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '购物车条目')
  const item = get('SELECT * FROM cart_items WHERE id = ? AND user_id = ?', [id, req.user.id])
  if (!item) throw new ApiError(404, '购物车中没有这件商品')
  const quantity = Number(req.body?.quantity)
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new ApiError(400, '购买数量不正确')
  const book = get('SELECT * FROM books WHERE id = ?', [item.book_id])
  if (!book || book.status !== 'on_sale' || book.stock <= 0) throw new ApiError(409, '这本书已售罄或已下架')
  if (quantity > book.stock) throw new ApiError(409, `《${book.title}》库存不足，当前仅剩 ${book.stock} 本`)
  run('UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?', [quantity, nowIso(), id])
  res.json({ ok: true })
})

router.delete('/cart/:id', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '购物车条目')
  const result = run('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [id, req.user.id])
  if (!result.changes) throw new ApiError(404, '购物车中没有这件商品')
  res.json({ ok: true, summary: getUserSummary(req.user.id) })
})

router.delete('/cart', requireAuth, (req, res) => {
  run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id])
  res.json({ ok: true })
})

// ============================================================
// 收货地址
// ============================================================
function formatAddress(row) {
  return {
    id: row.id, name: row.name, phone: row.phone, region: row.region, detail: row.detail,
    isDefault: Boolean(row.is_default),
  }
}

function validateAddress(body, existing = null) {
  const b = body || {}
  const name = String(b.name ?? existing?.name ?? '').trim()
  const phone = String(b.phone ?? existing?.phone ?? '').trim()
  const region = String(b.region ?? existing?.region ?? '').trim()
  const detail = String(b.detail ?? existing?.detail ?? '').trim()
  if (name.length < 1 || name.length > 20) throw new ApiError(400, '收货人姓名需要在 1–20 个字之间')
  if (!/^1[3-9]\d{9}$/.test(phone)) throw new ApiError(400, '请输入正确的 11 位手机号')
  if (region.length < 2 || region.length > 60) throw new ApiError(400, '请填写省市区信息')
  if (detail.length < 4 || detail.length > 120) throw new ApiError(400, '详细地址需要在 4–120 个字之间')
  return { name, phone, region, detail }
}

router.get('/addresses', requireAuth, (req, res) => {
  const rows = all(
    'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC, id DESC',
    [req.user.id]
  )
  res.json({ items: rows.map(formatAddress) })
})

router.post('/addresses', requireAuth, (req, res) => {
  const data = validateAddress(req.body)
  const count = get('SELECT COUNT(*) AS c FROM addresses WHERE user_id = ?', [req.user.id]).c
  const makeDefault = req.body?.isDefault === true || count === 0
  const id = tx(() => {
    if (makeDefault) run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id])
    const r = run(
      'INSERT INTO addresses (user_id, name, phone, region, detail, is_default, created_at) VALUES (?,?,?,?,?,?,?)',
      [req.user.id, data.name, data.phone, data.region, data.detail, makeDefault ? 1 : 0, nowIso()]
    )
    return Number(r.lastInsertRowid)
  })
  res.status(201).json({ address: formatAddress(get('SELECT * FROM addresses WHERE id = ?', [id])) })
})

router.patch('/addresses/:id', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '地址编号')
  const existing = get('SELECT * FROM addresses WHERE id = ? AND user_id = ?', [id, req.user.id])
  if (!existing) throw new ApiError(404, '地址不存在')
  const data = validateAddress(req.body, existing)
  const makeDefault = req.body?.isDefault === true
  tx(() => {
    if (makeDefault) run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id])
    run(
      'UPDATE addresses SET name = ?, phone = ?, region = ?, detail = ?, is_default = ? WHERE id = ?',
      [data.name, data.phone, data.region, data.detail, makeDefault ? 1 : existing.is_default, id]
    )
  })
  res.json({ address: formatAddress(get('SELECT * FROM addresses WHERE id = ?', [id])) })
})

router.delete('/addresses/:id', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '地址编号')
  const existing = get('SELECT * FROM addresses WHERE id = ? AND user_id = ?', [id, req.user.id])
  if (!existing) throw new ApiError(404, '地址不存在')
  tx(() => {
    run('DELETE FROM addresses WHERE id = ?', [id])
    if (existing.is_default) {
      const next = get('SELECT id FROM addresses WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1', [req.user.id])
      if (next) run('UPDATE addresses SET is_default = 1 WHERE id = ?', [next.id])
    }
  })
  res.json({ ok: true })
})

router.post('/addresses/:id/default', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '地址编号')
  const existing = get('SELECT * FROM addresses WHERE id = ? AND user_id = ?', [id, req.user.id])
  if (!existing) throw new ApiError(404, '地址不存在')
  tx(() => {
    run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id])
    run('UPDATE addresses SET is_default = 1 WHERE id = ?', [id])
  })
  res.json({ ok: true })
})

// ============================================================
// 结算预览与下单
// ============================================================
function resolveCheckout(userId, payload = {}) {
  const source = payload.source === 'cart' ? 'cart' : 'buy'
  const entries = []

  if (source === 'buy') {
    const bookId = parsePositiveId(payload.bookId, '图书编号')
    const quantity = payload.quantity === undefined ? 1 : Number(payload.quantity)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new ApiError(400, '购买数量不正确')
    const row = getBookRow(bookId)
    if (!row) throw new ApiError(404, '这本书不存在')
    const book = formatBook(row)
    if (book.sellerId === userId) throw new ApiError(400, '不能购买自己发布的书')
    if (book.status !== 'on_sale' || book.stock <= 0) throw new ApiError(409, '这本书已售罄或已下架')
    if (quantity > book.stock) throw new ApiError(409, `《${book.title}》库存不足，当前仅剩 ${book.stock} 本`)
    entries.push({ book, quantity, cartItemId: null })
  } else {
    const allCart = all('SELECT * FROM cart_items WHERE user_id = ? ORDER BY created_at DESC, id DESC', [userId])
    let selected = allCart
    if (payload.cartItemIds !== undefined && payload.cartItemIds !== null) {
      if (!Array.isArray(payload.cartItemIds) || payload.cartItemIds.length === 0) {
        throw new ApiError(400, '请选择要结算的图书')
      }
      const ids = new Set(payload.cartItemIds.map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0))
      selected = allCart.filter((c) => ids.has(c.id))
      if (selected.length === 0) throw new ApiError(400, '请选择要结算的图书')
    }
    if (selected.length === 0) throw new ApiError(400, '购物车是空的，先去逛逛书吧')
    for (const c of selected) {
      const row = getBookRow(c.book_id)
      if (!row) throw new ApiError(409, '购物车中的部分图书已不存在，请刷新购物车')
      const book = formatBook(row)
      if (book.sellerId === userId) throw new ApiError(400, `不能购买自己发布的《${book.title}》，请先从购物车移除`)
      if (book.status !== 'on_sale' || book.stock <= 0) throw new ApiError(409, `《${book.title}》已售罄或已下架，请从购物车移除后再结算`)
      if (c.quantity > book.stock) throw new ApiError(409, `《${book.title}》库存不足，当前仅剩 ${book.stock} 本，请调整数量`)
      entries.push({ book, quantity: c.quantity, cartItemId: c.id })
    }
  }

  const groupMap = new Map()
  for (const { book, quantity, cartItemId } of entries) {
    if (!groupMap.has(book.sellerId)) {
      groupMap.set(book.sellerId, {
        seller: {
          id: book.seller.id, nickname: book.seller.nickname, avatarColor: book.seller.avatarColor, city: book.seller.city,
        },
        items: [],
        goodsAmount: 0,
        shippingFee: 0,
        total: 0,
      })
    }
    const g = groupMap.get(book.sellerId)
    g.items.push({
      bookId: book.id, title: book.title, author: book.author, coverImage: book.coverImage,
      condition: book.condition, price: book.price, quantity, stock: book.stock,
      shippingFee: book.shippingFee, cartItemId, sellerId: book.sellerId,
    })
    g.goodsAmount = roundMoney(g.goodsAmount + book.price * quantity)
    g.shippingFee = Math.max(g.shippingFee, book.shippingFee)
  }
  const groups = [...groupMap.values()].map((g) => ({ ...g, total: roundMoney(g.goodsAmount + g.shippingFee) }))
  const goodsTotal = roundMoney(groups.reduce((s, g) => s + g.goodsAmount, 0))
  const shippingTotal = roundMoney(groups.reduce((s, g) => s + g.shippingFee, 0))
  return {
    source, groups, goodsTotal, shippingTotal,
    grandTotal: roundMoney(goodsTotal + shippingTotal),
    itemCount: entries.reduce((s, e) => s + e.quantity, 0),
  }
}

router.post('/orders/preview', requireAuth, (req, res) => {
  res.json({ preview: resolveCheckout(req.user.id, req.body) })
})

function makeOrderNo() {
  for (let i = 0; i < 20; i++) {
    const d = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
    const no = `SJ${stamp}${Math.floor(Math.random() * 9000) + 1000}`
    if (!get('SELECT 1 AS x FROM orders WHERE order_no = ?', [no])) return no
  }
  throw new ApiError(500, '订单号生成失败，请稍后重试')
}

router.post('/orders', requireAuth, (req, res) => {
  const payload = req.body || {}
  const preview = resolveCheckout(req.user.id, payload)
  const addressId = parsePositiveId(payload.addressId, '收货地址')
  const address = get('SELECT * FROM addresses WHERE id = ? AND user_id = ?', [addressId, req.user.id])
  if (!address) throw new ApiError(400, '请选择收货地址')
  const note = String(payload.note || '').trim()
  if (note.length > 200) throw new ApiError(400, '订单备注不能超过 200 字')
  const paymentMethod = PAYMENT_METHODS.includes(payload.paymentMethod) ? payload.paymentMethod : 'wechat'

  const created = tx(() => {
    const orders = []
    const now = nowIso()
    for (const group of preview.groups) {
      // 事务内再次校验库存，防止并发超卖
      for (const item of group.items) {
        const fresh = get('SELECT * FROM books WHERE id = ?', [item.bookId])
        if (!fresh || fresh.status !== 'on_sale' || fresh.stock < item.quantity) {
          throw new ApiError(409, `《${item.title}》库存发生变化，请返回购物车重新确认`)
        }
      }
      const orderNo = makeOrderNo()
      const result = run(
        `INSERT INTO orders (order_no, buyer_id, seller_id, status, goods_amount, shipping_fee, total_amount,
           receiver_name, receiver_phone, receiver_region, receiver_detail, buyer_note, payment_method, created_at)
         VALUES (?,?,?,'pending_payment',?,?,?,?,?,?,?,?,?,?)`,
        [
          orderNo, req.user.id, group.seller.id, group.goodsAmount, group.shippingFee, group.total,
          address.name, address.phone, address.region, address.detail, note, paymentMethod, now,
        ]
      )
      const orderId = Number(result.lastInsertRowid)
      for (const item of group.items) {
        run(
          `INSERT INTO order_items (order_id, book_id, title, author, cover_image, condition, price, quantity, shipping_fee)
           VALUES (?,?,?,?,?,?,?,?,?)`,
          [orderId, item.bookId, item.title, item.author, item.coverImage, item.condition, item.price, item.quantity, item.shippingFee]
        )
        run('UPDATE books SET stock = stock - ?, updated_at = ? WHERE id = ?', [item.quantity, now, item.bookId])
        const remain = get('SELECT stock FROM books WHERE id = ?', [item.bookId])
        if (remain && remain.stock <= 0) run("UPDATE books SET status = 'sold' WHERE id = ?", [item.bookId])
        if (preview.source === 'cart' && item.cartItemId) {
          run('DELETE FROM cart_items WHERE id = ? AND user_id = ?', [item.cartItemId, req.user.id])
        }
      }
      orders.push({
        id: orderId, orderNo, sellerId: group.seller.id, sellerName: group.seller.nickname,
        totalAmount: group.total, goodsAmount: group.goodsAmount, shippingFee: group.shippingFee,
      })
    }
    return orders
  })

  res.status(201).json({
    orders: created,
    orderIds: created.map((o) => o.id),
    totalAmount: roundMoney(created.reduce((s, o) => s + o.totalAmount, 0)),
    summary: getUserSummary(req.user.id),
  })
})

router.post('/orders/pay', requireAuth, (req, res) => {
  const rawIds = Array.isArray(req.body?.orderIds) ? req.body.orderIds : []
  const ids = [...new Set(rawIds.map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0))]
  if (!ids.length) throw new ApiError(400, '请选择要支付的订单')
  const paymentMethod = PAYMENT_METHODS.includes(req.body?.paymentMethod) ? req.body.paymentMethod : null

  const result = tx(() => {
    const paidIds = []
    const now = nowIso()
    for (const id of ids) {
      const order = get('SELECT * FROM orders WHERE id = ?', [id])
      if (!order) throw new ApiError(404, '订单不存在')
      if (order.buyer_id !== req.user.id) throw new ApiError(403, '无权支付他人的订单')
      if (order.status === 'pending_payment') {
        run(
          "UPDATE orders SET status = 'pending_shipment', paid_at = ?, payment_method = COALESCE(?, payment_method) WHERE id = ?",
          [now, paymentMethod, id]
        )
        const firstItem = get('SELECT book_id FROM order_items WHERE order_id = ? ORDER BY id ASC LIMIT 1', [id])
        if (firstItem) {
          addSystemMessage(
            firstItem.book_id, order.buyer_id, order.seller_id,
            `买家已付款，订单号 ${order.order_no}，等待卖家发货。`, now
          )
        }
        paidIds.push(id)
      } else if (order.status !== 'pending_shipment' && order.status !== 'shipped' && order.status !== 'completed') {
        throw new ApiError(400, '订单已取消或已退款，无法支付')
      }
    }
    return paidIds
  })
  res.json({ ok: true, paidIds: result, summary: getUserSummary(req.user.id) })
})

// ============================================================
// 订单查询与状态流转
// ============================================================
function decorateOrders(rows, userId) {
  if (!rows.length) return []
  const ids = rows.map((r) => r.id)
  const ph = ids.map(() => '?').join(',')
  const itemsMap = getOrderItems(ids)
  const userIds = [...new Set(rows.flatMap((r) => [r.buyer_id, r.seller_id]))]
  const userRows = all(`SELECT id, nickname, avatar_color, city FROM users WHERE id IN (${userIds.map(() => '?').join(',')})`, userIds)
  const userMap = new Map(userRows.map((u) => [u.id, u]))
  const reviewMap = new Map(
    all(`SELECT * FROM reviews WHERE order_id IN (${ph})`, ids).map((r) => [r.order_id, {
      id: r.id, rating: r.rating, content: r.content, tags: parseJsonArray(r.tags), createdAt: r.created_at,
    }])
  )
  const afterMap = new Map()
  for (const a of all(`SELECT * FROM after_sales WHERE order_id IN (${ph}) ORDER BY created_at DESC, id DESC`, ids)) {
    if (!afterMap.has(a.order_id)) {
      afterMap.set(a.order_id, {
        id: a.id, orderId: a.order_id, type: a.type, reason: a.reason, description: a.description,
        status: a.status, reply: a.reply, createdAt: a.created_at, resolvedAt: a.resolved_at,
      })
    }
  }
  const mini = (id) => {
    const u = userMap.get(id)
    return u ? { id: u.id, nickname: u.nickname, avatarColor: u.avatar_color, city: u.city } : { id, nickname: '用户', avatarColor: '#1F4638', city: '' }
  }
  return rows.map((o) => ({
    id: o.id,
    orderNo: o.order_no,
    status: o.status,
    goodsAmount: o.goods_amount,
    shippingFee: o.shipping_fee,
    totalAmount: o.total_amount,
    createdAt: o.created_at,
    paidAt: o.paid_at,
    shippedAt: o.shipped_at,
    completedAt: o.completed_at,
    cancelledAt: o.cancelled_at,
    refundedAt: o.refunded_at,
    trackingCompany: o.tracking_company,
    trackingNo: o.tracking_no,
    buyerNote: o.buyer_note,
    paymentMethod: o.payment_method,
    buyer: mini(o.buyer_id),
    seller: mini(o.seller_id),
    items: itemsMap.get(o.id) || [],
    review: reviewMap.get(o.id) || null,
    afterSale: afterMap.get(o.id) || null,
    isBuyer: o.buyer_id === userId,
    isSeller: o.seller_id === userId,
  }))
}

router.get('/orders', requireAuth, (req, res) => {
  const role = req.query.role === 'seller' ? 'seller' : 'buyer'
  const rows = role === 'seller'
    ? all('SELECT * FROM orders WHERE seller_id = ? ORDER BY created_at DESC, id DESC', [req.user.id])
    : all('SELECT * FROM orders WHERE buyer_id = ? ORDER BY created_at DESC, id DESC', [req.user.id])
  res.json({ orders: decorateOrders(rows, req.user.id), role })
})

router.get('/orders/:id', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '订单编号')
  const row = get('SELECT * FROM orders WHERE id = ?', [id])
  if (!row) throw new ApiError(404, '订单不存在')
  if (row.buyer_id !== req.user.id && row.seller_id !== req.user.id) throw new ApiError(403, '无权查看这笔订单')
  const [order] = decorateOrders([row], req.user.id)
  order.receiver = { name: row.receiver_name, phone: row.receiver_phone, region: row.receiver_region, detail: row.receiver_detail }
  order.cancelReason = row.cancel_reason
  res.json({ order })
})

function restoreOrderStock(orderId, ts) {
  const items = all('SELECT book_id, quantity FROM order_items WHERE order_id = ?', [orderId])
  for (const item of items) {
    run(
      `UPDATE books SET stock = stock + ?,
         status = CASE WHEN status = 'sold' THEN 'on_sale' ELSE status END,
         updated_at = ? WHERE id = ?`,
      [item.quantity, ts, item.book_id]
    )
  }
  return items
}

router.post('/orders/:id/cancel', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '订单编号')
  const reason = String(req.body?.reason || '').trim().slice(0, 80)
  tx(() => {
    const order = get('SELECT * FROM orders WHERE id = ?', [id])
    if (!order) throw new ApiError(404, '订单不存在')
    if (order.buyer_id !== req.user.id) throw new ApiError(403, '只能取消自己的订单')
    if (order.status !== 'pending_payment') throw new ApiError(400, '订单已付款，如需退款请申请售后')
    const now = nowIso()
    restoreOrderStock(id, now)
    run("UPDATE orders SET status = 'cancelled', cancelled_at = ?, cancel_reason = ? WHERE id = ?", [now, reason, id])
  })
  res.json({ ok: true, summary: getUserSummary(req.user.id) })
})

router.post('/orders/:id/ship', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '订单编号')
  const trackingCompany = String(req.body?.trackingCompany || '').trim()
  const trackingNo = String(req.body?.trackingNo || '').trim()
  if (trackingCompany.length < 2 || trackingCompany.length > 20) throw new ApiError(400, '请填写物流公司（2–20 个字）')
  if (trackingNo.length < 2 || trackingNo.length > 40) throw new ApiError(400, '请填写运单号（2–40 个字符）')
  tx(() => {
    const order = get('SELECT * FROM orders WHERE id = ?', [id])
    if (!order) throw new ApiError(404, '订单不存在')
    if (order.seller_id !== req.user.id) throw new ApiError(403, '只能为自己的订单发货')
    if (order.status !== 'pending_shipment') throw new ApiError(400, '当前订单状态不可发货')
    const now = nowIso()
    run(
      "UPDATE orders SET status = 'shipped', shipped_at = ?, tracking_company = ?, tracking_no = ? WHERE id = ?",
      [now, trackingCompany, trackingNo, id]
    )
    const firstItem = get('SELECT book_id FROM order_items WHERE order_id = ? ORDER BY id ASC LIMIT 1', [id])
    if (firstItem) {
      addSystemMessage(
        firstItem.book_id, order.buyer_id, order.seller_id,
        `卖家已发货（${trackingCompany} ${trackingNo}），等待买家收货。`, now
      )
    }
  })
  res.json({ ok: true, summary: getUserSummary(req.user.id) })
})

router.post('/orders/:id/confirm', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '订单编号')
  tx(() => {
    const order = get('SELECT * FROM orders WHERE id = ?', [id])
    if (!order) throw new ApiError(404, '订单不存在')
    if (order.buyer_id !== req.user.id) throw new ApiError(403, '只能确认自己的订单')
    if (order.status !== 'shipped') throw new ApiError(400, '卖家发货后才能确认收货')
    const now = nowIso()
    run("UPDATE orders SET status = 'completed', completed_at = ? WHERE id = ?", [now, id])
    const firstItem = get('SELECT book_id FROM order_items WHERE order_id = ? ORDER BY id ASC LIMIT 1', [id])
    if (firstItem) {
      addSystemMessage(firstItem.book_id, order.buyer_id, order.seller_id, '买家已确认收货，订单完成。', now)
    }
  })
  res.json({ ok: true, summary: getUserSummary(req.user.id) })
})

router.post('/orders/:id/review', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '订单编号')
  const rating = Number(req.body?.rating)
  const content = String(req.body?.content || '').trim()
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new ApiError(400, '请为这次交易打分（1–5 星）')
  if (content.length < 2 || content.length > 500) throw new ApiError(400, '评价内容需要在 2–500 字之间')
  const rawTags = Array.isArray(req.body?.tags) ? req.body.tags : []
  const tags = [...new Set(rawTags.map((t) => String(t).trim()).filter((t) => t && t.length <= 12))].slice(0, 4)

  const order = get('SELECT * FROM orders WHERE id = ?', [id])
  if (!order) throw new ApiError(404, '订单不存在')
  if (order.buyer_id !== req.user.id) throw new ApiError(403, '只能评价自己的订单')
  if (order.status !== 'completed') throw new ApiError(400, '确认收货后才能评价')
  if (get('SELECT id FROM reviews WHERE order_id = ?', [id])) throw new ApiError(409, '这笔订单已经评价过了')
  const firstItem = get('SELECT book_id FROM order_items WHERE order_id = ? ORDER BY id ASC LIMIT 1', [id])
  const now = nowIso()
  const result = run(
    'INSERT INTO reviews (order_id, book_id, buyer_id, seller_id, rating, content, tags, created_at) VALUES (?,?,?,?,?,?,?,?)',
    [id, firstItem.book_id, order.buyer_id, order.seller_id, rating, content, JSON.stringify(tags), now]
  )
  res.status(201).json({
    review: { id: Number(result.lastInsertRowid), rating, content, tags, createdAt: now },
  })
})

// ============================================================
// 售后
// ============================================================
const AFTER_SALE_TYPES = ['refund', 'return_refund']

router.post('/orders/:id/after-sales', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '订单编号')
  const type = String(req.body?.type || '')
  const reason = String(req.body?.reason || '').trim()
  const description = String(req.body?.description || '').trim()
  if (!AFTER_SALE_TYPES.includes(type)) throw new ApiError(400, '请选择售后类型')
  if (reason.length < 2 || reason.length > 60) throw new ApiError(400, '请选择或填写售后原因')
  if (description.length > 300) throw new ApiError(400, '问题描述不能超过 300 字')

  const afterSale = tx(() => {
    const order = get('SELECT * FROM orders WHERE id = ?', [id])
    if (!order) throw new ApiError(404, '订单不存在')
    if (order.buyer_id !== req.user.id) throw new ApiError(403, '只能为自己的订单申请售后')
    if (order.status === 'pending_payment') throw new ApiError(400, '订单尚未付款，无需申请售后')
    if (!['pending_shipment', 'shipped', 'completed'].includes(order.status)) {
      throw new ApiError(400, '当前订单状态无法申请售后')
    }
    const active = get("SELECT id FROM after_sales WHERE order_id = ? AND status IN ('pending','approved')", [id])
    if (active) throw new ApiError(409, '这笔订单已有处理中或已通过的售后申请')
    const now = nowIso()
    const result = run(
      'INSERT INTO after_sales (order_id, buyer_id, seller_id, type, reason, description, status, created_at) VALUES (?,?,?,?,?,?,?,?)',
      [id, order.buyer_id, order.seller_id, type, reason, description, 'pending', now]
    )
    const firstItem = get('SELECT book_id FROM order_items WHERE order_id = ? ORDER BY id ASC LIMIT 1', [id])
    if (firstItem) {
      const label = type === 'refund' ? '仅退款' : '退货退款'
      addSystemMessage(firstItem.book_id, order.buyer_id, order.seller_id, `买家发起了售后申请（${label}：${reason}），请卖家及时处理。`, now)
    }
    return {
      id: Number(result.lastInsertRowid), orderId: id, type, reason, description, status: 'pending',
      reply: '', createdAt: now, resolvedAt: null,
    }
  })
  res.status(201).json({ afterSale })
})

router.get('/after-sales', requireAuth, (req, res) => {
  const role = req.query.role === 'seller' ? 'seller' : 'buyer'
  const rows = all(
    `SELECT a.* FROM after_sales a WHERE a.${role === 'seller' ? 'seller_id' : 'buyer_id'} = ?
     ORDER BY CASE a.status WHEN 'pending' THEN 0 ELSE 1 END, a.created_at DESC, a.id DESC`,
    [req.user.id]
  )
  if (!rows.length) return res.json({ items: [] })
  const orderIds = [...new Set(rows.map((r) => r.order_id))]
  const orders = all(`SELECT * FROM orders WHERE id IN (${orderIds.map(() => '?').join(',')})`, orderIds)
  const orderMap = new Map(orders.map((o) => [o.id, o]))
  const itemsMap = getOrderItems(orderIds)
  const userIds = [...new Set(rows.flatMap((r) => [r.buyer_id, r.seller_id]))]
  const userRows = all(`SELECT id, nickname, avatar_color FROM users WHERE id IN (${userIds.map(() => '?').join(',')})`, userIds)
  const userMap = new Map(userRows.map((u) => [u.id, u]))
  const items = rows.map((a) => {
    const o = orderMap.get(a.order_id)
    const buyer = userMap.get(a.buyer_id)
    const seller = userMap.get(a.seller_id)
    return {
      id: a.id, orderId: a.order_id, type: a.type, reason: a.reason, description: a.description,
      status: a.status, reply: a.reply, createdAt: a.created_at, resolvedAt: a.resolved_at,
      order: { id: o.id, orderNo: o.order_no, status: o.status, totalAmount: o.total_amount },
      orderItems: itemsMap.get(a.order_id) || [],
      buyer: { id: a.buyer_id, nickname: buyer?.nickname || '书友', avatarColor: buyer?.avatar_color || '#1F4638' },
      seller: { id: a.seller_id, nickname: seller?.nickname || '卖家', avatarColor: seller?.avatar_color || '#1F4638' },
    }
  })
  res.json({ items })
})

router.post('/after-sales/:id/resolve', requireAuth, (req, res) => {
  const id = parsePositiveId(req.params.id, '售后编号')
  const action = req.body?.action === 'approve' ? 'approve' : req.body?.action === 'reject' ? 'reject' : null
  if (!action) throw new ApiError(400, '请选择同意或拒绝售后')
  const reply = String(req.body?.reply || '').trim()
  if (reply.length > 200) throw new ApiError(400, '处理说明不能超过 200 字')

  tx(() => {
    const as = get('SELECT * FROM after_sales WHERE id = ?', [id])
    if (!as) throw new ApiError(404, '售后申请不存在')
    if (as.seller_id !== req.user.id) throw new ApiError(403, '只能处理自己订单的售后申请')
    if (as.status !== 'pending') throw new ApiError(400, '这条售后申请已经处理过了')
    const order = get('SELECT * FROM orders WHERE id = ?', [as.order_id])
    if (!order) throw new ApiError(404, '关联订单不存在')
    const now = nowIso()
    const firstItem = get('SELECT book_id FROM order_items WHERE order_id = ? ORDER BY id ASC LIMIT 1', [order.id])

    if (action === 'reject') {
      run("UPDATE after_sales SET status = 'rejected', reply = ?, resolved_at = ? WHERE id = ?", [reply, now, id])
      if (firstItem) {
        addSystemMessage(
          firstItem.book_id, order.buyer_id, order.seller_id,
          `卖家未同意本次售后申请${reply ? `：${reply}` : '，请与卖家进一步沟通。'}`, now
        )
      }
    } else {
      if (!['pending_shipment', 'shipped', 'completed'].includes(order.status)) {
        throw new ApiError(400, '订单当前状态已无法退款')
      }
      run("UPDATE after_sales SET status = 'approved', reply = ?, resolved_at = ? WHERE id = ?", [reply, now, id])
      run("UPDATE orders SET status = 'refunded', refunded_at = ? WHERE id = ?", [now, order.id])
      restoreOrderStock(order.id, now)
      if (firstItem) {
        addSystemMessage(
          firstItem.book_id, order.buyer_id, order.seller_id,
          '卖家已同意售后申请，订单已退款（演示环境不产生真实资金流转）。', now
        )
      }
    }
  })
  const updated = get('SELECT * FROM after_sales WHERE id = ?', [id])
  res.json({
    afterSale: {
      id: updated.id, orderId: updated.order_id, type: updated.type, reason: updated.reason,
      description: updated.description, status: updated.status, reply: updated.reply,
      createdAt: updated.created_at, resolvedAt: updated.resolved_at,
    },
  })
})

export default router
