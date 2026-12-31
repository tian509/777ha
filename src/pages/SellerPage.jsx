import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertCircle, ArrowLeft, BadgeCheck, CalendarDays, MapPin, Quote, Store,
} from 'lucide-react'
import { api } from '../api'
import BookCard from '../components/BookCard'
import {
  Avatar, EmptyState, LoadingBlock, SectionHeading, Stars,
} from '../components/Ui'
import { formatDate } from '../utils'

export default function SellerPage() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    setData(null)
    api(`/sellers/${id}`)
      .then((res) => { if (alive) setData(res) })
      .catch((err) => { if (alive) setError(err.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [id])

  if (loading) {
    return <div className="container page-pad"><LoadingBlock text="正在走向这间书摊…" minHeight={360} /></div>
  }

  if (error || !data) {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={AlertCircle}
          title="书摊暂时打不开"
          text={error || '没有找到这个书摊，可能主理人正在整理书架。'}
          action={<Link to="/books" className="btn btn-primary"><ArrowLeft size={16} />去逛其他好书</Link>}
        />
      </div>
    )
  }

  const { seller, books, reviews } = data
  const joined = formatDate(seller.createdAt)

  return (
    <div className="store-page">
      <section className="store-hero">
        <div className="container">
          <nav className="breadcrumb store-breadcrumb" aria-label="面包屑">
            <Link to="/">首页</Link><span>/</span><Link to="/books">逛书</Link><span>/</span>
            <span className="current">{seller.nickname}的书摊</span>
          </nav>

          <div className="store-hero-card">
            <div className="store-identity">
              <Avatar name={seller.nickname} color={seller.avatarColor} size={84} square />
              <div className="store-identity-text">
                <span className="eyebrow">书摊主理人 · BOOKSTALL</span>
                <h1>{seller.nickname}</h1>
                <p className="store-meta">
                  <span><MapPin size={14} />{seller.city || '远方'}</span>
                  <span><CalendarDays size={14} />{joined} 入驻</span>
                  <span><BadgeCheck size={14} />已实名开通书摊</span>
                </p>
                <p className="store-bio">
                  {seller.bio || '这位主理人还没有写下书摊介绍，但每一本书都会被认真擦净、仔细打包。'}
                </p>
              </div>
            </div>

            <div className="store-stats">
              <div>
                <strong>{seller.rating > 0 ? seller.rating.toFixed(1) : '—'}</strong>
                <span>综合评分</span>
              </div>
              <div>
                <strong>{seller.completedCount}</strong>
                <span>已成交订单</span>
              </div>
              <div>
                <strong>{seller.onSaleCount}</strong>
                <span>在售好书</span>
              </div>
              <div>
                <strong>{seller.reviewCount}</strong>
                <span>收到评价</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container page-pad store-body">
        <section className="store-section">
          <SectionHeading
            eyebrow="正在出售"
            title={`${seller.nickname} 的在售好书`}
            subtitle={books.length > 0 ? `共 ${books.length} 本，均支持站内担保交易与买前咨询。` : '书架暂时空了，过些天再来看看。'}
            action={<Link to="/books" className="text-link">继续逛全部旧书</Link>}
          />
          {books.length === 0 ? (
            <EmptyState
              icon={Store}
              title="书摊暂时没有在售的书"
              text="主理人可能正在整理下一批旧书，不如先去别的书摊逛逛。"
              action={<Link to="/books" className="btn btn-primary">去逛书</Link>}
            />
          ) : (
            <div className="book-grid cols-4">
              {books.map((b) => <BookCard key={b.id} book={b} showSeller={false} />)}
            </div>
          )}
        </section>

        <section className="store-section store-reviews">
          <SectionHeading
            eyebrow="买家怎么说"
            title="来自书友的真实评价"
            subtitle="以下评价均来自已完成的订单。"
          />
          {reviews.length === 0 ? (
            <EmptyState
              icon={Quote}
              title="还没有买家留下评价"
              text="成为第一位在这间书摊下单的书友吧。"
              compact
            />
          ) : (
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
                      <span>{formatDate(r.createdAt)} · 购买了《{r.book.title}》</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
