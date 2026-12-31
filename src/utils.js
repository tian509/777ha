export const CONDITIONS = ['全新', '九成新', '八成新', '七成新', '六成新']

export const CONDITION_META = {
  '全新': { tone: 'new', desc: '未拆封或几乎未翻阅' },
  '九成新': { tone: '9', desc: '轻微翻阅，无笔记' },
  '八成新': { tone: '8', desc: '有使用痕迹，少量笔记' },
  '七成新': { tone: '7', desc: '明显使用痕迹，有笔记' },
  '六成新': { tone: '6', desc: '痕迹明显，不影响阅读' },
}

export const ORDER_STATUS = {
  pending_payment: { label: '待付款', desc: '订单已创建，请尽快完成支付', tone: 'amber', step: 0 },
  pending_shipment: { label: '待发货', desc: '买家已付款，等待卖家发货', tone: 'blue', step: 1 },
  shipped: { label: '待收货', desc: '卖家已发货，等待买家确认收货', tone: 'indigo', step: 2 },
  completed: { label: '已完成', desc: '交易已完成，感谢你让好书继续流动', tone: 'green', step: 3 },
  cancelled: { label: '已取消', desc: '订单已取消，库存已释放', tone: 'gray', step: -1 },
  refunded: { label: '已退款', desc: '售后已完成，款项已原路退回', tone: 'gray', step: -1 },
}

export const ORDER_TABS = [
  { key: 'all', label: '全部订单' },
  { key: 'pending_payment', label: '待付款' },
  { key: 'pending_shipment', label: '待发货' },
  { key: 'shipped', label: '待收货' },
  { key: 'to_review', label: '待评价' },
  { key: 'completed', label: '已完成' },
  { key: 'after_sale', label: '售后 / 退款' },
]

export const AFTER_SALE_STATUS = {
  pending: { label: '处理中', tone: 'amber' },
  approved: { label: '已同意', tone: 'green' },
  rejected: { label: '已拒绝', tone: 'gray' },
}

export const AFTER_SALE_TYPES = {
  refund: '仅退款',
  return_refund: '退货退款',
}

export const AFTER_SALE_REASONS = ['品相与描述不符', '缺页 / 破损 / 污渍', '发错货', '物流长时间未送达', '不想要了', '其他原因']

export const PAYMENT_METHODS = [
  { key: 'wechat', label: '微信支付', hint: '推荐 · 演示支付' },
  { key: 'alipay', label: '支付宝', hint: '演示支付' },
  { key: 'bank', label: '银行卡', hint: '演示支付' },
]

export const PAYMENT_LABELS = { wechat: '微信支付', alipay: '支付宝', bank: '银行卡' }

export const REVIEW_TAGS = ['品相相符', '包装用心', '发货迅速', '沟通愉快', '物超所值']

export const ROLE_LABELS = { buyer: '书友', seller: '卖家', both: '书友 · 卖家' }

export const AVATAR_COLORS = ['#1F4638', '#C25A38', '#3E5C76', '#9B4D6B', '#B8753E', '#5B6E4F', '#8A5A2B', '#4C6B7A']

export const CATEGORY_META = {
  literature: { bg: '#F6E4D9', ink: '#9B4627' },
  humanities: { bg: '#E3ECF3', ink: '#2F4E6B' },
  business: { bg: '#F5EBD5', ink: '#84641E' },
  tech: { bg: '#E1EEE7', ink: '#215442' },
  art: { bg: '#F3E2EB', ink: '#83405E' },
  textbooks: { bg: '#E7E9F3', ink: '#47567F' },
  children: { bg: '#FAEBD9', ink: '#A5641F' },
  life: { bg: '#E9EEDD', ink: '#586A3A' },
}

export function categoryMeta(slug) {
  return CATEGORY_META[slug] || { bg: '#EFE8DB', ink: '#5B4B31' }
}

export function plainMoney(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '0'
  const fixed = n.toFixed(2)
  return fixed.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')
}

export function money(value) {
  return `¥${plainMoney(value)}`
}

export function timeAgo(iso) {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const diff = Math.max(0, Date.now() - t)
  const minute = 60 * 1000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < minute) return '刚刚'
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`
  if (diff < 2 * day) return '昨天'
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`
  const d = new Date(t)
  const now = new Date()
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1} 月 ${d.getDate()} 日`
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

export function formatShortDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (d.toDateString() === now.toDateString()) return hm
  const yesterday = new Date(now.getTime() - 86400000)
  if (d.toDateString() === yesterday.toDateString()) return `昨天 ${hm}`
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}/${d.getDate()} ${hm}`
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

export function chatDayLabel(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return '今天'
  if (d.toDateString() === new Date(now.getTime() - 86400000).toDateString()) return '昨天'
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1} 月 ${d.getDate()} 日`
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

export function chatTime(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function conditionTone(condition) {
  return CONDITION_META[condition]?.tone || '8'
}

export function getInitial(name) {
  const text = String(name || '书').trim()
  return text ? Array.from(text)[0].toUpperCase() : '书'
}

export function autoCoverUrl({ title, author, theme = 'forest', style = 'frame', publisher = '拾卷旧书' }) {
  const params = new URLSearchParams({
    title: title || '你的书名',
    author: author || '作者',
    theme,
    style,
    publisher: publisher || '拾卷旧书',
  })
  return `/api/covers/auto.svg?${params.toString()}`
}

export function safeRedirect(value, fallback = '/') {
  if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')) return value
  return fallback
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('读取图片失败，请重试'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片解析失败，请换一张试试'))
    img.src = src
  })
}

export async function compressImage(file, { maxDim = 1400, quality = 0.86 } = {}) {
  if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.type)) {
    throw new Error('仅支持 JPG、PNG、WEBP、GIF 格式的图片')
  }
  if (file.size > 12 * 1024 * 1024) throw new Error('单张图片不能超过 12MB')
  if (file.type === 'image/gif') {
    if (file.size > 4 * 1024 * 1024) throw new Error('GIF 图片不能超过 4MB')
    return fileToDataUrl(file)
  }
  const dataUrl = await fileToDataUrl(file)
  const img = await loadImage(dataUrl)
  let width = img.naturalWidth || img.width
  let height = img.naturalHeight || img.height
  const longest = Math.max(width, height)
  if (longest > maxDim) {
    const ratio = maxDim / longest
    width = Math.round(width * ratio)
    height = Math.round(height * ratio)
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, width)
  canvas.height = Math.max(1, height)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

export function pluralBooks(n) {
  return `${n} 本`
}
