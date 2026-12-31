import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Send, ArrowLeft, Search, MessageCircle, Info, ShoppingBag, Store, ChevronRight, X, BookOpen, RefreshCw,
} from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../store'
import { useMediaQuery } from '../hooks'
import { Avatar, EmptyState, LoadingBlock, Spinner } from '../components/Ui'
import { chatDayLabel, chatTime, formatShortDate, money, plainMoney } from '../utils'

const QUICK_REPLIES = {
  buyer: ['请问书里有没有划线或笔记？', '可以拍一下版权页和内页吗？', '这本书包邮吗？', '今天下单大概什么时候发货？'],
  seller: ['书还在的，可以直接拍～', '我检查过内页，很干净，没有划线。', '今天下单今天就能发。', '谢谢喜欢，收到后记得确认收货哦。'],
}

export default function MessagesPage() {
  const { user, summary, applySummary } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const isDesktop = useMediaQuery('(min-width: 900px)')

  const rawC = Number(searchParams.get('c'))
  const activeId = Number.isInteger(rawC) && rawC > 0 ? rawC : null

  const [conversations, setConversations] = useState([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [search, setSearch] = useState('')

  const [thread, setThread] = useState(null)
  const [messages, setMessages] = useState([])
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState('')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)

  const lastIdRef = useRef(0)
  const endRef = useRef(null)
  const textareaRef = useRef(null)
  const activeIdRef = useRef(activeId)

  useEffect(() => { activeIdRef.current = activeId }, [activeId])

  const loadConversations = useCallback(async (showLoading = false) => {
    if (showLoading) setListLoading(true)
    try {
      const d = await api('/conversations')
      setConversations(d.items || [])
      setListError('')
    } catch (err) {
      if (showLoading) setListError(err.message)
    } finally {
      if (showLoading) setListLoading(false)
    }
  }, [])

  useEffect(() => {
    loadConversations(true)
    const timer = setInterval(() => { if (!document.hidden) loadConversations(false) }, 6000)
    const onVisible = () => { if (!document.hidden) loadConversations(false) }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [loadConversations])

  // 桌面端默认打开第一条会话
  useEffect(() => {
    if (isDesktop && !activeId && conversations.length > 0) {
      setSearchParams({ c: String(conversations[0].id) }, { replace: true })
    }
  }, [isDesktop, activeId, conversations, setSearchParams])

  const scrollToBottom = useCallback((smooth = false) => {
    window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' })
    }, 70)
  }, [])

  const markRead = useCallback(async (convId) => {
    try {
      const res = await api(`/conversations/${convId}/read`, { method: 'POST', body: {} })
      if (res.summary) applySummary(res.summary)
      setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)))
    } catch {
      // 已读状态失败不打断聊天
    }
  }, [applySummary])

  const appendMessages = useCallback((incoming, smooth = true) => {
    if (!incoming || incoming.length === 0) return
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id))
      const fresh = incoming.filter((m) => !seen.has(m.id))
      if (fresh.length === 0) return prev
      const merged = [...prev, ...fresh].sort((a, b) => a.id - b.id)
      lastIdRef.current = merged[merged.length - 1].id
      return merged
    })
    scrollToBottom(smooth)
  }, [scrollToBottom])

  // 切换会话：加载消息
  useEffect(() => {
    setThread(null)
    setMessages([])
    setThreadError('')
    setInput('')
    lastIdRef.current = 0
    if (!activeId) return undefined
    let cancelled = false
    setThreadLoading(true)
    api(`/conversations/${activeId}/messages`)
      .then((d) => {
        if (cancelled) return
        setThread(d.conversation)
        const list = d.messages || []
        setMessages(list)
        lastIdRef.current = list.reduce((m, x) => Math.max(m, x.id), 0)
        setThreadLoading(false)
        scrollToBottom(false)
        const hasUnreadFromOther = list.some((m) => !m.isMine && m.type === 'text' && !m.readAt)
        if (hasUnreadFromOther) markRead(activeId)
        else setConversations((prev) => prev.map((c) => (c.id === activeId ? { ...c, unreadCount: 0 } : c)))
      })
      .catch((err) => {
        if (cancelled) return
        setThreadError(err.message)
        setThreadLoading(false)
      })
    return () => { cancelled = true }
  }, [activeId, markRead, scrollToBottom])

  // 轮询当前会话的新消息
  useEffect(() => {
    if (!activeId) return undefined
    let cancelled = false
    const timer = setInterval(async () => {
      if (document.hidden) return
      const id = activeIdRef.current
      if (!id) return
      try {
        const d = await api(`/conversations/${id}/messages?after=${lastIdRef.current}`)
        if (cancelled || activeIdRef.current !== id) return
        const incoming = d.messages || []
        if (incoming.length > 0) {
          appendMessages(incoming, true)
          if (incoming.some((m) => !m.isMine && m.type === 'text')) markRead(id)
          loadConversations(false)
        }
      } catch {
        // 轮询失败静默处理，下次继续
      }
    }, 3500)
    return () => { cancelled = true; clearInterval(timer) }
  }, [activeId, appendMessages, markRead, loadConversations])

  const visibleConversations = useMemo(() => {
    const kw = search.trim().toLowerCase()
    if (!kw) return conversations
    return conversations.filter((c) => (
      (c.other?.nickname || '').toLowerCase().includes(kw)
      || (c.book?.title || '').toLowerCase().includes(kw)
      || (c.lastMessage?.content || '').toLowerCase().includes(kw)
    ))
  }, [conversations, search])

  const activeItem = conversations.find((c) => c.id === activeId) || null
  const convInfo = thread || null
  const iAmBuyer = convInfo ? convInfo.iAmBuyer : Boolean(activeItem?.iAmBuyer)
  const other = convInfo ? (convInfo.iAmBuyer ? convInfo.seller : convInfo.buyer) : activeItem?.other || null
  const book = convInfo?.book || activeItem?.book || null
  const canBuy = convInfo ? (convInfo.canBuy && convInfo.book?.status === 'on_sale' && convInfo.book?.stock > 0) : Boolean(activeItem?.canBuy)
  const quickReplies = iAmBuyer ? QUICK_REPLIES.buyer : QUICK_REPLIES.seller
  const bookOnSale = book && book.status === 'on_sale' && book.stock > 0

  function openConversation(id) {
    setSearchParams({ c: String(id) })
  }

  function backToList() {
    setSearchParams({}, { replace: true })
  }

  async function sendMessage(text) {
    const content = String(text ?? input).trim()
    if (!content || sending || !activeId) return
    if (content.length > 500) { toast('单条消息不能超过 500 字', 'error'); return }
    setSending(true)
    try {
      const res = await api(`/conversations/${activeId}/messages`, { method: 'POST', body: { content } })
      setInput('')
      if (textareaRef.current) textareaRef.current.style.height = 'auto'
      appendMessages([res.message], true)
      setConversations((prev) => {
        const target = prev.find((c) => c.id === activeId)
        if (!target) return prev
        const rest = prev.filter((c) => c.id !== activeId)
        return [{ ...target, lastMessage: { id: res.message.id, type: 'text', content: res.message.content, senderId: user.id, createdAt: res.message.createdAt, isMine: true }, updatedAt: res.message.createdAt }, ...rest]
      })
      window.setTimeout(() => textareaRef.current?.focus(), 0)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSending(false)
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      sendMessage()
    }
  }

  function useQuickReply(text) {
    setInput(text)
    window.setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus()
        textareaRef.current.style.height = 'auto'
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`
      }
    }, 0)
  }

  function autoGrow(e) {
    const el = e.target
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }

  function retryThread() {
    if (!activeId) return
    const id = activeId
    setThreadError('')
    setThread(null)
    setThreadLoading(true)
    api(`/conversations/${id}/messages`)
      .then((d) => {
        setThread(d.conversation)
        const list = d.messages || []
        setMessages(list)
        lastIdRef.current = list.reduce((m, x) => Math.max(m, x.id), 0)
        setThreadLoading(false)
        scrollToBottom(false)
      })
      .catch((err) => { setThreadError(err.message); setThreadLoading(false) })
  }

  let lastDay = ''
  const renderedMessages = []
  for (const m of messages) {
    const day = chatDayLabel(m.createdAt)
    if (day !== lastDay) {
      renderedMessages.push(<div key={`day-${m.id}`} className="chat-day"><span>{day}</span></div>)
      lastDay = day
    }
    if (m.type === 'system') {
      renderedMessages.push(
        <div key={m.id} className="msg-system">
          <Info size={13} /><span>{m.content}</span>
        </div>
      )
    } else {
      renderedMessages.push(
        <div key={m.id} className={`msg-row ${m.isMine ? 'mine' : 'theirs'}`}>
          {!m.isMine && <Avatar name={m.sender?.nickname || other?.nickname} color={m.sender?.avatarColor || other?.avatarColor || '#1F4638'} size={32} />}
          <div className="msg-col">
            <div className="msg-bubble">{m.content}</div>
            <div className="msg-meta">{m.isMine ? '我' : (m.sender?.nickname || other?.nickname)} · {chatTime(m.createdAt)}</div>
          </div>
          {m.isMine && <Avatar name={user?.nickname} color={user?.avatarColor || '#1F4638'} size={32} />}
        </div>
      )
    }
  }

  return (
    <div className="messages-page">
      <div className="container chat-container">
        <div className={`chat-shell ${activeId ? 'has-active' : ''}`}>
          {/* 会话列表 */}
          <aside className="chat-list-panel">
            <div className="chat-list-head">
              <div className="chat-list-title">
                <h1>消息</h1>
                {summary?.unreadMessages > 0 && <span className="chat-unread-pill">{summary.unreadMessages} 条未读</span>}
              </div>
              <div className="chat-search">
                <Search size={16} />
                <input
                  type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索书友或图书" aria-label="搜索会话"
                />
                {search && <button type="button" onClick={() => setSearch('')} aria-label="清空搜索"><X size={14} /></button>}
              </div>
            </div>

            <div className="chat-conv-list">
              {listLoading ? (
                <div className="chat-list-loading"><Spinner size={20} /><span>正在读取消息…</span></div>
              ) : listError ? (
                <div className="chat-list-loading">
                  <span>{listError}</span>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => loadConversations(true)}>重试</button>
                </div>
              ) : conversations.length === 0 ? (
                <div className="chat-list-empty">
                  <span className="chat-empty-icon"><MessageCircle size={26} /></span>
                  <strong>还没有会话</strong>
                  <p>在图书详情页点「联系卖家咨询」，就可以在这里聊品相、运费和发货时间。</p>
                  <Link to="/books" className="btn btn-primary btn-sm">去逛书</Link>
                </div>
              ) : visibleConversations.length === 0 ? (
                <div className="chat-list-empty">
                  <span className="chat-empty-icon"><Search size={24} /></span>
                  <strong>没有找到相关会话</strong>
                  <p>换个书友昵称或书名试试。</p>
                </div>
              ) : (
                visibleConversations.map((c) => (
                  <button
                    key={c.id} type="button"
                    className={`conv-item ${activeId === c.id ? 'active' : ''}`}
                    onClick={() => openConversation(c.id)}
                  >
                    <div className="conv-avatar-wrap">
                      <Avatar name={c.other?.nickname} color={c.other?.avatarColor} size={44} square={Boolean(c.other?.canSell)} />
                      {c.unreadCount > 0 && <span className="conv-unread-dot">{c.unreadCount > 99 ? '99+' : c.unreadCount}</span>}
                    </div>
                    <div className="conv-main">
                      <div className="conv-top">
                        <strong>{c.other?.nickname || '书友'}</strong>
                        <span className="conv-time">{formatShortDate(c.lastMessage?.createdAt || c.updatedAt)}</span>
                      </div>
                      <p className={`conv-preview ${c.unreadCount > 0 ? 'unread' : ''}`}>
                        {c.lastMessage
                          ? (c.lastMessage.type === 'system' ? `订单动态：${c.lastMessage.content}` : `${c.lastMessage.isMine ? '我：' : ''}${c.lastMessage.content}`)
                          : '开始聊聊这本书吧'}
                      </p>
                      <div className="conv-book">
                        {c.book?.coverImage && <img src={c.book.coverImage} alt="" />}
                        <span>{c.book?.title || '图书已移除'}</span>
                        {c.book && <em>{money(c.book.price)}</em>}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* 聊天窗口 */}
          <section className="chat-thread-panel">
            {!activeId ? (
              <div className="chat-placeholder">
                <span className="chat-placeholder-icon"><MessageCircle size={34} /></span>
                <h2>选一条会话，继续聊聊这本书</h2>
                <p>关于品相、运费、发货时间的问题，都可以在这里说清楚。</p>
              </div>
            ) : threadLoading && !thread ? (
              <div className="chat-thread-loading"><LoadingBlock text="正在打开会话…" minHeight={280} /></div>
            ) : threadError ? (
              <div className="chat-placeholder">
                <span className="chat-placeholder-icon"><Info size={30} /></span>
                <h2>无法打开这个会话</h2>
                <p>{threadError}</p>
                <div className="empty-actions">
                  <button type="button" className="btn btn-outline" onClick={backToList}>返回消息列表</button>
                  <button type="button" className="btn btn-primary" onClick={retryThread}><RefreshCw size={15} />重试</button>
                </div>
              </div>
            ) : (
              <>
                <header className="chat-thread-head">
                  <div className="chat-thread-person">
                    <button type="button" className="icon-btn chat-back-btn" onClick={backToList} aria-label="返回会话列表"><ArrowLeft size={20} /></button>
                    <Avatar name={other?.nickname} color={other?.avatarColor} size={40} square={Boolean(other?.canSell)} />
                    <div className="chat-person-text">
                      <strong>{other?.nickname || '书友'}</strong>
                      <span>
                        {other?.canSell ? <><Store size={13} />书摊主理人</> : '书友'}
                        {other?.city ? ` · ${other.city}` : ''}
                      </span>
                    </div>
                  </div>
                  {other?.canSell && (
                    <Link to={`/sellers/${other.id}`} className="btn btn-ghost btn-sm chat-shop-link">
                      进店逛逛 <ChevronRight size={15} />
                    </Link>
                  )}
                </header>

                {book && (
                  <div className="chat-book-bar">
                    <Link to={`/books/${book.id}`} className="chat-book-info">
                      <img src={book.coverImage} alt="" />
                      <div>
                        <strong>{book.title}</strong>
                        <span>
                          <em>{money(book.price)}</em>
                          {book.condition && <i>{book.condition}</i>}
                          {!bookOnSale && <i className="off">{book.status === 'sold' ? '已售罄' : '已下架'}</i>}
                        </span>
                      </div>
                    </Link>
                    <div className="chat-book-actions">
                      <Link to={`/books/${book.id}`} className="btn btn-outline btn-sm">查看图书</Link>
                      {iAmBuyer && canBuy && (
                        <Link to={`/checkout?type=buy&bookId=${book.id}&qty=1`} className="btn btn-accent btn-sm"><ShoppingBag size={15} />去下单</Link>
                      )}
                    </div>
                  </div>
                )}

                <div className="chat-messages" role="log" aria-live="polite">
                  {messages.length === 0 && !threadLoading ? (
                    <div className="chat-no-msg">
                      <BookOpen size={24} />
                      <p>还没有聊天记录。可以先打个招呼，问问书的品相或发货时间。</p>
                    </div>
                  ) : renderedMessages}
                  <div ref={endRef} />
                </div>

                <div className="chat-composer">
                  <div className="chat-quick">
                    {quickReplies.map((q) => (
                      <button key={q} type="button" onClick={() => useQuickReply(q)}>{q}</button>
                    ))}
                  </div>
                  <div className="chat-input-row">
                    <textarea
                      ref={textareaRef} rows={1} maxLength={500} value={input}
                      onChange={(e) => { setInput(e.target.value); autoGrow(e) }}
                      onKeyDown={handleKeyDown}
                      placeholder="输入消息，Enter 发送…"
                      aria-label="消息内容"
                    />
                    <button
                      type="button" className="btn btn-accent chat-send-btn"
                      onClick={() => sendMessage()} disabled={!input.trim() || sending}
                      aria-label="发送消息"
                    >
                      {sending ? <Spinner size={17} /> : <Send size={17} />}<span>发送</span>
                    </button>
                  </div>
                  <div className="chat-composer-hint">
                    <span>请勿发送站外支付链接或敏感个人信息，交易请走平台订单。</span>
                    <span>{input.length} / 500</span>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
