import { useState } from 'react'
import { ArrowLeftRight, Check, Send } from 'lucide-react'
import { useStaff } from '../hooks/useStaff'
import { useExtras } from '../hooks/wardExtras'
import { fmtDateTime, timeAgo } from '../hooks/ward'
import { SectionTitle } from './ui'

const SHIFTS = ['صباحي', 'مسائي', 'ليلي']

export default function Handover({ patient }) {
  const staff = useStaff()
  const { handovers, addHandover, ackHandover, isDemo } = useExtras()
  const [shift, setShift] = useState('صباحي')
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const list = (handovers || [])
    .filter((h) => h.patientId === patient?.id)
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))

  const canWrite = !!staff.perms?.handover && !isDemo

  async function save() {
    const t = text.trim()
    if (!t) return
    setSaving(true)
    setError('')
    try {
      await addHandover({ patientId: patient.id, patientName: patient.name, shift, text: t })
      setText('')
    } catch (e) {
      setError(e?.say || 'تعذّر حفظ التسليم، جرّب مرة أخرى')
    } finally {
      setSaving(false)
    }
  }

  async function ack(row) {
    try {
      await ackHandover(row)
    } catch (e) {
      setError(e?.say || 'تعذّر تسجيل الاستلام')
    }
  }

  return (
    <section>
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <ArrowLeftRight size={16} className="text-primary" /> تسليم الشفت ({list.length})
        </span>
      </SectionTitle>

      <div className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
        {list.length ? (
          <div className="divide-y divide-black/5">
            {list.slice(0, 8).map((row) => (
              <div key={row.id} className="px-4 py-3">
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="font-bold text-primary">{row.byName || 'عضو الفريق'}</span>
                  <span className="text-slate-400">• شفت {row.shift || '—'}</span>
                  <span className="ms-auto text-slate-400">{timeAgo(row.at)}</span>
                </div>
                <p className="mt-1 text-[12.5px] text-slate-700 leading-relaxed whitespace-pre-wrap">{row.text}</p>
                <div className="mt-2 flex items-center gap-2">
                  {row.ackByName ? (
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                      <Check size={11} /> استلمها {row.ackByName} — {fmtDateTime(row.ackAt)}
                    </span>
                  ) : canWrite ? (
                    <button
                      onClick={() => ack(row)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-primary bg-primary/10 rounded-full px-2.5 py-1 active:scale-95 transition"
                    >
                      <Check size={12} /> استلمت التسليم
                    </button>
                  ) : (
                    <span className="text-[10.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 font-bold">
                      لم يُستلم بعد
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="px-4 py-5 text-center text-[12.5px] text-slate-400">
            لا يوجد تسليم مسجّل لهذا المريض بعد.
          </p>
        )}

        {canWrite ? (
          <div className="border-t border-black/5 p-3">
            <div className="flex gap-1.5 mb-2">
              {SHIFTS.map((s) => (
                <button
                  key={s}
                  onClick={() => setShift(s)}
                  className={`h-8 px-3 rounded-full text-[11.5px] font-bold border transition ${
                    shift === s ? 'bg-primary text-white border-primary' : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={2}
                placeholder="اكتب ملخص الحالة والتغيّرات وتعليمات الشفت القادم…"
                className="flex-1 resize-none rounded-2xl border border-slate-200 px-3 py-2.5 text-[13px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition"
              />
              <button
                onClick={save}
                disabled={saving || !text.trim()}
                className="shrink-0 w-11 h-11 rounded-2xl bg-primary text-white grid place-items-center disabled:opacity-40 active:scale-95 transition"
                aria-label="حفظ التسليم"
              >
                <Send size={17} />
              </button>
            </div>
            {error ? <p className="mt-2 text-[12px] font-semibold text-rose-600">{error}</p> : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}
