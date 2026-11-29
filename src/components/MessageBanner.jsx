import { useRef, useState } from 'react'
import { X, MessageSquare, MoveUp } from 'lucide-react'

// واجهة الإشعار فقط — من غير أي منطق عدّادات. كل الحالة جاية من hooks/msgCenter.jsx.
// السحب: لليمين أو الشمال أو لأعلى يقفل الإشعار (والعدّاد بيفضل زي ما هو).

const TONES = {
  in: {
    card: 'bg-white border-black/10',
    accent: 'bg-primary',
    name: 'text-[#10221f]',
    body: 'text-slate-600',
    chip: 'bg-primary text-white',
    icon: 'bg-primary/10 text-primary',
  },
  warn: {
    card: 'bg-white border-amber-200',
    accent: 'bg-amber-500',
    name: 'text-[#10221f]',
    body: 'text-slate-600',
    chip: 'bg-amber-500 text-white',
    icon: 'bg-amber-100 text-amber-700',
  },
}

const AVATARS = [
  'bg-[#0f766e]',
  'bg-[#1d4ed8]',
  'bg-[#b45309]',
  'bg-[#7e22ce]',
  'bg-[#be123c]',
  'bg-[#0369a1]',
]

function avatarOf(name) {
  let h = 0
  const s = String(name || '')
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973
  return AVATARS[h % AVATARS.length]
}

const CLOSE_X = 96 // نصف قطر السحب الأفقي
const CLOSE_Y = -52 // سحب لفوق

export default function MessageBanner({ item, onOpen, onDismiss }) {
  const tone = TONES[item?.tone] || TONES.in
  const [drag, setDrag] = useState({ x: 0, y: 0, on: false, out: false })
  const start = useRef(null)

  function down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (e.target.closest('[data-no-drag]')) return
    start.current = { x: e.clientX, y: e.clientY }
    setDrag((d) => ({ ...d, on: true }))
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
  }

  function move(e) {
    if (!start.current) return
    const dx = e.clientX - start.current.x
    const dy = e.clientY - start.current.y
    setDrag({ x: dx, y: Math.min(0, dy), on: true, out: false })
  }

  function end() {
    if (!start.current) return
    const { x, y } = drag
    start.current = null
    if (Math.abs(x) > CLOSE_X || y < CLOSE_Y) {
      setDrag({ x, y: y < 0 ? -170 : y, on: false, out: true })
      setTimeout(() => { try { onDismiss() } catch {} }, 150)
    } else {
      setDrag({ x: 0, y: 0, on: false, out: false })
    }
  }

  const travel = Math.min(1, (Math.abs(drag.x) + Math.abs(drag.y)) / 220)
  const count = Number(item?.count) || 0

  return (
    <div
      role="status"
      aria-live="polite"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      style={{
        transform: `translate(${drag.x}px, ${drag.y}px)`,
        opacity: drag.out ? 0 : 1 - travel * 0.55,
        transition: drag.on ? 'none' : 'transform .18s ease, opacity .18s ease',
        touchAction: 'pan-y',
      }}
      className={`banner-drop pointer-events-auto relative select-none overflow-hidden rounded-2xl border shadow-xl shadow-black/10 ${tone.card}`}
    >
      <span className={`absolute inset-y-0 start-0 w-1 ${tone.accent}`} aria-hidden="true" />
      <div className="flex items-start gap-2.5 p-3 ps-3.5">
        <div className="relative shrink-0">
          <div className={`w-10 h-10 rounded-full grid place-items-center font-display font-extrabold text-[15px] text-white ${avatarOf(item?.sender)}`}>
            {String(item?.sender || '؟').trim().slice(0, 1)}
          </div>
          {count > 0 ? (
            <span className={`absolute -bottom-1 -end-1 min-w-[20px] h-5 px-1 rounded-full grid place-items-center text-[10px] font-extrabold ring-2 ring-white ${tone.chip}`}>
              {count > 99 ? '99+' : count}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => { try { onOpen() } catch {} }}
          className="flex-1 min-w-0 text-start active:opacity-70 transition"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <span className={`text-[13px] font-bold truncate ${tone.name}`}>{item?.sender || 'عضو الفريق'}</span>
            {item?.role ? (
              <span className="shrink-0 text-[9.5px] font-bold text-slate-500 bg-black/[.05] rounded-full px-1.5 py-0.5">
                {item.role}
              </span>
            ) : null}
          </span>
          <span className={`block text-[11.5px] mt-0.5 truncate ${tone.body}`}>{item?.text || 'رسالة جديدة'}</span>
          {item?.sub ? (
            <span className="flex items-center gap-1 mt-1 min-w-0">
              <MessageSquare size={10} className="shrink-0 text-slate-400" />
              <span className="text-[10px] text-slate-500 truncate">{item.sub}</span>
            </span>
          ) : null}
        </button>

        <button
          data-no-drag
          type="button"
          onClick={() => { try { onDismiss() } catch {} }}
          aria-label="إغلاق الإشعار"
          className="shrink-0 w-8 h-8 rounded-full bg-black/[.05] text-slate-500 grid place-items-center active:scale-95 transition"
        >
          <X size={14} />
        </button>
      </div>

      <div className="px-3.5 pb-1.5 flex items-center gap-1 text-slate-400">
        <MoveUp size={10} />
        <span className="text-[9.5px]">اسحب الإشعار لفوق أو لجنب للإغلاق — الرسائل تفضل غير مقروءة</span>
      </div>
    </div>
  )
}
