import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import {
  User, Lock, Eye, EyeOff, AlertCircle, ArrowRight, Store, BookOpen, RefreshCw, Check,
} from 'lucide-react'
import { useAuth, useToast } from '../store'
import { safeRedirect } from '../utils'
import { Spinner } from '../components/Ui'
import { AuthArt } from './LoginPage'

const ROLES = [
  { key: 'buyer', title: '我是买家', desc: '淘几本喜欢的旧书慢慢读', Icon: BookOpen },
  { key: 'seller', title: '我是卖家', desc: '把书架上的闲置好书出掉', Icon: Store },
  { key: 'both', title: '买书也卖书', desc: '一边淘书，一边清理书架', Icon: RefreshCw },
]

function validateForm({ nickname, account, password, confirm }) {
  const errors = {}
  if (nickname.trim().length < 2 || nickname.trim().length > 20) errors.nickname = '昵称长度需要在 2–20 个字符之间'
  const acc = account.trim()
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(acc)
  const isPhone = /^1[3-9]\d{9}$/.test(acc)
  if (!isEmail && !isPhone) errors.account = '请输入正确的邮箱或 11 位手机号'
  if (password.length < 6 || password.length > 32) errors.password = '密码长度需要在 6–32 位之间'
  if (confirm !== password) errors.confirm = '两次输入的密码不一致'
  return errors
}

export default function RegisterPage() {
  const { user, loading, register } = useAuth()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const rawRedirect = searchParams.get('redirect') || ''
  const redirect = safeRedirect(rawRedirect, '')

  const [role, setRole] = useState('buyer')
  const [nickname, setNickname] = useState('')
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const target = redirect || (role === 'buyer' ? '/' : '/sell')
  if (!loading && user) return <Navigate to={target} replace />

  function updateField(setter, key) {
    return (e) => {
      setter(e.target.value)
      if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }))
      if (serverError) setServerError('')
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (submitting) return
    const nextErrors = validateForm({ nickname, account, password, confirm })
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    setSubmitting(true)
    setServerError('')
    try {
      const created = await register({ nickname: nickname.trim(), account: account.trim(), password, role })
      toast(role === 'buyer' ? `注册成功，欢迎你，${created.nickname}` : `注册成功，${created.nickname} 的书摊已经准备好了`)
    } catch (err) {
      setServerError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="container">
        <div className="auth-shell">
          <AuthArt
            title={<>从一本书开始，<br />认识新书友。</>}
            text="注册一个拾卷账号，既可以淘书，也可以随时把书架上的闲置变成下一本书的预算。"
          />
          <div className="auth-card">
            <div className="auth-card-head">
              <span className="eyebrow">加入拾卷</span>
              <h1>创建账号</h1>
              <p>选一个身份开始，之后随时可以在个人中心补充另一种身份。</p>
            </div>

            <div className="role-picker" role="radiogroup" aria-label="选择身份">
              {ROLES.map(({ key, title, desc, Icon }) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={role === key}
                  className={`role-card ${role === key ? 'active' : ''}`}
                  onClick={() => setRole(key)}
                >
                  <span className="role-icon"><Icon size={19} /></span>
                  <strong>{title}</strong>
                  <small>{desc}</small>
                  {role === key && <span className="role-check"><Check size={12} /></span>}
                </button>
              ))}
            </div>

            {serverError && <div className="form-error" role="alert"><AlertCircle size={17} /><span>{serverError}</span></div>}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <div className="field">
                <span className="field-label">昵称 {role !== 'buyer' && <em>· 将作为书摊名称展示</em>}</span>
                <div className={`input-with-icon ${errors.nickname ? 'has-error' : ''}`}>
                  <User size={17} />
                  <input
                    type="text" value={nickname} onChange={updateField(setNickname, 'nickname')}
                    placeholder={role === 'buyer' ? '比如：爱读旧书的小林' : '比如：梧桐旧书铺'}
                    maxLength={20} autoComplete="nickname" autoFocus
                  />
                </div>
                {errors.nickname && <span className="field-error">{errors.nickname}</span>}
              </div>

              <div className="field">
                <span className="field-label">邮箱 / 手机号</span>
                <div className={`input-with-icon ${errors.account ? 'has-error' : ''}`}>
                  <User size={17} />
                  <input
                    type="text" value={account} onChange={updateField(setAccount, 'account')}
                    placeholder="用于登录，例如 name@example.com 或 13800138000"
                    autoComplete="username"
                  />
                </div>
                {errors.account && <span className="field-error">{errors.account}</span>}
              </div>

              <div className="form-row">
                <div className="field">
                  <span className="field-label">设置密码</span>
                  <div className={`input-with-icon ${errors.password ? 'has-error' : ''}`}>
                    <Lock size={17} />
                    <input
                      type={showPw ? 'text' : 'password'} value={password} onChange={updateField(setPassword, 'password')}
                      placeholder="6–32 位密码" autoComplete="new-password"
                    />
                    <button type="button" className="input-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? '隐藏密码' : '显示密码'}>
                      {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  {errors.password && <span className="field-error">{errors.password}</span>}
                </div>
                <div className="field">
                  <span className="field-label">确认密码</span>
                  <div className={`input-with-icon ${errors.confirm ? 'has-error' : ''}`}>
                    <Lock size={17} />
                    <input
                      type={showPw ? 'text' : 'password'} value={confirm} onChange={updateField(setConfirm, 'confirm')}
                      placeholder="再输入一次密码" autoComplete="new-password"
                    />
                  </div>
                  {errors.confirm && <span className="field-error">{errors.confirm}</span>}
                </div>
              </div>

              <button type="submit" className="btn btn-accent btn-lg btn-block auth-submit" disabled={submitting}>
                {submitting ? <Spinner size={18} /> : null}{submitting ? '正在创建账号…' : '注册并进入拾卷'} {!submitting && <ArrowRight size={17} />}
              </button>
            </form>

            <p className="auth-switch">
              已经有账号了？<Link to={`/login${rawRedirect ? `?redirect=${encodeURIComponent(rawRedirect)}` : ''}`}>直接登录</Link>
              <span className="auth-perk"><Check size={13} />演示环境 · 注册信息仅保存在本机</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
