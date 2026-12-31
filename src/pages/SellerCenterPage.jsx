import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Plus, Store, BookOpen, Package, Truck, RotateCcw, Pencil, Eye, EyeOff, RefreshCw,
  MessageCircle, ChevronRight, AlertCircle, CheckCircle2, Sparkles, Clock, Star,
} from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../store'
import {
  AfterSaleBadge, Avatar, ConfirmDialog, EmptyState, LoadingBlock, Spinner, StatusBadge,
} from '../components/Ui'
import { ResolveAfterSaleModal, ShipModal } from '../components/modals'
import { AFTER_SALE_TYPES, autoCoverUrl, formatDateTime, money, plainMoney } from '../utils'

const TABS = ['listings', 'orders', 'after-sales']

function SellerOnboarding({ onOpen, opening }) {
  return (
    <div className="seller-onboarding">
      <div className="so-copy">
        <span className="eyebrow">卖家中心</span>
        <h1>把你的书架，<br />变成一间小小旧书店。</h1>
        <p>读过的书不必一直留在书架上。开通书摊后，你可以发布闲置、和买家直接聊品相、在线发货并管理每一笔订单。</p>
        <ul className="so-benefits">
          <li><span><Sparkles size={17} /></span><div><strong>三分钟上架</strong><p>没有实拍图也能生成好看的书封，有图更能让买家安心。</p></div></li>
          <li><span><MessageCircle size={17} /></span><div><strong>直接沟通</strong><p>买家咨询、订单进展、售后处理，都可以在站内消息里说清楚。</p></div></li>
          <li><span><Package size={17} /></span><div><strong>订单清晰</strong><p>待发货、运输中、已完成，每一步都有记录，收款心里有数。</p></div></li>
        </ul>
        <div className="so-actions">
          <button type="button" className="btn btn-accent btn-lg" onClick={onOpen} disabled={opening}>
            {opening ? <Spinner size={18} /> : <Store size={18} />}{opening ? '正在开通…' : '一键开通我的书摊'}
          </button>
          <span>0 门槛 · 免入驻费 · 开通后仍可正常买书</span>
        </div>
      </div>
      <div className="so-art" aria-hidden="true">
        <div className="so-book so-book-1"><img src={autoCoverUrl({ title: '撒哈拉的故事', author: '三毛', publisher: '北京十月文艺出版社', theme: 'sand', style: 'monogram' })} alt="" /></div>
        <div className="so-book so-book-2"><img src={autoCoverUrl({ title: '人类简史', author: '尤瓦尔·赫拉利', publisher: '中信出版社', theme: 'clay', style: 'waves' })} alt="" /></div>
        <div className="so-book so-book-3"><img src={autoCoverUrl({ title: '代码整洁之道', author: '罗伯特·C.马丁', publisher: '人民邮电出版社', theme: 'sky', style: 'grid' })} alt="" /></div>
        <div className="so-tag so-tag-1"><Store size={16} />你的书摊</div>
        <div className="so-tag so-tag-2"><CheckCircle2 size={16} />第一本书已上架</div>
      </div>
    </div>
  )
}

