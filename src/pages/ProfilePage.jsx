import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  User, MapPin, Lock, Package, Heart, ShoppingBag, Store, Plus, Pencil, Trash2, Check,
  AlertCircle, ShieldCheck, Eye, EyeOff, ChevronRight,
} from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../store'
import {
  Avatar, ConfirmDialog, EmptyState, LoadingBlock, Spinner,
} from '../components/Ui'
import { AddressFormModal } from '../components/modals'
import { AVATAR_COLORS, ROLE_LABELS, formatDate } from '../utils'

const TABS = [
  { key: 'profile', label: '个人资料', Icon: User },
  { key: 'addresses', label: '收货地址', Icon: MapPin },
  { key: 'security', label: '账号安全', Icon: Lock },
]

export default function ProfilePage() {
  const { user, summary, updateUser, refreshSummary } = useAuth()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam : 'profile'

  // 资料
  const [nickname, setNickname] = useState('')
  const [city, setCity] = useState('')
  const [bio, setBio] = useState('')
  const [avatarColor, setAvatarColor] = useState('#1F4638')
  const [profileError, setProfileError] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)

  // 地址
  const [addresses, setAddresses] = useState([])
  const [addrLoading, setAddrLoading] = useState(true)
  const [addrError, setAddrError] = useState('')
  const [addrModal, setAddrModal] = useState({ open: false, address: null })
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [addrBusy, setAddrBusy] = useState(false)
  const [defaultBusyId, setDefaultBusyId] = useState(null)

  // 密码
  const [oldPw, setOldPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [pwError, setPwError] = useState('')
  const [pwSaving, setPwSaving] = useState(false)

  // 开通书摊
  const [opening, setOpening] = useState(false)

  useEffect(() => {
    if (!user) return
    setNickname(user.nickname || '')
    setCity(user.city || '')
    setBio(user.bio || '')
    setAvatarColor(user.avatarColor || '#1F4638')
  }, [user])

  const loadAddresses = useCallback(async (showLoading = false) => {
    if (showLoading) setAddrLoading(true)
    setAddrError('')
    try {
      const d = await api('/addresses')
      setAddresses(d.items || [])
    } catch (err) {
      setAddrError(err.message)
    } finally {
      setAddrLoading(false)
    }
  }, [])

  useEffect(() => { loadAddresses(true) }, [loadAddresses])

  function switchTab(key) {
    setSearchParams(key === 'profile' ? {} : { tab: key }, { replace: true })
  }

  async function saveProfile(e) {
    e.preventDefault()
    if (profileSaving) return
    if (nickname.trim().length < 2 || nickname.trim().length > 20) return setProfileError('昵称长度需要在 2–20 个字符之间')
    if (bio.trim().length > 200) return setProfileError('个人简介不能超过 200 字')
    if (city.trim().length > 20) return setProfileError('城市名称不能超过 20 个字')
    setProfileError('')
    setProfileSaving(true)
    try {
      const res = await api('/me', { method: 'PATCH', body: { nickname: nickname.trim(), city: city.trim(), bio: bio.trim(), avatarColor } })
      updateUser(res.user)
      toast('个人资料已更新')
    } catch (err) {
      setProfileError(err.message)
    } finally {
      setProfileSaving(false)
    }
  }

  async function setDefaultAddress(addr) {
    if (defaultBusyId) return
    setDefaultBusyId(addr.id)
    try {
      await api(`/addresses/${addr.id}/default`, { method: 'POST', body: {} })
      toast('已设为默认收货地址')
      await loadAddresses(false)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setDefaultBusyId(null)
    }
  }

  async function deleteAddress() {
    if (!deleteTarget) return
    setAddrBusy(true)
    try {
      await api(`/addresses/${deleteTarget.id}`, { method: 'DELETE' })
      toast('收货地址已删除', 'info')
      setDeleteTarget(null)
      await loadAddresses(false)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setAddrBusy(false)
    }
  }

  async function changePassword(e) {
    e.preventDefault()
    if (pwSaving) return
    if (!oldPw || !newPw || !confirmPw) return setPwError('请完整填写当前密码、新密码和确认密码')
    if (newPw.length < 6 || newPw.length > 32) return setPwError('新密码长度需要在 6–32 位之间')
    if (newPw !== confirmPw) return setPwError('两次输入的新密码不一致')
    if (newPw === oldPw) return setPwError('新密码不能与当前密码相同')
    setPwError('')
    setPwSaving(true)
    try {
      await api('/me/password', { method: 'POST', body: { oldPassword: oldPw, newPassword: newPw } })
      toast('密码已更新，其他设备上的登录已退出')
      setOldPw(''); setNewPw(''); setConfirmPw('')
    } catch (err) {
      setPwError(err.message)
    } finally {
      setPwSaving(false)
    }
  }

  async function openShop() {
    if (opening) return
    setOpening(true)
    try {
      const res = await api('/me/seller', { method: 'POST', body: {} })
      updateUser(res.user, res.summary)
      toast('书摊已开通，去发布第一本闲置好书吧')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setOpening(false)
    }
  }

  if (!user) return null

  return (
    <div className="profile-page page-pad-bottom">
      <div className="container">
        <nav className="breadcrumb" aria-label="面包屑">
          <Link to="/">首页</Link><span>/</span><span className="current">个人中心</span>
        </nav>
        <div className="page-title-row">
          <div>
            <h1 className="page-title">个人中心</h1>
            <p className="page-subtitle">管理你的资料、收货地址与账号安全，也可以随时开启卖家身份。</p>
          </div>
        </div>

        <div className="profile-layout">
          <aside className="profile-aside">
            <div className="profile-card">
              <div className="profile-card-top">
                <Avatar name={user.nickname} color={user.avatarColor} size={72} />
                <div>
                  <h2>{user.nickname}</h2>
                  <span className="role-badge">{ROLE_LABELS[user.role] || '书友'}</span>
                </div>
              </div>
              <p className="profile-account">{user.account}</p>
              <p className="profile-bio">{user.bio || '还没有填写个人简介，写一句话介绍自己吧。'}</p>
              <div className="profile-meta-row">
                <span><MapPin size={14} />{user.city || '未填写城市'}</span>
                <span>加入于 {formatDate(user.createdAt)}</span>
              </div>
            </div>

            <nav className="profile-quick" aria-label="快捷入口">
              <Link to="/orders" className="profile-quick-item">
                <span className="pq-icon"><Package size={18} /></span>
                <div><strong>我的订单</strong><small>{summary?.buyerPendingCount > 0 ? `${summary.buyerPendingCount} 笔进行中` : '查看全部订单'}</small></div>
                <ChevronRight size={16} />
              </Link>
              <Link to="/favorites" className="profile-quick-item">
                <span className="pq-icon"><Heart size={18} /></span>
                <div><strong>我的收藏</strong><small>{summary?.favoriteCount ?? 0} 本心仪好书</small></div>
                <ChevronRight size={16} />
              </Link>
              <Link to="/cart" className="profile-quick-item">
                <span className="pq-icon"><ShoppingBag size={18} /></span>
                <div><strong>购物车</strong><small>{summary?.cartCount ?? 0} 件待结算</small></div>
                <ChevronRight size={16} />
              </Link>
              <Link to="/sell" className="profile-quick-item">
                <span className="pq-icon"><Store size={18} /></span>
                <div><strong>{user.canSell ? '卖家中心' : '开通我的书摊'}</strong><small>{user.canSell ? `${summary?.sellerPendingCount > 0 ? `${summary.sellerPendingCount} 笔待发货` : '管理图书与订单'}` : '把闲置好书出掉'}</small></div>
                <ChevronRight size={16} />
              </Link>
            </nav>
          </aside>

          <div className="profile-main">
            <div className="profile-tabs" role="tablist" aria-label="个人中心设置">
              {TABS.map(({ key, label, Icon }) => (
                <button
                  key={key} type="button" role="tab" aria-selected={tab === key}
                  className={`profile-tab ${tab === key ? 'active' : ''}`}
                  onClick={() => switchTab(key)}
                >
                  <Icon size={17} />{label}
                </button>
              ))}
            </div>

            {tab === 'profile' && (
              <section className="profile-panel">
                <div className="panel-head">
                  <h2>个人资料</h2>
                  <p>昵称、简介与头像颜色会展示在你的评价、聊天与书摊中。</p>
                </div>
                {profileError && <div className="form-error" role="alert"><AlertCircle size={16} /><span>{profileError}</span></div>}
                <form onSubmit={saveProfile} className="profile-form" noValidate>
                  <div className="profile-avatar-edit">
                    <Avatar name={nickname || user.nickname} color={avatarColor} size={64} />
                    <div>
                      <span className="field-label">头像颜色</span>
                      <div className="avatar-colors">
                        {AVATAR_COLORS.map((c) => (
                          <button
                            key={c} type="button" aria-label={`选择头像颜色 ${c}`} aria-pressed={avatarColor === c}
                            className={`avatar-color ${avatarColor === c ? 'active' : ''}`} style={{ backgroundColor: c }}
                            onClick={() => setAvatarColor(c)}
                          >
                            {avatarColor === c && <Check size={14} />}
                          </button>
                        ))}
                      </div>
                      <span className="field-hint">头像将显示昵称的第一个字</span>
                    </div>
                  </div>

                  <div className="form-grid">
                    <label className="field">
                      <span className="field-label">昵称 {user.canSell && <em>· 同时作为书摊名称</em>}</span>
                      <input className="input" type="text" value={nickname} maxLength={20} onChange={(e) => { setNickname(e.target.value); if (profileError) setProfileError('') }} placeholder="2–20 个字符" />
                    </label>
                    <label className="field">
                      <span className="field-label">登录账号</span>
                      <input className="input" type="text" value={user.account} disabled />
                      <span className="field-hint">登录账号不可修改</span>
                    </label>
                    <label className="field">
                      <span className="field-label">所在城市</span>
                      <input className="input" type="text" value={city} maxLength={20} onChange={(e) => setCity(e.target.value)} placeholder="例如：上海" />
                    </label>
                  </div>

                  <label className="field">
                    <span className="field-label">个人简介</span>
                    <textarea className="textarea" rows={4} maxLength={200} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="介绍一下你的阅读口味，或者你的书摊。" />
                    <span className="field-counter">{bio.length} / 200</span>
                  </label>

                  <div className="form-actions">
                    <button type="submit" className="btn btn-accent" disabled={profileSaving}>
                      {profileSaving ? <Spinner size={16} /> : null}{profileSaving ? '正在保存…' : '保存修改'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {tab === 'addresses' && (
              <section className="profile-panel">
                <div className="panel-head panel-head-row">
                  <div>
                    <h2>收货地址</h2>
                    <p>下单结算时可以直接选择这里的地址，最多可保存多个。</p>
                  </div>
                  <button type="button" className="btn btn-accent btn-sm" onClick={() => setAddrModal({ open: true, address: null })}><Plus size={15} />新增地址</button>
                </div>

                {addrLoading ? (
                  <LoadingBlock text="正在读取收货地址…" minHeight={200} />
                ) : addrError ? (
                  <EmptyState compact icon={AlertCircle} title="地址加载失败" text={addrError} action={<button type="button" className="btn btn-outline btn-sm" onClick={() => loadAddresses(true)}>重新加载</button>} />
                ) : addresses.length === 0 ? (
                  <EmptyState
                    compact icon={MapPin} title="还没有收货地址"
                    text="添加一个常用地址，下单时就不用重复填写了。"
                    action={<button type="button" className="btn btn-accent" onClick={() => setAddrModal({ open: true, address: null })}><Plus size={16} />添加收货地址</button>}
                  />
                ) : (
                  <div className="address-grid">
                    {addresses.map((a) => (
                      <article key={a.id} className={`address-card ${a.isDefault ? 'is-default' : ''}`}>
                        <div className="address-card-head">
                          <strong>{a.name}</strong>
                          <span>{a.phone}</span>
                          {a.isDefault && <em className="default-tag">默认地址</em>}
                        </div>
                        <p className="address-card-text">{a.region} {a.detail}</p>
                        <div className="address-card-actions">
                          {!a.isDefault && (
                            <button type="button" className="text-btn" onClick={() => setDefaultAddress(a)} disabled={defaultBusyId === a.id}>
                              {defaultBusyId === a.id ? '设置中…' : '设为默认'}
                            </button>
                          )}
                          <button type="button" className="text-btn" onClick={() => setAddrModal({ open: true, address: a })}><Pencil size={14} />编辑</button>
                          <button type="button" className="text-btn danger-text" onClick={() => setDeleteTarget(a)}><Trash2 size={14} />删除</button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {tab === 'security' && (
              <section className="profile-panel">
                <div className="panel-head">
                  <h2>账号安全</h2>
                  <p>定期更换密码，保护你的账号与交易信息。</p>
                </div>

                {pwError && <div className="form-error" role="alert"><AlertCircle size={16} /><span>{pwError}</span></div>}
                <form className="profile-form security-form" onSubmit={changePassword} noValidate>
                  <div className="form-grid">
                    <label className="field span-2">
                      <span className="field-label">当前密码</span>
                      <div className="input-with-icon">
                        <Lock size={16} />
                        <input type={showPw ? 'text' : 'password'} value={oldPw} onChange={(e) => { setOldPw(e.target.value); if (pwError) setPwError('') }} placeholder="请输入当前登录密码" autoComplete="current-password" />
                      </div>
                    </label>
                    <label className="field">
                      <span className="field-label">新密码</span>
                      <div className="input-with-icon">
                        <Lock size={16} />
                        <input type={showPw ? 'text' : 'password'} value={newPw} onChange={(e) => { setNewPw(e.target.value); if (pwError) setPwError('') }} placeholder="6–32 位新密码" autoComplete="new-password" />
                      </div>
                    </label>
                    <label className="field">
                      <span className="field-label">确认新密码</span>
                      <div className="input-with-icon">
                        <Lock size={16} />
                        <input type={showPw ? 'text' : 'password'} value={confirmPw} onChange={(e) => { setConfirmPw(e.target.value); if (pwError) setPwError('') }} placeholder="再输入一次新密码" autoComplete="new-password" />
                      </div>
                    </label>
                  </div>
                  <label className={`check-item ${showPw ? 'checked' : ''}`} style={{ width: 'fit-content' }}>
                    <input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} />
                    <span className="check-box"><Check size={11} /></span>
                    <span>{showPw ? <Eye size={14} /> : <EyeOff size={14} />} 显示密码</span>
                  </label>
                  <div className="form-actions">
                    <button type="submit" className="btn btn-accent" disabled={pwSaving}>{pwSaving ? <Spinner size={16} /> : null}{pwSaving ? '正在更新…' : '更新密码'}</button>
                  </div>
                  <p className="security-note"><ShieldCheck size={15} />修改密码后，其他设备上的登录状态会自动退出，当前设备保持登录。</p>
                </form>

                <div className="seller-entry-card">
                  {user.canSell ? (
                    <>
                      <div>
                        <h3><Store size={18} />我的书摊已开通</h3>
                        <p>前往卖家中心，发布新书、处理订单与售后。</p>
                      </div>
                      <Link to="/sell" className="btn btn-primary">进入卖家中心</Link>
                    </>
                  ) : (
                    <>
                      <div>
                        <h3><Store size={18} />想把闲置的书卖掉？</h3>
                        <p>一键开通书摊，发布第一本闲置好书；开通后仍然可以正常买书。</p>
                      </div>
                      <button type="button" className="btn btn-primary" onClick={openShop} disabled={opening}>
                        {opening ? <Spinner size={16} /> : null}{opening ? '正在开通…' : '开通我的书摊'}
                      </button>
                    </>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>

      <AddressFormModal
        open={addrModal.open}
        address={addrModal.address}
        onClose={() => setAddrModal({ open: false, address: null })}
        onSaved={async () => { setAddrModal({ open: false, address: null }); await loadAddresses(false) }}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteAddress}
        title="删除这个收货地址？"
        description={deleteTarget ? `将删除「${deleteTarget.name} ${deleteTarget.phone}，${deleteTarget.region} ${deleteTarget.detail}」。删除后无法恢复，已产生的订单不受影响。` : ''}
        confirmText="确认删除"
        cancelText="保留"
        tone="danger"
        loading={addrBusy}
      />
    </div>
  )
}
