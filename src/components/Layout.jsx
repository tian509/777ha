import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen, ChevronDown, Heart, Home, LayoutGrid, LogOut, MessageCircle, Package, Plus, ShoppingBag,
  Store, User,
} from 'lucide-react'
import { useAuth, useToast } from '../store'
import { Avatar, PageLoading } from './Ui'

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="拾卷首页">
      <span className="brand-mark" aria-hidden="true">拾</span>
      <span className="brand-text">
        <strong>拾卷</strong>
        <small>SHIJUAN BOOKS</small>
      </span>
    </Link>
  )
}

function BadgeDot({ count, className = '' }) {
  if (!count || count <= 0) return null
  return <span className={`badge-dot ${className}`}>{count > 99 ? '99+' : count}</span>
}

function Header() {
  const { user, summary, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => { setMenuOpen(false) }, [location.pathname, location.search])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onDown = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  async function handleLogout() {
    setMenuOpen(false)
    await logout()
    toast('已退出登录，期待下次再翻开一本书', 'info')
    navigate('/')
  }

  return (
    <>
      <div className="top-ribbon">
        <div className="container ribbon-inner">
          <span className="ribbon-left"><span className="ribbon-dot" />把读过的书，交给下一位读者</span>
          <span className="ribbon-right">正版旧书 · 品相透明 · 担保交易 · 满额包邮</span>
        </div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav className="main-nav" aria-label="主导航">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>首页</NavLink>
            <NavLink to="/books" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>逛书</NavLink>
            <NavLink to="/sell" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>卖书</NavLink>
            <NavLink to="/messages" className={({ isActive }) => `nav-link nav-link-msg ${isActive ? 'active' : ''}`}>
              消息
              <BadgeDot count={summary?.unreadMessages} />
            </NavLink>
          </nav>
          <div className="header-actions">
            <Link to="/books" className="icon-btn header-search-btn" aria-label="搜索图书" title="搜索图书">
              <BookOpen size={20} />
            </Link>
            <Link to="/cart" className="icon-btn cart-btn" aria-label="购物车" title="购物车">
              <ShoppingBag size={20} />
              <BadgeDot count={summary?.cartCount} />
            </Link>
            {user ? (
              <div className="user-menu" ref={menuRef}>
                <button
                  type="button"
                  className={`user-trigger ${menuOpen ? 'open' : ''}`}
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <Avatar name={user.nickname} color={user.avatarColor} size={34} />
                  <span className="user-trigger-name">{user.nickname}</span>
                  <ChevronDown size={15} className="user-trigger-caret" />
                </button>
                {menuOpen && (
                  <div className="user-dropdown" role="menu">
                    <div className="dropdown-head">
                      <Avatar name={user.nickname} color={user.avatarColor} size={42} />
                      <div>
                        <strong>{user.nickname}</strong>
                        <span>{user.account}</span>
                      </div>
                    </div>
                    <div className="dropdown-divider" />
                    <Link to="/me" className="dropdown-item" role="menuitem"><User size={17} />个人中心</Link>
                    <Link to="/orders" className="dropdown-item" role="menuitem">
                      <Package size={17} />我的订单
                      {summary?.buyerPendingCount > 0 && <span className="dropdown-count">{summary.buyerPendingCount}</span>}
                    </Link>
                    <Link to="/favorites" className="dropdown-item" role="menuitem"><Heart size={17} />我的收藏</Link>
                    <Link to="/sell" className="dropdown-item" role="menuitem">
                      <Store size={17} />{user.canSell ? '卖家中心' : '开通我的书摊'}
                      {summary?.sellerPendingCount > 0 && <span className="dropdown-count">{summary.sellerPendingCount}</span>}
                    </Link>
                    <div className="dropdown-divider" />
                    <button type="button" className="dropdown-item dropdown-logout" onClick={handleLogout} role="menuitem">
                      <LogOut size={17} />退出登录
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="auth-links">
                <Link to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} className="btn btn-ghost btn-sm">登录</Link>
                <Link to="/register" className="btn btn-primary btn-sm">免费注册</Link>
              </div>
            )}
          </div>
        </div>
      </header>
    </>
  )
}

function MobileNav() {
  const { summary } = useAuth()
  const isActive = (path, prefixes = []) => {
    const p = window.location.pathname
    if (path === '/') return p === '/'
    return p === path || prefixes.some((x) => p.startsWith(x))
  }
  return (
    <nav className="mobile-nav" aria-label="移动端导航">
      <Link to="/" className={`mobile-nav-item ${isActive('/') ? 'active' : ''}`}>
        <Home size={21} /><span>首页</span>
      </Link>
      <Link to="/books" className={`mobile-nav-item ${isActive('/books', ['/sellers']) ? 'active' : ''}`}>
        <LayoutGrid size={21} /><span>逛书</span>
      </Link>
      <Link to="/sell" className={`mobile-nav-item mobile-nav-publish ${isActive('/sell') ? 'active' : ''}`}>
        <span className="publish-circle"><Plus size={24} strokeWidth={2.4} /></span><span>卖书</span>
      </Link>
      <Link to="/messages" className={`mobile-nav-item ${isActive('/messages') ? 'active' : ''}`}>
        <span className="mobile-icon-wrap"><MessageCircle size={21} /><BadgeDot count={summary?.unreadMessages} /></span><span>消息</span>
      </Link>
      <Link to="/me" className={`mobile-nav-item ${isActive('/me', ['/orders', '/favorites']) ? 'active' : ''}`}>
        <User size={21} /><span>我的</span>
      </Link>
    </nav>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Brand />
          <p>让读过的书，遇见下一位读者。<br />拾卷是一个面向所有人的二手书循环市集。</p>
          <span className="footer-seal">旧书新知 · 循环阅读</span>
        </div>
        <div className="footer-col">
          <h4>逛一逛</h4>
          <Link to="/books">全部图书</Link>
          <Link to="/books?category=literature">文学小说</Link>
          <Link to="/books?category=humanities">人文社科</Link>
          <Link to="/books?category=tech">科技计算机</Link>
          <Link to="/books?category=children">童书绘本</Link>
        </div>
        <div className="footer-col">
          <h4>交易指南</h4>
          <Link to="/orders">订单与物流</Link>
          <Link to="/orders?tab=after_sale">售后与退款</Link>
          <Link to="/favorites">我的收藏</Link>
          <Link to="/cart">购物车</Link>
          <Link to="/sell">卖家中心</Link>
        </div>
        <div className="footer-col">
          <h4>关于拾卷</h4>
          <Link to="/register">加入书摊</Link>
          <Link to="/login">登录账号</Link>
          <Link to="/me?tab=addresses">收货地址</Link>
          <Link to="/messages">消息中心</Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© 2026 拾卷 SHIJUAN BOOKS · 二手书交易平台</span>
        <span>演示环境：站内支付与退款均为模拟流程，不会产生真实资金扣款</span>
      </div>
    </footer>
  )
}

export default function Layout() {
  const location = useLocation()
  const { user, refreshSummary } = useAuth()
  const isAuthPage = ['/login', '/register'].includes(location.pathname)
  const isChatPage = location.pathname.startsWith('/messages')
  const hideFooter = isAuthPage || isChatPage
  const hideMobileNav = isAuthPage || isChatPage

  useEffect(() => {
    if (!user) return undefined
    const tick = () => { if (!document.hidden) refreshSummary() }
    const timer = setInterval(tick, 20000)
    const onVisible = () => { if (!document.hidden) refreshSummary() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [user, refreshSummary])

  return (
    <div className={`app-shell ${hideMobileNav ? 'no-mobile-nav' : ''}`}>
      <Header />
      <main className="site-main">
        <Outlet />
      </main>
      {!hideFooter && <Footer />}
      {!hideMobileNav && <MobileNav />}
    </div>
  )
}

export function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoading />
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }
  return children
}

export function RequireSeller({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoading />
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }
  if (!user.canSell) return <Navigate to="/sell" replace />
  return children
}
