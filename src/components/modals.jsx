import { useEffect, useState } from 'react'
import { AlertCircle, Check, MapPin, Plus } from 'lucide-react'
import { api } from '../api'
import { useToast } from '../store'
import { Modal, Spinner, StarInput } from './Ui'
import {
  AFTER_SALE_REASONS, AFTER_SALE_TYPES, PAYMENT_METHODS, REVIEW_TAGS, money, plainMoney,
} from '../utils'

function MiniItem({ items }) {
  if (!items || items.length === 0) return null
  const first = items[0]
  return (
    <div className="modal-item-row">
      <img src={first.coverImage} alt="" className="modal-item-cover" />
      <div>
        <strong>{first.title}</strong>
        <span>{first.condition} · {money(first.price)} × {first.quantity}{items.length > 1 ? ` · 共 ${items.length} 种书` : ''}</span>
      </div>
    </div>
  )
}

function FormError({ message }) {
  if (!message) return null
  return <div className="form-error" role="alert"><AlertCircle size={16} /><span>{message}</span></div>
}

// ---------------- 支付 ----------------
export function PayModal({ open, onClose, orderIds = [], amount = 0, title = '完成支付', onPaid }) {
  const toast = useToast()
  const [method, setMethod] = useState('wechat')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) { setMethod('wechat'); setLoading(false); setError('') }
  }, [open])

  async function handlePay() {
    if (loading) return
    setLoading(true)
    setError('')
    try {
      const res = await api('/orders/pay', { method: 'POST', body: { orderIds, paymentMethod: method } })
      toast('支付成功，已通知卖家发货')
      onPaid?.(res)
    } catch (err) {
      setError(err.message)
      toast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      subtitle="演示环境不会产生真实扣款，确认后订单直接进入「待发货」"
      size="sm"
      dismissible={!loading}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>稍后再付</button>
          <button type="button" className="btn btn-accent" onClick={handlePay} disabled={loading || orderIds.length === 0}>
            {loading ? <Spinner size={17} /> : null}{loading ? '正在支付…' : `确认支付 ${money(amount)}`}
          </button>
        </>
      )}
    >
      <div className="pay-amount">
        <span>本次应付</span>
        <strong><small>¥</small>{plainMoney(amount)}</strong>
        <em>{orderIds.length > 1 ? `合并支付 ${orderIds.length} 笔订单` : '1 笔订单'}</em>
      </div>
      <div className="pay-methods" role="radiogroup" aria-label="支付方式">
        {PAYMENT_METHODS.map((m) => (
          <button
            key={m.key}
            type="button"
            role="radio"
            aria-checked={method === m.key}
            className={`pay-method ${method === m.key ? 'active' : ''}`}
            onClick={() => setMethod(m.key)}
          >
            <span className={`pay-method-icon pay-${m.key}`}>{m.key === 'wechat' ? '微' : m.key === 'alipay' ? '支' : '卡'}</span>
            <span className="pay-method-label"><strong>{m.label}</strong><small>{m.hint}</small></span>
            <span className="pay-radio">{method === m.key && <Check size={13} />}</span>
          </button>
        ))}
      </div>
      <FormError message={error} />
    </Modal>
  )
}

