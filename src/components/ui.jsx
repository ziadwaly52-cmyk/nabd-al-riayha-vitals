import { createPortal } from 'react-dom'
import { X, AlertTriangle, ArrowDownRight, ArrowUpRight, Minus, HeartPulse } from 'lucide-react'

function portalTarget() {
  return document.getElementById('app-shell') || document.body
}

export function Sheet({ open, onClose, title, subtitle, children, footer }) {
  if (!open) return null
  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-[#0b1f1d]/50 backdrop-blur-sm flex items-end md:items-center justify-center"
      style={{ height: 'var(--visual-height, 100dvh)' }}
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-xl bg-white rounded-t-[28px] md:rounded-[28px] shadow-2xl flex flex-col overflow-hidden"
        style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-black/5 flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-lg font-bold text-[#10221f] leading-tight">{title}</h3>
            {subtitle ? <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p> : null}
          </div>
          <button
            onClick={onClose}
            aria-label="إغلاق"
            className="shrink-0 w-9 h-9 grid place-items-center rounded-full bg-black/5 text-slate-600 active:scale-95 transition"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="shrink-0 px-5 py-3 border-t border-black/5 bg-[#fafaf8] pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:pb-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    portalTarget()
  )
}

// تأكيد قبل أي خطوة نهائية: «هل أنت متأكد من اختيارك؟» — تأكيد / إلغاء.
export function ConfirmDialog({
  open,
  title = 'هل أنت متأكد من اختيارك؟',
  body,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null
  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-[#0b1f1d]/55 backdrop-blur-sm flex items-end md:items-center justify-center"
      style={{ height: 'var(--visual-height, 100dvh)' }}
      onClick={busy ? undefined : onCancel}
    >
      <div
        className="w-full md:max-w-sm bg-white rounded-t-[28px] md:rounded-[28px] shadow-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`w-11 h-11 rounded-2xl grid place-items-center mb-3 ${danger ? 'bg-rose-100 text-rose-600' : 'bg-primary/10 text-primary'}`}>
          <AlertTriangle size={20} />
        </div>
        <p className="font-display font-extrabold text-[17px] text-[#10221f] leading-snug">{title}</p>
        {body ? <div className="text-[13px] text-slate-600 leading-relaxed mt-1.5">{body}</div> : null}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            onClick={onCancel}
            disabled={busy}
            className="h-12 rounded-2xl bg-white border border-slate-200 text-slate-700 font-semibold text-[14px] active:scale-[.99] disabled:opacity-50 transition"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className={`h-12 rounded-2xl text-white font-display font-bold text-[14px] active:scale-[.99] disabled:opacity-60 transition ${
              danger ? 'bg-rose-600' : 'bg-primary'
            }`}
          >
            {busy ? 'لحظة…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    portalTarget()
  )
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-semibold text-slate-700 mb-1.5">{label}</span>
      {children}
      {hint ? <span className="block text-[11px] text-slate-400 mt-1">{hint}</span> : null}
    </label>
  )
}

const inputBase =
  'w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-[15px] text-slate-900 ' +
  'placeholder:text-slate-400 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition'

export function TextInput(props) {
  return <input {...props} className={`${inputBase} ${props.className || ''}`} />
}

export function TextArea(props) {
  return <textarea {...props} className={`${inputBase} min-h-[84px] resize-none ${props.className || ''}`} />
}

export function Select({ children, ...props }) {
  return (
    <select {...props} className={`${inputBase} appearance-none ${props.className || ''}`}>
      {children}
    </select>
  )
}

export function PrimaryButton({ children, className = '', ...props }) {
  return (
    <button
      {...props}
      className={`w-full h-12 rounded-2xl bg-primary text-white font-display font-bold text-[15px] shadow-lg shadow-primary/20 active:scale-[.985] disabled:opacity-50 disabled:shadow-none transition ${className}`}
    >
      {children}
    </button>
  )
}

export const STATE_META = {
  critical: {
    label: 'حالة حرجة',
    sub: 'يحتاج تدخل فوري',
    icon: AlertTriangle,
    box: 'bg-rose-50 border-rose-200',
    text: 'text-rose-700',
    chip: 'bg-rose-600 text-white',
    dot: 'bg-rose-500',
  },
  worsening: {
    label: 'الحالة تتدهور',
    sub: 'العلامات الحيوية تسوء عن آخر قراءة',
    icon: ArrowUpRight,
    box: 'bg-rose-50 border-rose-200',
    text: 'text-rose-700',
    chip: 'bg-rose-100 text-rose-700',
    dot: 'bg-rose-500',
  },
  improving: {
    label: 'الحالة تتحسن',
    sub: 'تحسّن واضح عن آخر القراءات',
    icon: ArrowDownRight,
    box: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    chip: 'bg-emerald-100 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  stable: {
    label: 'حالة مستقرة',
    sub: 'لا تغيّر مهم عن آخر قراءة',
    icon: Minus,
    box: 'bg-slate-50 border-slate-200',
    text: 'text-slate-600',
    chip: 'bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  },
  new: {
    label: 'قراءة أولى',
    sub: 'نحتاج قراءة أخرى لمقارنة الاتجاه',
    icon: HeartPulse,
    box: 'bg-sky-50 border-sky-200',
    text: 'text-sky-700',
    chip: 'bg-sky-100 text-sky-700',
    dot: 'bg-sky-500',
  },
  none: {
    label: 'لا توجد قراءات',
    sub: 'سجّل العلامات الحيوية لبدء المتابعة',
    icon: HeartPulse,
    box: 'bg-slate-50 border-dashed border-slate-300',
    text: 'text-slate-500',
    chip: 'bg-slate-100 text-slate-500',
    dot: 'bg-slate-300',
  },
}

export function StateChip({ state, delta }) {
  const meta = STATE_META[state] || STATE_META.none
  const Icon = meta.icon
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${meta.chip}`}>
      <Icon size={13} strokeWidth={2.6} />
      {meta.label}
      {delta !== null && delta !== undefined && delta !== 0 ? (
        <span className="opacity-80">{delta > 0 ? `+${delta}` : delta}</span>
      ) : null}
    </span>
  )
}

export function scoreTone(total) {
  if (total === null || total === undefined) return { ring: 'border-slate-200', text: 'text-slate-400', label: '—' }
  if (total >= 7) return { ring: 'border-rose-300', text: 'text-rose-600', label: 'حرج' }
  if (total >= 5) return { ring: 'border-amber-300', text: 'text-amber-600', label: 'مرتفع' }
  if (total >= 3) return { ring: 'border-sky-300', text: 'text-sky-600', label: 'متوسط' }
  return { ring: 'border-emerald-300', text: 'text-emerald-600', label: 'منخفض' }
}

export function ScoreBadge({ total, size = 'md' }) {
  const tone = scoreTone(total)
  const dim = size === 'sm' ? 'w-10 h-10 text-sm' : 'w-14 h-14 text-xl'
  return (
    <div className={`${dim} shrink-0 rounded-2xl border-2 ${tone.ring} grid place-items-center bg-white`}>
      <span className={`font-display font-extrabold ${tone.text} leading-none`}>{total ?? '—'}</span>
    </div>
  )
}

export function EmptyState({ title, body, action, icon: Icon = HeartPulse }) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-primary/10 text-primary grid place-items-center mb-3">
        <Icon size={22} />
      </div>
      <p className="font-display font-bold text-slate-800">{title}</p>
      {body ? <p className="text-[13px] text-slate-500 mt-1 leading-relaxed">{body}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function SectionTitle({ children, aside }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3 mt-1">
      <h2 className="font-display text-[17px] font-bold text-[#10221f]">{children}</h2>
      {aside}
    </div>
  )
}
