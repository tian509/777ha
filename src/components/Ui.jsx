import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  X, Star, BookOpen, Landmark, TrendingUp, Monitor, Palette, GraduationCap, Smile, Coffee,
  Loader2, AlertTriangle, Check,
} from 'lucide-react'
import { ORDER_STATUS, AFTER_SALE_STATUS, CONDITION_META, getInitial } from '../utils'

export function Avatar({ name, color = '#1F4638', size = 36, square = false, className = '', style }) {
  return (
    <span
      className={`avatar ${square ? 'avatar-square' : ''} ${className}`}
      style={{
        width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.42)),
        backgroundColor: color, ...style,
      }}
      aria-hidden="true"
    >
      {getInitial(name)}
    </span>
  )
}

export function ConditionBadge({ condition, soft = false }) {
  const tone = CONDITION_META[condition]?.tone || '8'
  return <span className={`cond-badge cond-${tone} ${soft ? 'cond-soft' : ''}`}>{condition}</span>
}

export function StatusBadge({ status }) {
  const meta = ORDER_STATUS[status] || { label: status, tone: 'gray' }
  return <span className={`status-badge tone-${meta.tone}`}>{meta.label}</span>
}

export function AfterSaleBadge({ status }) {
  const meta = AFTER_SALE_STATUS[status] || { label: status, tone: 'gray' }
  return <span className={`status-badge tone-${meta.tone}`}>{meta.label}</span>
}

export function Stars({ value = 0, size = 14, showValue = false, count }) {
  const rounded = Math.round(Number(value) || 0)
  return (
    <span className="stars" aria-label={`评分 ${value} 星`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= rounded ? 'star-on' : 'star-off'} fill={i <= rounded ? 'currentColor' : 'none'} strokeWidth={1.8} />
      ))}
      {showValue && <span className="stars-value">{Number(value || 0).toFixed(1)}</span>}
      {count !== undefined && <span className="stars-count">({count})</span>}
    </span>
  )
}

export function StarInput({ value, onChange, size = 28 }) {
  return (
    <div className="star-input" role="radiogroup" aria-label="评分">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          className={`star-btn ${i <= value ? 'active' : ''}`}
          onClick={() => onChange(i)}
          aria-label={`${i} 星`}
          aria-checked={value === i}
          role="radio"
        >
          <Star size={size} fill={i <= value ? 'currentColor' : 'none'} strokeWidth={1.7} />
        </button>
      ))}
    </div>
  )
}

export function Spinner({ size = 20, className = '' }) {
  return <Loader2 size={size} className={`spin ${className}`} aria-hidden="true" />
}

export function LoadingBlock({ text = '正在加载…', minHeight = 200 }) {
  return (
    <div className="loading-block" style={{ minHeight }}>
      <Spinner size={24} />
      <span>{text}</span>
    </div>
  )
}

export function PageLoading({ text = '正在翻开这一页…' }) {
  return (
    <div className="page-loading">
      <span className="page-loading-mark">拾</span>
      <Spinner size={22} />
      <span>{text}</span>
    </div>
  )
}

export function EmptyState({ icon: Icon = BookOpen, title, text, action, compact = false }) {
  return (
    <div className={`empty-state ${compact ? 'empty-compact' : ''}`}>
      <span className="empty-icon"><Icon size={30} strokeWidth={1.6} /></span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

export function CategoryIcon({ slug, size = 22 }) {
  const map = {
    literature: BookOpen,
    humanities: Landmark,
    business: TrendingUp,
    tech: Monitor,
    art: Palette,
    textbooks: GraduationCap,
    children: Smile,
    life: Coffee,
  }
  const Icon = map[slug] || BookOpen
  return <Icon size={size} strokeWidth={1.8} />
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', dismissible = true, className = '' }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissible) onClose?.()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, dismissible, onClose])

  if (!open) return null
  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(e) => { if (e.target === e.currentTarget && dismissible) onClose?.() }}
    >
      <div className={`modal-panel modal-${size} ${className}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : '弹窗'}>
        {(title || dismissible) && (
          <div className="modal-head">
            <div>
              {title && <h3>{title}</h3>}
              {subtitle && <p>{subtitle}</p>}
            </div>
            {dismissible && (
              <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="关闭">
                <X size={19} />
              </button>
            )}
          </div>
        )}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({
  open, onClose, onConfirm, title = '确认操作', description, children,
  confirmText = '确认', cancelText = '取消', tone = 'primary', loading = false,
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      size="sm"
      dismissible={!loading}
      footer={(
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={loading}>{cancelText}</button>
          <button type="button" className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={loading}>
            {loading ? <Spinner size={16} /> : null}{confirmText}
          </button>
        </>
      )}
    >
      <div className="confirm-body">
        <span className={`confirm-icon ${tone === 'danger' ? 'danger' : ''}`}>
          {tone === 'danger' ? <AlertTriangle size={22} /> : <Check size={22} />}
        </span>
        <div>
          {description && <p className="confirm-desc">{description}</p>}
          {children}
        </div>
      </div>
    </Modal>
  )
}

export function SectionHeading({ eyebrow, title, subtitle, action, align = 'left' }) {
  return (
    <div className={`section-heading align-${align}`}>
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
