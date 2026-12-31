// 迭代 2 · 卖家发布与管理图书（AC-2.1 / AC-2.2 / AC-2.3 / AC-2.4）
// 全部走原版真实 HTTP 入口，不直接读写数据库、不改原版代码。
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { startServer, stopServer, api, login } from './helpers/server.js'

beforeAll(async () => {
  await startServer()
}, 30000)

afterAll(() => {
  stopServer()
})

function baseBook(meta, overrides = {}) {
  return {
    title: '发布测试用书',
    author: '测试作者',
    publisher: '测试出版社',
    publishYear: 2021,
    categoryId: meta.categories[0].id,
    condition: meta.conditions[0],
    description: '这是一段用于发布验收测试的图书介绍文字，长度超过十个字。',
    originalPrice: 60,
    price: 25,
    stock: 2,
    shippingFee: 5,
    city: '郑州',
    ...overrides,
  }
}

async function meBooks(cookie) {
  const res = await api('GET', '/api/me/books', { cookie })
  expect(res.status).toBe(200)
  const body = await res.json()
  return body.items
}

describe('迭代 2 · 卖家发布与管理图书（AC-2.1 ~ AC-2.4）', () => {
  it('AC-2.1 已开通卖家发布合法图书成功并出现在列表与我的图书', async () => {
    const meta = await (await api('GET', '/api/meta')).json()
    const seller = await login('seller@shijuan.cn')
    const title = '发布成功唯一书名A1'
    const res = await api('POST', '/api/books', { cookie: seller, body: baseBook(meta, { title }) })
    expect(res.status).toBe(201)
    const { book } = await res.json()
    expect(book.status).toBe('on_sale')
    expect(book.title).toBe(title)

    const pub = await (await api('GET', `/api/books?q=${encodeURIComponent(title)}&limit=48`)).json()
    expect(pub.items.map((b) => b.id)).toContain(book.id)

    const mine = await meBooks(seller)
    expect(mine.map((b) => b.id)).toContain(book.id)
  })

  it('AC-2.2 未登录发布 401、未开通卖家发布 403 且不落库', async () => {
    const meta = await (await api('GET', '/api/meta')).json()
    const title = '未授权尝试发布书B2'

    const guest = await api('POST', '/api/books', { body: baseBook(meta, { title }) })
    expect(guest.status).toBe(401)

    const buyer = await login('buyer@shijuan.cn')
    const asBuyer = await api('POST', '/api/books', { cookie: buyer, body: baseBook(meta, { title }) })
    expect(asBuyer.status).toBe(403)
    const err = await asBuyer.json()
    expect(err.code).toBe('not_seller')

    const pub = await (await api('GET', `/api/books?q=${encodeURIComponent(title)}&limit=48`)).json()
    expect(pub.items.map((b) => b.title)).not.toContain(title)
  })

  it('AC-2.3 发布字段越界一律 400 且不落库', async () => {
    const meta = await (await api('GET', '/api/meta')).json()
    const seller = await login('seller@shijuan.cn')
    const title = '越界测试书C3'
    const badCases = [
      { price: 0 },
      { stock: 0 },
      { stock: 100 },
      { description: '太短了' },
      { condition: '九成新吧' },
    ]
    for (const patch of badCases) {
      const res = await api('POST', '/api/books', {
        cookie: seller,
        body: baseBook(meta, { title, ...patch }),
      })
      expect(res.status, JSON.stringify(patch)).toBe(400)
    }
    const mine = await meBooks(seller)
    expect(mine.map((b) => b.title)).not.toContain(title)
  })

  it('AC-2.4 越权编辑或上下架他人图书被拒 403 且数据不变', async () => {
    const meta = await (await api('GET', '/api/meta')).json()
    const seller = await login('seller@shijuan.cn')
    const seller2 = await login('seller2@shijuan.cn')
    const title = '越权目标书D4'
    const created = await api('POST', '/api/books', { cookie: seller, body: baseBook(meta, { title }) })
    expect(created.status).toBe(201)
    const { book } = await created.json()

    const patch = await api('PATCH', `/api/books/${book.id}`, {
      cookie: seller2,
      body: { title: '被篡改的书名' },
    })
    expect(patch.status).toBe(403)

    const off = await api('POST', `/api/books/${book.id}/off-shelf`, { cookie: seller2 })
    expect(off.status).toBe(403)

    const relist = await api('POST', `/api/books/${book.id}/relist`, { cookie: seller2 })
    expect(relist.status).toBe(403)

    const detail = await (await api('GET', `/api/books/${book.id}`)).json()
    expect(detail.book.title).toBe(title)
    expect(detail.book.status).toBe('on_sale')
  })
})

// @ac AC-2.1
// @ac AC-2.2
// @ac AC-2.3
// @ac AC-2.4
