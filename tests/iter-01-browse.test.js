// 迭代 1 · 逛书与检索（AC-1.1 / AC-1.2 / AC-1.3）
// 全部走原版真实 HTTP 入口，不直接读写数据库、不改原版代码。
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { startServer, stopServer, api, login } from './helpers/server.js'

beforeAll(async () => {
  await startServer()
}, 30000)

afterAll(() => {
  stopServer()
})

async function publishBook(cookie, meta, overrides = {}) {
  const res = await api('POST', '/api/books', {
    cookie,
    body: {
      title: '默认测试书名',
      author: '测试作者',
      publisher: '测试出版社',
      publishYear: 2020,
      categoryId: meta.categories[0].id,
      condition: meta.conditions[0],
      description: '这是一段用于验收测试的图书介绍文字，长度超过十个字。',
      originalPrice: 50,
      price: 20,
      stock: 1,
      shippingFee: 0,
      city: '郑州',
      ...overrides,
    },
  })
  return res
}

describe('迭代 1 · 逛书与检索（AC-1.1 ~ AC-1.3）', () => {
  it('AC-1.1 图书列表只返回在售且库存大于 0 的图书', async () => {
    const meta = await (await api('GET', '/api/meta')).json()
    const seller = await login('seller@shijuan.cn')
    const created = await publishBook(seller, meta, { title: '已下架测试书' })
    expect(created.status).toBe(201)
    const { book } = await created.json()
    const off = await api('POST', `/api/books/${book.id}/off-shelf`, { cookie: seller })
    expect(off.status).toBe(200)

    const res = await api('GET', '/api/books?limit=48')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.total).toBeGreaterThan(0)
    expect(body.items.length).toBe(body.total)
    expect(body.items.map((b) => b.title)).not.toContain('已下架测试书')
    for (const item of body.items) {
      expect(item.status).toBe('on_sale')
      expect(item.stock).toBeGreaterThan(0)
    }
  })

  it('AC-1.2 分类 + 价格区间 + 排序组合筛选只返回满足条件的图书', async () => {
    const meta = await (await api('GET', '/api/meta')).json()
    const all = await (await api('GET', '/api/books?limit=48')).json()
    const slug = meta.categories[0].slug
    const minPrice = 10
    const maxPrice = 200
    const res = await api(
      'GET',
      `/api/books?category=${encodeURIComponent(slug)}&minPrice=${minPrice}&maxPrice=${maxPrice}&sort=price_asc&limit=48`
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.total).toBeGreaterThan(0)
    expect(body.total).toBeLessThan(all.total)
    expect(body.items.length).toBe(body.total)
    for (const book of body.items) {
      expect(book.category.slug).toBe(slug)
      expect(book.price).toBeGreaterThanOrEqual(minPrice)
      expect(book.price).toBeLessThanOrEqual(maxPrice)
      expect(book.status).toBe('on_sale')
    }
    const prices = body.items.map((b) => b.price)
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
  })

  it('AC-1.3 关键词里的 % 与 _ 按字面匹配，不当成通配符', async () => {
    const meta = await (await api('GET', '/api/meta')).json()
    const cookie = await login('seller@shijuan.cn')
    const literal = await publishBook(cookie, meta, { title: '100%手作书' })
    expect(literal.status).toBe(201)
    const other = await publishBook(cookie, meta, { title: '1000天纪念' })
    expect(other.status).toBe(201)

    const res = await api('GET', `/api/books?q=${encodeURIComponent('100%')}&limit=48`)
    expect(res.status).toBe(200)
    const body = await res.json()
    const titles = body.items.map((b) => b.title)
    expect(titles).toContain('100%手作书')
    expect(titles).not.toContain('1000天纪念')

    const under = await api('GET', `/api/books?q=${encodeURIComponent('100_')}&limit=48`)
    expect(under.status).toBe(200)
    const underBody = await under.json()
    expect(underBody.items.map((b) => b.title)).not.toContain('1000天纪念')
  })
})

// @ac AC-1.1
// @ac AC-1.2
// @ac AC-1.3
