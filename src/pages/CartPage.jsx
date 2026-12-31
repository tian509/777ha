import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ShoppingBag, Trash2, Minus, Plus, ArrowRight, Check, ShieldCheck, Truck, ChevronRight, AlertCircle,
} from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../store'
import { Avatar, EmptyState, LoadingBlock } from '../components/Ui'
import { money, plainMoney } from '../utils'

export default function CartPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { refreshSummary } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [busyId, setBusyId] = useState(null)
  const initializedRef = useRef(false)

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setError('')
    try {
      const d = await api('/cart')
      const list = d.items || []
      setItems(list)
      const validIds = new Set(list.filter((i) => i.available && !i.shortage).map((i) => i.id))
      setSelected((prev) => {
        if (!initializedRef.current) {
          initializedRef.current = true
          return validIds
        }
        return new Set([...prev].filter((id) => validIds.has(id)))
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const validItems = useMemo(() => items.filter((i) => i.available && !i.shortage), [items])
  const invalidCount = items.length - validItems.length
  const allSelected = validItems.length > 0 && validItems.every((i) => selected.has(i.id))

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    if (allSelected) setSelected(new Set())
    else setSelected(new Set(validItems.map((i) => i.id)))
  }

  async function updateQty(item, nextQty) {
    if (busyId) return
    const max = item.maxQuantity || item.book.stock
    const qty = Math.min(Math.max(1, nextQty), Math.max(1, max))
    if (qty === item.quantity) return
    setBusyId(item.id)
    try {
      await api(`/cart/${item.id}`, { method: 'PATCH', body: { quantity: qty } })
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, quantity: qty, shortage: false } : i)))
    } catch (err) {
      toast(err.message, 'error')
      load(false)
    } finally {
      setBusyId(null)
    }
  }

  async function adjustToMax(item) {
    if (item.maxQuantity > 0) await updateQty(item, item.maxQuantity)
  }

  async function removeItem(item) {
    if (busyId) return
    setBusyId(item.id)
    try {
      await api(`/cart/${item.id}`, { method: 'DELETE' })
      setItems((prev) => prev.filter((i) => i.id !== item.id))
      setSelected((prev) => { const next = new Set(prev); next.delete(item.id); return next })
      refreshSummary()
      toast(`已移除《${item.book.title}》`, 'info')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const groups = useMemo(() => {
    const map = new Map()
    for (const item of items) {
      const key = item.book.sellerId
      if (!map.has(key)) map.set(key, { seller: item.book.seller, items: [] })
      map.get(key).items.push(item)
    }
    return [...map.values()].map((g) => {
      const chosen = g.items.filter((i) => selected.has(i.id) && i.available && !i.shortage)
      const goods = chosen.reduce((s, i) => s + i.book.price * i.quantity, 0)
      const shipping = chosen.length ? Math.max(...chosen.map((i) => i.book.shippingFee)) : 0
      return { ...g, chosenCount: chosen.reduce((s, i) => s + i.quantity, 0), goods, shipping, total: goods + shipping }
    })
  }, [items, selected])

  const summary = useMemo(() => {
    const chosen = items.filter((i) => selected.has(i.id) && i.available && !i.shortage)
    const goodsTotal = chosen.reduce((s, i) => s + i.book.price * i.quantity, 0)
    const groupFees = new Map()
    for (const i of chosen) {
      const key = i.book.sellerId
      groupFees.set(key, Math.max(groupFees.get(key) || 0, i.book.shippingFee))
    }
    const shippingTotal = [...groupFees.values()].reduce((s, n) => s + n, 0)
    return {
      count: chosen.reduce((s, i) => s + i.quantity, 0),
      goodsTotal,
      shippingTotal,
      grandTotal: goodsTotal + shippingTotal,
      selectedIds: chosen.map((i) => i.id),
    }
  }, [items, selected])

  function goCheckout() {
    if (summary.count === 0) return toast('请先勾选要结算的图书', 'info')
    navigate(`/checkout?type=cart&ids=${summary.selectedIds.join(',')}`)
  }

  if (loading) {
    return (
      <div className="container page-pad">
        <LoadingBlock text="正在整理购物车…" minHeight={320} />
      </div>
    )
  }

  if (error) {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={AlertCircle}
          title="购物车加载失败"
          text={error}
          action={<button type="button" className="btn btn-primary" onClick={() => load()}>重新加载</button>}
        />
      </div>
    )
  }

  return (
    <div className="cart-page page-pad-bottom">
      <div className="container">
        <nav className="breadcrumb" aria-label="面包屑">
          <Link to="/">首页</Link><span>/</span><span className="current">购物车</span>
        </nav>
        <div className="page-title-row">
          <div>
            <h1 className="page-title">购物车</h1>
            <p className="page-subtitle">{items.length > 0 ? `共 ${items.reduce((s, i) => s + i.quantity, 0)} 件图书，已选 ${summary.count} 件` : '把喜欢的旧书先放进来，想好了再结算。'}</p>
          </div>
          <Link to="/books" className="text-link">继续逛书 <ChevronRight size={16} /></Link>
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="购物车还是空的"
            text="去旧书市集里翻一翻，遇到心动的书就把它放进来吧。"
            action={<Link to="/books" className="btn btn-accent btn-lg">去逛书 <ArrowRight size={17} /></Link>}
          />
        ) : (
          <div className="cart-layout">
            <div className="cart-main">
              <div className="cart-list-head">
                <label className={`check-item ${allSelected ? 'checked' : ''}`}>
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                  <span className="check-box"><Check size={11} /></span>
                  <span>全选</span>
                </label>
                <span className="cart-head-info">图书信息</span>
                <span>单价</span>
                <span>数量</span>
                <span>小计</span>
                <span />
              </div>

              {groups.map((g) => (
                <section key={g.seller.id} className="cart-group">
                  <div className="cart-group-head">
                    <Link to={`/sellers/${g.seller.id}`} className="cart-seller">
                      <Avatar name={g.seller.nickname} color={g.seller.avatarColor} size={26} square />
                      <strong>{g.seller.nickname}</strong>
                      <ChevronRight size={14} />
                    </Link>
                    <span className="cart-group-ship">
                      {g.chosenCount > 0
                        ? (g.shipping === 0 ? <><Truck size={14} />本摊已选图书包邮</> : <><Truck size={14} />同摊合并运费 {money(g.shipping)}</>)
                        : '同摊图书可合并运费'}
                    </span>
                  </div>

                  {g.items.map((item) => {
                    const { book } = item
                    const valid = item.available && !item.shortage
                    const checked = selected.has(item.id) && valid
                    return (
                      <div key={item.id} className={`cart-item ${!valid ? 'is-invalid' : ''}`}>
                        <div className="cart-check-cell">
                          {valid ? (
                            <label className={`check-item check-only ${checked ? 'checked' : ''}`}>
                              <input type="checkbox" checked={checked} onChange={() => toggle(item.id)} aria-label={`选择《${book.title}》`} />
                              <span className="check-box"><Check size={11} /></span>
                            </label>
                          ) : <span className="check-disabled" />}
                        </div>
                        <Link to={`/books/${book.id}`} className="cart-cover">
                          <img src={book.coverImage} alt={`《${book.title}》封面`} />
                        </Link>
                        <div className="cart-info">
                          <Link to={`/books/${book.id}`}><h3>{book.title}</h3></Link>
                          <p>{book.author} · {book.condition}</p>
                          {!item.available && (
                            <span className="cart-invalid-tag">{book.status === 'sold' ? '已售罄' : '已下架'}，无法结算</span>
                          )}
                          {item.available && item.shortage && (
                            <span className="cart-warning">
                              <AlertCircle size={14} />库存仅剩 {item.maxQuantity} 本，请调整数量
                              {item.maxQuantity > 0 && (
                                <button type="button" onClick={() => adjustToMax(item)} disabled={busyId === item.id}>调整为 {item.maxQuantity} 本</button>
                              )}
                            </span>
                          )}
                          {valid && book.stock <= 2 && <span className="cart-stock">库存紧张，仅剩 {book.stock} 本</span>}
                        </div>
                        <div className="cart-unit-price">
                          <strong>{money(book.price)}</strong>
                          {book.originalPrice ? <s>{money(book.originalPrice)}</s> : null}
                        </div>
                        <div className="cart-qty">
                          {item.available && !item.shortage ? (
                            <div className="qty-stepper qty-sm">
                              <button type="button" onClick={() => updateQty(item, item.quantity - 1)} disabled={item.quantity <= 1 || busyId === item.id} aria-label="减少数量"><Minus size={14} /></button>
                              <span>{item.quantity}</span>
                              <button type="button" onClick={() => updateQty(item, item.quantity + 1)} disabled={item.quantity >= item.maxQuantity || busyId === item.id} aria-label="增加数量"><Plus size={14} /></button>
                            </div>
                          ) : <span className="cart-qty-disabled">× {item.quantity}</span>}
                        </div>
                        <div className="cart-subtotal">
                          {valid ? <strong>{money(book.price * item.quantity)}</strong> : <span>—</span>}
                        </div>
                        <button type="button" className="cart-remove" onClick={() => removeItem(item)} disabled={busyId === item.id} aria-label={`移除《${book.title}》`} title="移除">
                          <Trash2 size={17} />
                        </button>
                      </div>
                    )
                  })}
                </section>
              ))}

              {invalidCount > 0 && (
                <p className="cart-invalid-note"><AlertCircle size={15} />有 {invalidCount} 件图书已售罄、下架或库存不足，暂不参与结算，可调整数量或移除。</p>
              )}
            </div>

            <aside className="cart-aside">
              <div className="summary-card">
                <h3>订单小计</h3>
                <dl className="summary-lines">
                  <div><dt>已选图书</dt><dd>{summary.count} 件</dd></div>
                  <div><dt>商品合计</dt><dd>{money(summary.goodsTotal)}</dd></div>
                  <div>
                    <dt>运费估算 <span className="summary-hint">按书摊合并</span></dt>
                    <dd>{summary.shippingTotal === 0 ? '包邮' : money(summary.shippingTotal)}</dd>
                  </div>
                </dl>
                <div className="summary-total">
                  <span>合计</span>
                  <strong><small>¥</small>{plainMoney(summary.grandTotal)}</strong>
                </div>
                <button type="button" className="btn btn-accent btn-lg btn-block" onClick={goCheckout} disabled={summary.count === 0}>
                  去结算{summary.count > 0 ? `（${summary.count}）` : ''} <ArrowRight size={17} />
                </button>
                <p className="summary-note"><ShieldCheck size={14} />提交订单后可核对地址与运费明细，支付为演示流程</p>
              </div>
              <div className="cart-tip-card">
                <Truck size={18} />
                <div>
                  <strong>关于合并运费</strong>
                  <p>同一书摊的多本书会合并计算一次运费（取所选图书中的最高运费）；不同书摊分别计算。</p>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