// ---------------- 评价 ----------------
export function ReviewModal({ open, onClose, order, onDone }) {
  const toast = useToast()
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState('')
  const [tags, setTags] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) { setRating(5); setContent(''); setTags([]); setError(''); setLoading(false) }
  }, [open])

  function toggleTag(tag) {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length >= 4 ? prev : [...prev, tag]))
  }

  async function handleSubmit() {
    if (loading || !order) return
    const text = content.trim()
    if (text.length < 2) { setError('写几句真实的阅读与交易感受吧（至少 2 个字）'); return }
    if (text.length > 500) { setError('评价内容不能超过 500 字'); return }
    setError('')
    setLoading(true)
    try {
      const res = await api(`/orders/${order.id}/review`, { method: 'POST', body: { rating, content: text, tags } })
      toast('评价已发布，感谢你的认真分享')
      onDone?.(res.review)
    } catch (err) {
      setError(err.message)
      toast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const ratingText = ['', '很不满意', '不太满意', '一般', '满意', '非常满意'][rating]

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title="评价本次交易"
      subtitle="你的评价会展示在图书详情页和卖家书摊，帮助其他书友做决定"
      dismissible={!loading}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>再想想</button>
          <button type="button" className="btn btn-accent" onClick={handleSubmit} disabled={loading}>
            {loading ? <Spinner size={17} /> : null}{loading ? '正在发布…' : '发布评价'}
          </button>
        </>
      )}
    >
      {order && <MiniItem items={order.items} />}
      <div className="review-rating-row">
        <div>
          <span className="field-label">这次交易打几分？</span>
          <StarInput value={rating} onChange={setRating} />
        </div>
        <span className="review-rating-text">{ratingText}</span>
      </div>
      <div className="field">
        <span className="field-label">印象标签 <em>· 最多选 4 个</em></span>
        <div className="tag-picker">
          {REVIEW_TAGS.map((tag) => (
            <button key={tag} type="button" className={`tag-pick ${tags.includes(tag) ? 'active' : ''}`} onClick={() => toggleTag(tag)}>
              {tags.includes(tag) && <Check size={13} />}{tag}
            </button>
          ))}
        </div>
      </div>
      <label className="field">
        <span className="field-label">评价内容</span>
        <textarea
          className="textarea" rows={4} maxLength={500} value={content}
          onChange={(e) => { setContent(e.target.value); if (error) setError('') }}
          placeholder="书收到时品相如何？包装和发货速度怎么样？聊聊你的真实感受吧。"
        />
        <span className="field-counter">{content.length} / 500</span>
      </label>
      <FormError message={error} />
    </Modal>
  )
}

// ---------------- 申请售后 ----------------
export function AfterSaleModal({ open, onClose, order, onDone }) {
  const toast = useToast()
  const [type, setType] = useState('refund')
  const [reason, setReason] = useState(AFTER_SALE_REASONS[0])
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      setType('refund')
      setReason(AFTER_SALE_REASONS[0])
      setDescription('')
      setError('')
      setLoading(false)
    }
  }, [open])

  async function handleSubmit() {
    if (loading || !order) return
    if (!reason) { setError('请选择售后原因'); return }
    setError('')
    setLoading(true)
    try {
      const res = await api(`/orders/${order.id}/after-sales`, { method: 'POST', body: { type, reason, description: description.trim() } })
      toast('售后申请已提交，等待卖家处理')
      onDone?.(res.afterSale)
    } catch (err) {
      setError(err.message)
      toast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title="申请售后"
      subtitle="提交后卖家会在卖家中心看到并处理，处理结果会通过站内消息通知你"
      dismissible={!loading}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>取消</button>
          <button type="button" className="btn btn-accent" onClick={handleSubmit} disabled={loading}>
            {loading ? <Spinner size={17} /> : null}{loading ? '正在提交…' : '提交售后申请'}
          </button>
        </>
      )}
    >
      {order && <MiniItem items={order.items} />}
      <div className="field">
        <span className="field-label">售后类型</span>
        <div className="after-type-grid">
          {Object.entries(AFTER_SALE_TYPES).map(([key, label]) => (
            <button
              key={key} type="button" className={`after-type-card ${type === key ? 'active' : ''}`}
              onClick={() => setType(key)}
            >
              <strong>{label}</strong>
              <small>{key === 'refund' ? '无需寄回商品，协商一致后退款' : '需要将书寄回给卖家，卖家收到后退款'}</small>
              <span className="pay-radio">{type === key && <Check size={13} />}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="field">
        <span className="field-label">售后原因</span>
        <select className="select" value={reason} onChange={(e) => setReason(e.target.value)}>
          {AFTER_SALE_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </label>
      <label className="field">
        <span className="field-label">问题描述 <em>· 选填</em></span>
        <textarea
          className="textarea" rows={3} maxLength={300} value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="例如：第 36 页有约十处钢笔划线，与商品描述的「无笔记」不符。"
        />
        <span className="field-counter">{description.length} / 300</span>
      </label>
      <div className="soft-notice">温馨提示：同意退款后订单会变为「已退款」，演示环境不产生真实资金流转。</div>
      <FormError message={error} />
    </Modal>
  )
}

// ---------------- 卖家发货 ----------------
const COURIERS = ['顺丰速运', '中通快递', '圆通速递', '韵达快递', '邮政EMS', '同城自送']

export function ShipModal({ open, onClose, order, onDone }) {
  const toast = useToast()
  const [company, setCompany] = useState('')
  const [trackingNo, setTrackingNo] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) { setCompany(''); setTrackingNo(''); setError(''); setLoading(false) }
  }, [open])

  function pickCompany(name) {
    setCompany(name)
    if (name === '同城自送' && !trackingNo.trim()) setTrackingNo('面交自取')
    if (error) setError('')
  }

  async function handleSubmit() {
    if (loading || !order) return
    if (company.trim().length < 2) { setError('请选择或填写物流公司'); return }
    if (trackingNo.trim().length < 2) { setError('请填写运单号；同城面交可填写「面交自取」'); return }
    setError('')
    setLoading(true)
    try {
      await api(`/orders/${order.id}/ship`, { method: 'POST', body: { trackingCompany: company.trim(), trackingNo: trackingNo.trim() } })
      toast('已发货，买家会收到通知')
      onDone?.()
    } catch (err) {
      setError(err.message)
      toast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title="填写发货信息"
      subtitle="发货后买家可以在订单详情里看到物流信息"
      dismissible={!loading}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>取消</button>
          <button type="button" className="btn btn-accent" onClick={handleSubmit} disabled={loading}>
            {loading ? <Spinner size={17} /> : null}{loading ? '正在发货…' : '确认发货'}
          </button>
        </>
      )}
    >
      {order && <MiniItem items={order.items} />}
      <div className="field">
        <span className="field-label">物流公司</span>
        <div className="tag-picker">
          {COURIERS.map((c) => (
            <button key={c} type="button" className={`tag-pick ${company === c ? 'active' : ''}`} onClick={() => pickCompany(c)}>{c}</button>
          ))}
        </div>
        <input
          className="input" style={{ marginTop: 10 }} type="text" value={company} maxLength={20}
          onChange={(e) => { setCompany(e.target.value); if (error) setError('') }}
          placeholder="或直接填写物流公司名称"
        />
      </div>
      <label className="field">
        <span className="field-label">运单号</span>
        <input
          className="input" type="text" value={trackingNo} maxLength={40}
          onChange={(e) => { setTrackingNo(e.target.value); if (error) setError('') }}
          placeholder="例如：SF1489026317502；同城面交填「面交自取」"
        />
      </label>
      {order?.buyerNote && (
        <div className="soft-notice"><strong>买家备注：</strong>{order.buyerNote}</div>
      )}
      <FormError message={error} />
    </Modal>
  )
}

