// 迭代 5 · 售后与私信越权（AC-4.4 / AC-5.1）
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
      title: `售后测试书${++seq}`,
      author: '测试作者',
      publisher: '测试出版社',
      publishYear: 2021,
      categoryId: meta.categories[0].id,
      condition: meta.conditions[0],
      description: '这是一段用于售后与私信验收测试的图书介绍文字，长度超过十个字。',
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

describe('迭代 5 · 售后与私信越权（AC-4.4 ~ AC-5.1）', () => {
  let seller

  beforeAll(async () => {
    meta = await (await api('GET', '/api/meta')).json()
    seller = await login('seller@shijuan.cn')
  })

  it('AC-4.4 售后待付款被拒、重复申请 409、非卖家 403、同意后已退款且库存回补', async () => {
    const buyer = await registerBuyer('A44')
    const other = await registerBuyer('B44')
    const book = await publish(seller, { stock: 1 })
    const orderId = await createOrder(buyer, book)

    const early = await api('POST', `/api/orders/${orderId}/after-sales`, {
      cookie: buyer.cookie,
      body: { type: 'refund', reason: '还没付款就申请' },
    })
    expect(early.status).toBe(400)

    const pay = await api('POST', '/api/orders/pay', {
      cookie: buyer.cookie,
      body: { orderIds: [orderId], paymentMethod: 'wechat' },
    })
    expect(pay.status).toBe(200)

    const first = await api('POST', `/api/orders/${orderId}/after-sales`, {
      cookie: buyer.cookie,
      body: { type: 'refund', reason: '临时不需要了', description: '测试售后流程' },
    })
    expect(first.status).toBe(201)
    const { afterSale } = await first.json()
    expect(afterSale.status).toBe('pending')

    const dup = await api('POST', `/api/orders/${orderId}/after-sales`, {
      cookie: buyer.cookie,
      body: { type: 'refund', reason: '重复申请一次' },
    })
    expect(dup.status).toBe(409)

    const notSeller = await api('POST', `/api/after-sales/${afterSale.id}/resolve`, {
      cookie: other.cookie,
      body: { action: 'approve', reply: '我不是卖家' },
    })
    expect(notSeller.status).toBe(403)

    const approve = await api('POST', `/api/after-sales/${afterSale.id}/resolve`, {
      cookie: seller,
      body: { action: 'approve', reply: '同意退款' },
    })
    expect(approve.status).toBe(200)
    const approvedBody = await approve.json()
    expect(approvedBody.afterSale.status).toBe('approved')

    const detail = await (await api('GET', `/api/orders/${orderId}`, { cookie: buyer.cookie })).json()
    expect(detail.order.status).toBe('refunded')

    const bookAfter = await (await api('GET', `/api/books/${book.id}`)).json()
    expect(bookAfter.book.stock).toBe(1)
    expect(bookAfter.book.status).toBe('on_sale')

    const again = await api('POST', `/api/after-sales/${afterSale.id}/resolve`, {
      cookie: seller,
      body: { action: 'reject', reply: '再处理一次' },
    })
    expect(again.status).toBe(400)
  })

  it('AC-5.1 非会话参与方读消息 403、游客 401，会话内容不变', async () => {
    const buyer = await registerBuyer('A51')
    const outsider = await registerBuyer('B51')
    const book = await publish(seller, { stock: 2 })
    const content = '你好，这本书还在吗？'

    const created = await api('POST', '/api/conversations', { cookie: buyer.cookie, body: { bookId: book.id } })
    expect(created.status).toBe(201)
    const conv = await created.json()
    const convId = conv.id

    const sent = await api('POST', `/api/conversations/${convId}/messages`, {
      cookie: buyer.cookie,
      body: { content },
    })
    expect(sent.status).toBe(201)

    const peek = await api('GET', `/api/conversations/${convId}/messages`, { cookie: outsider.cookie })
    expect(peek.status).toBe(403)

    const intrude = await api('POST', `/api/conversations/${convId}/messages`, {
      cookie: outsider.cookie,
      body: { content: '插入一条不该有的消息' },
    })
    expect(intrude.status).toBe(403)

    const guest = await api('GET', `/api/conversations/${convId}/messages`)
    expect(guest.status).toBe(401)

    const asSeller = await api('GET', `/api/conversations/${convId}/messages`, { cookie: seller })
    expect(asSeller.status).toBe(200)
    const body = await asSeller.json()
    expect(body.messages.length).toBe(1)
    expect(body.messages[0].content).toBe(content)
  })
})

// @ac AC-4.4
// @ac AC-5.1
