import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Upload, Image as ImageIcon, Trash2, Sparkles, Check, AlertCircle, Save,
  BookOpen, Palette, X,
} from 'lucide-react'
import { api, uploadImages } from '../api'
import { useAuth, useToast } from '../store'
import { useDebouncedValue } from '../hooks'
import { EmptyState, LoadingBlock, Spinner } from '../components/Ui'
import {
  CONDITION_META, autoCoverUrl, compressImage, money, plainMoney,
} from '../utils'

const INITIAL_FORM = {
  title: '', author: '', publisher: '', publishYear: '', categoryId: '', condition: '九成新',
  conditionNote: '', description: '', originalPrice: '', price: '', stock: '1',
  shippingFee: '', city: '', coverTheme: 'forest', coverStyle: 'frame',
}

export default function BookFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()
  const fileInputRef = useRef(null)

  const [meta, setMeta] = useState(null)
  const [form, setForm] = useState(INITIAL_FORM)
  const [freeShipping, setFreeShipping] = useState(true)
  const [uploadedImages, setUploadedImages] = useState([])
  const [coverMode, setCoverMode] = useState('auto')
  const [uploading, setUploading] = useState(false)
  const [errors, setErrors] = useState({})
  const [loadError, setLoadError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [imageError, setImageError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    window.scrollTo({ top: 0 })
    Promise.all([api('/meta'), isEdit ? api(`/books/${id}`) : Promise.resolve(null)])
      .then(([metaRes, bookRes]) => {
        if (cancelled) return
        setMeta(metaRes)
        if (bookRes) {
          if (!bookRes.viewerIsOwner) {
            setLoadError('只能编辑自己发布的图书。')
            setLoading(false)
            return
          }
          const b = bookRes.book
          const uploads = (b.images || []).filter((u) => String(u).startsWith('/uploads/'))
          setForm({
            title: b.title || '', author: b.author || '', publisher: b.publisher || '',
            publishYear: b.publishYear ? String(b.publishYear) : '',
            categoryId: String(b.category?.id || ''), condition: b.condition || '九成新',
            conditionNote: b.conditionNote || '', description: b.description || '',
            originalPrice: b.originalPrice != null ? String(b.originalPrice) : '',
            price: String(b.price ?? ''), stock: String(b.stock ?? 1),
            shippingFee: b.shippingFee > 0 ? String(b.shippingFee) : '',
            city: b.city || '', coverTheme: b.coverTheme || 'forest', coverStyle: b.coverStyle || 'frame',
          })
          setFreeShipping(!(b.shippingFee > 0))
          setUploadedImages(uploads)
          setCoverMode(uploads.length > 0 ? 'uploads' : 'auto')
        } else {
          setForm({ ...INITIAL_FORM, city: user?.city || '', categoryId: '' })
          setFreeShipping(true)
          setUploadedImages([])
          setCoverMode('auto')
        }
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setLoadError(err.message)
        setLoading(false)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit])

  const debouncedTitle = useDebouncedValue(form.title, 280)
  const debouncedAuthor = useDebouncedValue(form.author, 280)
  const debouncedPublisher = useDebouncedValue(form.publisher, 280)

  const autoPreview = useMemo(() => autoCoverUrl({
    title: debouncedTitle.trim() || '你的书名',
    author: debouncedAuthor.trim() || '作者',
    theme: form.coverTheme,
    style: form.coverStyle,
    publisher: debouncedPublisher.trim() || '拾卷旧书',
  }), [debouncedTitle, debouncedAuthor, debouncedPublisher, form.coverTheme, form.coverStyle])

  const activeCover = coverMode === 'uploads' && uploadedImages.length > 0 ? uploadedImages[0] : autoPreview
  const usingUploads = coverMode === 'uploads' && uploadedImages.length > 0

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }))
    if (submitError) setSubmitError('')
  }

  const priceNum = Number(form.price)
  const originalNum = Number(form.originalPrice)
  const discountHint = form.price !== '' && form.originalPrice !== '' && Number.isFinite(priceNum) && Number.isFinite(originalNum) && originalNum > priceNum && priceNum > 0
    ? `约 ${((priceNum / originalNum) * 10).toFixed(1)} 折，比原价低 ${money(originalNum - priceNum)}`
    : form.price !== '' && form.originalPrice !== '' && Number.isFinite(priceNum) && Number.isFinite(originalNum) && originalNum > 0 && priceNum > originalNum
      ? '售价比原价高，请确认是否填写正确'
      : ''

  async function handleFiles(fileList) {
    const files = Array.from(fileList || [])
    if (files.length === 0) return
    setImageError('')
    const remain = 5 - uploadedImages.length
    if (remain <= 0) {
      setImageError('最多上传 5 张实拍图，请先移除一张再添加。')
      return
    }
    const picked = files.slice(0, remain)
    if (files.length > remain) toast(`最多还能上传 ${remain} 张，已选取前 ${remain} 张`, 'info')
    setUploading(true)
    try {
      const dataUrls = []
      for (const file of picked) {
        dataUrls.push(await compressImage(file))
      }
      const res = await uploadImages(dataUrls)
      setUploadedImages((prev) => [...prev, ...res.urls].slice(0, 5))
      setCoverMode('uploads')
      toast(`已上传 ${res.urls.length} 张实拍图`)
    } catch (err) {
      setImageError(err.message || '图片上传失败，请重试')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function removeImage(url) {
    setUploadedImages((prev) => {
      const next = prev.filter((u) => u !== url)
      if (next.length === 0) setCoverMode('auto')
      return next
    })
  }

  function makeCover(url) {
    setUploadedImages((prev) => [url, ...prev.filter((u) => u !== url)])
  }

  function validate() {
    const errs = {}
    const title = form.title.trim()
    const author = form.author.trim()
    if (!title) errs.title = '请填写书名'
    else if (title.length > 60) errs.title = '书名不能超过 60 个字'
    if (!author) errs.author = '请填写作者'
    else if (author.length > 40) errs.author = '作者不能超过 40 个字'
    if (form.publisher.trim().length > 40) errs.publisher = '出版社不能超过 40 个字'
    if (form.publishYear !== '' && (!Number.isInteger(Number(form.publishYear)) || Number(form.publishYear) < 1000 || Number(form.publishYear) > 2100)) {
      errs.publishYear = '请填写四位年份，例如 2018'
    }
    if (!form.categoryId) errs.categoryId = '请选择图书分类'
    if (form.conditionNote.trim().length > 200) errs.conditionNote = '品相说明不能超过 200 字'
    if (form.description.trim().length < 10) errs.description = '图书介绍至少 10 个字，写写内容亮点或阅读感受吧'
    else if (form.description.trim().length > 1200) errs.description = '图书介绍不能超过 1200 字'
    if (form.originalPrice !== '' && (!Number.isFinite(Number(form.originalPrice)) || Number(form.originalPrice) <= 0 || Number(form.originalPrice) > 99999)) {
      errs.originalPrice = '原价需要是大于 0 的数字，或留空'
    }
    const price = Number(form.price)
    if (form.price === '' || !Number.isFinite(price) || price <= 0) errs.price = '请填写售价'
    else if (price > 99999) errs.price = '售价过高，请检查是否填写正确'
    const stock = Number(form.stock)
    if (!Number.isInteger(stock) || stock < 1 || stock > 99) errs.stock = '库存需要是 1–99 的整数'
    if (!freeShipping) {
      const fee = Number(form.shippingFee)
      if (form.shippingFee === '' || !Number.isFinite(fee) || fee <= 0 || fee > 100) errs.shippingFee = '请填写 1–100 元的运费，或选择包邮'
    }
    if (form.city.trim().length > 20) errs.city = '城市名称不能超过 20 个字'
    return errs
  }

  async function handleSubmit(e) {
    e?.preventDefault()
    if (submitting) return
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      toast('还有几处信息需要检查一下', 'error')
      const firstKey = Object.keys(errs)[0]
      const el = document.querySelector(`[data-field="${firstKey}"]`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        const input = el.querySelector('input, textarea, select')
        if (input) input.focus({ preventScroll: true })
      }
      return
    }
    setSubmitting(true)
    setSubmitError('')
    const payload = {
      title: form.title.trim(), author: form.author.trim(), publisher: form.publisher.trim(),
      publishYear: form.publishYear === '' ? null : Number(form.publishYear),
      categoryId: Number(form.categoryId), condition: form.condition,
      conditionNote: form.conditionNote.trim(), description: form.description.trim(),
      originalPrice: form.originalPrice === '' ? null : Number(form.originalPrice),
      price: Number(form.price), stock: Number(form.stock),
      shippingFee: freeShipping ? 0 : Number(form.shippingFee),
      city: form.city.trim(), images: coverMode === 'uploads' ? uploadedImages : [],
      coverTheme: form.coverTheme, coverStyle: form.coverStyle,
    }
    try {
      if (isEdit) {
        await api(`/books/${id}`, { method: 'PATCH', body: payload })
        toast('修改已保存')
        navigate('/sell', { replace: true })
      } else {
        const res = await api('/books', { method: 'POST', body: payload })
        toast('上架成功，等待书友发现它吧')
        navigate(`/books/${res.book.id}`, { replace: true })
      }
    } catch (err) {
      setSubmitError(err.message)
      toast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <div className="container page-pad"><LoadingBlock text={isEdit ? '正在读取图书信息…' : '正在准备发布表单…'} minHeight={360} /></div>
  }

  if (loadError) {
    return (
      <div className="container page-pad">
        <EmptyState
          icon={BookOpen}
          title={isEdit ? '无法编辑这本书' : '表单加载失败'}
          text={loadError}
          action={(
            <div className="empty-actions">
              <Link to="/sell" className="btn btn-primary">返回卖家中心</Link>
              <Link to="/books" className="btn btn-outline">去逛书</Link>
            </div>
          )}
        />
      </div>
    )
  }

  const categories = meta?.categories || []
  const conditions = meta?.conditions || Object.keys(CONDITION_META)
  const themes = meta?.themes || []
  const styles = meta?.styles || []

  return (
    <div className="book-form-page page-pad-bottom">
      <div className="container">
        <nav className="breadcrumb" aria-label="面包屑">
          <Link to="/">首页</Link><span>/</span><Link to="/sell">卖家中心</Link><span>/</span>
          <span className="current">{isEdit ? '编辑图书' : '发布新书'}</span>
        </nav>

        <div className="book-form-head">
          <div>
            <Link to="/sell" className="back-link"><ArrowLeft size={16} />返回卖家中心</Link>
            <h1 className="page-title">{isEdit ? '编辑图书信息' : '发布一本旧书'}</h1>
            <p className="page-subtitle">把品相、价格和故事写清楚，书友会更放心地把它带回家。</p>
          </div>
          <div className="book-form-progress">
            <span className="active"><i>1</i>填写信息</span><span><i>2</i>上架展示</span><span><i>3</i>沟通成交</span>
          </div>
        </div>

        <form className="book-form-layout" onSubmit={handleSubmit} noValidate>
          <div className="book-form-main">
            {submitError && <div className="form-error" role="alert"><AlertCircle size={17} /><span>{submitError}</span></div>}

            {/* 基本信息 */}
            <section className="form-card">
              <div className="form-card-head">
                <span className="form-step">01</span>
                <div><h2>基本信息</h2><p>书名、作者与分类是书友找到它的关键。</p></div>
              </div>
              <div className="form-grid">
                <label className="field span-2" data-field="title">
                  <span className="field-label">书名 <em>*</em></span>
                  <input
                    className={`input ${errors.title ? 'has-error' : ''}`} type="text" value={form.title} maxLength={60}
                    onChange={(e) => setField('title', e.target.value)}
                    placeholder="例如：百年孤独" autoFocus={!isEdit}
                  />
                  {errors.title && <span className="field-error">{errors.title}</span>}
                </label>
                <label className="field" data-field="author">
                  <span className="field-label">作者 <em>*</em></span>
                  <input
                    className={`input ${errors.author ? 'has-error' : ''}`} type="text" value={form.author} maxLength={40}
                    onChange={(e) => setField('author', e.target.value)} placeholder="例如：加西亚·马尔克斯"
                  />
                  {errors.author && <span className="field-error">{errors.author}</span>}
                </label>
                <label className="field" data-field="publisher">
                  <span className="field-label">出版社</span>
                  <input
                    className={`input ${errors.publisher ? 'has-error' : ''}`} type="text" value={form.publisher} maxLength={40}
                    onChange={(e) => setField('publisher', e.target.value)} placeholder="例如：南海出版公司"
                  />
                  {errors.publisher && <span className="field-error">{errors.publisher}</span>}
                </label>
                <label className="field" data-field="categoryId">
                  <span className="field-label">图书分类 <em>*</em></span>
                  <select
                    className={`select ${errors.categoryId ? 'has-error' : ''}`} value={form.categoryId}
                    onChange={(e) => setField('categoryId', e.target.value)}
                  >
                    <option value="">请选择分类</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}（{c.count} 本在售）</option>)}
                  </select>
                  {errors.categoryId && <span className="field-error">{errors.categoryId}</span>}
                </label>
                <label className="field" data-field="publishYear">
                  <span className="field-label">出版年份 <em>· 选填</em></span>
                  <input
                    className={`input ${errors.publishYear ? 'has-error' : ''}`} type="number" inputMode="numeric" value={form.publishYear}
                    onChange={(e) => setField('publishYear', e.target.value)} placeholder="例如：2017" min="1000" max="2100"
                  />
                  {errors.publishYear && <span className="field-error">{errors.publishYear}</span>}
                </label>
                <label className="field" data-field="city">
                  <span className="field-label">所在城市</span>
                  <input
                    className={`input ${errors.city ? 'has-error' : ''}`} type="text" value={form.city} maxLength={20}
                    onChange={(e) => setField('city', e.target.value)} placeholder="例如：杭州"
                  />
                  {errors.city && <span className="field-error">{errors.city}</span>}
                </label>
              </div>

              <div className="field condition-field" data-field="condition">
                <span className="field-label">图书品相 <em>*</em></span>
                <div className="condition-picker" role="radiogroup" aria-label="图书品相">
                  {conditions.map((c) => (
                    <button
                      key={c} type="button" role="radio" aria-checked={form.condition === c}
                      className={`condition-option ${form.condition === c ? 'active' : ''}`}
                      onClick={() => setField('condition', c)}
                    >
                      <strong>{c}</strong>
                      <small>{CONDITION_META[c]?.desc || ''}</small>
                      {form.condition === c && <span className="condition-check"><Check size={12} /></span>}
                    </button>
                  ))}
                </div>
              </div>

              <label className="field" data-field="conditionNote">
                <span className="field-label">品相说明 <em>· 选填，但写清楚能减少沟通成本</em></span>
                <textarea
                  className={`textarea ${errors.conditionNote ? 'has-error' : ''}`} rows={2} maxLength={200}
                  value={form.conditionNote} onChange={(e) => setField('conditionNote', e.target.value)}
                  placeholder="例如：封面边角轻微磨白，内页无笔记；扉页有原主人签名；附赠原书书签。"
                />
                <span className="field-counter">{form.conditionNote.length} / 200</span>
                {errors.conditionNote && <span className="field-error">{errors.conditionNote}</span>}
              </label>
            </section>

            {/* 价格与库存 */}
            <section className="form-card">
              <div className="form-card-head">
                <span className="form-step">02</span>
                <div><h2>价格、库存与运费</h2><p>定个双方都舒服的价格，运费规则写明白。</p></div>
              </div>
              <div className="form-grid">
                <label className="field" data-field="price">
                  <span className="field-label">售价 <em>*</em></span>
                  <div className="input-prefix">
                    <span>¥</span>
                    <input
                      className={`input ${errors.price ? 'has-error' : ''}`} type="number" inputMode="decimal" step="0.01" min="0.01"
                      value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="例如：26.8"
                    />
                  </div>
                  {errors.price && <span className="field-error">{errors.price}</span>}
                </label>
                <label className="field" data-field="originalPrice">
                  <span className="field-label">原价（定价） <em>· 选填</em></span>
                  <div className="input-prefix">
                    <span>¥</span>
                    <input
                      className={`input ${errors.originalPrice ? 'has-error' : ''}`} type="number" inputMode="decimal" step="0.01" min="0"
                      value={form.originalPrice} onChange={(e) => setField('originalPrice', e.target.value)} placeholder="例如：55"
                    />
                  </div>
                  {errors.originalPrice ? <span className="field-error">{errors.originalPrice}</span> : discountHint && <span className={`field-hint ${discountHint.includes('高') ? 'warn' : ''}`}>{discountHint}</span>}
                </label>
                <label className="field" data-field="stock">
                  <span className="field-label">库存数量 <em>*</em></span>
                  <input
                    className={`input ${errors.stock ? 'has-error' : ''}`} type="number" inputMode="numeric" min="1" max="99" step="1"
                    value={form.stock} onChange={(e) => setField('stock', e.target.value)}
                  />
                  {errors.stock ? <span className="field-error">{errors.stock}</span> : <span className="field-hint">同一本书有多本可售时调高数量，通常填 1 即可</span>}
                </label>
                <div className="field" data-field="shippingFee">
                  <span className="field-label">运费方式</span>
                  <div className="ship-toggle">
                    <button type="button" className={freeShipping ? 'active' : ''} onClick={() => { setFreeShipping(true); setErrors((p) => ({ ...p, shippingFee: '' })) }}>包邮</button>
                    <button type="button" className={!freeShipping ? 'active' : ''} onClick={() => setFreeShipping(false)}>另收运费</button>
                  </div>
                  {!freeShipping && (
                    <div className="input-prefix" style={{ marginTop: 8 }}>
                      <span>¥</span>
                      <input
                        className={`input ${errors.shippingFee ? 'has-error' : ''}`} type="number" inputMode="decimal" step="0.01" min="0.01" max="100"
                        value={form.shippingFee} onChange={(e) => setField('shippingFee', e.target.value)} placeholder="例如：6"
                      />
                    </div>
                  )}
                  {errors.shippingFee ? <span className="field-error">{errors.shippingFee}</span> : <span className="field-hint">{freeShipping ? '买家无需另付运费，通常更能吸引下单' : '同一买家一次购买多本时，只收取最高的那一份运费'}</span>}
                </div>
              </div>
            </section>

            {/* 图书介绍 */}
            <section className="form-card">
              <div className="form-card-head">
                <span className="form-step">03</span>
                <div><h2>图书介绍</h2><p>写下内容亮点、适合谁读、版本信息，让书友知道它为什么值得被翻开。</p></div>
              </div>
              <label className="field" data-field="description">
                <span className="field-label">内容简介 <em>*</em></span>
                <textarea
                  className={`textarea ${errors.description ? 'has-error' : ''}`} rows={6} maxLength={1200}
                  value={form.description} onChange={(e) => setField('description', e.target.value)}
                  placeholder="例如：范晔译本，精装版。魔幻现实主义的经典之作，这个版本排版舒服、纸张厚实，适合反复重读。我读完一遍，书脊无折痕，内页干净。"
                />
                <span className="field-counter">{form.description.length} / 1200（至少 10 字）</span>
                {errors.description && <span className="field-error">{errors.description}</span>}
              </label>
            </section>

            {/* 图片与封面 */}
            <section className="form-card">
              <div className="form-card-head">
                <span className="form-step">04</span>
                <div><h2>封面与实拍图</h2><p>有实拍图的书更容易被信任；没有也可以使用自动生成的封面。</p></div>
              </div>

              <div className="cover-mode-tabs" role="tablist" aria-label="封面方式">
                <button type="button" role="tab" aria-selected={coverMode === 'auto'} className={coverMode === 'auto' ? 'active' : ''} onClick={() => setCoverMode('auto')}>
                  <Sparkles size={16} />自动生成封面
                </button>
                <button type="button" role="tab" aria-selected={coverMode === 'uploads'} className={coverMode === 'uploads' ? 'active' : ''} onClick={() => { setCoverMode('uploads'); if (uploadedImages.length === 0) fileInputRef.current?.click() }}>
                  <ImageIcon size={16} />上传实拍图{uploadedImages.length > 0 ? `（${uploadedImages.length}）` : ''}
                </button>
              </div>

              {coverMode === 'auto' && (
                <div className="auto-cover-panel">
                  <div className="auto-cover-controls">
                    <div className="field">
                      <span className="field-label"><Palette size={14} />配色主题</span>
                      <div className="theme-swatches">
                        {themes.map((t) => (
                          <button
                            key={t.key} type="button" title={t.label} aria-label={`配色：${t.label}`}
                            className={`theme-swatch ${form.coverTheme === t.key ? 'active' : ''}`}
                            style={{ background: `linear-gradient(135deg, ${t.colors.bg} 55%, ${t.colors.accent} 55%)` }}
                            onClick={() => setField('coverTheme', t.key)}
                          >
                            {form.coverTheme === t.key && <Check size={13} />}
                          </button>
                        ))}
                      </div>
                      <span className="field-hint">当前：{themes.find((t) => t.key === form.coverTheme)?.label || '松林'}</span>
                    </div>
                    <div className="field">
                      <span className="field-label">版式风格</span>
                      <div className="style-options">
                        {styles.map((s) => (
                          <button
                            key={s.id} type="button" className={`style-option ${form.coverStyle === s.id ? 'active' : ''}`}
                            onClick={() => setField('coverStyle', s.id)}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {uploadedImages.length > 0 && (
                      <div className="soft-notice">你已上传 {uploadedImages.length} 张实拍图；当前选择自动封面，提交时将不使用实拍图，切换回「上传实拍图」即可继续使用。</div>
                    )}
                  </div>
                  <div className="auto-cover-preview">
                    <img src={autoPreview} alt="自动封面预览" />
                    <span>实时预览</span>
                  </div>
                </div>
              )}

              {coverMode === 'uploads' && (
                <div className="upload-panel">
                  <input
                    ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple
                    className="sr-only" id="book-image-input"
                    onChange={(e) => handleFiles(e.target.files)}
                  />
                  {uploadedImages.length === 0 ? (
                    <button type="button" className="upload-drop" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                      <span className="upload-drop-icon">{uploading ? <Spinner size={24} /> : <Upload size={24} />}</span>
                      <strong>{uploading ? '正在上传图片…' : '点击选择实拍图'}</strong>
                      <p>支持 JPG / PNG / WEBP / GIF，最多 5 张，单张不超过 12MB（会自动压缩）</p>
                      <span className="btn btn-outline btn-sm" aria-hidden="true">选择图片</span>
                    </button>
                  ) : (
                    <>
                      <div className="upload-grid">
                        {uploadedImages.map((url, idx) => (
                          <div key={url} className={`upload-item ${idx === 0 ? 'is-cover' : ''}`}>
                            <img src={url} alt={`实拍图 ${idx + 1}`} />
                            {idx === 0
                              ? <span className="upload-cover-tag">封面</span>
                              : <button type="button" className="upload-set-cover" onClick={() => makeCover(url)}>设为封面</button>}
                            <button type="button" className="upload-remove" onClick={() => removeImage(url)} aria-label={`移除第 ${idx + 1} 张图片`}><X size={14} /></button>
                          </div>
                        ))}
                        {uploadedImages.length < 5 && (
                          <button type="button" className="upload-add" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                            {uploading ? <Spinner size={20} /> : <Upload size={20} />}
                            <span>{uploading ? '上传中…' : '继续添加'}</span>
                          </button>
                        )}
                      </div>
                      <p className="field-hint">第一张会作为封面图展示。建议拍摄：正面封面、书脊、版权页、内页品相与瑕疵处，最多 5 张。</p>
                    </>
                  )}
                  {imageError && <p className="field-error" style={{ marginTop: 10 }}>{imageError}</p>}
                </div>
              )}
            </section>
          </div>

          {/* 右侧预览与提交 */}
          <aside className="book-form-aside">
            <div className="form-preview-card">
              <div className="form-preview-label"><span>{usingUploads ? '实拍图封面' : '自动封面预览'}</span><em>{form.condition}</em></div>
              <div className="form-preview-cover"><img src={activeCover} alt="封面预览" /></div>
              <h3>{form.title.trim() || '你的书名'}</h3>
              <p>{form.author.trim() || '作者'}{form.publisher.trim() ? ` · ${form.publisher.trim()}` : ''}</p>
              <div className="form-preview-price">
                <strong>{money(form.price && Number(form.price) > 0 ? form.price : 0)}</strong>
                {form.originalPrice && Number(form.originalPrice) > 0 && <s>{money(form.originalPrice)}</s>}
                <span>{freeShipping ? '包邮' : (form.shippingFee ? `运费 ${money(form.shippingFee)}` : '运费待定')}</span>
              </div>
              <div className="form-preview-meta">
                <span>库存 {form.stock || '—'} 本</span>
                <span>{categories.find((c) => String(c.id) === String(form.categoryId))?.name || '未选分类'}</span>
              </div>
            </div>

            <div className="form-submit-card">
              <p><Sparkles size={15} />发布后，这本书会立刻出现在「逛书」和你的书摊中，可随时编辑或下架。</p>
              <button type="submit" className="btn btn-accent btn-lg btn-block" disabled={submitting || uploading}>
                {submitting ? <Spinner size={18} /> : <Save size={18} />}{submitting ? '正在保存…' : (isEdit ? '保存修改' : '确认发布上架')}
              </button>
              <Link to="/sell" className="btn btn-ghost btn-block">取消，返回卖家中心</Link>
            </div>
          </aside>
        </form>
      </div>
    </div>
  )
}
