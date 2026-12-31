import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Search, ArrowRight, Truck, ShieldCheck, MessageCircle, Sparkles, ChevronRight,
  Quote, Camera, Package, Heart, Store,
} from 'lucide-react'
import { api } from '../api'
import BookCard from '../components/BookCard'
import { Avatar, CategoryIcon, LoadingBlock, SectionHeading, Stars } from '../components/Ui'
import { autoCoverUrl, categoryMeta, formatDate } from '../utils'

const HOT_KEYWORDS = ['百年孤独', '人类简史', '算法导论', '设计中的设计', '童书绘本']

const HERO_BOOKS = [
  { title: '设计中的设计', author: '原研哉', publisher: '山东人民出版社', theme: 'cream', style: 'arch', className: 'hero-book-left' },
  { title: '百年孤独', author: '加西亚·马尔克斯', publisher: '南海出版公司', theme: 'mustard', style: 'geometry', className: 'hero-book-main' },
  { title: '深入理解计算机系统', author: '兰德尔·E.布莱恩特', publisher: '机械工业出版社', theme: 'ink', style: 'frame', className: 'hero-book-right' },
]

function HeroArt({ listingCount, sellerCount }) {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="hero-art-glow" />
      <div className="hero-art-ring" />
      <div className="hero-art-dots" />
      {HERO_BOOKS.map((b) => (
        <div key={b.title} className={`hero-book ${b.className}`}>
          <img
            src={autoCoverUrl({ title: b.title, author: b.author, publisher: b.publisher, theme: b.theme, style: b.style })}
            alt=""
          />
        </div>
      ))}
      <div className="hero-stamp">
        <span>拾卷严选</span>
        <strong>好品相</strong>
        <small>如实描述</small>
      </div>
      <div className="hero-note hero-note-top">
        <span className="hero-note-icon"><Sparkles size={15} /></span>
        <div>
          <strong>{listingCount || 30}+ 本</strong>
          <span>好书正在等新主人</span>
        </div>
      </div>
      <div className="hero-note hero-note-bottom">
        <span className="hero-note-avatars">
          <Avatar name="林" color="#1F4638" size={24} />
          <Avatar name="纸" color="#3E5C76" size={24} />
          <Avatar name="澈" color="#4F6B5A" size={24} />
        </span>
        <div>
          <strong>{sellerCount || 4} 家书摊</strong>
          <span>主理人已就位</span>
        </div>
      </div>
    </div>
  )
}

