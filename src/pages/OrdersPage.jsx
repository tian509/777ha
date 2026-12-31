import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Package, Truck, MessageCircle, Star, ChevronRight, AlertCircle, ArrowRight, Clock,
} from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../store'
import {
  AfterSaleBadge, Avatar, ConfirmDialog, StatusBadge, EmptyState, LoadingBlock,
} from '../components/Ui'
import {
  AfterSaleModal, PayModal, ReviewModal,
} from '../components/modals'
import {
  AFTER_SALE_TYPES, ORDER_TABS, ORDER_STATUS, formatDateTime, money,
} from '../utils'

const VALID_TABS = new Set(ORDER_TABS.map((t) => t.key))

export default function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') || 'all'
  const tab = VALID_TABS.has(tabParam) ? tabParam : 'all'
  const navigate = useNavigate()
  const toast = useToast()
  const { user, refreshSummary } = useAuth()

  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [payOrder, setPayOrder] = useState(null)
  const [cancelOrder, setCancelOrder] = useState(null)
  const [confirmOrder, setConfirmOrder] = useState(null)
  const [reviewOrder, setReviewOrder] = useState(null)
  const [afterSaleOrder, setAfterSaleOrder] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [contactingId, setContactingId] = useState(null)

  const load = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true)
    setError('')
    try {
      const d = await api('/orders?role=buyer')
      setOrders(d.orders || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(true)
    refreshSummary()
  }, [load, refreshSummary])

  const counts = useMemo(() => ({
    all: orders.length,
    pending_payment: orders.filter((o) => o.status === 'pending_payment').length,
    pending_shipment: orders.filter((o) => o.status === 'pending_shipment').length,
    shipped: orders.filter((o) => o.status === 'shipped').length,
    to_review: orders.filter((o) => o.status === 'completed' && !o.review).length,
    completed: orders.filter((o) => o.status === 'completed').length,
    after_sale: orders.filter((o) => o.afterSale || o.status === 'refunded').length,
  }), [orders])

  const filtered = useMemo(() => {
    if (tab === 'all') return orders
    if (tab === 'to_review') return orders.filter((o) => o.status === 'completed' && !o.review)
    if (tab === 'after_sale') return orders.filter((o) => o.afterSale || o.status === 'refunded')
    return orders.filter((o) => o.status === tab)
  }, [orders, tab])

  function switchTab(key) {
    setSearchParams(key === 'all' ? {} : { tab: key }, { replace: true })
  }

  async function refreshAfterAction() {
    await load(false)
    refreshSummary()
  }

  async function handleCancel() {
    if (!cancelOrder) return
    setActionLoading(true)
    try {
      await api(`/orders/${cancelOrder.id}/cancel`, { method: 'POST', body: { reason: '买家主动取消' } })
      toast('订单已取消，库存已释放', 'info')
      setCancelOrder(null)
      await refreshAfterAction()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleConfirmReceipt() {
    if (!confirmOrder) return
    setActionLoading(true)
    try {
      await api(`/orders/${confirmOrder.id}/confirm`, { method: 'POST', body: {} })
      toast('已确认收货，快去评价一下这次交易吧')
      setConfirmOrder(null)
      await refreshAfterAction()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setActionLoading(false)
    }
  }

  async function contactSeller(order) {
    if (contactingId) return
    setContactingId(order.id)
    try {
      const res = await api('/conversations', { method: 'POST', body: { bookId: order.items[0].bookId } })
      navigate(`/messages?c=${res.id}`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setContactingId(null)
    }
  }

  const emptyText = {
    all: '还没有订单。去旧书市集挑一本喜欢的书，开启第一次交易吧。',
    pending_payment: '没有待付款的订单。',
    pending_shipment: '没有等待卖家发货的订单。',
    shipped: '没有正在路上的图书。',
    to_review: '没有待评价的订单，感谢你认真对待每一次交易。',
    completed: '还没有已完成的订单。',
    after_sale: '没有售后或退款记录，愿你收到的每一本书都称心。',
  }

  return (
    <div className="orders-page page-pad-bottom">
      <div className="container">
        <nav className="breadcrumb" aria-label="面包屑">
          <Link to="/">首页</Link><span>/</span><Link to="/me">个人中心</Link><span>/</span><span className="current">我的订单</span>
        </nav>
        <div className="page-title-row">
          <div>
            <h1 className="page-title">我的订单</h1>
            <p className="page-subtitle">从下单、发货到收货与评价，每一笔交易的状态都在这里。</p>
          </div>
          {user?.canSell && (
            <Link to="/sell?tab=orders" className="btn btn-outline btn-sm">卖家订单管理 <ChevronRight size={15} /></Link>
          )}
        </div>

        <div className="order-tabs" role="tablist" aria-label="订单状态">
          {ORDER_TABS.map((t) => (
            <button
              key={t.key} type="button" role="tab" aria-selected={tab === t.key}
              className={`order-tab ${tab === t.key ? 'active' : ''}`}
              onClick={() => switchTab(t.key)}
            >
              {t.label}
              {counts[t.key] > 0 && <span className={`order-tab-count ${t.key === 'to_review' || t.key === 'pending_payment' || t.key === 'shipped' ? 'warm' : ''}`}>{counts[t.key]}</span>}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingBlock text="正在读取订单…" minHeight={320} />
        ) : error ? (
          <EmptyState
            icon={AlertCircle} title="订单加载失败" text={error}
            action={<button type="button" className="btn btn-primary" onClick={() => load(true)}>重新加载</button>}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Package}
            title={tab === 'all' ? '还没有订单' : '这里暂时是空的'}
            text={emptyText[tab]}
            action={tab === 'all' ? <Link to="/books" className="btn btn-accent btn-lg">去逛书 <ArrowRight size={17} /></Link> : <button type="button" className="btn btn-outline" onClick={() => switchTab('all')}>查看全部订单</button>}
          />
        ) : (
          <div className="order-list">
            {filtered.map((order) => {
              const count = order.items.reduce((s, i) => s + i.quantity, 0)
              const canApplyAfterSale = ['pending_shipment', 'shipped', 'completed'].includes(order.status)
                && !(order.afterSale && ['pending', 'approved'].includes(order.afterSale.status))
              return (
                <article key={order.id} className="order-card">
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
                    <Link to={`/sellers/${order.seller.id}`} className="order-seller-link">
                      <Avatar name={order.seller.nickname} color={order.seller.avatarColor} size={24} square />
                      <span>{order.seller.nickname}</span><ChevronRight size={14} />
                    </Link>
                    <span className="order-seller-sum">共 {count} 件 · {order.shippingFee === 0 ? '包邮' : `含运费 ${money(order.shippingFee)}`}</span>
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
                      <span>{order.status === 'pending_payment' ? '应付' : '实付'}</span>
                      <strong>{money(order.totalAmount)}</strong>
                      {order.paidAt && <small>{formatDateTime(order.paidAt)} 支付</small>}
                    </div>
                  </div>

                  {['shipped', 'completed'].includes(order.status) && order.trackingNo && (
                    <div className="order-logistics">
                      <Truck size={15} />
                      <span>{order.trackingCompany} · {order.trackingNo}</span>
                      {order.status === 'shipped' && <em><Clock size={13} />等待收货</em>}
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
                      {order.status === 'cancelled' && <span className="order-cancel-note">订单已取消{order.cancelReason ? `：${order.cancelReason}` : ''}</span>}
                      {order.status === 'pending_payment' && <span className="order-cancel-note">请尽快完成支付，超时未付可取消订单</span>}
                      {order.status === 'shipped' && <span className="order-cancel-note">收到图书并检查无误后，请确认收货</span>}
                      {order.status === 'completed' && order.review && (
                        <span className="order-reviewed"><Star size={14} fill="currentColor" />已评价 {order.review.rating} 星</span>
                      )}
                    </div>
                    <div className="order-actions">
                      {order.status === 'pending_payment' && (
                        <>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setCancelOrder(order)}>取消订单</button>
                          <Link to={`/orders/${order.id}`} className="btn btn-ghost btn-sm">订单详情</Link>
                          <button type="button" className="btn btn-accent btn-sm" onClick={() => setPayOrder(order)}>去支付</button>
                        </>
                      )}
                      {['pending_shipment', 'shipped'].includes(order.status) && (
                        <>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => contactSeller(order)} disabled={contactingId === order.id}>
                            <MessageCircle size={15} />联系卖家
                          </button>
                          {canApplyAfterSale && <button type="button" className="btn btn-outline btn-sm" onClick={() => setAfterSaleOrder(order)}>申请售后</button>}
                          {order.status === 'pending_shipment' && <Link to={`/orders/${order.id}`} className="btn btn-outline btn-sm">订单详情</Link>}
                          {order.status === 'shipped' && (
                            <button type="button" className="btn btn-accent btn-sm" onClick={() => setConfirmOrder(order)}>确认收货</button>
                          )}
                        </>
                      )}
                      {order.status === 'completed' && (
                        <>
                          {canApplyAfterSale && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAfterSaleOrder(order)}>申请售后</button>}
                          <Link to={`/orders/${order.id}`} className="btn btn-outline btn-sm">订单详情</Link>
                          {!order.review && <button type="button" className="btn btn-accent btn-sm" onClick={() => setReviewOrder(order)}>去评价</button>}
                        </>
                      )}
                      {['cancelled', 'refunded'].includes(order.status) && (
                        <>
                          {order.status === 'refunded' && (
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => contactSeller(order)} disabled={contactingId === order.id}>
                              <MessageCircle size={15} />联系卖家
                            </button>
                          )}
                          <Link to={`/orders/${order.id}`} className="btn btn-outline btn-sm">订单详情</Link>
                        </>
                      )}
                    </div>
                  </footer>
                </article>
              )
            })}
          </div>
        )}
      </div>

      <PayModal
        open={Boolean(payOrder)}
        onClose={() => setPayOrder(null)}
        orderIds={payOrder ? [payOrder.id] : []}
        amount={payOrder?.totalAmount || 0}
        onPaid={async () => { setPayOrder(null); await refreshAfterAction() }}
      />
      <ConfirmDialog
        open={Boolean(cancelOrder)}
        onClose={() => setCancelOrder(null)}
        onConfirm={handleCancel}
        title="取消这笔订单？"
        description={`取消后，《${cancelOrder?.items?.[0]?.title || '图书'}》的库存会立即释放，订单将无法恢复。`}
        confirmText="确认取消订单"
        cancelText="再想想"
        tone="danger"
        loading={actionLoading}
      />
      <ConfirmDialog
        open={Boolean(confirmOrder)}
        onClose={() => setConfirmOrder(null)}
        onConfirm={handleConfirmReceipt}
        title="确认已经收到图书？"
        description="请确认图书已收到并检查无误。确认后订单将完成，款项结算给卖家，同时可以评价本次交易。"
        confirmText="确认已收到书"
        cancelText="还没有"
        loading={actionLoading}
      />
      <ReviewModal
        open={Boolean(reviewOrder)}
        onClose={() => setReviewOrder(null)}
        order={reviewOrder}
        onDone={async () => { setReviewOrder(null); await refreshAfterAction() }}
      />
      <AfterSaleModal
        open={Boolean(afterSaleOrder)}
        onClose={() => setAfterSaleOrder(null)}
        order={afterSaleOrder}
        onDone={async () => { setAfterSaleOrder(null); await refreshAfterAction() }}
      />
    </div>
  )
}