// ---------------- 处理售后 ----------------
export function ResolveAfterSaleModal({ open, onClose, afterSale, action = 'approve', onDone }) {
  const toast = useToast()
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) { setReply(''); setError(''); setLoading(false) }
  }, [open, afterSale?.id, action])

  async function handleSubmit() {
    if (loading || !afterSale) return
    setError('')
    setLoading(true)
    try {
      await api(`/after-sales/${afterSale.id}/resolve`, { method: 'POST', body: { action, reply: reply.trim() } })
      toast(action === 'approve' ? '已同意售后，订单已退款' : '已拒绝本次售后申请')
      onDone?.()
    } catch (err) {
      setError(err.message)
      toast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  if (!afterSale) return null
  const approve = action === 'approve'

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={approve ? '同意售后申请' : '拒绝售后申请'}
      subtitle={`${AFTER_SALE_TYPES[afterSale.type] || '售后'} · ${afterSale.reason}`}
      size="sm"
      dismissible={!loading}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>取消</button>
          <button type="button" className={`btn ${approve ? 'btn-accent' : 'btn-danger'}`} onClick={handleSubmit} disabled={loading}>
            {loading ? <Spinner size={17} /> : null}{loading ? '正在处理…' : approve ? '确认同意并退款' : '确认拒绝'}
          </button>
        </>
      )}
    >
      <div className="resolve-summary">
        <div><span>订单编号</span><strong>{afterSale.order?.orderNo}</strong></div>
        <div><span>退款金额</span><strong className="accent-text">{money(afterSale.order?.totalAmount || 0)}</strong></div>
        <div><span>买家描述</span><p>{afterSale.description || '买家未填写补充描述'}</p></div>
      </div>
      {approve ? (
        <div className="soft-notice">同意后，订单状态会变为「已退款」，对应图书库存会自动恢复；演示环境不会产生真实资金流转。</div>
      ) : (
        <div className="soft-notice warn">拒绝后买家可以补充说明后再次申请，建议写明原因，便于双方沟通。</div>
      )}
      <label className="field">
        <span className="field-label">{approve ? '给买家的说明' : '拒绝原因'} <em>· 选填</em></span>
        <textarea
          className="textarea" rows={3} maxLength={200} value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder={approve ? '例如：实在抱歉，已为你办理退款，请留意账户。' : '例如：发货前已拍照确认品相，书页划线在描述中有说明，暂无法支持退款。'}
        />
        <span className="field-counter">{reply.length} / 200</span>
      </label>
      <FormError message={error} />
    </Modal>
  )
}