export default function SellerCenterPage() {
  const { user, updateUser, refreshSummary } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const tab = TABS.includes(tabParam) ? tabParam : 'listings'

  const [stats, setStats] = useState(null)
  const [books, setBooks] = useState([])
  const [orders, setOrders] = useState([])
  const [afterSales, setAfterSales] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [opening, setOpening] = useState(false)
  const [listingFilter, setListingFilter] = useState('all')
  const [orderFilter, setOrderFilter] = useState('all')
  const [shipOrder, setShipOrder] = useState(null)
  const [resolveState, setResolveState] = useState({ open: false, afterSale: null, action: 'approve' })
  const [confirmState, setConfirmState] = useState({ open: false, book: null })
  const [actionLoading, setActionLoading] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [contactingId, setContactingId] = useState(null)

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError('')
    try {
      const [statsRes, booksRes, ordersRes, asRes] = await Promise.all([
        api('/seller/stats'), api('/me/books'), api('/orders?role=seller'), api('/after-sales?role=seller'),
      ])
      setStats(statsRes.stats)
      setBooks(booksRes.items || [])
      setOrders(ordersRes.orders || [])
      setAfterSales(asRes.items || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user?.canSell) load(true)
  }, [user?.canSell, load])

  async function openShop() {
    if (opening) return
    setOpening(true)
    try {
      const res = await api('/me/seller', { method: 'POST', body: {} })
      updateUser(res.user, res.summary)
      toast('书摊已开通，发布第一本闲置好书吧')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setOpening(false)
    }
  }

  function switchTab(next) {
    setSearchParams(next === 'listings' ? {} : { tab: next }, { replace: true })
  }

  async function reloadAll() {
    await load(false)
    refreshSummary()
  }

  async function handleRelist(book) {
    if (busyId) return
    setBusyId(book.id)
    try {
      await api(`/books/${book.id}/relist`, { method: 'POST', body: {} })
      toast(`《${book.title}》已重新上架`)
      await reloadAll()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleOffShelf() {
    const book = confirmState.book
    if (!book) return
    setActionLoading(true)
    try {
      await api(`/books/${book.id}/off-shelf`, { method: 'POST', body: {} })
      toast(`《${book.title}》已下架`, 'info')
      setConfirmState({ open: false, book: null })
      await reloadAll()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setActionLoading(false)
    }
  }

  async function contactBuyer(order) {
    if (contactingId) return
    setContactingId(order.id)
    try {
      const res = await api('/conversations', { method: 'POST', body: { bookId: order.items[0].bookId, buyerId: order.buyer.id } })
      navigate(`/messages?c=${res.id}`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setContactingId(null)
    }
  }

  const listingCounts = useMemo(() => ({
    all: books.length,
    on_sale: books.filter((b) => b.status === 'on_sale').length,
    sold: books.filter((b) => b.status === 'sold').length,
    off_shelf: books.filter((b) => b.status === 'off_shelf').length,
  }), [books])

  const filteredBooks = useMemo(() => (
    listingFilter === 'all' ? books : books.filter((b) => b.status === listingFilter)
  ), [books, listingFilter])

  const orderCounts = useMemo(() => ({
    all: orders.length,
    pending_shipment: orders.filter((o) => o.status === 'pending_shipment').length,
    shipped: orders.filter((o) => o.status === 'shipped').length,
    completed: orders.filter((o) => o.status === 'completed').length,
    closed: orders.filter((o) => ['cancelled', 'refunded'].includes(o.status)).length,
  }), [orders])

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders
    if (orderFilter === 'closed') return orders.filter((o) => ['cancelled', 'refunded'].includes(o.status))
    return orders.filter((o) => o.status === orderFilter)
  }, [orders, orderFilter])

  const pendingAfterCount = afterSales.filter((a) => a.status === 'pending').length

  if (!user?.canSell) {
    return (
      <div className="container page-pad">
        <SellerOnboarding onOpen={openShop} opening={opening} />
      </div>
    )
  }

  return (
    <div className="seller-page page-pad-bottom">
      <div className="container">
        <nav className="breadcrumb" aria-label="面包屑">
          <Link to="/">首页</Link><span>/</span><span className="current">卖家中心</span>
        </nav>

        <div className="seller-head">
          <div className="seller-head-id">
            <Avatar name={user.nickname} color={user.avatarColor} size={56} square />
            <div>
              <span className="eyebrow">卖家中心</span>
              <h1>{user.nickname}</h1>
              <p>{user.bio || '把书架上的闲置好书，交给下一位读者。'}</p>
            </div>
          </div>
          <div className="seller-head-actions">
            <Link to={`/sellers/${user.id}`} className="btn btn-outline"><Eye size={16} />查看我的书摊</Link>
            <Link to="/sell/new" className="btn btn-accent"><Plus size={17} />发布新书</Link>
          </div>
        </div>

        {loading && !stats ? (
          <LoadingBlock text="正在整理你的书摊数据…" minHeight={360} />
        ) : error && !stats ? (
          <EmptyState
            icon={AlertCircle} title="卖家中心加载失败" text={error}
            action={<button type="button" className="btn btn-primary" onClick={() => load(true)}>重新加载</button>}
          />
        ) : (
          <>
            <div className="seller-stats">
              <div className="stat-card">
                <span className="stat-icon tone-green"><BookOpen size={19} /></span>
                <div><span>在售图书</span><strong>{stats?.onSale ?? 0}<small> 本</small></strong><em>已售出 {stats?.sold ?? 0} 本 · 已下架 {stats?.offShelf ?? 0} 本</em></div>
              </div>
              <button type="button" className={`stat-card stat-clickable ${stats?.pendingShipment > 0 ? 'highlight' : ''}`} onClick={() => { switchTab('orders'); setOrderFilter('pending_shipment') }}>
                <span className="stat-icon tone-blue"><Truck size={19} /></span>
                <div><span>待发货订单</span><strong>{stats?.pendingShipment ?? 0}<small> 笔</small></strong><em>{stats?.pendingShipment > 0 ? '买家已付款，尽快发货' : '目前没有待发货订单'}</em></div>
              </button>
              <button type="button" className={`stat-card stat-clickable ${pendingAfterCount > 0 ? 'highlight warm' : ''}`} onClick={() => switchTab('after-sales')}>
                <span className="stat-icon tone-amber"><RotateCcw size={19} /></span>
                <div><span>售后待处理</span><strong>{pendingAfterCount}<small> 条</small></strong><em>{pendingAfterCount > 0 ? '买家正在等待你的处理' : '暂无待处理售后'}</em></div>
              </button>
              <div className="stat-card">
                <span className="stat-icon tone-accent"><Sparkles size={19} /></span>
                <div><span>累计成交额</span><strong><small>¥</small>{plainMoney(stats?.revenue ?? 0)}</strong><em>共 {stats?.totalOrders ?? 0} 笔订单 · 售出 {stats?.totalSold ?? 0} 本</em></div>
              </div>
              <div className="stat-card">
                <span className="stat-icon tone-gold"><Star size={19} /></span>
                <div><span>书摊评分</span><strong>{stats?.rating ? stats.rating.toFixed(1) : '—'}<small> 分</small></strong><em>{stats?.reviewCount ?? 0} 条书友评价</em></div>
              </div>
            </div>

            <div className="seller-tabs" role="tablist" aria-label="卖家中心分区">
              <button type="button" role="tab" aria-selected={tab === 'listings'} className={`seller-tab ${tab === 'listings' ? 'active' : ''}`} onClick={() => switchTab('listings')}>
                <BookOpen size={17} />我的书摊<span className="tab-count">{books.length}</span>
              </button>
              <button type="button" role="tab" aria-selected={tab === 'orders'} className={`seller-tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => switchTab('orders')}>
                <Package size={17} />订单管理<span className="tab-count">{orders.length}</span>
                {(orderCounts.pending_shipment > 0) && <span className="tab-count warm">{orderCounts.pending_shipment}</span>}
              </button>
              <button type="button" role="tab" aria-selected={tab === 'after-sales'} className={`seller-tab ${tab === 'after-sales' ? 'active' : ''}`} onClick={() => switchTab('after-sales')}>
                <RotateCcw size={17} />售后处理<span className="tab-count">{afterSales.length}</span>
                {pendingAfterCount > 0 && <span className="tab-count warm">{pendingAfterCount}</span>}
              </button>
            </div>

            {/* 我的书摊 */}
            {tab === 'listings' && (
              <div className="seller-panel">
                <div className="seller-panel-bar">
                  <div className="pill-tabs">
                    {[['all', '全部'], ['on_sale', '在售中'], ['sold', '已售出'], ['off_shelf', '已下架']].map(([key, label]) => (
                      <button key={key} type="button" className={`pill-tab ${listingFilter === key ? 'active' : ''}`} onClick={() => setListingFilter(key)}>
                        {label}<span>{listingCounts[key]}</span>
                      </button>
                    ))}
                  </div>
                  <Link to="/sell/new" className="btn btn-accent btn-sm"><Plus size={15} />发布新书</Link>
                </div>

                {filteredBooks.length === 0 ? (
                  <EmptyState
                    icon={Store}
                    title={books.length === 0 ? '书摊还没有书' : '这个分类下暂时没有图书'}
                    text={books.length === 0 ? '把读完的书拍照上架，让下一位读者继续翻开它。' : '切换其他状态看看，或者发布一本新书。'}
                    action={books.length === 0 ? <Link to="/sell/new" className="btn btn-accent">发布第一本书</Link> : null}
                  />
                ) : (
                  <div className="seller-book-list">
                    {filteredBooks.map((book) => {
                      const statusLabel = book.status === 'on_sale' ? '在售中' : book.status === 'sold' ? '已售罄' : '已下架'
                      const canRelist = book.status === 'off_shelf' && book.stock > 0
                      return (
                        <article key={book.id} className="seller-book-row">
                          <Link to={`/books/${book.id}`} className="seller-book-cover"><img src={book.coverImage} alt={`《${book.title}》封面`} /></Link>
                          <div className="seller-book-info">
                            <div className="seller-book-title-row">
                              <Link to={`/books/${book.id}`}><h3>{book.title}</h3></Link>
                              <span className={`listing-status ls-${book.status}`}>{statusLabel}</span>
                            </div>
                            <p className="seller-book-meta">{book.author} · {book.category.name} · {book.condition}</p>
                            <div className="seller-book-stats">
                              <span className="price"><small>¥</small>{plainMoney(book.price)}</span>
                              <span>库存 {book.stock} 本</span>
                              <span><Eye size={13} />{book.viewCount}</span>
                              <span>收藏 {book.favoriteCount}</span>
                              <span>上架于 {formatDateTime(book.createdAt).slice(0, 10)}</span>
                            </div>
                          </div>
                          <div className="seller-book-actions">
                            <Link to={`/books/${book.id}`} className="btn btn-ghost btn-sm"><Eye size={15} />查看</Link>
                            <Link to={`/sell/edit/${book.id}`} className="btn btn-outline btn-sm"><Pencil size={14} />编辑</Link>
                            {book.status === 'on_sale' && (
                              <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => setConfirmState({ open: true, book })} disabled={busyId === book.id}>
                                <EyeOff size={15} />下架
                              </button>
                            )}
                            {book.status === 'off_shelf' && (
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleRelist(book)} disabled={busyId === book.id || !canRelist} title={canRelist ? '' : '库存为 0，请先编辑补充库存'}>
                                {busyId === book.id ? <Spinner size={14} /> : <RefreshCw size={14} />}重新上架
                              </button>
                            )}
                            {book.status === 'sold' && (
                              <Link to={`/sell/edit/${book.id}`} className="btn btn-outline btn-sm"><RefreshCw size={14} />补库存</Link>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 订单管理 */}
            {tab === 'orders' && (
              <div className="seller-panel">
                <div className="seller-panel-bar">
                  <div className="pill-tabs">
                    {[['all', '全部'], ['pending_shipment', '待发货'], ['shipped', '待收货'], ['completed', '已完成'], ['closed', '已取消 / 已退款']].map(([key, label]) => (
                      <button key={key} type="button" className={`pill-tab ${orderFilter === key ? 'active' : ''}`} onClick={() => setOrderFilter(key)}>
                        {label}<span>{orderCounts[key]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <EmptyState
                    icon={Package}
                    title="这里暂时没有订单"
                    text={orders.length === 0 ? '书卖出去之后，订单会出现在这里。你可以先多发几本好书，让更多书友看见。' : '切换其他状态看看。'}
                    action={orders.length === 0 ? <Link to="/sell/new" className="btn btn-accent">去发布新书</Link> : null}
                  />
                ) : (
                  <div className="order-list">
                    {filteredOrders.map((order) => {
                      const count = order.items.reduce((s, i) => s + i.quantity, 0)
                      return (
                        <article key={order.id} className="order-card seller-order-card">
                          <header className="order-card-head">
                            <div className="order-card-meta">
                              <span>{formatDateTime(order.createdAt)}</span>
                              <span className="order-no">订单号 {order.orderNo}</span>
                            </div>
                            <div className="order-card-status">
                              {order.afterSale?.status === 'pending' && <span className="as-flag">售后处理中</span>}
                              <StatusBadge status={order.status} />
                            </div>
                          </header>
                          <div className="order-seller-row">
                            <div className="order-seller-link">
                              <Avatar name={order.buyer.nickname} color={order.buyer.avatarColor} size={24} />
                              <span>买家：{order.buyer.nickname}</span>
                            </div>
                            <span className="order-seller-sum">共 {count} 件 · 实付 {money(order.totalAmount)}{order.shippingFee > 0 ? `（含运费 ${money(order.shippingFee)}）` : ' · 包邮'}</span>
                          </div>
                          <div className="order-card-body">
                            <div className="order-items">
                              {order.items.map((item) => (
                                <Link key={item.id} to={`/books/${item.bookId}`} className="order-item">
                                  <img src={item.coverImage} alt={`《${item.title}》封面`} />
                                  <div className="order-item-info">
                                    <strong>{item.title}</strong>
                                    <span>{item.author}</span>
                                    <small>{item.condition} · {money(item.price)} × {item.quantity}</small>
                                  </div>
                                </Link>
                              ))}
                            </div>
                            <div className="order-card-total">
                              <span>{order.status === 'pending_payment' ? '待付' : '实收'}</span>
                              <strong>{money(order.totalAmount)}</strong>
                              {order.paidAt && <small>{formatDateTime(order.paidAt)} 付款</small>}
                            </div>
                          </div>
                          {order.buyerNote && (
                            <div className="seller-buyer-note"><strong>买家备注</strong><span>{order.buyerNote}</span></div>
                          )}
                          {['shipped', 'completed'].includes(order.status) && order.trackingNo && (
                            <div className="order-logistics">
                              <Truck size={15} /><span>{order.trackingCompany} · {order.trackingNo}</span>
                              <em><CheckCircle2 size={13} />已发货</em>
                            </div>
                          )}
                          {order.afterSale && (
                            <div className={`order-after-banner ${order.afterSale.status}`}>
                              <span>售后申请：{AFTER_SALE_TYPES[order.afterSale.type]} · {order.afterSale.reason}</span>
                              <AfterSaleBadge status={order.afterSale.status} />
                            </div>
                          )}
                          <footer className="order-card-foot">
                            <div className="order-foot-left">
                              {order.status === 'pending_shipment' && <span className="order-cancel-note"><Clock size={14} />请在打包好后填写物流信息并发货</span>}
                              {order.status === 'completed' && <span className="order-reviewed"><CheckCircle2 size={14} />交易已完成</span>}
                            </div>
                            <div className="order-actions">
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => contactBuyer(order)} disabled={contactingId === order.id}>
                                <MessageCircle size={15} />联系买家
                              </button>
                              <Link to={`/orders/${order.id}`} className="btn btn-outline btn-sm">订单详情</Link>
                              {order.status === 'pending_shipment' && (
                                <button type="button" className="btn btn-accent btn-sm" onClick={() => setShipOrder(order)}>
                                  <Truck size={15} />立即发货
                                </button>
                              )}
                              {order.afterSale?.status === 'pending' && (
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => switchTab('after-sales')}>处理售后</button>
                              )}
                            </div>
                          </footer>
                        </article>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 售后处理 */}
            {tab === 'after-sales' && (
              <div className="seller-panel">
                {afterSales.length === 0 ? (
                  <EmptyState
                    icon={RotateCcw}
                    title="没有售后申请"
                    text="买家发起退款或退货退款时，会出现在这里。及时处理能让书友更安心。"
                  />
                ) : (
                  <div className="after-list">
                    {afterSales.map((as) => (
                      <article key={as.id} className={`after-card status-${as.status}`}>
                        <header className="after-card-head">
                          <div className="after-card-type">
                            <span className={`after-type-tag type-${as.type}`}>{AFTER_SALE_TYPES[as.type]}</span>
                            <strong>{as.reason}</strong>
                          </div>
                          <AfterSaleBadge status={as.status} />
                        </header>
                        <div className="after-card-meta">
                          <span>订单号 {as.order.orderNo}</span>
                          <span>申请于 {formatDateTime(as.createdAt)}</span>
                          <span>订单金额 <strong>{money(as.order.totalAmount)}</strong></span>
                        </div>
                        <div className="after-card-body">
                          <div className="after-buyer">
                            <Avatar name={as.buyer.nickname} color={as.buyer.avatarColor} size={30} />
                            <div>
                              <strong>{as.buyer.nickname}</strong>
                              <span>买家</span>
                            </div>
                          </div>
                          <div className="after-items">
                            {as.orderItems.map((item) => (
                              <div key={item.id} className="after-item">
                                <img src={item.coverImage} alt="" />
                                <div><strong>{item.title}</strong><span>{item.condition} · {money(item.price)} × {item.quantity}</span></div>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="after-desc">
                          <span>买家描述</span>
                          <p>{as.description || '买家没有填写补充描述。'}</p>
                        </div>
                        {as.status !== 'pending' && (
                          <div className="after-result">
                            <div>
                              <span>{as.status === 'approved' ? '已同意退款' : '已拒绝申请'} · {formatDateTime(as.resolvedAt)}</span>
                              <p>{as.reply || '卖家没有填写补充说明。'}</p>
                            </div>
                          </div>
                        )}
                        <footer className="after-card-foot">
                          <Link to={`/orders/${as.orderId}`} className="btn btn-ghost btn-sm">查看订单详情 <ChevronRight size={15} /></Link>
                          {as.status === 'pending' && (
                            <div className="after-actions">
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => setResolveState({ open: true, afterSale: as, action: 'reject' })}>拒绝申请</button>
                              <button type="button" className="btn btn-accent btn-sm" onClick={() => setResolveState({ open: true, afterSale: as, action: 'approve' })}>同意并退款</button>
                            </div>
                          )}
                        </footer>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <ShipModal
        open={Boolean(shipOrder)}
        onClose={() => setShipOrder(null)}
        order={shipOrder}
        onDone={async () => { setShipOrder(null); await reloadAll() }}
      />
      <ResolveAfterSaleModal
        open={resolveState.open}
        action={resolveState.action}
        afterSale={resolveState.afterSale}
        onClose={() => setResolveState((s) => ({ ...s, open: false }))}
        onDone={async () => { setResolveState((s) => ({ ...s, open: false })); await reloadAll() }}
      />
      <ConfirmDialog
        open={confirmState.open}
        onClose={() => setConfirmState({ open: false, book: null })}
        onConfirm={handleOffShelf}
        title="下架这本书？"
        description={`下架后，《${confirmState.book?.title || ''}》将不再出现在逛书列表和你的书摊中，已产生的订单不受影响。你可以随时重新上架。`}
        confirmText="确认下架"
        cancelText="再想想"
        tone="danger"
        loading={actionLoading}
      />
    </div>
  )
}
