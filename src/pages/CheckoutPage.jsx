import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  MapPin, Truck, ShieldCheck, ChevronRight, Plus, Check, Pencil, ShoppingBag, Lock,
} from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../store'
import { AddressPickerModal, PayModal } from '../components/modals'
import { Avatar, ConditionBadge, EmptyState, LoadingBlock, Spinner } from '../components/Ui'
import { PAYMENT_METHODS, money, plainMoney } from '../utils'

export default function CheckoutPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { applySummary, refreshSummary } = useAuth()

  const source = searchParams.get('type') === 'cart' ? 'cart' : 'buy'
  const bookId = searchParams.get('bookId')
  const quantity = Number(searchParams.get('qty')) || 1
  const idsParam = searchParams.get('ids') || ''
  const cartItemIds = useMemo(
    () => idsParam.split(',').map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0),
    [idsParam]
  )

  const requestPayload = useMemo(() => (
    source === 'cart' ? { source: 'cart', cartItemIds } : { source: 'buy', bookId: Number(bookId), quantity }
  ), [source, cartItemIds, bookId, quantity])

  const [preview, setPreview] = useState(null)
  const [addresses, setAddresses] = useState([])
  const [selectedAddressId, setSelectedAddressId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [payMethod, setPayMethod] = useState('wechat')
  const [submitting, setSubmitting] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [payState, setPayState] = useState({ open: false, orderIds: [], amount: 0, orders: [] })

  const load = useCallback(async (showLoading = true) => {
    if (source === 'cart' && cartItemIds.length === 0) {
      setError('还没有选择要结算的图书，请先回到购物车勾选。')
      setPreview(null)
      setLoading(false)
      return
    }
    if (source === 'buy' && (!bookId || Number(bookId) <= 0)) {
      setError('缺少要购买的图书信息，请从图书详情页重新发起购买。')
      setPreview(null)
      setLoading(false)
      return
    }
    if (showLoading) setLoading(true)
    setError('')
    try {
      const [prevRes, addrRes] = await Promise.all([
        api('/orders/preview', { method: 'POST', body: requestPayload }),
        api('/addresses'),
      ])
      setPreview(prevRes.preview)
      const list = addrRes.items || []
      setAddresses(list)
      setSelectedAddressId((current) => {
        if (current && list.some((a) => a.id === current)) return current
        return list.find((a) => a.isDefault)?.id || list[0]?.id || null
      })
      if (list.length === 0) setPickerOpen(true)
    } catch (err) {
      setError(err.message)
      setPreview(null)
    } finally {
      setLoading(false)
    }
  }, [source, cartItemIds, bookId, requestPayload])

  useEffect(() => { window.scrollTo({ top: 0 }); load() }, [load])

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || null

  async function submitOrder() {
    if (submitting || !preview) return
    if (!selectedAddressId) {
      toast('请先选择收货地址', 'info')
      setPickerOpen(true)
      return
    }
    setSubmitting(true)
    try {
      const res = await api('/orders', {
        method: 'POST',
        body: { ...requestPayload, addressId: selectedAddressId, note: note.trim(), paymentMethod: payMethod },
      })
      if (res.summary) applySummary(res.summary)
      refreshSummary()
      setPayState({ open: true, orderIds: res.orderIds, amount: res.totalAmount, orders: res.orders || [] })
    } catch (err) {
      toast(err.message, 'error')
      load(false)
    } finally {
      setSubmitting(false)
    }
  }

  function handlePaid() {
    const orderIds = payState.orderIds
    setPayState({ open: false, orderIds: [], amount: 0, orders: [] })
    refreshSummary()
    if (orderIds.length === 1) navigate(`/orders/${orderIds[0]}?paid=1`, { replace: true })
    else navigate('/orders?tab=pending_shipment', { replace: true })
  }

  function handlePayLater() {
    const orderIds = payState.orderIds
    setPayState({ open: false, orderIds: [], amount: 0, orders: [] })
    navigate(orderIds.length === 1 ? `/orders/${orderIds[0]}` : '/orders?tab=pending_payment', { replace: true })
  }

  if (loading && !preview) {
    return (
      <div className="container page-pad">
        <LoadingBlock text="正在核对图书价格与库存…" minHeight={360} />
      </div>
    )
  }

  if (error && !preview) {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={ShoppingBag}
          title="暂时无法结算"
          text={error}
          action={(
            <div className="empty-actions">
              <Link to="/cart" className="btn btn-primary">返回购物车</Link>
              <Link to="/books" className="btn btn-outline">继续逛书</Link>
            </div>
          )}
        />
      </div>
    )
  }

  if (!preview) return null

  return (
    <div className="checkout-page page-pad-bottom">
      <div className="container">
        <nav className="breadcrumb" aria-label="面包屑">
          <Link to="/">首页</Link><span>/</span><Link to="/cart">购物车</Link><span>/</span><span className="current">确认订单</span>
        </nav>
        <div className="page-title-row">
          <div>
            <h1 className="page-title">确认订单</h1>
            <p className="page-subtitle">核对地址与图书清单，提交后进入演示支付步骤。</p>
          </div>
          <div className="checkout-steps" aria-hidden="true">
            <span className="active"><i>1</i>确认订单</span><ChevronRight size={15} /><span><i>2</i>支付</span><ChevronRight size={15} /><span><i>3</i>卖家发货</span>
          </div>
        </div>

        <div className="checkout-layout">
          <div className="checkout-main">
            {/* 地址 */}
            <section className="checkout-card">
              <div className="checkout-card-head">
                <h2><MapPin size={19} />收货地址</h2>
                {addresses.length > 0 && (
                  <button type="button" className="text-btn" onClick={() => setPickerOpen(true)}>
                    <Pencil size={14} />{selectedAddress ? '更换地址' : '选择地址'}
                  </button>
                )}
              </div>
              {selectedAddress ? (
                <div className="checkout-address">
                  <span className="checkout-address-icon"><MapPin size={20} /></span>
                  <div>
                    <p className="checkout-address-name">
                      <strong>{selectedAddress.name}</strong>
                      <span>{selectedAddress.phone}</span>
                      {selectedAddress.isDefault && <em>默认</em>}
                    </p>
                    <p className="checkout-address-detail">{selectedAddress.region} {selectedAddress.detail}</p>
                  </div>
                </div>
              ) : (
                <button type="button" className="checkout-address-empty" onClick={() => setPickerOpen(true)}>
                  <span><Plus size={18} /></span>
                  <div>
                    <strong>还没有收货地址</strong>
                    <p>点击添加收货人、手机号与详细地址，用于本次订单配送。</p>
                  </div>
                </button>
              )}
            </section>

            {/* 清单 */}
            <section className="checkout-card">
              <div className="checkout-card-head">
                <h2><ShoppingBag size={19} />图书清单</h2>
                <span className="checkout-card-hint">共 {preview.itemCount} 件{preview.groups.length > 1 ? ` · 按书摊拆为 ${preview.groups.length} 笔订单` : ''}</span>
              </div>
              <div className="checkout-groups">
                {preview.groups.map((g) => (
                  <div key={g.seller.id} className="checkout-group">
                    <div className="checkout-group-head">
                      <Avatar name={g.seller.nickname} color={g.seller.avatarColor} size={26} square />
                      <Link to={`/sellers/${g.seller.id}`}><strong>{g.seller.nickname}</strong></Link>
                      <span className="checkout-group-ship"><Truck size={14} />{g.shippingFee === 0 ? '包邮' : `运费 ${money(g.shippingFee)}`}</span>
                    </div>
                    {g.items.map((item) => (
                      <div key={item.bookId} className="checkout-item">
                        <Link to={`/books/${item.bookId}`} className="checkout-item-cover">
                          <img src={item.coverImage} alt={`《${item.title}》封面`} />
                        </Link>
                        <div className="checkout-item-info">
                          <Link to={`/books/${item.bookId}`}><h3>{item.title}</h3></Link>
                          <p>{item.author}</p>
                          <ConditionBadge condition={item.condition} soft />
                        </div>
                        <div className="checkout-item-price">
                          <strong>{money(item.price)}</strong>
                          <span>× {item.quantity}</span>
                        </div>
                        <div className="checkout-item-subtotal">{money(item.price * item.quantity)}</div>
                      </div>
                    ))}
                    <div className="checkout-group-foot">
                      <span>{g.seller.nickname} 小计（{g.items.reduce((s, i) => s + i.quantity, 0)} 件）</span>
                      <strong>{money(g.total)}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 备注 */}
            <section className="checkout-card">
              <div className="checkout-card-head">
                <h2><Pencil size={18} />订单备注</h2>
                <span className="checkout-card-hint">选填，卖家可以看到</span>
              </div>
              <textarea
                className="textarea" rows={2} maxLength={200} value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例如：工作日白天没人，请放快递柜；或希望发货前拍照确认品相。"
              />
              <span className="field-counter">{note.length} / 200</span>
            </section>

            {/* 支付方式 */}
            <section className="checkout-card">
              <div className="checkout-card-head">
                <h2><Lock size={18} />支付方式</h2>
                <span className="checkout-card-hint">演示支付</span>
              </div>
              <div className="pay-methods pay-methods-row" role="radiogroup" aria-label="支付方式">
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m.key} type="button" role="radio" aria-checked={payMethod === m.key}
                    className={`pay-method ${payMethod === m.key ? 'active' : ''}`}
                    onClick={() => setPayMethod(m.key)}
                  >
                    <span className={`pay-method-icon pay-${m.key}`}>{m.key === 'wechat' ? '微' : m.key === 'alipay' ? '支' : '卡'}</span>
                    <span className="pay-method-label"><strong>{m.label}</strong><small>{m.hint}</small></span>
                    <span className="pay-radio">{payMethod === m.key && <Check size={13} />}</span>
                  </button>
                ))}
              </div>
              <div className="soft-notice">这是演示环境：提交订单后点击「确认支付」即可模拟付款成功，不会跳转真实支付，也不会产生任何扣款。</div>
            </section>
          </div>

          <aside className="checkout-aside">
            <div className="summary-card">
              <h3>应付明细</h3>
              <dl className="summary-lines">
                <div><dt>商品合计（{preview.itemCount} 件）</dt><dd>{money(preview.goodsTotal)}</dd></div>
                <div><dt>运费合计</dt><dd>{preview.shippingTotal === 0 ? '包邮' : money(preview.shippingTotal)}</dd></div>
                {preview.groups.length > 1 && preview.groups.map((g) => (
                  <div key={g.seller.id} className="summary-subline"><dt>{g.seller.nickname} 运费</dt><dd>{g.shippingFee === 0 ? '包邮' : money(g.shippingFee)}</dd></div>
                ))}
              </dl>
              <div className="summary-total">
                <span>应付总额</span>
                <strong><small>¥</small>{plainMoney(preview.grandTotal)}</strong>
              </div>
              <button type="button" className="btn btn-accent btn-lg btn-block" onClick={submitOrder} disabled={submitting}>
                {submitting ? <Spinner size={18} /> : null}{submitting ? '正在提交订单…' : '提交订单'}
              </button>
              <p className="summary-note"><ShieldCheck size={14} />提交后进入待付款，完成演示支付后卖家才会收到发货提醒</p>
            </div>
            <div className="cart-tip-card">
              <Truck size={18} />
              <div>
                <strong>关于发货与合并</strong>
                <p>同一书摊的图书会合并为一笔订单发货；不同书摊会分别生成订单，可在「我的订单」中逐笔查看物流与状态。</p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <AddressPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedId={selectedAddressId}
        onSelect={(addr) => {
          setAddresses((prev) => (prev.some((a) => a.id === addr.id) ? prev : [...prev, addr]))
          setSelectedAddressId(addr.id)
        }}
      />

      <PayModal
        open={payState.open}
        onClose={handlePayLater}
        title="订单已创建，请完成支付"
        orderIds={payState.orderIds}
        amount={payState.amount}
        onPaid={handlePaid}
      />
    </div>
  )
}