// ---------------- 收货地址表单 / 选择 ----------------
const EMPTY_ADDRESS = { name: '', phone: '', region: '', detail: '', isDefault: false }

function validateAddressInput(v) {
  const errors = {}
  if (!v.name.trim() || v.name.trim().length > 20) errors.name = '请填写收货人姓名（不超过 20 个字）'
  if (!/^1[3-9]\d{9}$/.test(v.phone.trim())) errors.phone = '请填写正确的 11 位手机号'
  if (v.region.trim().length < 2) errors.region = '请填写省市区'
  if (v.detail.trim().length < 4) errors.detail = '详细地址至少 4 个字'
  return errors
}

function AddressFields({ value, onChange, errors = {} }) {
  return (
    <div className="address-fields">
      <div className="form-row">
        <label className="field">
          <span className="field-label">收货人</span>
          <input className="input" type="text" value={value.name} maxLength={20} onChange={(e) => onChange({ ...value, name: e.target.value })} placeholder="姓名" />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </label>
        <label className="field">
          <span className="field-label">手机号</span>
          <input className="input" type="tel" inputMode="numeric" value={value.phone} maxLength={11} onChange={(e) => onChange({ ...value, phone: e.target.value.replace(/\D/g, '') })} placeholder="11 位手机号" />
          {errors.phone && <span className="field-error">{errors.phone}</span>}
        </label>
      </div>
      <label className="field">
        <span className="field-label">所在地区</span>
        <input className="input" type="text" value={value.region} maxLength={60} onChange={(e) => onChange({ ...value, region: e.target.value })} placeholder="省 / 市 / 区，例如：上海市 徐汇区" />
        {errors.region && <span className="field-error">{errors.region}</span>}
      </label>
      <label className="field">
        <span className="field-label">详细地址</span>
        <input className="input" type="text" value={value.detail} maxLength={120} onChange={(e) => onChange({ ...value, detail: e.target.value })} placeholder="街道、门牌号、楼栋与房号" />
        {errors.detail && <span className="field-error">{errors.detail}</span>}
      </label>
      <label className={`check-item ${value.isDefault ? 'checked' : ''}`}>
        <input type="checkbox" checked={value.isDefault} onChange={(e) => onChange({ ...value, isDefault: e.target.checked })} />
        <span className="check-box"><Check size={11} /></span>
        <span>设为默认收货地址</span>
      </label>
    </div>
  )
}

export function AddressFormModal({ open, onClose, address, onSaved }) {
  const toast = useToast()
  const [value, setValue] = useState(EMPTY_ADDRESS)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      setValue(address ? {
        name: address.name, phone: address.phone, region: address.region, detail: address.detail, isDefault: address.isDefault,
      } : EMPTY_ADDRESS)
      setErrors({})
      setServerError('')
      setLoading(false)
    }
  }, [open, address])

  async function handleSave() {
    if (loading) return
    const nextErrors = validateAddressInput(value)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    setServerError('')
    setLoading(true)
    try {
      const payload = { name: value.name.trim(), phone: value.phone.trim(), region: value.region.trim(), detail: value.detail.trim(), isDefault: value.isDefault }
      const res = address
        ? await api(`/addresses/${address.id}`, { method: 'PATCH', body: payload })
        : await api('/addresses', { method: 'POST', body: payload })
      toast(address ? '收货地址已更新' : '收货地址已添加')
      onSaved?.(res.address)
    } catch (err) {
      setServerError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={address ? '编辑收货地址' : '新增收货地址'}
      dismissible={!loading}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>取消</button>
          <button type="button" className="btn btn-accent" onClick={handleSave} disabled={loading}>
            {loading ? <Spinner size={17} /> : null}{loading ? '正在保存…' : '保存地址'}
          </button>
        </>
      )}
    >
      <AddressFields value={value} onChange={(v) => { setValue(v); if (Object.keys(errors).length) setErrors({}) }} errors={errors} />
      <FormError message={serverError} />
    </Modal>
  )
}

