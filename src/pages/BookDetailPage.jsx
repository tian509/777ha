import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Heart, ShoppingBag, MessageCircle, Truck, ShieldCheck, MapPin, Store,
  Minus, Plus, Pencil, Sparkles, Clock, BadgeCheck, ArrowRight, BookOpen,
} from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../store'
import BookCard from '../components/BookCard'
import {
  Avatar, ConditionBadge, EmptyState, PageLoading, SectionHeading, Stars,
} from '../components/Ui'
import { categoryMeta, formatDate, money, plainMoney } from '../utils'

export default function BookDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, refreshSummary, applySummary } = useAuth()
  const toast = useToast()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeImage, setActiveImage] = useState('')
  const [qty, setQty] = useState(1)
  const [fav, setFav] = useState(false)
  const [favBusy, setFavBusy] = useState(false)
  const [cartBusy, setCartBusy] = useState(false)
  const [contactBusy, setContactBusy] = useState(false)
  const autoContactRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    autoContactRef.current = false
    window.scrollTo({ top: 0, behavior: 'auto' })
    api(`/books/${id}`)
      .then((d) => {
        if (cancelled) return
        setData(d)
        setActiveImage(d.book.coverImage)
        setQty(1)
        setFav(Boolean(d.book.favorited))
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err.message)
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [id])

  useEffect(() => {
    if (data?.book?.title) document.title = `${data.book.title} · 拾卷`
    return () => { document.title = '拾卷 · 让好书再读一次' }
  }, [data?.book?.title])

  const book = data?.book

  const contactSeller = useCallback(async (bookId) => {
    setContactBusy(true)
    try {
      const res = await api('/conversations', { method: 'POST', body: { bookId } })
      navigate(`/messages?c=${res.id}`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setContactBusy(false)
    }
  }, [navigate, toast])

  // 从登录页带 contact=1 返回时，自动发起会话
  useEffect(() => {
    if (searchParams.get('contact') !== '1') return
    if (!user || !data || loading) return
    if (autoContactRef.current) return
    autoContactRef.current = true
    if (data.viewerIsOwner) {
      setSearchParams({}, { replace: true })
      return
    }
    setSearchParams({}, { replace: true })
    contactSeller(data.book.id)
  }, [searchParams, user, data, loading, contactSeller, setSearchParams])

  function goLogin(redirect) {
    toast('登录后就可以继续啦', 'info')
    navigate(`/login?redirect=${encodeURIComponent(redirect)}`)
  }

  async function toggleFav() {
    if (!user) return goLogin(`/books/${id}`)
    if (favBusy) return
    setFavBusy(true)
    try {
      if (fav) {
        await api(`/favorites/${book.id}`, { method: 'DELETE' })
        setFav(false)
        toast('已取消收藏', 'info')
      } else {
        await api('/favorites', { method: 'POST', body: { bookId: book.id } })
        setFav(true)
        toast('已加入收藏，之后可以在「我的收藏」里找到它')
      }
      refreshSummary()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setFavBusy(false)
    }
  }

  async function addToCart() {
    if (!user) return goLogin(`/books/${id}`)
    if (cartBusy) return
    if (qty > book.stock) return toast(`库存仅剩 ${book.stock} 本`, 'error')
    setCartBusy(true)
    try {
      const res = await api('/cart', { method: 'POST', body: { bookId: book.id, quantity: qty } })
      applySummary(res.summary)
      refreshSummary()
      toast(`已加入购物车 · ${qty} 本《${book.title}》`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setCartBusy(false)
    }
  }

  function buyNow() {
    const target = `/checkout?type=buy&bookId=${book.id}&qty=${qty}`
    if (!user) return goLogin(target)
    if (book.stock <= 0) return toast('这本书暂时没有库存了', 'error')
    navigate(target)
  }

  function onContact() {
    if (!user) return goLogin(`/books/${id}?contact=1`)
    contactSeller(book.id)
  }

  if (loading) return <PageLoading text="正在翻开这本书…" />
  if (error || !data || !book) {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={BookOpen}
          title="没有找到这本书"
          text={error || '它可能已经下架或被主人带回家了，去逛逛别的书吧。'}
          action={<Link to="/books" className="btn btn-primary">去逛书</Link>}
        />
      </div>
    )
  }

  const { reviews, reviewSummary, similar, viewerIsOwner } = data
  const onSale = book.status === 'on_sale' && book.stock > 0
  const discount = book.originalPrice > book.price ? plainMoney(Number(book.originalPrice) - Number(book.price)) : null
  const discountRate = book.originalPrice > book.price ? (Number(book.price) / Number(book.originalPrice)) * 10 : null
  const catMeta = categoryMeta(book.category.slug)
  const images = book.images?.length ? book.images : [book.coverImage]
  const heroImg = activeImage || book.coverImage
  const stockLow = onSale && book.stock <= 2

  return (
    <div className="detail-page">
      <div className="container">
        <nav className="breadcrumb detail-breadcrumb" aria-label="面包屑">
          <Link to="/">首页</Link><span>/</span>
          <Link to="/books">逛书</Link><span>/</span>
          <Link to={`/books?category=${book.category.slug}`}>{book.category.name}</Link><span>/</span>
          <span className="current">{book.title}</span>
        </nav>

        <div className="detail-top">
          {/* 图片区 */}
          <div className="detail-gallery">
            <div className="detail-main-image">
              <img src={heroImg} alt={`《${book.title}》${images.length > 1 ? '实拍图' : '封面'}`} />
              {!onSale && <div className="detail-sold-mask"><span>{book.status === 'sold' ? '已售罄' : '已下架'}</span></div>}
              {images.length > 1 && <span className="gallery-count">{Math.max(0, images.indexOf(heroImg)) + 1} / {images.length}</span>}
            </div>
            {images.length > 1 && (
              <div className="detail-thumbs">
                {images.map((img, i) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    className={`detail-thumb ${heroImg === img ? 'active' : ''}`}
                    onClick={() => setActiveImage(img)}
                    aria-label={`查看第 ${i + 1} 张图片`}
                  >
                    <img src={img} alt="" />
                  </button>
                ))}
              </div>
            )}
            <p className="gallery-hint">
              {images.length > 1 ? '以上为卖家上传的实拍图，品相请结合描述判断' : '此封面由拾卷根据书名与作者自动生成，卖家暂未上传实拍图，可在聊天中索要'}
            </p>
          </div>

          {/* 信息区 */}
          <div className="detail-info">
            <div className="detail-tags">
              <span className="tag tag-cat" style={{ backgroundColor: catMeta.bg, color: catMeta.ink }}>{book.category.name}</span>
              <ConditionBadge condition={book.condition} />
              {book.featured && <span className="tag tag-featured"><Sparkles size={12} />编辑精选</span>}
              {!onSale && <span className="tag tag-off">{book.status === 'sold' ? '已售罄' : '已下架'}</span>}
            </div>
            <h1 className="detail-title">{book.title}</h1>
            <p className="detail-author">
              <span>{book.author} 著</span>
              {book.publisher && <><i /> <span>{book.publisher}</span></>}
              {book.publishYear && <><i /> <span>{book.publishYear} 年</span></>}
            </p>

            <div className="detail-price-box">
              <div className="detail-price-main">
                <span className="detail-price"><small>¥</small>{plainMoney(book.price)}</span>
                {book.originalPrice ? <s>原价 ¥{plainMoney(book.originalPrice)}</s> : null}
                {discount && <span className="save-chip">省 ¥{discount} · 约 {discountRate.toFixed(1)} 折</span>}
              </div>
              <div className="detail-price-sub">
                <span><Truck size={15} />{book.shippingFee === 0 ? '包邮到家' : `运费 ${money(book.shippingFee)}`}</span>
                <span><MapPin size={15} />{book.city || book.seller.city || '卖家所在城市'}</span>
                {onSale && <span className={stockLow ? 'stock-low' : ''}>库存 {book.stock} 本{stockLow ? ' · 仅剩少量' : ''}</span>}
              </div>
            </div>

            <div className="condition-card">
              <span className="condition-card-icon"><Sparkles size={18} /></span>
              <div>
                <strong>品相说明 · {book.condition}</strong>
                <p>{book.conditionNote || '卖家暂未补充品相说明，可以在聊天中进一步确认书页、笔记与配件情况。'}</p>
              </div>
            </div>

            <dl className="detail-meta-grid">
              <div><dt>出版社</dt><dd>{book.publisher || '未填写'}</dd></div>
              <div><dt>出版年份</dt><dd>{book.publishYear ? `${book.publishYear} 年` : '未填写'}</dd></div>
              <div><dt>所在城市</dt><dd>{book.city || book.seller.city || '未填写'}</dd></div>
              <div><dt>浏览次数</dt><dd>{book.viewCount} 次</dd></div>
            </dl>

            {onSale && !viewerIsOwner && (
              <div className="detail-buy-row">
                <div className="qty-stepper" aria-label="购买数量">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="减少数量"><Minus size={15} /></button>
                  <span>{qty}</span>
                  <button type="button" onClick={() => setQty((q) => Math.min(book.stock, q + 1))} disabled={qty >= book.stock} aria-label="增加数量"><Plus size={15} /></button>
                </div>
                <button type="button" className="btn btn-outline btn-lg flex-1" onClick={addToCart} disabled={cartBusy}>
                  <ShoppingBag size={18} />加入购物车
                </button>
                <button type="button" className="btn btn-accent btn-lg flex-1" onClick={buyNow}>立即购买</button>
              </div>
            )}

            <div className="detail-secondary-row">
              {viewerIsOwner ? (
                <>
                  <Link to={`/sell/edit/${book.id}`} className="btn btn-primary flex-1"><Pencil size={16} />编辑这本书</Link>
                  <Link to="/sell" className="btn btn-outline flex-1"><Store size={16} />前往卖家中心</Link>
                </>
              ) : (
                <>
                  <button type="button" className={`btn btn-soft flex-1 ${fav ? 'is-fav' : ''}`} onClick={toggleFav} disabled={favBusy}>
                    <Heart size={17} fill={fav ? 'currentColor' : 'none'} />{fav ? '已收藏' : '收藏'}
                  </button>
                  <button type="button" className="btn btn-outline flex-1" onClick={onContact} disabled={contactBusy}>
                    <MessageCircle size={17} />{contactBusy ? '正在打开会话…' : '联系卖家咨询'}
                  </button>
                </>
              )}
            </div>

            {!onSale && !viewerIsOwner && (
              <div className="detail-unavailable">
                <Clock size={17} />
                <span>{book.status === 'sold' ? '这本书已经被其他书友带回家了。' : '卖家暂时把这本书下架了。'}你可以进店看看其他在售好书，或联系卖家询问是否还会上架。</span>
              </div>
            )}

            <div className="detail-trust-row">
              <span><ShieldCheck size={16} />担保交易</span>
              <span><Truck size={16} />订单物流可追踪</span>
              <span><BadgeCheck size={16} />确认收货后结算</span>
            </div>
          </div>
        </div>

        {/* 正文 + 侧栏 */}
        <div className="detail-body">
          <div className="detail-main-col">
            <section className="detail-section">
              <h2>内容简介</h2>
              <p className="detail-desc">{book.description}</p>
            </section>

            <section className="detail-section" id="reviews">
              <div className="detail-section-head">
                <h2>买家评价</h2>
                {reviewSummary.count > 0 && (
                  <div className="review-summary">
                    <strong>{reviewSummary.avg.toFixed(1)}</strong>
                    <div>
                      <Stars value={reviewSummary.avg} size={14} />
                      <span>共 {reviewSummary.count} 条已购评价</span>
                    </div>
                  </div>
                )}
              </div>
              {reviews.length === 0 ? (
                <EmptyState
                  compact
                  icon={MessageCircle}
                  title="还没有买家评价"
                  text="这本书还没有完成交易的评价，成为第一位分享阅读感受的书友吧。"
                />
              ) : (
                <div className="review-list">
                  {reviews.map((r) => (
                    <article key={r.id} className="review-item">
                      <div className="review-item-head">
                        <Avatar name={r.buyer.nickname} color={r.buyer.avatarColor} size={38} />
                        <div className="review-item-user">
                          <strong>{r.buyer.nickname}</strong>
                          <span>{formatDate(r.createdAt)} · 已购</span>
                        </div>
                        <Stars value={r.rating} size={14} />
                      </div>
                      <p className="review-item-text">{r.content}</p>
                      {r.tags?.length > 0 && (
                        <div className="review-tags">{r.tags.map((t) => <span key={t}>{t}</span>)}</div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="detail-aside">
            <div className="seller-card">
              <div className="seller-card-top">
                <Avatar name={book.seller.nickname} color={book.seller.avatarColor} size={56} square />
                <div className="seller-card-name">
                  <span className="eyebrow">书摊主理人</span>
                  <Link to={`/sellers/${book.seller.id}`}><h3>{book.seller.nickname}</h3></Link>
                  <p><MapPin size={13} />{book.seller.city || '远方'} · 书摊主理人</p>
                </div>
              </div>
              <p className="seller-card-bio">{book.seller.bio || '这位主理人还没有写下书摊介绍，但每一本书都会认真对待。'}</p>
              <div className="seller-card-stats">
                <div><strong>{book.seller.rating > 0 ? book.seller.rating.toFixed(1) : '—'}</strong><span>综合评分</span></div>
                <div><strong>{book.seller.completedCount}</strong><span>已成交</span></div>
                <div><strong>{book.seller.onSaleCount}</strong><span>在售好书</span></div>
              </div>
              <div className="seller-card-actions">
                <Link to={`/sellers/${book.seller.id}`} className="btn btn-primary flex-1"><Store size={16} />进店逛逛</Link>
                {!viewerIsOwner && (
                  <button type="button" className="btn btn-outline flex-1" onClick={onContact} disabled={contactBusy}>
                    <MessageCircle size={16} />联系卖家
                  </button>
                )}
              </div>
              <p className="seller-card-hint"><Clock size={13} />{book.seller.responseHint || '通常 1 小时内回复'}</p>
            </div>

            <div className="guarantee-card">
              <h3>拾卷交易保障</h3>
              <ul>
                <li><span><BadgeCheck size={17} /></span><div><strong>品相如实描述</strong><p>卖家需对划线、笔记、缺页等情况作出说明，聊天记录可作为凭证。</p></div></li>
                <li><span><ShieldCheck size={17} /></span><div><strong>担保交易流程</strong><p>下单付款后款项由平台托管，确认收货后才会结算给卖家。</p></div></li>
                <li><span><MessageCircle size={17} /></span><div><strong>售后有门可循</strong><p>收到书后如与描述不符，可在订单页发起退款或退货退款申请。</p></div></li>
              </ul>
            </div>
          </aside>
        </div>

        {similar.length > 0 && (
          <section className="detail-similar">
            <SectionHeading
              eyebrow="你可能也会喜欢"
              title="相似好书"
              action={<Link to={`/books?category=${book.category.slug}`} className="text-link">更多{book.category.name} <ArrowRight size={16} /></Link>}
            />
            <div className="book-grid cols-4">
              {similar.map((b) => <BookCard key={b.id} book={b} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
