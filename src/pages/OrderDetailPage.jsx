import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, Clock, Package, Truck, CheckCircle2, XCircle, RotateCcw, MapPin, Copy,
  MessageCircle, Star, ShieldCheck, AlertCircle, ChevronRight,
} from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../store'
import {
  AfterSaleBadge, Avatar, ConditionBadge, ConfirmDialog, EmptyState, LoadingBlock, Stars, StatusBadge,
} from '../components/Ui'
import {
  AfterSaleModal, PayModal, ResolveAfterSaleModal, ReviewModal, ShipModal,
} from '../components/modals'
import {
  AFTER_SALE_TYPES, ORDER_STATUS, PAYMENT_LABELS, formatDateTime, money, plainMoney,
} from '../utils'

const STATUS_ICONS = {
  pending_payment: Clock,
  pending_shipment: Package,
  shipped: Truck,
  completed: CheckCircle2,
  cancelled: XCircle,
  refunded: RotateCcw,
}

export default function OrderDetailPage() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { refreshSummary } = useAuth()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [justPaid, setJustPaid] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [afterSaleOpen, setAfterSaleOpen] = useState(false)
  const [shipOpen, setShipOpen] = useState(false)
  const [resolveState, setResolveState] = useState({ open: false, action: 'approve' })
  const [actionLoading, setActionLoading] = useState(false)
  const [contactBusy, setContactBusy] = useState(false)

  const load = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true)
    setError('')
    try {
      const d = await api(`/orders/${id}`)
      setOrder(d.order)
    } catch (err) {
      setError(err.message)
      if (showLoading) setOrder(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    window.scrollTo({ top: 0 })
    load(true)
    refreshSummary()
    if (searchParams.get('paid') === '1') {
      setJustPaid(true)
      const next = new URLSearchParams(searchParams)
      next.delete('paid')
      setSearchParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function reloadAfterAction() {
    await load(false)
    refreshSummary()
  }

  async function copyText(text, label = '内容') {
    try {
      await navigator.clipboard.writeText(text)
      toast(`已复制${label}`)
    } catch {
      toast('复制失败，请手动选择文本复制', 'error')
    }
  }

  async function contactOther() {
    if (!order || contactBusy) return
    setContactBusy(true)
    try {
      const body = { bookId: order.items[0].bookId }
      if (!order.isBuyer) body.buyerId = order.buyer.id
      const res = await api('/conversations', { method: 'POST', body })
      navigate(`/messages?c=${res.id}`)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setContactBusy(false)
    }
  }

  async function handleCancel() {
    setActionLoading(true)
    try {
      await api(`/orders/${id}/cancel`, { method: 'POST', body: { reason: '买家主动取消' } })
      toast('订单已取消，库存已释放', 'info')
      setCancelOpen(false)
      await reloadAfterAction()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setActionLoading(false)
    }
  }

  async function handleConfirmReceipt() {
    setActionLoading(true)
    try {
      await api(`/orders/${id}/confirm`, { method: 'POST', body: {} })
      toast('已确认收货，感谢你让这本书继续流动')
      setConfirmOpen(false)
      await reloadAfterAction()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) {
    return <div className="container page-pad"><LoadingBlock text="正在读取订单详情…" minHeight={360} /></div>
  }

  if (error || !order) {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={Package}
          title="没有找到这笔订单"
          text={error || '订单可能不存在，或者你没有查看它的权限。'}
          action={(
            <div className="empty-actions">
              <Link to="/orders" className="btn btn-primary">返回我的订单</Link>
              <Link to="/books" className="btn btn-outline">去逛书</Link>
            </div>
          )}
        />
      </div>
    )
  }

  const meta = ORDER_STATUS[order.status] || { label: order.status, desc: '', tone: 'gray', step: -1 }
  const StatusIcon = STATUS_ICONS[order.status] || Package
  const isBuyer = order.isBuyer
  const isSeller = order.isSeller
  const count = order.items.reduce((s, i) => s + i.quantity, 0)

  const stepDefs = [
    { label: '提交订单', time: order.createdAt, desc: '订单已创建' },
    { label: '付款', time: order.paidAt, desc: order.paidAt ? `${PAYMENT_LABELS[order.paymentMethod] || '在线支付'} · 演示支付` : '等待买家付款' },
    { label: '卖家发货', time: order.shippedAt, desc: order.trackingNo ? `${order.trackingCompany} ${order.trackingNo}` : '等待卖家发货' },
    { label: '收货完成', time: order.completedAt, desc: order.completedAt ? '买家已确认收货' : '等待买家确认收货' },
  ]
  const currentStep = meta.step
  const showStepper = !['cancelled', 'refunded'].includes(order.status)
  const canApplyAfterSale = isBuyer
    && ['pending_shipment', 'shipped', 'completed'].includes(order.status)
    && !(order.afterSale && ['pending', 'approved'].includes(order.afterSale.status))

  const statusDesc = order.status === 'completed' && isBuyer && !order.review
    ? '交易已完成，写一条评价帮助其他书友更安心地做决定。'
    : meta.desc

  return (
    <div className="order-detail-page page-pad-bottom">
      <div className="container">
        <nav className="breadcrumb" aria-label="面包屑">
          <Link to="/">首页</Link><span>/</span>
          {isSeller ? <Link to="/sell?tab=orders">卖家订单</Link> : <Link to="/orders">我的订单</Link>}
          <span>/</span><span className="current">订单详情</span>
        </nav>

        <div className="order-detail-top">
          <Link to={isSeller ? '/sell?tab=orders' : '/orders'} className="back-link"><ArrowLeft size={16} />{isSeller ? '返回卖家订单' : '返回我的订单'}</Link>
          <div className="order-detail-title-row">
            <div>
              <h1 className="page-title">订单详情</h1>
              <button type="button" className="order-no-copy" onClick={() => copyText(order.orderNo, '订单号')} title="复制订单号">
                订单号 {order.orderNo} <Copy size={13} />
              </button>
            </div>
            <StatusBadge status={order.status} />
          </div>
        </div>

        {justPaid && (
          <div className="success-banner">
            <CheckCircle2 size={20} />
            <div><strong>支付成功！</strong><span>已通知卖家发货，后续物流与状态变化会在这里和消息中心更新。</span></div>
          </div>
        )}

        <div className={`order-status-banner tone-${meta.tone}`}>
          <span className="osb-icon"><StatusIcon size={24} /></span>
          <div className="osb-text">
            <strong>{meta.label}</strong>
            <p>{statusDesc}</p>
          </div>
          {order.trackingNo && ['shipped', 'completed'].includes(order.status) && (
            <div className="osb-tracking"><Truck size={15} /><span>{order.trackingCompany}</span><em>{order.trackingNo}</em></div>
          )}
        </div>

        {showStepper && (
          <div className="order-steps">
            {stepDefs.map((s, i) => {
              const done = order.status === 'completed' ? true : i < currentStep
              const current = order.status !== 'completed' && i === currentStep
              return (
                <div key={s.label} className={`order-step ${done ? 'done' : ''} ${current ? 'current' : ''}`}>
                  <div className="order-step-marker">
                    <span>{done ? <CheckCircle2 size={19} /> : i + 1}</span>
                    {i < stepDefs.length - 1 && <i className="order-step-line" />}
                  </div>
                  <div className="order-step-text">
                    <strong>{s.label}</strong>
                    <small>{s.time ? formatDateTime(s.time) : s.desc}</small>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div className="order-detail-layout">
          <div className="order-detail-main">
            {/* 物流与收货 */}
            <section className="od-card">
              <h2><MapPin size={18} />配送与收货信息</h2>
              {order.trackingNo && ['shipped', 'completed'].includes(order.status) ? (
                <div className="od-tracking-box">
                  <span className="od-tracking-icon"><Truck size={20} /></span>
                  <div>
                    <strong>{order.trackingCompany}</strong>
                    <p>运单号：{order.trackingNo}</p>
                    <small>发货时间：{formatDateTime(order.shippedAt)}</small>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => copyText(order.trackingNo, '运单号')}><Copy size={14} />复制单号</button>
                </div>
              ) : (
                <p className="od-muted-line">
                  {order.status === 'pending_payment' && '完成支付后，卖家会尽快安排发货。'}
                  {order.status === 'pending_shipment' && '买家已付款，等待卖家填写物流信息并发货。'}
                  {order.status === 'cancelled' && '订单已取消，没有产生物流。'}
                  {order.status === 'refunded' && (order.afterSale?.type === 'return_refund' ? '售后退货退款已完成。' : '售后退款已完成，无需寄回商品。')}
                </p>
              )}
              <div className="od-address-grid">
                <div>
                  <span>收货人</span>
                  <p><strong>{order.receiver.name}</strong> · {order.receiver.phone}</p>
                </div>
                <div>
                  <span>收货地址</span>
                  <p>{order.receiver.region} {order.receiver.detail}</p>
                </div>
                <div>
                  <span>买家备注</span>
                  <p>{order.buyerNote || '买家没有填写备注'}</p>
                </div>
              </div>
            </section>

            {/* 商品清单 */}
            <section className="od-card">
              <div className="od-card-head">
                <h2><Package size={18} />图书清单</h2>
                <Link to={isBuyer ? `/sellers/${order.seller.id}` : `/sellers/${order.seller.id}`} className="od-party">
                  <Avatar name={(isBuyer ? order.seller : order.buyer).nickname} color={(isBuyer ? order.seller : order.buyer).avatarColor} size={24} square={isBuyer} />
                  <span>{isBuyer ? `卖家：${order.seller.nickname}` : `买家：${order.buyer.nickname}`}</span>
                </Link>
              </div>
              <div className="od-items">
                {order.items.map((item) => (
                  <div key={item.id} className="od-item">
                    <Link to={`/books/${item.bookId}`} className="od-item-cover"><img src={item.coverImage} alt={`《${item.title}》封面`} /></Link>
                    <div className="od-item-info">
                      <Link to={`/books/${item.bookId}`}><h3>{item.title}</h3></Link>
                      <p>{item.author}</p>
                      <ConditionBadge condition={item.condition} soft />
                    </div>
                    <div className="od-item-price"><span>{money(item.price)}</span><small>× {item.quantity}</small></div>
                    <div className="od-item-subtotal">{money(item.price * item.quantity)}</div>
                  </div>
                ))}
              </div>
              <div className="od-items-foot">
                <span>共 {count} 件图书，卖家 {isBuyer ? order.seller.nickname : order.buyer.nickname} 将合并打包发货</span>
                <strong>商品合计 {money(order.goodsAmount)}</strong>
              </div>
            </section>

            {/* 售后 */}
            {order.afterSale && (
              <section className={`od-card od-after-card status-${order.afterSale.status}`}>
                <div className="od-card-head">
                  <h2><RotateCcw size={18} />售后申请</h2>
                  <AfterSaleBadge status={order.afterSale.status} />
                </div>
                <div className="od-after-grid">
                  <div><span>售后类型</span><p>{AFTER_SALE_TYPES[order.afterSale.type]}</p></div>
                  <div><span>申请原因</span><p>{order.afterSale.reason}</p></div>
                  <div><span>申请时间</span><p>{formatDateTime(order.afterSale.createdAt)}</p></div>
                  {order.afterSale.resolvedAt && <div><span>处理时间</span><p>{formatDateTime(order.afterSale.resolvedAt)}</p></div>}
                </div>
                {order.afterSale.description && (
                  <div className="od-after-desc"><span>买家补充描述</span><p>{order.afterSale.description}</p></div>
                )}
                {order.afterSale.reply && (
                  <div className="od-after-reply"><span>卖家处理说明</span><p>{order.afterSale.reply}</p></div>
                )}
                {order.afterSale.status === 'pending' && (
                  isSeller ? (
                    <div className="od-after-actions">
                      <p>买家正在等待处理，同意后订单会立即变为已退款并恢复库存。</p>
                      <div>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setResolveState({ open: true, action: 'reject' })}>拒绝申请</button>
                        <button type="button" className="btn btn-accent btn-sm" onClick={() => setResolveState({ open: true, action: 'approve' })}>同意并退款</button>
                      </div>
                    </div>
                  ) : (
                    <div className="soft-notice">售后申请已提交，等待卖家处理。处理结果会出现在这里，也会通过站内消息通知你。</div>
                  )
                )}
              </section>
            )}

            {/* 评价 */}
            {order.review && (
              <section className="od-card od-review-card">
                <div className="od-card-head">
                  <h2><Star size={18} />我的评价</h2>
                  <span className="od-review-date">{formatDateTime(order.review.createdAt)}</span>
                </div>
                <Stars value={order.review.rating} size={17} showValue />
                <p className="od-review-text">{order.review.content}</p>
                {order.review.tags?.length > 0 && (
                  <div className="review-tags">{order.review.tags.map((t) => <span key={t}>{t}</span>)}</div>
                )}
              </section>
            )}
          </div>

          <aside className="order-detail-aside">
            <div className="summary-card">
              <h3>金额明细</h3>
              <dl className="summary-lines">
                <div><dt>商品合计（{count} 件）</dt><dd>{money(order.goodsAmount)}</dd></div>
                <div><dt>运费{order.shippingFee === 0 ? '（包邮）' : ''}</dt><dd>{order.shippingFee === 0 ? '¥0' : money(order.shippingFee)}</dd></div>
              </dl>
              <div className="summary-total">
                <span>{order.status === 'pending_payment' ? '应付总额' : '实付总额'}</span>
                <strong><small>¥</small>{plainMoney(order.totalAmount)}</strong>
              </div>
              <div className="od-pay-info">
                <span>支付方式</span><strong>{PAYMENT_LABELS[order.paymentMethod] || '在线支付'}（演示）</strong>
              </div>

              <div className="od-actions">
                {isBuyer && order.status === 'pending_payment' && (
                  <>
                    <button type="button" className="btn btn-accent btn-lg btn-block" onClick={() => setPayOpen(true)}>立即支付 {money(order.totalAmount)}</button>
                    <button type="button" className="btn btn-outline btn-block" onClick={() => setCancelOpen(true)}>取消订单</button>
                  </>
                )}
                {isBuyer && order.status === 'pending_shipment' && (
                  <>
                    <div className="od-action-note"><Clock size={15} />已付款，等待卖家发货</div>
                    <button type="button" className="btn btn-primary btn-block" onClick={contactOther} disabled={contactBusy}><MessageCircle size={17} />联系卖家</button>
                    {canApplyAfterSale && <button type="button" className="btn btn-outline btn-block" onClick={() => setAfterSaleOpen(true)}>申请售后</button>}
                  </>
                )}
                {isBuyer && order.status === 'shipped' && (
                  <>
                    <button type="button" className="btn btn-accent btn-lg btn-block" onClick={() => setConfirmOpen(true)}>确认收货</button>
                    <button type="button" className="btn btn-outline btn-block" onClick={contactOther} disabled={contactBusy}><MessageCircle size={17} />联系卖家</button>
                    {canApplyAfterSale && <button type="button" className="btn btn-ghost btn-block" onClick={() => setAfterSaleOpen(true)}>申请售后</button>}
                  </>
                )}
                {isBuyer && order.status === 'completed' && (
                  <>
                    {!order.review && <button type="button" className="btn btn-accent btn-lg btn-block" onClick={() => setReviewOpen(true)}><Star size={17} />评价本次交易</button>}
                    {canApplyAfterSale && <button type="button" className="btn btn-outline btn-block" onClick={() => setAfterSaleOpen(true)}>申请售后</button>}
                    <button type="button" className="btn btn-outline btn-block" onClick={contactOther} disabled={contactBusy}><MessageCircle size={17} />联系卖家</button>
                    <Link to={`/sellers/${order.seller.id}`} className="btn btn-ghost btn-block"><ChevronRight size={16} />再逛逛 TA 的书摊</Link>
                  </>
                )}
                {isBuyer && order.status === 'cancelled' && (
                  <>
                    <div className="od-action-note"><XCircle size={15} />订单已取消，库存已释放</div>
                    <Link to={`/books/${order.items[0].bookId}`} className="btn btn-primary btn-block">再看看这本书</Link>
                    <Link to="/books" className="btn btn-outline btn-block">去逛别的书</Link>
                  </>
                )}
                {isBuyer && order.status === 'refunded' && (
                  <>
                    <div className="od-action-note"><RotateCcw size={15} />订单已退款{order.refundedAt ? ` · ${formatDateTime(order.refundedAt)}` : ''}</div>
                    <button type="button" className="btn btn-outline btn-block" onClick={contactOther} disabled={contactBusy}><MessageCircle size={17} />联系卖家</button>
                    <Link to="/books" className="btn btn-ghost btn-block">去逛别的书</Link>
                  </>
                )}

                {isSeller && order.status === 'pending_shipment' && (
                  <>
                    {order.afterSale?.status === 'pending' && <div className="od-action-note warn"><AlertCircle size={15} />买家发起了售后申请，建议先处理售后</div>}
                    <button type="button" className="btn btn-accent btn-lg btn-block" onClick={() => setShipOpen(true)}><Truck size={17} />立即发货</button>
                    <button type="button" className="btn btn-outline btn-block" onClick={contactOther} disabled={contactBusy}><MessageCircle size={17} />联系买家</button>
                  </>
                )}
                {isSeller && order.status === 'shipped' && (
                  <>
                    <div className="od-action-note"><Truck size={15} />已发货，等待买家确认收货</div>
                    <button type="button" className="btn btn-outline btn-block" onClick={contactOther} disabled={contactBusy}><MessageCircle size={17} />联系买家</button>
                  </>
                )}
                {isSeller && order.status === 'completed' && (
                  <>
                    <div className="od-action-note"><CheckCircle2 size={15} />交易已完成，款项已结算</div>
                    <button type="button" className="btn btn-outline btn-block" onClick={contactOther} disabled={contactBusy}><MessageCircle size={17} />联系买家</button>
                  </>
                )}
                {isSeller && ['pending_payment', 'cancelled', 'refunded'].includes(order.status) && (
                  <>
                    <div className="od-action-note">
                      {order.status === 'pending_payment' && '等待买家完成支付'}
                      {order.status === 'cancelled' && '订单已取消'}
                      {order.status === 'refunded' && '订单已退款'}
                    </div>
                    {order.status !== 'pending_payment' && (
                      <button type="button" className="btn btn-outline btn-block" onClick={contactOther} disabled={contactBusy}><MessageCircle size={17} />联系买家</button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="od-info-card">
              <h3>订单信息</h3>
              <dl>
                <div><dt>订单编号</dt><dd className="copyable" onClick={() => copyText(order.orderNo, '订单号')}>{order.orderNo} <Copy size={12} /></dd></div>
                <div><dt>下单时间</dt><dd>{formatDateTime(order.createdAt)}</dd></div>
                {order.paidAt && <div><dt>付款时间</dt><dd>{formatDateTime(order.paidAt)}</dd></div>}
                {order.shippedAt && <div><dt>发货时间</dt><dd>{formatDateTime(order.shippedAt)}</dd></div>}
                {order.completedAt && <div><dt>完成时间</dt><dd>{formatDateTime(order.completedAt)}</dd></div>}
                {order.cancelledAt && <div><dt>取消时间</dt><dd>{formatDateTime(order.cancelledAt)}</dd></div>}
                {order.refundedAt && <div><dt>退款时间</dt><dd>{formatDateTime(order.refundedAt)}</dd></div>}
                {order.cancelReason && <div><dt>取消原因</dt><dd>{order.cancelReason}</dd></div>}
              </dl>
              <p className="od-info-seal"><ShieldCheck size={14} />{isSeller ? '买家付款后，订单金额计入待结算，确认收货或售后期结束后可提现（演示环境无真实资金流转）。' : '确认收货前，款项由平台托管；遇到问题可在订单内申请售后。'}</p>
            </div>
          </aside>
        </div>
      </div>

      <PayModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        orderIds={[order.id]}
        amount={order.totalAmount}
        onPaid={async () => { setPayOpen(false); setJustPaid(true); await reloadAfterAction() }}
      />
      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
        title="取消这笔订单？"
        description={`取消后，《${order.items[0]?.title}》的库存会立即释放，订单将无法恢复。`}
        confirmText="确认取消订单"
        cancelText="再想想"
        tone="danger"
        loading={actionLoading}
      />
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmReceipt}
        title="确认已经收到图书？"
        description="请确认图书已收到并检查无误。确认后订单将完成，款项结算给卖家，同时可以评价本次交易。"
        confirmText="确认已收到书"
        cancelText="还没有"
        loading={actionLoading}
      />
      <ReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        order={order}
        onDone={async () => { setReviewOpen(false); await reloadAfterAction() }}
      />
      <AfterSaleModal
        open={afterSaleOpen}
        onClose={() => setAfterSaleOpen(false)}
        order={order}
        onDone={async () => { setAfterSaleOpen(false); await reloadAfterAction() }}
      />
      <ShipModal
        open={shipOpen}
        onClose={() => setShipOpen(false)}
        order={order}
        onDone={async () => { setShipOpen(false); await reloadAfterAction() }}
      />
      <ResolveAfterSaleModal
        open={resolveState.open}
        action={resolveState.action}
        afterSale={order.afterSale ? { ...order.afterSale, order: { orderNo: order.orderNo, totalAmount: order.totalAmount } } : null}
        onClose={() => setResolveState((s) => ({ ...s, open: false }))}
        onDone={async () => { setResolveState((s) => ({ ...s, open: false })); await reloadAfterAction() }}
      />
    </div>
  )
}
