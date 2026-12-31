import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import {
  User, Lock, Eye, EyeOff, AlertCircle, ArrowRight, ShieldCheck, MessageCircle, Package, Check,
} from 'lucide-react'
import { useAuth, useToast } from '../store'
import { autoCoverUrl, safeRedirect } from '../utils'
import { Spinner } from '../components/Ui'

export function AuthArt({ title, text }) {
  return (
    <div className="auth-art">
      <div className="auth-art-top">
        <Link to="/" className="auth-brand">
          <span className="brand-mark">拾</span>
          <span><strong>拾卷</strong><small>SHIJUAN BOOKS</small></span>
        </Link>
      </div>
      <div className="auth-art-copy">
        <span className="eyebrow eyebrow-light">二手书循环市集</span>
        <h2>{title || <>让好书，<br />再读一次。</>}</h2>
        <p>{text || '在这里，每一本旧书都被认真描述、亲手打包，遇见下一位愿意读它的人。'}</p>
      </div>
      <div className="auth-art-books" aria-hidden="true">
        <div className="auth-book auth-book-1">
          <img src={autoCoverUrl({ title: '活着', author: '余华', publisher: '作家出版社', theme: 'clay', style: 'frame' })} alt="" />
        </div>
        <div className="auth-book auth-book-2">
          <img src={autoCoverUrl({ title: '月亮与六便士', author: '毛姆', publisher: '浙江文艺出版社', theme: 'navy', style: 'arch' })} alt="" />
        </div>
        <div className="auth-book auth-book-3">
          <img src={autoCoverUrl({ title: '小王子', author: '圣埃克苏佩里', publisher: '人民文学出版社', theme: 'sky', style: 'arch' })} alt="" />
        </div>
      </div>
      <ul className="auth-art-points">
        <li><ShieldCheck size={17} />担保交易，确认收货后结算</li>
        <li><MessageCircle size={17} />买前直接沟通，品相问清楚</li>
        <li><Package size={17} />订单状态与物流全程可追踪</li>
      </ul>
    </div>
  )
}

export default function LoginPage() {
  const { user, loading, login } = useAuth()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const rawRedirect = searchParams.get('redirect') || ''
  const redirect = safeRedirect(rawRedirect, '/')

  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) return <Navigate to={redirect} replace />

  function fillDemo(type) {
    setAccount(type === 'seller' ? 'seller@shijuan.cn' : 'buyer@shijuan.cn')
    setPassword('123456')
    setError('')
    toast(type === 'seller' ? '已填入卖家体验账号，点击登录即可' : '已填入买家体验账号，点击登录即可', 'info')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (submitting) return
    if (!account.trim() || !password) {
      setError('请输入账号和密码')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const logged = await login(account.trim(), password)
      toast(`欢迎回来，${logged.nickname}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="container">
        <div className="auth-shell">
          <AuthArt />
          <div className="auth-card">
            <div className="auth-card-head">
              <span className="eyebrow">欢迎回来</span>
              <h1>登录拾卷</h1>
              <p>继续逛书、聊天，或者看看你的订单到哪了。</p>
            </div>

            {error && <div className="form-error" role="alert"><AlertCircle size={17} /><span>{error}</span></div>}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <label className="field">
                <span className="field-label">邮箱 / 手机号</span>
                <div className="input-with-icon">
                  <User size={17} />
                  <input
                    type="text" value={account} onChange={(e) => setAccount(e.target.value)}
                    placeholder="请输入注册时使用的邮箱或手机号" autoComplete="username" autoFocus
                  />
                </div>
              </label>
              <label className="field">
                <span className="field-label">密码</span>
                <div className="input-with-icon">
                  <Lock size={17} />
                  <input
                    type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="请输入登录密码" autoComplete="current-password"
                  />
                  <button type="button" className="input-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? '隐藏密码' : '显示密码'}>
                    {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>
              <button type="submit" className="btn btn-accent btn-lg btn-block auth-submit" disabled={submitting}>
                {submitting ? <Spinner size={18} /> : null}{submitting ? '正在登录…' : '登录'} {!submitting && <ArrowRight size={17} />}
              </button>
            </form>

            <div className="demo-box">
              <div className="demo-box-head">
                <strong>一键体验</strong>
                <span>两个账号已预置书单、订单与聊天记录，密码均为 123456</span>
              </div>
              <div className="demo-btns">
                <button type="button" className="demo-btn" onClick={() => fillDemo('buyer')}>
                  <span className="demo-avatar" style={{ background: '#C25A38' }}>拾</span>
                  <span><strong>买家体验账号</strong><small>小拾 · 有购物车与待收货订单</small></span>
                </button>
                <button type="button" className="demo-btn" onClick={() => fillDemo('seller')}>
                  <span className="demo-avatar" style={{ background: '#1F4638' }}>林</span>
                  <span><strong>卖家体验账号</strong><small>林溪旧书铺 · 有书摊与待发货订单</small></span>
                </button>
              </div>
            </div>

            <p className="auth-switch">
              还没有账号？<Link to={`/register${rawRedirect ? `?redirect=${encodeURIComponent(rawRedirect)}` : ''}`}>免费注册</Link>
              <span className="auth-perk"><Check size={13} />注册即用 · 无需邮箱验证</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
