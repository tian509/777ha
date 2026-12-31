import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Search, SlidersHorizontal, X, ChevronLeft, ChevronRight, RotateCcw, Check, BookOpen,
} from 'lucide-react'
import { api } from '../api'
import BookCard from '../components/BookCard'
import { EmptyState, Spinner } from '../components/Ui'
import { CONDITIONS } from '../utils'

const SORT_OPTIONS = [
  { value: 'recommended', label: '综合推荐' },
  { value: 'newest', label: '最新上架' },
  { value: 'price_asc', label: '价格从低到高' },
  { value: 'price_desc', label: '价格从高到低' },
  { value: 'popular', label: '人气最高' },
]

const PRICE_PRESETS = [
  { label: '20 元以下', min: '', max: '20' },
  { label: '20–50 元', min: '20', max: '50' },
  { label: '50–100 元', min: '50', max: '100' },
  { label: '100 元以上', min: '100', max: '' },
]

function FilterPanel({
  categories, category, conditions, minInput, maxInput, freeShipping,
  onCategory, onToggleCondition, onPresetPrice, onPriceInput, onApplyPrice, onFreeShipping, onReset,
  minParam, maxParam, totalAll, priceError = '',
}) {
  return (
    <div className="filter-panel">
      <div className="filter-group">
        <h4>图书分类</h4>
        <ul className="filter-cat-list">
          <li>
            <button type="button" className={!category ? 'active' : ''} onClick={() => onCategory('')}>
              <span>全部图书</span><em>{totalAll}</em>
            </button>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <button type="button" className={category === c.slug ? 'active' : ''} onClick={() => onCategory(c.slug)}>
                <span>{c.name}</span><em>{c.count}</em>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="filter-group">
        <h4>图书品相</h4>
        <div className="filter-checks">
          {CONDITIONS.map((c) => (
            <label key={c} className={`check-item ${conditions.includes(c) ? 'checked' : ''}`}>
              <input type="checkbox" checked={conditions.includes(c)} onChange={() => onToggleCondition(c)} />
              <span className="check-box"><Check size={11} /></span>
              <span>{c}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <h4>价格区间</h4>
        <div className="price-presets">
          {PRICE_PRESETS.map((p) => {
            const active = String(minParam || '') === p.min && String(maxParam || '') === p.max
            return (
              <button key={p.label} type="button" className={active ? 'active' : ''} onClick={() => onPresetPrice(p)}>
                {p.label}
              </button>
            )
          })}
        </div>
        <div className="price-custom">
          <input
            type="number" min="0" inputMode="decimal" placeholder="最低价" value={minInput}
            onChange={(e) => onPriceInput('min', e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') onApplyPrice() }}
            aria-label="最低价"
          />
          <span>—</span>
          <input
            type="number" min="0" inputMode="decimal" placeholder="最高价" value={maxInput}
            onChange={(e) => onPriceInput('max', e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') onApplyPrice() }}
            aria-label="最高价"
          />
          <button type="button" className="price-apply" onClick={onApplyPrice}>确定</button>
        </div>
        {priceError && <p className="field-error">{priceError}</p>}
      </div>

      <div className="filter-group filter-group-last">
        <label className={`check-item ${freeShipping ? 'checked' : ''}`}>
          <input type="checkbox" checked={freeShipping} onChange={(e) => onFreeShipping(e.target.checked)} />
          <span className="check-box"><Check size={11} /></span>
          <span>仅看包邮</span>
        </label>
      </div>

      <button type="button" className="filter-reset" onClick={onReset}>
        <RotateCcw size={14} />重置全部筛选
      </button>
    </div>
  )
}

export default function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [categories, setCategories] = useState([])
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [qInput, setQInput] = useState('')
  const [minInput, setMinInput] = useState('')
  const [maxInput, setMaxInput] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const [priceError, setPriceError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const qParam = searchParams.get('q') || ''
  const category = searchParams.get('category') || ''
  const conditions = useMemo(
    () => (searchParams.get('condition') || '').split(',').map((s) => s.trim()).filter((c) => CONDITIONS.includes(c)),
    [searchParams]
  )
  const minParam = searchParams.get('minPrice') || ''
  const maxParam = searchParams.get('maxPrice') || ''
  const freeShipping = searchParams.get('freeShipping') === '1'
  const sort = searchParams.get('sort') || 'recommended'
  const page = Math.max(1, Number.parseInt(searchParams.get('page'), 10) || 1)

  useEffect(() => {
    api('/categories').then((d) => setCategories(d.categories || [])).catch(() => {})
  }, [])

  useEffect(() => {
    setQInput(qParam)
    setMinInput(minParam)
    setMaxInput(maxParam)
  }, [qParam, minParam, maxParam])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const qs = searchParams.toString()
    api(`/books${qs ? `?${qs}` : ''}`, { signal: controller.signal })
      .then((d) => { setData(d); setLoading(false) })
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setError(err.message)
        setLoading(false)
      })
    return () => controller.abort()
  }, [searchParams, reloadKey])

  useEffect(() => {
    if (!filterOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setFilterOpen(false) }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [filterOpen])

  const update = useCallback((patch, { resetPage = true, replace = true } = {}) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === null || value === '') next.delete(key)
        else next.set(key, String(value))
      }
      if (resetPage && !('page' in patch)) next.delete('page')
      return next
    }, { replace })
  }, [setSearchParams])

  function submitSearch(e) {
    e.preventDefault()
    update({ q: qInput.trim() }, { replace: false })
  }

  function handleCategory(slug) { update({ category: slug }) }

  function handleToggleCondition(condition) {
    const next = conditions.includes(condition) ? conditions.filter((c) => c !== condition) : [...conditions, condition]
    update({ condition: next.join(',') })
  }

  function handlePresetPrice(preset) {
    const active = minParam === preset.min && maxParam === preset.max
    setPriceError('')
    if (active) update({ minPrice: '', maxPrice: '' })
    else update({ minPrice: preset.min, maxPrice: preset.max })
  }

  function applyCustomPrice() {
    const min = minInput.trim()
    const max = maxInput.trim()
    if (min && max && Number(min) > Number(max)) {
      setPriceError('最低价不能高于最高价')
      return
    }
    if ((min && Number(min) < 0) || (max && Number(max) < 0)) {
      setPriceError('价格不能为负数')
      return
    }
    setPriceError('')
    update({ minPrice: min, maxPrice: max })
  }

  function resetAll() {
    setPriceError('')
    setSearchParams(new URLSearchParams(), { replace: true })
    setFilterOpen(false)
  }

  const totalAll = useMemo(() => categories.reduce((s, c) => s + (c.count || 0), 0), [categories])
  const activeCategory = categories.find((c) => c.slug === category)
  const activeChips = []
  if (qParam) activeChips.push({ key: 'q', label: `搜索：${qParam}`, clear: () => update({ q: '' }) })
  if (category) activeChips.push({ key: 'category', label: `分类：${activeCategory?.name || category}`, clear: () => update({ category: '' }) })
  for (const c of conditions) activeChips.push({ key: `cond-${c}`, label: `品相：${c}`, clear: () => handleToggleCondition(c) })
  if (minParam || maxParam) {
    const label = minParam && maxParam ? `¥${minParam}–${maxParam}` : minParam ? `¥${minParam} 以上` : `¥${maxParam} 以下`
    activeChips.push({ key: 'price', label: `价格：${label}`, clear: () => update({ minPrice: '', maxPrice: '' }) })
  }
  if (freeShipping) activeChips.push({ key: 'freeShipping', label: '仅看包邮', clear: () => update({ freeShipping: '' }) })

  function goPage(p) {
    if (p < 1 || (data && p > data.totalPages) || p === page) return
    update({ page: p }, { resetPage: false, replace: false })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const pages = useMemo(() => {
    const total = data?.totalPages || 1
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
    const set = new Set([1, total, page - 1, page, page + 1])
    const list = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)
    const out = []
    for (let i = 0; i < list.length; i++) {
      if (i > 0 && list[i] - list[i - 1] > 1) out.push('…')
      out.push(list[i])
    }
    return out
  }, [data?.totalPages, page])

  const filterProps = {
    categories, category, conditions, minInput, maxInput, freeShipping,
    onCategory: handleCategory, onToggleCondition: handleToggleCondition,
    onPresetPrice: handlePresetPrice, onPriceInput: (which, value) => { setPriceError(''); if (which === 'min') setMinInput(value); else setMaxInput(value) },
    onApplyPrice: applyCustomPrice, onFreeShipping: (checked) => update({ freeShipping: checked ? '1' : '' }),
    onReset: resetAll, minParam, maxParam, totalAll, priceError,
  }

  const resultTitle = qParam ? `“${qParam}” 的搜索结果` : activeCategory ? activeCategory.name : '逛旧书'
  const subtitle = activeCategory ? activeCategory.tagline : '慢慢翻，慢慢挑。每一本旧书，都有自己的下一站。'

  return (
    <div className="browse-page">
      <div className="page-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="面包屑">
            <Link to="/">首页</Link><span>/</span><Link to="/books">逛书</Link>
            {activeCategory && <><span>/</span><span className="current">{activeCategory.name}</span></>}
          </nav>
          <div className="page-hero-row">
            <div>
              <h1>{resultTitle}</h1>
              <p>{subtitle}</p>
            </div>
            <form className="browse-search" onSubmit={submitSearch} role="search">
              <Search size={18} />
              <input
                type="search" value={qInput} onChange={(e) => setQInput(e.target.value)}
                placeholder="搜书名、作者、出版社…" aria-label="在结果中搜索"
              />
              {qInput && (
                <button type="button" className="clear-input" onClick={() => { setQInput(''); if (qParam) update({ q: '' }) }} aria-label="清空搜索">
                  <X size={15} />
                </button>
              )}
              <button type="submit" className="btn btn-primary btn-sm">搜索</button>
            </form>
          </div>
        </div>
      </div>

      <div className="container browse-layout">
        <aside className="browse-sidebar">
          <FilterPanel {...filterProps} />
        </aside>

        <div className="browse-main">
          <div className="browse-toolbar">
            <div className="browse-count">
              {loading && !data ? '正在找书…' : (
                <>共找到 <strong>{data?.total ?? 0}</strong> 本好书{loading && <Spinner size={14} />}</>
              )}
            </div>
            <div className="browse-tools">
              <button type="button" className="btn btn-outline btn-sm mobile-filter-btn" onClick={() => setFilterOpen(true)}>
                <SlidersHorizontal size={15} />筛选{activeChips.length > 0 && <span className="filter-count-dot">{activeChips.length}</span>}
              </button>
              <label className="sort-select">
                <span>排序</span>
                <select value={sort} onChange={(e) => update({ sort: e.target.value === 'recommended' ? '' : e.target.value })} aria-label="排序方式">
                  {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </label>
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="active-chips">
              {activeChips.map((chip) => (
                <button key={chip.key} type="button" className="active-chip" onClick={chip.clear}>
                  {chip.label}<X size={13} />
                </button>
              ))}
              <button type="button" className="active-chip-clear" onClick={resetAll}>清空全部</button>
            </div>
          )}

          {error && (
            <div className="inline-error">
              <p>{error}</p>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setReloadKey((k) => k + 1)}>重新加载</button>
            </div>
          )}

          {!error && !data && loading && (
            <div className="book-grid cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="book-card skeleton-card" aria-hidden="true">
                  <div className="skeleton skeleton-cover" />
                  <div className="skeleton-body">
                    <div className="skeleton skeleton-line w-80" />
                    <div className="skeleton skeleton-line w-50" />
                    <div className="skeleton skeleton-line w-60" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {data && data.items.length === 0 && !error && (
            <EmptyState
              icon={BookOpen}
              title="没有找到符合条件的书"
              text="换个关键词，或者放宽一些筛选条件，也许下一本就在转角。"
              action={<button type="button" className="btn btn-primary" onClick={resetAll}>清空筛选，重新逛逛</button>}
            />
          )}

          {data && data.items.length > 0 && !error && (
            <>
              <div className={`book-grid cols-3 browse-grid ${loading ? 'is-loading' : ''}`}>
                {data.items.map((book) => <BookCard key={book.id} book={book} />)}
              </div>

              {data.totalPages > 1 && (
                <nav className="pagination" aria-label="分页">
                  <button type="button" className="page-btn page-arrow" disabled={page <= 1} onClick={() => goPage(page - 1)} aria-label="上一页">
                    <ChevronLeft size={17} />
                  </button>
                  {pages.map((p, idx) => p === '…'
                    ? <span key={`ellipsis-${idx}`} className="page-ellipsis">…</span>
                    : <button key={p} type="button" className={`page-btn ${p === page ? 'active' : ''}`} onClick={() => goPage(p)} aria-current={p === page ? 'page' : undefined}>{p}</button>
                  )}
                  <button type="button" className="page-btn page-arrow" disabled={page >= data.totalPages} onClick={() => goPage(page + 1)} aria-label="下一页">
                    <ChevronRight size={17} />
                  </button>
                  <span className="page-info">第 {page} / {data.totalPages} 页</span>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {filterOpen && (
        <div className="filter-drawer-overlay" onClick={() => setFilterOpen(false)}>
          <div className="filter-drawer" role="dialog" aria-modal="true" aria-label="筛选图书" onClick={(e) => e.stopPropagation()}>
            <div className="filter-drawer-head">
              <h3>筛选图书</h3>
              <button type="button" className="icon-btn" onClick={() => setFilterOpen(false)} aria-label="关闭筛选"><X size={20} /></button>
            </div>
            <div className="filter-drawer-body">
              <FilterPanel {...filterProps} />
            </div>
            <div className="filter-drawer-foot">
              <button type="button" className="btn btn-ghost" onClick={resetAll}>重置</button>
              <button type="button" className="btn btn-accent" onClick={() => { applyCustomPrice(); setFilterOpen(false) }}>
                查看 {data?.total ?? 0} 本好书
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