export default function HomePage() {
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = () => {
    setError('')
    api('/home')
      .then(setData)
      .catch((err) => setError(err.message))
  }

  useEffect(() => { load() }, [])

  function submitSearch(e) {
    e.preventDefault()
    const q = keyword.trim()
    navigate(q ? `/books?q=${encodeURIComponent(q)}` : '/books')
  }

  const stats = data?.stats || { listingCount: 0, sellerCount: 0, completedCount: 0, avgRating: 5 }
  const featured = data?.featured?.slice(0, 4) || []
  const newBooks = data?.newBooks?.slice(0, 8) || []
  const categories = data?.categories || []
  const reviews = data?.reviews || []

  return (
    <div className="home-page">
      {/* Hero */}
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="hero-eyebrow"><span className="eyebrow-line" />二手书循环市集<span className="eyebrow-en">SINCE 2026</span></span>
            <h1>好书，值得<br /><em>再读一次。</em></h1>
            <p className="hero-lead">
              在拾卷，每一本旧书都被认真描述、亲手打包。
              逛一逛，聊一聊，用更轻的价格，把下一本想读的书带回家。
            </p>
            <form className="hero-search" onSubmit={submitSearch} role="search">
              <Search size={20} className="hero-search-icon" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜书名、作者或出版社，例如「余华」"
                aria-label="搜索图书"
              />
              <button type="submit" className="btn btn-accent hero-search-btn">找书 <ArrowRight size={17} /></button>
            </form>
            <div className="hero-hot">
              <span>大家都在搜</span>
              {HOT_KEYWORDS.map((k) => (
                <button key={k} type="button" onClick={() => navigate(`/books?q=${encodeURIComponent(k)}`)}>{k}</button>
              ))}
            </div>
            <div className="hero-trust">
              <div className="hero-trust-item"><Truck size={17} /><span>书摊合并运费</span></div>
              <div className="hero-trust-item"><ShieldCheck size={17} /><span>确认收货再结算</span></div>
              <div className="hero-trust-item"><MessageCircle size={17} /><span>买前直接聊品相</span></div>
            </div>
          </div>
          <HeroArt listingCount={stats.listingCount} sellerCount={stats.sellerCount} />
        </div>
      </section>

      {/* 分类 */}
      <section className="section categories-section">
        <div className="container">
          <SectionHeading
            eyebrow="按心情挑一本"
            title="今天，想读点什么？"
            subtitle="从八个品类出发，总有一本正合此刻的心境。"
            action={<Link to="/books" className="text-link">浏览全部图书 <ArrowRight size={16} /></Link>}
          />
          <div className="category-grid">
            {categories.map((c) => {
              const meta = categoryMeta(c.slug)
              return (
                <Link key={c.id} to={`/books?category=${c.slug}`} className="category-card" style={{ '--cat-bg': meta.bg, '--cat-ink': meta.ink }}>
                  <span className="category-icon"><CategoryIcon slug={c.slug} size={24} /></span>
                  <div className="category-info">
                    <strong>{c.name}</strong>
                    <span>{c.tagline}</span>
                  </div>
                  <span className="category-count">{c.count} 本在售</span>
                  <ChevronRight size={18} className="category-arrow" />
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* 编辑精选 */}
      <section className="section featured-section">
        <div className="container">
          <SectionHeading
            eyebrow="编辑精选"
            title="被认真读过，也值得被你拥有"
            subtitle="每一本都由书摊主理人逐本检查、如实描述品相。"
            action={<Link to="/books?sort=recommended" className="text-link">查看全部精选 <ArrowRight size={16} /></Link>}
          />
          {error && !data ? (
            <div className="inline-error">
              <p>{error}</p>
              <button type="button" className="btn btn-outline btn-sm" onClick={load}>重新加载</button>
            </div>
          ) : !data ? (
            <LoadingBlock text="正在整理今日书单…" minHeight={340} />
          ) : (
            <div className="book-grid cols-4">
              {featured.map((book) => <BookCard key={book.id} book={book} />)}
            </div>
          )}
        </div>
      </section>

      {/* 品牌宣言 + 数据 */}
      <section className="manifesto">
        <div className="container manifesto-inner">
          <div className="manifesto-quote">
            <Quote size={34} className="manifesto-quote-icon" />
            <p>一本好书的寿命，<br />比它的第一次阅读更长。</p>
            <span>— 拾卷 · 给旧书找下一位读者</span>
          </div>
          <div className="manifesto-stats">
            <div className="m-stat"><strong>{stats.listingCount}<small>本</small></strong><span>好书在售</span></div>
            <div className="m-stat"><strong>{stats.sellerCount}<small>家</small></strong><span>认真书摊</span></div>
            <div className="m-stat"><strong>{stats.completedCount}<small>笔</small></strong><span>已完成交易</span></div>
            <div className="m-stat"><strong>{Number(stats.avgRating || 5).toFixed(1)}<small>分</small></strong><span>书友平均评分</span></div>
          </div>
        </div>
      </section>

      {/* 新到旧书 */}
      <section className="section new-section">
        <div className="container">
          <SectionHeading
            eyebrow="刚刚上架"
            title="新到旧书"
            subtitle="新书主人们刚把书擦干净、拍好照，来看看有没有你的下一本。"
            action={<Link to="/books?sort=newest" className="text-link">按上架时间逛 <ArrowRight size={16} /></Link>}
          />
          {!data ? (
            <LoadingBlock text="正在上架新书…" minHeight={300} />
          ) : (
            <div className="book-grid cols-4">
              {newBooks.map((book) => <BookCard key={book.id} book={book} />)}
            </div>
          )}
          <div className="center-cta">
            <Link to="/books" className="btn btn-outline btn-lg">继续逛逛全部旧书 <ArrowRight size={17} /></Link>
          </div>
        </div>
      </section>

      {/* 书友评价 */}
      {reviews.length > 0 && (
        <section className="section reviews-section">
          <div className="container">
            <SectionHeading
              eyebrow="真实书友说"
              title="他们在这里，遇见了下一本好书"
              subtitle="每一条评价都来自一笔已完成的订单。"
            />
            <div className="home-review-grid">
              {reviews.map((r) => (
                <article key={r.id} className="home-review-card">
                  <Quote size={26} className="review-quote" />
                  <Stars value={r.rating} size={15} />
                  <p className="review-text">{r.content}</p>
                  <div className="review-footer">
                    <Avatar name={r.buyer.nickname} color={r.buyer.avatarColor} size={36} />
                    <div className="review-user">
                      <strong>{r.buyer.nickname}</strong>
                      <span>购买了《{r.book.title}》 · {formatDate(r.createdAt)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 卖家 CTA */}
      <section className="section seller-cta-section">
        <div className="container">
          <div className="seller-cta">
            <div className="seller-cta-copy">
              <span className="eyebrow">让闲置流动起来</span>
              <h2>书架满了？<br />让读过的书继续旅行。</h2>
              <p>三分钟发布一本旧书，平台不收入驻费。有人咨询时直接聊，售出后在线发货、收款，全程清清楚楚。</p>
              <div className="seller-steps">
                <div className="seller-step"><span><Camera size={19} /></span><div><strong>拍照上架</strong><small>没有实拍图也能生成好看的书封</small></div></div>
                <div className="seller-step"><span><MessageCircle size={19} /></span><div><strong>沟通确认</strong><small>品相、运费、发货时间聊明白</small></div></div>
                <div className="seller-step"><span><Package size={19} /></span><div><strong>发货收款</strong><small>订单状态全程可追踪</small></div></div>
              </div>
              <div className="seller-cta-actions">
                <Link to="/sell" className="btn btn-primary btn-lg"><Store size={18} />开通我的书摊</Link>
                <span><Heart size={14} /> 已有 {stats.sellerCount} 位书摊主理人</span>
              </div>
            </div>
            <div className="seller-cta-art" aria-hidden="true">
              <div className="cta-book cta-book-a">
                <img src={autoCoverUrl({ title: '我与地坛', author: '史铁生', publisher: '人民文学出版社', theme: 'sage', style: 'frame' })} alt="" />
              </div>
              <div className="cta-book cta-book-b">
                <img src={autoCoverUrl({ title: '艺术的故事', author: '贡布里希', publisher: '广西美术出版社', theme: 'clay', style: 'frame' })} alt="" />
              </div>
              <div className="cta-book cta-book-c">
                <img src={autoCoverUrl({ title: '小王子', author: '圣埃克苏佩里', publisher: '人民文学出版社', theme: 'sky', style: 'arch' })} alt="" />
              </div>
              <div className="cta-float-tag"><Sparkles size={15} />闲置好书，值得被认真对待</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
