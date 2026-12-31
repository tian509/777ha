import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Heart, Star } from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../store'
import { money, plainMoney } from '../utils'
import { Avatar, ConditionBadge } from './Ui'

export default function BookCard({ book, showSeller = true, onUnfavorite, className = '' }) {
  const { user, refreshSummary } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [fav, setFav] = useState(Boolean(book.favorited))
  const [busy, setBusy] = useState(false)

  useEffect(() => { setFav(Boolean(book.favorited)) }, [book.favorited, book.id])

  async function toggleFav(e) {
    e.preventDefault()
    e.stopPropagation()
    if (busy) return
    if (!user) {
      toast('登录后就可以收藏喜欢的书啦', 'info')
      navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`)
      return
    }
    setBusy(true)
    try {
      if (fav) {
        await api(`/favorites/${book.id}`, { method: 'DELETE' })
        setFav(false)
        toast('已取消收藏', 'info')
        onUnfavorite?.(book.id)
      } else {
        await api('/favorites', { method: 'POST', body: { bookId: book.id } })
        setFav(true)
        toast('已加入收藏，方便之后回来找它')
      }
      refreshSummary()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const sold = book.status !== 'on_sale'
  const detailUrl = `/books/${book.id}`

  return (
    <article className={`book-card ${className}`}>
      <div className="book-cover-wrap">
        <Link to={detailUrl} className="book-cover-link" aria-label={`查看《${book.title}》`}>
          <div className="book-cover">
            <img src={book.coverImage} alt={`《${book.title}》封面`} loading="lazy" />
          </div>
        </Link>
        <span className="book-cond"><ConditionBadge condition={book.condition} /></span>
        <button
          type="button"
          className={`fav-btn ${fav ? 'is-fav' : ''}`}
          onClick={toggleFav}
          aria-label={fav ? '取消收藏' : '收藏这本书'}
          aria-pressed={fav}
          title={fav ? '取消收藏' : '收藏'}
        >
          <Heart size={17} fill={fav ? 'currentColor' : 'none'} strokeWidth={2} />
        </button>
        {sold && (
          <div className="book-sold-mask">
            <span>{book.status === 'sold' ? '已售罄' : '已下架'}</span>
          </div>
        )}
      </div>
      <div className="book-card-body">
        <Link to={detailUrl} className="book-title-link">
          <h3 className="book-card-title" title={book.title}>{book.title}</h3>
        </Link>
        <p className="book-card-author">{book.author}</p>
        <div className="book-price-row">
          <span className="price"><small>¥</small>{plainMoney(book.price)}</span>
          {book.originalPrice ? <s className="orig-price">¥{plainMoney(book.originalPrice)}</s> : null}
          {book.shippingFee === 0
            ? <span className="ship-free">包邮</span>
            : <span className="ship-fee">运费 {money(book.shippingFee)}</span>}
        </div>
        {showSeller && (
          <div className="book-seller-row">
            <Avatar name={book.seller.nickname} color={book.seller.avatarColor} size={20} />
            <span className="seller-name">{book.seller.nickname}</span>
            {book.seller.rating > 0 && (
              <span className="seller-rating"><Star size={11} fill="currentColor" strokeWidth={0} />{book.seller.rating.toFixed(1)}</span>
            )}
            <span className="seller-city">{book.city || book.seller.city}</span>
          </div>
        )}
      </div>
    </article>
  )
}
