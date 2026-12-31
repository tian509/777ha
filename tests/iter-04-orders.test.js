// 迭代 4 · 订单状态机与评价（AC-4.1 / AC-4.2 / AC-4.3）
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
      title: `状态机测试书${++seq}`,
      author: '测试作者',
      publisher: '测试出版社',
      publishYear: 2021,
      categoryId: meta.categories[0].id,
      condition: meta.conditions[0],
      description: '这是一段用于订单状态机验收测试的图书介绍文字，长度超过十个字。',
      originalPrice: 50,
      price: 30,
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

async function createOrder(buyer, book) {
  const res = await api('POST', '/api/orders', {
    cookie: buyer.cookie,
    body: { bookId: book.id, quantity: 1, addressId: buyer.addressId, paymentMethod: 'wechat' },
  })
  expect(res.status).toBe(201)
  const body = await res.json()
  return body.orders[0].id
}

async function orderStatus(buyer, id) {
  const res = await api('GET', `/api/orders/${id}`, { cookie: buyer.cookie })
  expect(res.status).toBe(200)
  const body = await res.json()
  return body.order.status
}

async function toShipped(buyer, seller, book) {
  const id = await createOrder(buyer, book)
  const pay = await api('POST', '/api/orders/pay', { cookie: buyer.cookie, body: { orderIds: [id], paymentMethod: 'wechat' } })
  expect(pay.status).toBe(200)
  const ship = await api('POST', `/api/orders/${id}/ship`, {
    cookie: seller,
    body: { trackingCompany: '顺丰速运', trackingNo: 'SF1234567890' },
  })
  expect(ship.status).toBe(200)
  return id
}

describe('迭代 4 · 订单状态机与评价（AC-4.1 ~ AC-4.3）', () => {
  let seller

  beforeAll(async () => {
    meta = await (await api('GET', '/api/meta')).json()
    seller = await login('seller@shijuan.cn')
  })

  it('AC-4.1 支付、发货、确认收货主链路状态依次流转', async () => {
    const buyer = await registerBuyer('A41')
    const book = await publish(seller, { stock: 2 })
    const id = await createOrder(buyer, book)
    expect(await orderStatus(buyer, id)).toBe('pending_payment')

    const pay = await api('POST', '/api/orders/pay', {
      cookie: buyer.cookie,
      body: { orderIds: [id], paymentMethod: 'wechat' },
    })
    expect(pay.status).toBe(200)
    expect(await orderStatus(buyer, id)).toBe('pending_shipment')

    const ship = await api('POST', `/api/orders/${id}/ship`, {
      cookie: seller,
      body: { trackingCompany: '顺丰速运', trackingNo: 'SF1234567890' },
    })
    expect(ship.status).toBe(200)
    expect(await orderStatus(buyer, id)).toBe('shipped')

    const confirm = await api('POST', `/api/orders/${id}/confirm`, { cookie: buyer.cookie })
    expect(confirm.status).toBe(200)
    expect(await orderStatus(buyer, id)).toBe('completed')
  })

  it('AC-4.2 越权操作与非法状态流转被拒且状态不变', async () => {
    const buyerA = await registerBuyer('A42')
    const buyerB = await registerBuyer('B42')
    const book = await publish(seller, { stock: 3 })
    const id = await createOrder(buyerA, book)

    const bPay = await api('POST', '/api/orders/pay', { cookie: buyerB.cookie, body: { orderIds: [id] } })
    expect(bPay.status).toBe(403)

    const bView = await api('GET', `/api/orders/${id}`, { cookie: buyerB.cookie })
    expect(bView.status).toBe(403)

    const aShip = await api('POST', `/api/orders/${id}/ship`, {
      cookie: buyerA.cookie,
      body: { trackingCompany: '顺丰速运', trackingNo: 'SF1234567890' },
    })
    expect(aShip.status).toBe(403)

    const earlyShip = await api('POST', `/api/orders/${id}/ship`, {
      cookie: seller,
      body: { trackingCompany: '顺丰速运', trackingNo: 'SF1234567890' },
    })
    expect(earlyShip.status).toBe(400)

    const earlyConfirm = await api('POST', `/api/orders/${id}/confirm`, { cookie: buyerA.cookie })
    expect(earlyConfirm.status).toBe(400)

    const pay = await api('POST', '/api/orders/pay', {
      cookie: buyerA.cookie,
      body: { orderIds: [id], paymentMethod: 'wechat' },
    })
    expect(pay.status).toBe(200)

    const paidCancel = await api('POST', `/api/orders/${id}/cancel`, { cookie: buyerA.cookie, body: { reason: '不想要了' } })
    expect(paidCancel.status).toBe(400)
    expect(await orderStatus(buyerA, id)).toBe('pending_shipment')

    const book2 = await publish(seller, { stock: 1 })
    const id2 = await createOrder(buyerA, book2)
    const cancel = await api('POST', `/api/orders/${id2}/cancel`, { cookie: buyerA.cookie, body: { reason: '不想要了' } })
    expect(cancel.status).toBe(200)
    expect(await orderStatus(buyerA, id2)).toBe('cancelled')

    const payCancelled = await api('POST', '/api/orders/pay', {
      cookie: buyerA.cookie,
      body: { orderIds: [id2], paymentMethod: 'wechat' },
    })
    expect(payCancelled.status).toBe(400)
    expect(await orderStatus(buyerA, id2)).toBe('cancelled')
  })

  it('AC-4.3 评价必须已完成且一单一评，评分与越权校验生效', async () => {
    const buyerA = await registerBuyer('A43')
    const buyerB = await registerBuyer('B43')

    const unpaidBook = await publish(seller, { stock: 1 })
    const unpaidId = await createOrder(buyerA, unpaidBook)
    const early = await api('POST', `/api/orders/${unpaidId}/review`, {
      cookie: buyerA.cookie,
      body: { rating: 5, content: '书很好下次还来' },
    })
    expect(early.status).toBe(400)

    const doneBook = await publish(seller, { stock: 1 })
    const doneId = await toShipped(buyerA, seller, doneBook)
    const confirm = await api('POST', `/api/orders/${doneId}/confirm`, { cookie: buyerA.cookie })
    expect(confirm.status).toBe(200)

    const first = await api('POST', `/api/orders/${doneId}/review`, {
      cookie: buyerA.cookie,
      body: { rating: 5, content: '书况很好物流也快', tags: ['书况好'] },
    })
    expect(first.status).toBe(201)

    const dup = await api('POST', `/api/orders/${doneId}/review`, {
      cookie: buyerA.cookie,
      body: { rating: 4, content: '重复评价一次试试' },
    })
    expect(dup.status).toBe(409)

    const other = await api('POST', `/api/orders/${doneId}/review`, {
      cookie: buyerB.cookie,
      body: { rating: 5, content: '不是我的订单也评价' },
    })
    expect(other.status).toBe(403)

    const zero = await api('POST', `/api/orders/${doneId}/review`, {
      cookie: buyerA.cookie,
      body: { rating: 0, content: '评分越界低于下限' },
    })
    expect(zero.status).toBe(400)

    const six = await api('POST', `/api/orders/${doneId}/review`, {
      cookie: buyerA.cookie,
      body: { rating: 6, content: '评分越界高于上限' },
    })
    expect(six.status).toBe(400)
  })
})

// @ac AC-4.1
// @ac AC-4.2
// @ac AC-4.3
