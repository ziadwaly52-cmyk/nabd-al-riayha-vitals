import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { push } from '../lib/push'
import MessageBanner from '../components/MessageBanner'

// ═══════════════════════════════════════════════════════════════════════
// مركز إشعارات الرسائل: العدّادات (لكل محادثة + الإجمالي) والحالة هنا،
// والواجهة (الشريط من فوق) في components/MessageBanner.jsx — منفصلة تمامًا.
//
// المحادثة بتتعرف بـ chatId:  'team'  أو  'patient:<id>'
// كل رسالة جديدة بتوصل من الرسائل الحيّة بتعدي على notify()، والقراءة
// بتتم بـ markRead(chatId). الإغلاق بالسحب مش قراءة — العداد بيفضل.
// ═══════════════════════════════════════════════════════════════════════

const STORE_KEY = 'nabd-msg-center'
export const TEAM_CHAT = 'team'
export const chatOfPatient = (patientId) => `patient:${patientId}`

function readStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    const v = raw ? JSON.parse(raw) : null
    if (!v || typeof v !== 'object') return { counts: {}, marks: {} }
    return {
      counts: v.counts && typeof v.counts === 'object' ? v.counts : {},
      marks: v.marks && typeof v.marks === 'object' ? v.marks : {},
    }
  } catch {
    return { counts: {}, marks: {} }
  }
}

function persist(counts, marks) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ counts, marks })) } catch {}
}

const FALLBACK = {
  counts: {},
  total: 0,
  banner: null,
  unreadFor: () => 0,
  markRead: () => {},
  setActiveChat: () => {},
  notify: () => {},
  prime: () => {},
  dismissBanner: () => {},
}

const MsgCenterContext = createContext(null)

export function useMsgCenter() {
  return useContext(MsgCenterContext) || FALLBACK
}

function atOf(row) {
  return row?.at || row?.createdAt || row?.recordedAt || null
}

export function MsgCenterProvider({ children }) {
  const initial = useRef(readStore())
  const countsRef = useRef(initial.current.counts)
  const marksRef = useRef(initial.current.marks)
  const [counts, setCounts] = useState(initial.current.counts)
  const [banner, setBanner] = useState(null)
  const activeChat = useRef(null)
  const hideTimer = useRef(null)
  const navigate = useNavigate()

  const commit = useCallback((next) => {
    countsRef.current = next
    setCounts(next)
    persist(next, marksRef.current)
  }, [])

  const dismissBanner = useCallback(() => {
    if (hideTimer.current) { clearTimeout(hideTimer.current); hideTimer.current = null }
    setBanner(null)
  }, [])

  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setBanner(null), 8000)
  }, [])

  useEffect(() => () => { if (hideTimer.current) clearTimeout(hideTimer.current) }, [])

  // قراءة محادثة: تصفير عدّادها + تعليم آخر وقت مقروء.
  const markRead = useCallback((chatId) => {
    if (!chatId) return
    marksRef.current[chatId] = new Date().toISOString()
    if (countsRef.current[chatId]) commit({ ...countsRef.current, [chatId]: 0 })
    else persist(countsRef.current, marksRef.current)
    setBanner((b) => (b && b.chatId === chatId ? null : b))
  }, [commit])

  // المحادثة المفتوحة على الشاشة حاليًا — رسائلها ما بتزوّدش العداد.
  const setActiveChat = useCallback((chatId) => {
    activeChat.current = chatId || null
    if (chatId) markRead(chatId)
  }, [markRead])

  // وصول رسالة جديدة: عدّاد المحادثة +1 والشريط يعرض أحدث رسالة.
  const notify = useCallback((payload) => {
    const chatId = payload?.chatId
    if (!chatId) return
    if (activeChat.current === chatId) { markRead(chatId); return }
    const bump = Math.max(1, Number(payload?.bump) || 1)
    const nextCount = (countsRef.current[chatId] || 0) + bump
    const next = { ...countsRef.current, [chatId]: nextCount }
    marksRef.current[chatId] = new Date().toISOString()
    commit(next)
    setBanner({
      key: `${chatId}-${Date.now()}`,
      chatId,
      sender: payload.sender || 'عضو الفريق',
      role: payload.role || '',
      text: payload.text || '',
      sub: payload.sub || '',
      link: payload.link || '/messages',
      tone: payload.tone || 'in',
      count: nextCount,
    })
    scheduleHide()
  }, [commit, markRead, scheduleHide])

  // أول تحميل لرسائل محادثة: عدّ الرسائل الأحدث من آخر قراءة، من غير تكرار.
  const prime = useCallback((chatId, rows, { me, senderOf, filterOf } = {}) => {
    if (!chatId || !rows || !rows.length) return
    const mine = String(me || '').trim()
    const mark = marksRef.current[chatId] || null
    let newest = null
    let fresh = 0
    for (const row of rows) {
      if (!row) continue
      const t = Date.parse(atOf(row))
      if (Number.isNaN(t)) continue
      if (!newest || t > Date.parse(newest)) newest = new Date(t).toISOString()
      if (filterOf && !filterOf(row)) continue
      const who = String((senderOf ? senderOf(row) : row.byName || row.authorName) || '').trim()
      if (mine && who === mine) continue
      if (!mark) continue
      if (t <= Date.parse(mark)) continue
      fresh += 1
    }
    // أول مرة على الجهاز: مفيش «غير مقروء» قديم — البداية من هنا.
    if (!mark) {
      marksRef.current[chatId] = newest || new Date().toISOString()
      persist(countsRef.current, marksRef.current)
      return
    }
    marksRef.current[chatId] = newest || mark
    const prior = countsRef.current[chatId] || 0
    const total = Math.max(prior, fresh)
    if (total !== prior) commit({ ...countsRef.current, [chatId]: total })
    else persist(countsRef.current, marksRef.current)
  }, [commit])

  const openBanner = useCallback(() => {
    const target = banner
    if (!target) return
    const { chatId, link } = target
    markRead(chatId)
    dismissBanner()
    try { if (link) navigate(link) } catch {}
  }, [banner, dismissBanner, markRead, navigate])

  const total = useMemo(
    () => Object.values(counts || {}).reduce((sum, n) => sum + (Number(n) || 0), 0),
    [counts]
  )

  // عدّاد على أيقونة التطبيق — يبان حتى والتطبيق مقفول (المتصفح بيتجاهله).
  useEffect(() => {
    try {
      const out = total > 0 ? push.setBadge(total > 99 ? 99 : total) : push.clearBadge()
      if (out && typeof out.catch === 'function') out.catch(() => {})
    } catch {}
  }, [total])

  const value = useMemo(
    () => ({
      counts,
      total,
      banner,
      unreadFor: (chatId) => (chatId ? Number(counts[chatId]) || 0 : 0),
      markRead,
      setActiveChat,
      notify,
      prime,
      dismissBanner,
    }),
    [counts, total, banner, markRead, setActiveChat, notify, prime, dismissBanner]
  )

  const host = typeof document !== 'undefined'
    ? document.getElementById('app-shell') || document.body
    : null

  return (
    <MsgCenterContext.Provider value={value}>
      {children}
      {banner && host
        ? createPortal(
            <div className="fixed inset-x-0 top-0 z-[95] px-3 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pointer-events-none">
              <div className="mx-auto w-full max-w-md">
                <MessageBanner key={banner.key} item={banner} onOpen={openBanner} onDismiss={dismissBanner} />
              </div>
            </div>,
            host
          )
        : null}
    </MsgCenterContext.Provider>
  )
}
