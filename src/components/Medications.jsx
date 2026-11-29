import { useState } from 'react'
import { Pill, Plus, Check, Clock, AlertTriangle } from 'lucide-react'
import { useStaff } from '../hooks/useStaff'
import { useExtras, doseState, medsForPatient } from '../hooks/wardExtras'
import { fmtTime, timeAgo } from '../hooks/ward'
import { Sheet, Field, TextInput, TextArea, PrimaryButton, SectionTitle } from './ui'

const EMPTY = { name: '', dose: '', route: 'فم', times: '08:00, 20:00', note: '' }

export default function Medications({ patient }) {
  const staff = useStaff()
  const { meds, addMedication, giveMedication, isDemo } = useExtras()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [givingId, setGivingId] = useState(null)
  const [error, setError] = useState('')

  const list = medsForPatient(meds, patient?.id)
  const canPrescribe = !!staff.perms?.prescribe && !isDemo
  const canGive = !!staff.perms?.giveMeds && !isDemo

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function save() {
    if (!form.name.trim()) { setError('اكتب اسم الدواء'); return }
    setSaving(true)
    setError('')
    try {
                const times = String(form?.times || '').split(/[,،]/).map((t) => t.trim()).filter(Boolean)

      await addMedication(patient, { ...form, name: form.name.trim(), times })
      setForm(EMPTY)
      setOpen(false)
    } catch (e) {
      setError(e?.say || 'تعذّر حفظ الدواء، جرّب مرة أخرى')
    } finally {
      setSaving(false)
    }
  }

  async function give(med) {
    setGivingId(med.id)
    try {
      await giveMedication(med, patient)
    } catch (e) {
      setError(e?.say || 'تعذّر تسجيل إعطاء الدواء')
    } finally {
      setGivingId(null)
    }
  }

  return (
    <section>
      <SectionTitle
        aside={
          canPrescribe ? (
            <button
              onClick={() => setOpen(true)}
              className="text-[12px] font-bold text-primary inline-flex items-center gap-1"
            >
              <Plus size={14} /> دواء جديد
            </button>
          ) : null
        }
      >
        <span className="inline-flex items-center gap-1.5">
          <Pill size={16} className="text-primary" /> سجل الأدوية ({list.length})
        </span>
      </SectionTitle>

      {list.length ? (
        <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
          {(list || []).map((med) => {

            const st = doseState(med)
            return (
              <div key={med.id} className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <div className={`shrink-0 w-9 h-9 rounded-xl grid place-items-center ${st.due ? 'bg-amber-100 text-amber-700' : 'bg-primary/10 text-primary'}`}>
                    <Pill size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-bold text-[13.5px] text-[#10221f] truncate">
                      {med.name} {med.dose ? <span className="text-slate-500 font-semibold text-[12px]">• {med.dose}</span> : null}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                      {med.route ? <span>{med.route}</span> : null}
                      {(med.times || []).length ? <span className="inline-flex items-center gap-1"><Clock size={11} />{(med.times || []).join(' • ')}</span> : null}
                      {med.prescribedByName ? <span>— {med.prescribedByName}</span> : null}
                    </div>
                    <p className="text-[10.5px] text-slate-400 mt-1">
                      {med.lastGivenAt ? `آخر إعطاء ${timeAgo(med.lastGivenAt)}${med.lastGivenBy ? ` • ${med.lastGivenBy}` : ''}` : 'لم يُسجّل إعطاء بعد'}
                    </p>
                    {med.note ? <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{med.note}</p> : null}
                    {st.due ? (
                      <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                        <AlertTriangle size={11} /> جرعة {st.dueSlot} مستحقة
                      </p>
                    ) : st.next ? (
                      <p className="mt-1 text-[10.5px] text-slate-400">الجرعة القادمة {st.next}</p>
                    ) : null}
                  </div>
                  {canGive ? (
                    <button
                      onClick={() => give(med)}
                      disabled={givingId === med.id}
                      className="shrink-0 h-9 px-2.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 active:scale-95 disabled:opacity-50 transition"
                    >
                      <Check size={13} /> {givingId === med.id ? '…' : 'تم الإعطاء'}
                    </button>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="rounded-2xl bg-white border border-dashed border-slate-300 px-4 py-5 text-center text-[12.5px] text-slate-400">
          لا أدوية مسجّلة لهذا المريض{canPrescribe ? ' — أضف أول دواء من زر «دواء جديد».' : '.'}
        </p>
      )}

      {!isDemo && !canPrescribe && !canGive ? (
        <p className="mt-2 text-[11px] text-slate-400">إضافة الأدوية للطبيب ومدير الجناح، وتسجيل الإعطاء للتمريض.</p>
      ) : null}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="دواء جديد"
        subtitle={patient ? `${patient.name} • ${patient.mrn || 'بدون رقم'}` : ''}
        footer={<PrimaryButton onClick={save} disabled={saving}>{saving ? 'جارٍ الحفظ…' : 'حفظ الدواء'}</PrimaryButton>}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Field label="اسم الدواء">
              <TextInput value={form.name} onChange={set('name')} placeholder="مثال: سيفترياكسون" />
            </Field>
          </div>
          <Field label="الجرعة">
            <TextInput value={form.dose} onChange={set('dose')} placeholder="1 جم" />
          </Field>
          <Field label="طريقة الإعطاء">
            <TextInput value={form.route} onChange={set('route')} placeholder="فم / وريد / عضل" />
          </Field>
          <div className="col-span-2">
            <Field label="مواعيد الجرعات" hint="اكتب المواعيد مفصولة بفاصلة، مثال: 08:00, 14:00, 20:00">
              <TextInput value={form.times} onChange={set('times')} placeholder="08:00, 20:00" />
            </Field>
          </div>
          <div className="col-span-2">
            <Field label="تعليمات">
              <TextArea value={form.note} onChange={set('note')} placeholder="مثال: بعد الأكل — أوقف لو النبض أقل من 50" />
            </Field>
          </div>
        </div>
        {error ? <p className="mt-3 text-[13px] font-semibold text-rose-600">{error}</p> : null}
      </Sheet>
    </section>
  )
}
