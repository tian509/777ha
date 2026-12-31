// 迭代 3 · 购物车与下单库存边界（AC-3.1 / AC-3.2 / AC-3.3）
// 全部走原版真实 HTTP 入口，不直接读写数据库、不改原版代码。
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { startServer, stopServer, api, login } from './helpers/server.js'

beforeAll(async () => {
  await startServer()
}, 30000)

afterAll(() => {
  stopServer()
})

let seq = 0
function cookieOf(res) {
  const raw = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie')]
  return raw.filter(Boolean).map((s) => s.split(';')[0]).join('; ')
}

async function registerBuyer(tag) {
  seq += 1
  const account = `buyer_${tag}_${Date.now()}_${seq}@test.local`
  const res = await api('POST', '/api/auth/register', {
    body: { account, nickname: `测试买家${tag}${seq}`, password: '123456', role: 'buyer' },
  })
  expect(res.status).toBe(201)
  const cookie = cookieOf(res)
  const addr = await api('POST', '/api/addresses', {
    cookie,
    body: { name: '测试收货人', phone: '13800138000', region: '河南省郑州市', detail: `${tag}测试路${seq}号` },
  })
  expect(addr.status).toBe(201)
  const { address } = await addr.json()
  return { cookie, addressId: address.id }
}

let meta
async function publish(cookie, overrides = {}) {
  const res = await api('POST', '/api/books', {
    cookie,
    body: {
      title: `下单测试书${++seq}`,
      author: '测试作者',
      publisher: '测试出版社',
      publishYear: 2021,
      categoryId: meta.categories[0].id,
      condition: meta.conditions[0],
      description: '这是一段用于下单验收测试的图书介绍文字，长度超过十个字。',
      originalPrice: 50,
      price: 25,
      stock: 1,
      shippingFee: 0,
      city: '郑州',
      ...overrides,
    },
  })
  expect(res.status).toBe(201)
  const { book } = await res.json()
  return book
}

describe('迭代 3 · 购物车与下单库存边界（AC-3.1 ~ AC-3.3）', () => {
  let seller
  let soldBook

  beforeAll(async () => {
    meta = await (await api('GET', '/api/meta')).json()
    seller = await login('seller@shijuan.cn')
  })

  it('AC-3.1 下单成功扣减库存、售罄转已售并从在售列表消失', async () => {
    const buyer = await registerBuyer('A31')
    const book = await publish(seller, { stock: 1, price: 25 })
    soldBook = book

    const add = await api('POST', '/api/cart', { cookie: buyer.cookie, body: { bookId: book.id, quantity: 1 } })
    expect(add.status).toBe(201)

    const res = await api('POST', '/api/orders', {
      cookie: buyer.cookie,
      body: { source: 'cart', addressId: buyer.addressId, paymentMethod: 'wechat' },
    })
    expect(res.status).toBe(201)
    const created = await res.json()
    expect(created.orders.length).toBe(1)

    const detail = await (await api('GET', `/api/orders/${created.orders[0].id}`, { cookie: buyer.cookie })).json()
    expect(detail.order.status).toBe('pending_payment')
    expect(detail.order.items.length).toBe(1)
    expect(detail.order.items[0].title).toBe(book.title)
    expect(detail.order.items[0].price).toBe(25)
    expect(detail.order.items[0].quantity).toBe(1)

    const after = await (await api('GET', `/api/books/${book.id}`)).json()
    expect(after.book.stock).toBe(0)
    expect(after.book.status).toBe('sold')

    const listed = await (await api('GET', `/api/books?q=${encodeURIComponent(book.title)}&limit=48`)).json()
    expect(listed.items.map((b) => b.id)).not.toContain(book.id)
  })

  it('AC-3.2 加购自己的书、下架书、售罄书、超库存都被拒且购物车不变', async () => {
    const sellerBook = await publish(seller, { stock: 2 })
    const offBook = await publish(seller, { stock: 2 })
    const off = await api('POST', `/api/books/${offBook.id}/off-shelf`, { cookie: seller })
    expect(off.status).toBe(200)
    const stock2Book = await publish(seller, { stock: 2 })

    const own = await api('POST', '/api/cart', { cookie: seller, body: { bookId: sellerBook.id, quantity: 1 } })
    expect(own.status).toBe(400)

    const buyer = await registerBuyer('A32')
    const offRes = await api('POST', '/api/cart', { cookie: buyer.cookie, body: { bookId: offBook.id, quantity: 1 } })
    expect(offRes.status).toBe(409)

    const soldRes = await api('POST', '/api/cart', { cookie: buyer.cookie, body: { bookId: soldBook.id, quantity: 1 } })
    expect(soldRes.status).toBe(409)

    const overRes = await api('POST', '/api/cart', { cookie: buyer.cookie, body: { bookId: stock2Book.id, quantity: 3 } })
    expect(overRes.status).toBe(409)

    const cart = await (await api('GET', '/api/cart', { cookie: buyer.cookie })).json()
    expect(cart.items.length).toBe(0)
  })

  it('AC-3.3 两人同时抢最后一本只有一单成功，库存不为负', async () => {
    const book = await publish(seller, { stock: 1 })
    const b1 = await registerBuyer('C1')
    const b2 = await registerBuyer('C2')

    const [r1, r2] = await Promise.all([
      api('POST', '/api/orders', { cookie: b1.cookie, body: { bookId: book.id, quantity: 1, addressId: b1.addressId, paymentMethod: 'wechat' } }),
      api('POST', '/api/orders', { cookie: b2.cookie, body: { bookId: book.id, quantity: 1, addressId: b2.addressId, paymentMethod: 'wechat' } }),
    ])
    const statuses = [r1.status, r2.status].sort((a, b) => a - b)
    expect(statuses).toEqual([201, 409])

    const after = await (await api('GET', `/api/books/${book.id}`)).json()
    expect(after.book.stock).toBe(0)
    expect(after.book.status).toBe('sold')

    const o1 = await (await api('GET', '/api/orders', { cookie: b1.cookie })).json()
    const o2 = await (await api('GET', '/api/orders', { cookie: b2.cookie })).json()
    expect(o1.orders.length + o2.orders.length).toBe(1)
  })
})

// @ac AC-3.1
// @ac AC-3.2
// @ac AC-3.3