export function AddressPickerModal({ open, onClose, selectedId, onSelect }) {
  const toast = useToast()
  const [addresses, setAddresses] = useState([])
  const [selected, setSelected] = useState(null)
  const [mode, setMode] = useState('list')
  const [value, setValue] = useState(EMPTY_ADDRESS)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    setMode('list')
    setValue(EMPTY_ADDRESS)
    setErrors({})
    setError('')
    setLoading(true)
    api('/addresses')
      .then((d) => {
        const list = d.items || []
        setAddresses(list)
        const picked = list.find((a) => a.id === selectedId) || list.find((a) => a.isDefault) || list[0] || null
        setSelected(picked?.id || null)
        if (list.length === 0) setMode('new')
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [open, selectedId])

  async function handleAdd() {
    const nextErrors = validateAddressInput(value)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    setError('')
    setLoading(true)
    try {
      const res = await api('/addresses', {
        method: 'POST',
        body: { name: value.name.trim(), phone: value.phone.trim(), region: value.region.trim(), detail: value.detail.trim(), isDefault: value.isDefault || addresses.length === 0 },
      })
      toast('收货地址已添加')
      onSelect?.(res.address)
      onClose?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function confirmSelect() {
    const found = addresses.find((a) => a.id === selected)
    if (!found) return
    onSelect?.(found)
    onClose?.()
  }

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={mode === 'new' ? (addresses.length === 0 ? '添加收货地址' : '新增收货地址') : '选择收货地址'}
      subtitle="收货地址仅用于本次订单的配送，请填写真实有效的信息"
      dismissible={!loading}
      footer={mode === 'new' ? (
        <>
          {addresses.length > 0 && <button type="button" className="btn btn-ghost" onClick={() => { setMode('list'); setErrors({}); setError('') }} disabled={loading}>返回列表</button>}
          <button type="button" className="btn btn-accent" onClick={handleAdd} disabled={loading}>
            {loading ? <Spinner size={17} /> : null}{loading ? '正在保存…' : '保存并使用'}
          </button>
        </>
      ) : (
        <>
          <button type="button" className="btn btn-ghost" onClick={() => { setMode('new'); setValue(EMPTY_ADDRESS); setErrors({}); setError('') }}>
            <Plus size={16} />新增地址
          </button>
          <button type="button" className="btn btn-accent" onClick={confirmSelect} disabled={!selected || loading}>使用这个地址</button>
        </>
      )}
    >
      {mode === 'list' && (
        <>
          {loading && addresses.length === 0 ? (
            <div className="loading-block" style={{ minHeight: 140 }}><Spinner size={22} /><span>正在读取地址…</span></div>
          ) : (
            <div className="address-pick-list" role="radiogroup" aria-label="选择收货地址">
              {addresses.map((a) => (
                <button
                  key={a.id} type="button" role="radio" aria-checked={selected === a.id}
                  className={`address-pick ${selected === a.id ? 'active' : ''}`}
                  onClick={() => setSelected(a.id)}
                >
                  <span className="address-pick-radio">{selected === a.id && <Check size={13} />}</span>
                  <span className="address-pick-body">
                    <strong>{a.name} <em>{a.phone}</em>{a.isDefault && <i className="default-tag">默认</i>}</strong>
                    <span><MapPin size={13} />{a.region} {a.detail}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          <FormError message={error} />
        </>
      )}
      {mode === 'new' && (
        <>
          <AddressFields value={value} onChange={(v) => { setValue(v); if (Object.keys(errors).length) setErrors({}) }} errors={errors} />
          <FormError message={error} />
        </>
      )}
    </Modal>
  )
}
