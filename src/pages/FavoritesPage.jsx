import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, Heart } from 'lucide-react'
import { api } from '../api'
import BookCard from '../components/BookCard'
import { EmptyState, LoadingBlock } from '../components/Ui'

export default function FavoritesPage() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  const load = () => {
    setError('')
    setItems(null)
    api('/favorites')
      .then((res) => setItems(res.items || []))
      .catch((err) => setError(err.message))
  }

  useEffect(() => { load() }, [])

  const onSaleCount = (items || []).filter((b) => b.status === 'on_sale' && b.stock > 0).length

  return (
    <div className="favorites-page page-pad-bottom">
      <div className="container">
        <nav className="breadcrumb" aria-label="面包屑">
          <Link to="/">首页</Link><span>/</span><Link to="/me">个人中心</Link><span>/</span>
          <span className="current">我的收藏</span>
        </nav>
        <div className="page-title-row">
          <div>
            <h1 className="page-title">我的收藏</h1>
            <p className="page-subtitle">
              {items && items.length > 0
                ? `共收藏 ${items.length} 本，其中 ${onSaleCount} 本仍在售。`
                : '遇到心动的旧书先收藏起来，想好了再带它回家。'}
            </p>
          </div>
          <Link to="/books" className="btn btn-outline btn-sm">继续逛书 <ArrowRight size={15} /></Link>
        </div>

        {error ? (
          <EmptyState
            icon={AlertCircle}
            title="收藏列表加载失败"
            text={error}
            action={<button type="button" className="btn btn-primary" onClick={load}>重新加载</button>}
          />
        ) : !items ? (
          <LoadingBlock text="正在整理你的收藏…" minHeight={320} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="还没有收藏任何书"
            text="逛书时点一下书封右上角的小爱心，就能把喜欢的书收在这里，之后回来找它更方便。"
            action={<Link to="/books" className="btn btn-primary">去逛逛好书</Link>}
          />
        ) : (
          <div className="book-grid cols-4 favorites-grid">
            {items.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onUnfavorite={(id) => setItems((list) => list.filter((b) => b.id !== id))}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
