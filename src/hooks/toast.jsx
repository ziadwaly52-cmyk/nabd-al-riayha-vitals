import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Send, MessageSquare, Check } from 'lucide-react'

// شريط تنبيه خفيف بيظهر من فوق التطبيق: «تم إرسال رسالتك» أو «فلان بعت رسالة».
// بيستخدمه صفحة الرسائل ومراقب الرسائل الحيّة.

const ToastContext = createContext(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  // لو حاجة اتنادت بره المزوّد ما نكسرش التطبيق — نرجّع دالة فاضية.
  return ctx || { push: () => '', dismiss: () => {} }
}

function target() {
  return document.getElementById('app-shell') || document.body
}

const TONES = {
  sent: {
    box: 'bg-primary text-white border-primary/30',
    sub: 'text-white/75',
    icon: Check,
    iconBox: 'bg-white/15 text-white',
  },
  in: {
    box: 'bg-white text-[#10221f] border-black/10',
    sub: 'text-slate-500',
    icon: MessageSquare,
    iconBox: 'bg-primary/10 text-primary',
  },
  warn: {
    box: 'bg-amber-50 text-amber-900 border-amber-200',
    sub: 'text-amber-800/80',
    icon: MessageSquare,
    iconBox: 'bg-amber-200/60 text-amber-900',
  },
}

function Banner({ item, onClose }) {
  const tone = TONES[item.tone] || TONES.in
  const Icon = item.tone === 'sent' ? Send : tone.icon
  const clickable = typeof item.onClick === 'function'
  return (
    <div
      role="status"
      onClick={clickable ? item.onClick : undefined}
      className={`toast-drop pointer-events-auto rounded-2xl border shadow-xl shadow-black/15 px-3.5 py-3 flex items-start gap-3 ${tone.box} ${
        clickable ? 'cursor-pointer active:scale-[.99] transition' : ''
      }`}
    >
      <div className={`shrink-0 w-9 h-9 rounded-xl grid place-items-center ${tone.iconBox}`}>
        <Icon size={16} strokeWidth={2.4} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-bold leading-snug truncate">{item.title}</p>
        {item.body ? (
          <p className={`text-[11.5px] mt-0.5 leading-snug line-clamp-2 ${tone.sub}`}>{item.body}</p>
        ) : null}
        {clickable ? <p className={`text-[10px] mt-1 font-semibold ${tone.sub}`}>اضغط لعرض الرسائل</p> : null}
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onClose() }}
        aria-label="إغلاق التنبيه"
        className={`shrink-0 w-7 h-7 rounded-full grid place-items-center ${item.tone === 'sent' ? 'bg-white/15' : 'bg-black/5'}`}
      >
        <X size={13} />
      </button>
    </div>
  )
}

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    setItems((v) => v.filter((x) => x.id !== id))
    const t = timers.current.get(id)
    if (t) { clearTimeout(t); timers.current.delete(id) }
  }, [])

  const push = useCallback(
    (toast) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      setItems((v) => [...v.slice(-2), { id, tone: 'in', ...toast }])
      const ms = toast?.ms ?? (toast?.tone === 'sent' ? 3200 : 5200)
      const timer = setTimeout(() => {
        setItems((v) => v.filter((x) => x.id !== id))
        timers.current.delete(id)
      }, ms)
      timers.current.set(id, timer)
      return id
    },
    []
  )

  useEffect(() => {
    const map = timers.current
    return () => { map.forEach((t) => clearTimeout(t)); map.clear() }
  }, [])

  const value = useMemo(() => ({ push, dismiss }), [push, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {items.length
        ? createPortal(
            <div className="fixed inset-x-0 top-0 z-[90] px-3 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] pointer-events-none">
              <div className="mx-auto w-full max-w-md space-y-2">
                {items.map((it) => (
                  <Banner key={it.id} item={it} onClose={() => dismiss(it.id)} />
                ))}
              </div>
            </div>,
            target()
          )
        : null}
    </ToastContext.Provider>
  )
}
