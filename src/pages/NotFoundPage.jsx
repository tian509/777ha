import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, Home, Search } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="not-found-page">
      <div className="container not-found-inner">
        <div className="not-found-art" aria-hidden="true">
          <div className="nf-book nf-book-1"><span>404</span></div>
          <div className="nf-book nf-book-2"><BookOpen size={44} /></div>
          <div className="nf-book nf-book-3"><span>拾</span></div>
        </div>
        <span className="eyebrow">PAGE NOT FOUND</span>
        <h1>这一页，好像被谁借走了</h1>
        <p>你访问的页面不存在，或者这本书已经被人带回了家。不如回到书架前，重新挑一本？</p>
        <div className="not-found-actions">
          <Link to="/" className="btn btn-primary btn-lg"><Home size={17} />回到首页</Link>
          <Link to="/books" className="btn btn-outline btn-lg"><Search size={17} />去逛书</Link>
          <Link to="/orders" className="btn btn-ghost btn-lg"><ArrowLeft size={17} />查看我的订单</Link>
        </div>
      </div>
    </div>
  )
}
