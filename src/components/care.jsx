import { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, ShieldAlert, Plus, Check, ClipboardList, FlaskConical, Upload,
  Droplets, CalendarClock, CheckCircle2, X, Pill, Apple, LogOut, FileText, Stethoscope,
  Clock, UtensilsCrossed,
} from 'lucide-react'
import { storage } from '../lib/storage'
import { download } from '../lib/download'
import { useStaff } from '../hooks/useStaff'
import {
  PAIN_LEVELS, painMeta, FOLLOW_MODES, followMode,
} from '../hooks/care'
import { fmtDateTime, timeAgo } from '../hooks/ward'
import { Field, TextInput, TextArea, Select, PrimaryButton } from './ui'

// ─────────────────────────────────────────────────────────────
// شريط التحذير: الحساسية والموانع — أعلى ملف الحالة دائمًا
// ─────────────────────────────────────────────────────────────
export function AllergyBanner({ patient }) {
  const allergies = String(patient?.allergies || '').trim()
  const contra = String(patient?.contra || '').trim()
  const diet = String(patient?.diet || '').trim()
  const none = !allergies || /^(لا يوجد|لا|none|—|-)$/i.test(allergies)
  if (none && !contra) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex items-center gap-2">
        <ShieldAlert size={16} className="text-emerald-600 shrink-0" />
        <p className="text-[12px] font-semibold text-emerald-800">
          لا حساسية مسجّلة لهذه الحالة — تأكد قبل أي دواء جديد.
        </p>
      </div>
    )
  }
  return (
    <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-3.5 py-3">
      <div className="flex items-start gap-2">
        <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="font-display font-extrabold text-[13px] text-rose-800">تحذير حساسية وموانع</p>
          {allergies && !none ? (
            <p className="text-[12.5px] text-rose-900 font-semibold mt-0.5 leading-relaxed">
              حساسية: {allergies}
            </p>
          ) : null}
          {contra ? (
            <p className="text-[12px] text-rose-800 mt-0.5 leading-relaxed">موانع: {contra}</p>
          ) : null}
          {diet ? (
            <p className="text-[11.5px] text-rose-700/80 mt-1 inline-flex items-center gap-1">
              <UtensilsCrossed size={11} /> النظام الغذائي: {diet}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// علامة صغيرة: مين بيمتابع الحالة (المريض نفسه / التمريض / الأسرة)
// ─────────────────────────────────────────────────────────────
export function FollowBadge({ patient, size = 'md' }) {
  const mode = followMode(patient?.followMode)
  const viaOther = mode.value !== 'self'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-bold ${
        viaOther ? mode.tone : 'bg-slate-50 text-slate-500 border-slate-200'
      } ${size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-[10.5px] px-2.5 py-1'}`}
      title="مين بيسجّل المتابعة اليومية للحالة"
    >
      {viaOther ? '🤝' : '🙋'} {mode.short}
    </span>
  )
}

// ─────────────────────────────────────────────────────────────
// مقياس الألم بالوجوه والألوان
// ─────────────────────────────────────────────────────────────
export function PainScale({ value, onChange, disabled }) {
  const meta = painMeta(value)
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[12.5px] font-semibold text-slate-700">درجة الألم</span>
        {meta ? (
          <span className={`text-[11px] font-bold rounded-full border px-2 py-0.5 ${meta.tone}`}>
            {meta.face} {meta.label}
          </span>
        ) : null}
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {PAIN_LEVELS.map((p) => {
          const active = Number(value) === p.value
          return (
            <button
              key={p.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange && onChange(p.value)}
              className={`rounded-2xl border-2 py-2 flex flex-col items-center gap-0.5 transition active:scale-95 disabled:opacity-50 ${
                active ? `${p.tone} shadow-sm` : 'bg-white border-slate-200'
              }`}
            >
              <span className="text-xl leading-none">{p.face}</span>
              <span className={`text-[10.5px] font-bold ${active ? '' : 'text-slate-500'}`}>{p.value}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// الأوامر الطبية — الطبيب يكتب، التمريض يعلّم «منفّذة»
// ─────────────────────────────────────────────────────────────
function OrderRow({ row, care, canExecute }) {
  const done = row.status === 'done'
  return (
    <div className={`px-3.5 py-3 flex items-start gap-2.5 ${done ? 'opacity-70' : ''}`}>
      <span
        className={`shrink-0 w-8 h-8 rounded-xl grid place-items-center ${
          done ? 'bg-emerald-100 text-emerald-600' : 'bg-primary/10 text-primary'
        }`}
      >
        {done ? <Check size={15} /> : <ClipboardList size={15} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-[12.5px] font-semibold text-[#10221f] leading-relaxed ${done ? 'line-through' : ''}`}>
          {row.text}
        </p>
        <p className="text-[10.5px] text-slate-400 mt-0.5">
          {row.kind}{row.priority === 'عاجل' ? ' • عاجل' : ''}
          {row.dueAt ? ` • مستحق ${fmtDateTime(row.dueAt)}` : ''}
          {' • '}{row.byName || 'الطبيب'}
        </p>
        {done ? (
          <p className="text-[10.5px] text-emerald-700 font-semibold mt-0.5">
            نُفّذت بواسطة {row.doneByName || 'التمريض'} — {timeAgo(row.doneAt)}
          </p>
        ) : null}
      </div>
      {canExecute && !done ? (
        <button
          onClick={() => care.completeOrder(row)}
          className="shrink-0 h-8 px-2.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 active:scale-95 transition"
        >
          <Check size={12} /> منفّذة
        </button>
      ) : null}
      {canExecute && done ? (
        <button
          onClick={() => care.reopenOrder(row)}
          className="shrink-0 text-[10.5px] font-bold text-slate-400 hover:text-primary"
        >
          إرجاع
        </button>
      ) : null}
    </div>
  )
}

export function OrdersPanel({ patient, care, perms }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [priority, setPriority] = useState('عادي')
  const [kind, setKind] = useState('إجراء')
  const [dueAt, setDueAt] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const rows = useMemo(
    () => (care.orders || []).filter((o) => o.patientId === patient.id),
    [care.orders, patient.id]
  )
  const pending = rows.filter((o) => o.status !== 'done')
  const done = rows.filter((o) => o.status === 'done')

  async function submit() {
    if (!text.trim()) return
    setBusy(true)
    setError('')
    try {
      await care.addOrder(patient, { text: text.trim(), priority, kind, dueAt })
      setText('')
      setDueAt('')
      setOpen(false)
    } catch (e) {
      setError(e?.say || 'تعذّر إرسال الأمر الطبي')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
      <div className="px-4 pt-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
          <ClipboardList size={16} className="text-primary" /> الأوامر الطبية
          {pending.length ? (
            <span className="text-[10.5px] font-bold bg-primary/10 text-primary rounded-full px-2 py-0.5">
              {pending.length} مهمة
            </span>
          ) : null}
        </h2>
        {perms?.createOrder ? (
          <button
            onClick={() => setOpen((v) => !v)}
            className="shrink-0 h-8 px-2.5 rounded-xl bg-primary text-white text-[11.5px] font-bold inline-flex items-center gap-1 active:scale-95 transition"
          >
            {open ? <X size={12} /> : <Plus size={12} />} {open ? 'إلغاء' : 'أمر جديد'}
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="px-4 pt-3 space-y-2">
          <TextArea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="مثال: محلول 500 مل وريد على 4 ساعات، وقياس الضغط كل ساعة"
            className="min-h-[64px]"
          />
          <div className="grid grid-cols-2 gap-2">
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              {['إجراء', 'دواء', 'تحليل', 'علامات حيوية', 'تغذية'].map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </Select>
            <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
              {['عادي', 'عاجل'].map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </Select>
          </div>
          <TextInput
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            placeholder="وقت التنفيذ (اختياري) مثال: 2026-12-01T14:00"
          />
          <PrimaryButton onClick={submit} disabled={busy || !text.trim()} className="h-10 text-[13.5px]">
            {busy ? 'جارٍ الإرسال…' : 'إرسال للممرض كمهمة'}
          </PrimaryButton>
          {error ? <p className="text-[12px] text-rose-600 font-semibold">{error}</p> : null}
        </div>
      ) : null}

      <div className="mt-3 divide-y divide-black/5 border-t border-black/5">
        {pending.length ? (
          pending.map((row) => (
            <OrderRow key={row.id} row={row} care={care} canExecute={!!perms?.giveMeds} />
          ))
        ) : (
          <p className="px-4 py-5 text-center text-[12px] text-slate-400">
            لا مهام معلّقة — كل الأوامر منفّذة.
          </p>
        )}
      </div>
      {done.length ? (
        <details className="border-t border-black/5">
          <summary className="px-4 py-2.5 text-[11.5px] font-bold text-slate-500 cursor-pointer">
            منفّذة ({done.length})
          </summary>
          <div className="divide-y divide-black/5">
            {done.slice(0, 10).map((row) => (
              <OrderRow key={row.id} row={row} care={care} canExecute={!!perms?.giveMeds} />
            ))}
          </div>
        </details>
      ) : null}
    </section>
  )
}

// ─────────────────────────────────────────────────────────────
// التحاليل والأشعة + تعليق الطبيب
// ─────────────────────────────────────────────────────────────
export function LabsPanel({ patient, care, perms }) {
  const fileRef = useRef(null)
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [comment, setComment] = useState({})
  const [showForm, setShowForm] = useState(false)

  const rows = useMemo(
    () => (care.labs || []).filter((l) => l.patientId === patient.id),
    [care.labs, patient.id]
  )

  async function pickFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const { url } = await storage.upload(file, file.name, { private: true })
      await care.addLab(patient, {
        title: title.trim() || file.name,
        note: note.trim(),
        fileUrl: url,
        fileName: file.name,
      })
      setTitle('')
      setNote('')
      setShowForm(false)
    } catch (err) {
      if (err?.code === 'PAYLOAD_TOO_LARGE') setError('الملف أكبر من الحد المسموح — جرّب ملف أصغر.')
      else setError(err?.say || 'تعذّر رفع الملف، جرّب مرة تانية')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <section className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
      <div className="px-4 pt-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
          <FlaskConical size={16} className="text-primary" /> التحاليل والأشعة
        </h2>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="shrink-0 h-8 px-2.5 rounded-xl bg-primary/10 text-primary text-[11.5px] font-bold inline-flex items-center gap-1 active:scale-95 transition"
        >
          {showForm ? <X size={12} /> : <Upload size={12} />} {showForm ? 'إلغاء' : 'رفع نتيجة'}
        </button>
      </div>

      {showForm ? (
        <div className="px-4 pt-3 space-y-2">
          <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="نوع التحليل — مثال: صورة دم كاملة" />
          <TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="ملاحظة على النتيجة (اختياري)" className="min-h-[60px]" />
          <input ref={fileRef} type="file" accept="image/*,application/pdf" onChange={pickFile} className="hidden" />
          <button
            onClick={() => fileRef.current && fileRef.current.click()}
            disabled={uploading}
            className="w-full h-11 rounded-2xl border-2 border-dashed border-primary/40 text-primary text-[12.5px] font-bold inline-flex items-center justify-center gap-2 active:scale-[.99] transition disabled:opacity-50"
          >
            <Upload size={15} /> {uploading ? 'جارٍ الرفع…' : 'اختار صورة أو ملف PDF'}
          </button>
          {error ? <p className="text-[12px] text-rose-600 font-semibold">{error}</p> : null}
        </div>
      ) : null}

      <div className="mt-3 divide-y divide-black/5 border-t border-black/5">
        {rows.length ? (
          rows.map((row) => (
            <div key={row.id} className="px-4 py-3">
              <div className="flex items-start gap-2">
                <span className="shrink-0 w-8 h-8 rounded-xl bg-primary/10 text-primary grid place-items-center">
                  <FileText size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-bold text-[#10221f] truncate">{row.title}</p>
                  <p className="text-[10.5px] text-slate-400 mt-0.5">
                    {row.byName || '—'} • {timeAgo(row.at || row.createdAt)}
                  </p>
                  {row.note ? <p className="text-[11.5px] text-slate-600 mt-1 leading-relaxed">{row.note}</p> : null}
                  {row.fileUrl ? (
                    <button
                      onClick={() => download.saveFile(row.fileUrl, row.fileName || 'lab')}
                      className="mt-1.5 text-[11.5px] font-bold text-primary inline-flex items-center gap-1"
                    >
                      <FileText size={12} /> فتح الملف / تنزيله
                    </button>
                  ) : null}
                </div>
              </div>

              {row.doctorComment ? (
                <div className="mt-2 rounded-2xl bg-secondary/5 border border-secondary/20 px-3 py-2">
                  <p className="text-[10.5px] font-bold text-secondary">
                    تعليق {row.doctorName || 'الطبيب'} • {timeAgo(row.commentedAt)}
                  </p>
                  <p className="text-[12px] text-slate-700 mt-0.5 leading-relaxed">{row.doctorComment}</p>
                </div>
              ) : perms?.commentLab ? (
                <div className="mt-2 flex items-end gap-2">
                  <TextInput
                    value={comment[row.id] || ''}
                    onChange={(e) => setComment((c) => ({ ...c, [row.id]: e.target.value }))}
                    placeholder="اكتب تعليقك كطبيب على النتيجة…"
                    className="!py-2 !text-[12.5px]"
                  />
                  <button
                    onClick={async () => {
                      const t = (comment[row.id] || '').trim()
                      if (!t) return
                      await care.commentLab(row, t)
                      setComment((c) => ({ ...c, [row.id]: '' }))
                    }}
                    className="shrink-0 h-9 px-3 rounded-xl bg-secondary text-white text-[11.5px] font-bold"
                  >
                    تعليق
                  </button>
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-slate-400">في انتظار تعليق الطبيب.</p>
              )}
            </div>
          ))
        ) : (
          <p className="px-4 py-5 text-center text-[12px] text-slate-400">لا تحاليل مرفوعة بعد.</p>
        )}
      </div>
    </section>
  )
}

// ─────────────────────────────────────────────────────────────
// سجل السوائل الداخل والخارج
// ─────────────────────────────────────────────────────────────
export function FluidsPanel({ patient, care, canWrite }) {
  const [kind, setKind] = useState('in')
  const [amount, setAmount] = useState('')
  const [type, setType] = useState('')
  const [busy, setBusy] = useState(false)

  const rows = useMemo(
    () => (care.fluids || []).filter((f) => f.patientId === patient.id),
    [care.fluids, patient.id]
  )
  const today = new Date().toISOString().slice(0, 10)
  const todayRows = rows.filter((r) => String(r.at || r.createdAt || '').slice(0, 10) === today)
  const totalIn = todayRows.filter((r) => r.kind === 'in').reduce((a, r) => a + (Number(r.amountMl) || 0), 0)
  const totalOut = todayRows.filter((r) => r.kind === 'out').reduce((a, r) => a + (Number(r.amountMl) || 0), 0)

  async function add() {
    const n = Number(amount)
    if (!n) return
    setBusy(true)
    try {
      await care.addFluid(patient, { kind, amountMl: n, type: type.trim() })
      setAmount('')
      setType('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
      <div className="px-4 pt-4">
        <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
          <Droplets size={16} className="text-sky-500" /> سجل السوائل
        </h2>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-sky-50 border border-sky-200 px-2.5 py-2 text-center">
            <p className="font-display font-extrabold text-[16px] text-sky-800 leading-none">{totalIn}</p>
            <p className="text-[10px] text-sky-700 mt-1">داخل (مل)</p>
          </div>
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-2.5 py-2 text-center">
            <p className="font-display font-extrabold text-[16px] text-amber-800 leading-none">{totalOut}</p>
            <p className="text-[10px] text-amber-700 mt-1">خارج (مل)</p>
          </div>
          <div className={`rounded-2xl px-2.5 py-2 text-center border ${
            totalIn - totalOut >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
          }`}>
            <p className={`font-display font-extrabold text-[16px] leading-none ${totalIn - totalOut >= 0 ? 'text-emerald-800' : 'text-rose-700'}`}>
              {totalIn - totalOut > 0 ? '+' : ''}{totalIn - totalOut}
            </p>
            <p className="text-[10px] text-slate-600 mt-1">الصافي</p>
          </div>
        </div>
      </div>

      {canWrite ? (
        <div className="px-4 pt-3 flex items-end gap-1.5">
          <Select value={kind} onChange={(e) => setKind(e.target.value)} className="!w-24 !py-2 !text-[12px]">
            <option value="in">داخل</option>
            <option value="out">خارج</option>
          </Select>
          <TextInput
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="numeric"
            placeholder="مل"
            className="!py-2 !text-[13px]"
          />
          <TextInput
            value={type}
            onChange={(e) => setType(e.target.value)}
            placeholder="محلول / بول"
            className="!py-2 !text-[13px]"
          />
          <button
            onClick={add}
            disabled={busy || !amount}
            className="shrink-0 h-9 px-3 rounded-xl bg-primary text-white text-[11.5px] font-bold disabled:opacity-40"
          >
            + سجّل
          </button>
        </div>
      ) : null}

      <div className="mt-3 divide-y divide-black/5 border-t border-black/5 max-h-64 overflow-y-auto">
        {rows.length ? (
          rows.slice(0, 20).map((r) => (
            <div key={r.id} className="px-4 py-2 flex items-center gap-2">
              <span className={`text-[10.5px] font-bold rounded-full px-2 py-0.5 ${
                r.kind === 'in' ? 'bg-sky-100 text-sky-700' : 'bg-amber-100 text-amber-800'
              }`}>
                {r.kind === 'in' ? 'داخل' : 'خارج'}
              </span>
              <span className="text-[12.5px] font-semibold text-[#10221f]">{r.amountMl} مل</span>
              {r.type ? <span className="text-[11px] text-slate-500 truncate">{r.type}</span> : null}
              <span className="ms-auto text-[10.5px] text-slate-400 shrink-0">{fmtDateTime(r.at || r.createdAt)}</span>
            </div>
          ))
        ) : (
          <p className="px-4 py-5 text-center text-[12px] text-slate-400">لا سجلات سوائل بعد.</p>
        )}
      </div>
    </section>
  )
}

// ─────────────────────────────────────────────────────────────
// المواعيد والمتابعات القادمة + تجهيز قبل التحاليل
// ─────────────────────────────────────────────────────────────
export function AppointmentsPanel({ patient, care, canWrite }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [when, setWhen] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [prepOpen, setPrepOpen] = useState(false)
  const [prepTitle, setPrepTitle] = useState('')
  const [prepText, setPrepText] = useState('')

  const appts = useMemo(
    () => (care.appointments || [])
      .filter((a) => a.patientId === patient.id)
      .sort((a, b) => String(a.at || '').localeCompare(String(b.at || ''))),
    [care.appointments, patient.id]
  )
  const preps = useMemo(
    () => (care.prep || []).filter((p) => p.patientId === patient.id),
    [care.prep, patient.id]
  )
  const now = Date.now()
  const upcoming = appts.filter((a) => !a.done)
  const next = upcoming.find((a) => new Date(a.at || 0).getTime() >= now) || upcoming[0]

  async function save() {
    if (!title.trim() || !when) return
    setBusy(true)
    try {
      await care.addAppointment(patient, {
        title: title.trim(),
        at: new Date(when).toISOString(),
        notes: notes.trim(),
      })
      setTitle(''); setWhen(''); setNotes(''); setOpen(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
      <div className="px-4 pt-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
          <CalendarClock size={16} className="text-primary" /> المواعيد والمتابعات
        </h2>
        {canWrite ? (
          <button
            onClick={() => setOpen((v) => !v)}
            className="shrink-0 h-8 px-2.5 rounded-xl bg-primary/10 text-primary text-[11.5px] font-bold inline-flex items-center gap-1"
          >
            {open ? <X size={12} /> : <Plus size={12} />} {open ? 'إلغاء' : 'موعد'}
          </button>
        ) : null}
      </div>

      {next ? (
        <div className="mx-4 mt-3 rounded-2xl bg-primary/5 border border-primary/20 px-3.5 py-2.5">
          <p className="text-[10.5px] font-bold text-primary">أقرب موعد</p>
          <p className="text-[13px] font-bold text-[#10221f] mt-0.5">{next.title}</p>
          <p className="text-[11.5px] text-slate-600">{fmtDateTime(next.at)} • {timeAgo(next.at)}</p>
        </div>
      ) : null}

      {open ? (
        <div className="px-4 pt-3 space-y-2">
          <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="نوع المتابعة — مثال: عيادة باطنة" />
          <TextInput
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            placeholder="التاريخ والوقت — 2026-12-05T10:30"
          />
          <TextInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ملاحظات (اختياري)" />
          <PrimaryButton onClick={save} disabled={busy || !title.trim() || !when} className="h-10 text-[13.5px]">
            {busy ? 'جارٍ الحفظ…' : 'حفظ الموعد'}
          </PrimaryButton>
        </div>
      ) : null}

      <div className="mt-3 divide-y divide-black/5 border-t border-black/5">
        {appts.length ? (
          appts.slice(0, 10).map((a) => (
            <div key={a.id} className="px-4 py-2.5 flex items-center gap-2">
              <span className={`shrink-0 w-7 h-7 rounded-lg grid place-items-center ${
                a.done ? 'bg-emerald-100 text-emerald-600' : 'bg-primary/10 text-primary'
              }`}>
                {a.done ? <CheckCircle2 size={14} /> : <Clock size={14} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-[12.5px] font-semibold text-[#10221f] truncate ${a.done ? 'line-through opacity-60' : ''}`}>{a.title}</p>
                <p className="text-[10.5px] text-slate-400">{fmtDateTime(a.at)}</p>
              </div>
              {canWrite && !a.done ? (
                <button
                  onClick={() => care.completeAppointment(a)}
                  className="shrink-0 text-[10.5px] font-bold text-emerald-700"
                >
                  تم
                </button>
              ) : null}
            </div>
          ))
        ) : (
          <p className="px-4 py-4 text-center text-[12px] text-slate-400">لا مواعيد مسجّلة.</p>
        )}
      </div>

      {preps.length || canWrite ? (
        <div className="border-t border-black/5 px-4 py-3 bg-amber-50/60">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-amber-900">تجهيز قبل التحاليل / الإجراءات</p>
            {canWrite ? (
              <button onClick={() => setPrepOpen((v) => !v)} className="text-[11px] font-bold text-amber-900 underline">
                {prepOpen ? 'إلغاء' : '+ إضافة'}
              </button>
            ) : null}
          </div>
          {prepOpen ? (
            <div className="mt-2 space-y-2">
              <TextInput value={prepTitle} onChange={(e) => setPrepTitle(e.target.value)} placeholder="اسم التحليل / الإجراء" className="!py-2 !text-[12.5px]" />
              <TextArea value={prepText} onChange={(e) => setPrepText(e.target.value)} placeholder="تعليمات التجهيز — مثال: صيام 8 ساعات، ممنوع السوائل بعد منتصف الليل" className="min-h-[56px] !text-[12.5px]" />
              <button
                onClick={async () => {
                  if (!prepTitle.trim()) return
                  await care.addPrep(patient, { title: prepTitle.trim(), instructions: prepText.trim() })
                  setPrepTitle(''); setPrepText(''); setPrepOpen(false)
                }}
                className="w-full h-9 rounded-xl bg-amber-600 text-white text-[12px] font-bold"
              >
                حفظ تعليمات التجهيز
              </button>
            </div>
          ) : null}
          {preps.length ? (
            <div className="mt-1.5 space-y-1.5">
              {preps.slice(0, 5).map((p) => (
                <div key={p.id} className="rounded-xl bg-white border border-amber-200 px-2.5 py-2">
                  <p className="text-[12px] font-bold text-[#10221f]">{p.title}</p>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{p.instructions}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-[11px] text-amber-800/70">لا تعليمات تجهيز مسجّلة.</p>
          )}
        </div>
      ) : null}
    </section>
  )
}

// ─────────────────────────────────────────────────────────────
// العادات الصحية اليومية (ماء + تغذية)
// ─────────────────────────────────────────────────────────────
export function HabitsPanel({ patient, care, canWrite }) {
  const today = new Date().toISOString().slice(0, 10)
  const row = useMemo(
    () => (care.habits || []).find((h) => h.patientId === patient.id && String(h.day) === today),
    [care.habits, patient.id, today]
  )
  const [water, setWater] = useState(row?.water ?? 0)
  const [nutrition, setNutrition] = useState(row?.nutrition || '')
  const [busy, setBusy] = useState(false)

  async function save(next) {
    setBusy(true)
    try {
      await care.addHabit(patient, {
        water: next?.water ?? water,
        nutrition: next?.nutrition ?? nutrition,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
      <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
        <Apple size={16} className="text-emerald-600" /> متابعة اليوم — ماء وتغذية
      </h2>
      <p className="text-[11px] text-slate-400 mt-0.5">
        {row ? `آخر تحديث ${timeAgo(row.at || row.createdAt)} بواسطة ${row.byName || 'الفريق'}` : 'لسه ما اتسجلش اليوم'}
      </p>

      <div className="mt-3 flex items-center gap-2">
        <button
          disabled={!canWrite || busy}
          onClick={() => { const n = Math.max(0, water - 1); setWater(n); save({ water: n }) }}
          className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 font-bold disabled:opacity-40"
        >
          −
        </button>
        <div className="flex-1 rounded-2xl bg-sky-50 border border-sky-200 px-3 py-2 text-center">
          <p className="font-display font-extrabold text-[17px] text-sky-800 leading-none">{water} / 8</p>
          <p className="text-[10px] text-sky-700 mt-1">أكواب ماء</p>
        </div>
        <button
          disabled={!canWrite || busy}
          onClick={() => { const n = water + 1; setWater(n); save({ water: n }) }}
          className="w-9 h-9 rounded-xl bg-primary text-white font-bold disabled:opacity-40"
        >
          +
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {['ملتزم', 'جزئي', 'غير ملتزم'].map((n) => (
          <button
            key={n}
            disabled={!canWrite || busy}
            onClick={() => { setNutrition(n); save({ nutrition: n }) }}
            className={`h-9 px-3 rounded-full text-[12px] font-semibold border transition disabled:opacity-50 ${
              nutrition === n ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            التغذية: {n}
          </button>
        ))}
      </div>
      {patient.diet ? (
        <p className="mt-2 text-[11.5px] text-slate-600 bg-[#f6f7f5] rounded-xl px-3 py-2 leading-relaxed">
          النظام الغذائي المحدد: {patient.diet}
        </p>
      ) : null}
    </section>
  )
}

// ─────────────────────────────────────────────────────────────
// ملخص خروج / تحويل
// ─────────────────────────────────────────────────────────────
export function DischargePanel({ patient, care, canWrite }) {
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState('خروج')
  const [summary, setSummary] = useState('')
  const [medsText, setMedsText] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [busy, setBusy] = useState(false)

  const rows = useMemo(
    () => (care.discharges || []).filter((d) => d.patientId === patient.id),
    [care.discharges, patient.id]
  )

  async function save() {
    setBusy(true)
    try {
      await care.saveDischarge(patient, { kind, summary, medsText, followUp })
      setOpen(false)
      setSummary(''); setMedsText(''); setFollowUp('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
      <div className="px-4 pt-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
          <LogOut size={16} className="text-slate-500" /> ملخص خروج / تحويل
        </h2>
        {canWrite ? (
          <button
            onClick={() => setOpen((v) => !v)}
            className="shrink-0 h-8 px-2.5 rounded-xl bg-slate-100 text-slate-600 text-[11.5px] font-bold inline-flex items-center gap-1"
          >
            {open ? <X size={12} /> : <Plus size={12} />} {open ? 'إلغاء' : 'ملخص'}
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="px-4 pt-3 space-y-2">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="خروج">خروج</option>
            <option value="تحويل">تحويل</option>
          </Select>
          <TextArea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="الحالة النهائية وملخص الرحلة العلاجية" className="min-h-[64px]" />
          <TextArea value={medsText} onChange={(e) => setMedsText(e.target.value)} placeholder="الأدوية المستمرة بعد الخروج" className="min-h-[56px]" />
          <TextInput value={followUp} onChange={(e) => setFollowUp(e.target.value)} placeholder="مواعيد المتابعة بعد الخروج" />
          <PrimaryButton onClick={save} disabled={busy} className="h-10 text-[13.5px]">
            {busy ? 'جارٍ الحفظ…' : 'حفظ الملخص'}
          </PrimaryButton>
        </div>
      ) : null}

      <div className="mt-3 border-t border-black/5 divide-y divide-black/5">
        {rows.length ? (
          rows.slice(0, 5).map((d) => (
            <div key={d.id} className="px-4 py-3">
              <p className="text-[12.5px] font-bold text-[#10221f]">ملخص {d.kind} — {fmtDateTime(d.at || d.createdAt)}</p>
              {d.summary ? <p className="text-[11.5px] text-slate-600 mt-1 leading-relaxed">{d.summary}</p> : null}
              {d.medsText ? (
                <p className="text-[11.5px] text-slate-600 mt-1 inline-flex items-start gap-1">
                  <Pill size={12} className="mt-0.5 shrink-0 text-primary" /> {d.medsText}
                </p>
              ) : null}
              {d.followUp ? (
                <p className="text-[11.5px] text-slate-600 mt-1 inline-flex items-start gap-1">
                  <CalendarClock size={12} className="mt-0.5 shrink-0 text-secondary" /> {d.followUp}
                </p>
              ) : null}
              <p className="text-[10px] text-slate-400 mt-1">بواسطة {d.byName || 'الفريق'}</p>
            </div>
          ))
        ) : (
          <p className="px-4 py-4 text-center text-[12px] text-slate-400">لا ملخص خروج مسجّل.</p>
        )}
      </div>
    </section>
  )
}

// ─────────────────────────────────────────────────────────────
// دليل علامات الخطر
// ─────────────────────────────────────────────────────────────
export function DangerSignsCard({ signs }) {
  return (
    <section className="rounded-3xl bg-rose-50 border border-rose-200 p-4">
      <h2 className="font-display text-[16px] font-bold text-rose-900 inline-flex items-center gap-1.5">
        <Stethoscope size={16} /> علامات خطر — بلّغ فورًا
      </h2>
      <ul className="mt-2 space-y-1.5">
        {signs.map((s) => (
          <li key={s} className="text-[12px] text-rose-900 leading-relaxed flex items-start gap-1.5">
            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
            {s}
          </li>
        ))}
      </ul>
    </section>
  )
}

export { FOLLOW_MODES }
