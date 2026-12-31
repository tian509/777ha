import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import { api } from './api'

const AuthContext = createContext(null)
const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id))
    const timer = timers.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.current.delete(id)
    }
  }, [])

  const toast = useCallback((message, type = 'success', duration) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts((list) => [...list.slice(-2), { id, message: String(message || ''), type }])
    const ms = duration || (type === 'error' ? 4200 : 3000)
    const timer = setTimeout(() => dismiss(id), ms)
    timers.current.set(id, timer)
    return id
  }, [dismiss])

  useEffect(() => () => {
    for (const timer of timers.current.values()) clearTimeout(timer)
    timers.current.clear()
  }, [])

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-viewport" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`} role="status">
            <span className="toast-icon">
              {t.type === 'error' ? <AlertCircle size={18} /> : t.type === 'info' ? <Info size={18} /> : <CheckCircle2 size={18} />}
            </span>
            <span className="toast-text">{t.message}</span>
            <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="关闭提示">
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx.toast
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)

  const applyAuth = useCallback((data) => {
    setUser(data?.user || null)
    setSummary(data?.summary || null)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const data = await api('/auth/me')
      applyAuth(data)
    } catch {
      // 网络异常时保留当前状态，不强制登出
    } finally {
      setLoading(false)
    }
  }, [applyAuth])

  useEffect(() => { refresh() }, [refresh])

  const login = useCallback(async (account, password) => {
    const data = await api('/auth/login', { method: 'POST', body: { account, password } })
    applyAuth(data)
    return data.user
  }, [applyAuth])

  const register = useCallback(async (payload) => {
    const data = await api('/auth/register', { method: 'POST', body: payload })
    applyAuth(data)
    return data.user
  }, [applyAuth])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } catch {
      // 即使网络失败也清空本地登录态
    }
    setUser(null)
    setSummary(null)
  }, [])

  const refreshSummary = useCallback(async () => {
    try {
      const data = await api('/me/summary')
      setSummary(data.summary)
    } catch (err) {
      if (err?.status === 401) {
        setUser(null)
        setSummary(null)
      }
    }
  }, [])

  const updateUser = useCallback((nextUser, nextSummary) => {
    if (nextUser) setUser(nextUser)
    if (nextSummary) setSummary(nextSummary)
  }, [])

  const applySummary = useCallback((nextSummary) => {
    if (nextSummary) setSummary(nextSummary)
  }, [])

  const value = useMemo(() => ({
    user, summary, loading,
    login, register, logout, refresh, refreshSummary, updateUser, applySummary,
  }), [user, summary, loading, login, register, logout, refresh, refreshSummary, updateUser, applySummary])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
