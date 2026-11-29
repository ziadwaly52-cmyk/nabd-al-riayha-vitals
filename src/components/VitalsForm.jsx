import { useEffect, useMemo, useState } from 'react'
import { outbox } from '../lib/outbox'
import { useStaff } from '../hooks/useStaff'
import { useDemo } from '../hooks/demoWard'
import { scoreVitals, AVPU } from '../hooks/ward'
import { Sheet, Field, TextInput, TextArea, Select, PrimaryButton, scoreTone } from './ui'

const EMPTY = { temp: '', hr: '', rr: '', sbp: '', dbp: '', spo2: '', avpu: 'A', pain: '', notes: '' }

const NUM_FIELDS = [
  { key: 'temp', label: 'الحرارة °C', ph: '37.2', step: '0.1' },
  { key: 'hr', label: 'النبض /د', ph: '82' },
  { key: 'rr', label: 'التنفس /د', ph: '18' },
  { key: 'sbp', label: 'الانقباضي', ph: '120' },
  { key: 'dbp', label: 'الانبساطي', ph: '80' },
  { key: 'spo2', label: 'الأكسجين %', ph: '97' },
]

export default function VitalsForm({ open, onClose, patient, groupId, meName, meRole, onSaved }) {
  const staff = useStaff()
  const demo = useDemo()
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) { setForm(EMPTY); setError('') }
  }, [open])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const preview = useMemo(() => {
    const v = {
      temp: form.temp, hr: form.hr, rr: form.rr, sbp: form.sbp, spo2: form.spo2, avpu: form.avpu,
    }
    return scoreVitals(v)
  }, [form])

  async function save() {
    const numeric = ['temp', 'hr', 'rr', 'sbp', 'dbp', 'spo2', 'pain'].reduce((acc, k) => {
      const raw = String(form[k] ?? '').trim()
      acc[k] = raw === '' ? null : Number(raw)
      return acc
    }, {})
    if (numeric.hr == null && numeric.spo2 == null && numeric.sbp == null && numeric.rr == null && numeric.temp == null) {
      setError('سجّل قيمة واحدة على الأقل من العلامات الحيوية')
      return
    }
    if (staff.demo && demo) {
      demo.addVitals({
        patientId: patient.id,
        patientName: patient.name,
        mrn: patient.mrn || '',
        ...numeric,
        avpu: form.avpu,
        notes: form.notes.trim(),
        recordedByName: meName || 'ممرض تجريبي',
        recordedByRole: meRole || 'تمريض',
        recordedAt: new Date().toISOString(),
      })
      onSaved && onSaved()
      onClose()
      return
    }
    setSaving(true)
    setError('')
    if (!groupId) {
      setError('تعذّر تجهيز مساحة الفريق — اسحب للتحديث وحاول تاني')
      setSaving(false)
      return
    }
    try {
      await outbox.insertShared(
        'vitals',
        {
          patientId: patient.id,
          patientName: patient.name,
          mrn: patient.mrn || '',
          ...numeric,
          avpu: form.avpu,
          notes: form.notes.trim(),
          recordedByName: meName || '',
          recordedByRole: meRole || '',
          recordedAt: new Date().toISOString(),
        },
        { groupId, visibleTo: 'group' }
      )
      onSaved && onSaved()
      onClose()
    } catch (e) {
      setError(e?.say || 'تعذّر حفظ القراءة، جرّب مرة أخرى')
    } finally {
      setSaving(false)
    }
  }

  const tone = scoreTone(preview?.total ?? null)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="تسجيل علامات حيوية"
      subtitle={patient ? `${patient.name} • ${patient.mrn || 'بدون رقم'}` : ''}
      footer={<PrimaryButton onClick={save} disabled={saving}>{saving ? 'جارٍ الحفظ…' : 'حفظ القراءة'}</PrimaryButton>}
    >
      <div className={`mb-4 rounded-2xl border-2 ${tone.ring} bg-white px-4 py-3 flex items-center justify-between`}>
        <div>
          <p className="text-[11px] font-semibold text-slate-500">مؤشر الحالة المتوقع</p>
          <p className={`font-display font-extrabold text-lg ${tone.text}`}>
            {preview ? `${preview.total} / 20` : 'لم تُسجّل قيم'}
          </p>
        </div>
        <span className={`text-[12px] font-bold px-2.5 py-1 rounded-full bg-slate-100 ${tone.text}`}>
          {preview ? tone.label : '—'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {NUM_FIELDS.map((f) => (
          <Field key={f.key} label={f.label}>
            <TextInput
              value={form[f.key]}
              onChange={set(f.key)}
              inputMode="decimal"
              placeholder={f.ph}
            />
          </Field>
        ))}
        <Field label="درجة الألم (0-10)">
          <TextInput value={form.pain} onChange={set('pain')} inputMode="numeric" placeholder="0" />
        </Field>
        <div className="col-span-2">
          <Field label="مستوى الوعي">
            <Select value={form.avpu} onChange={set('avpu')}>
              {AVPU.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="ملاحظة التمريض">
            <TextArea value={form.notes} onChange={set('notes')} placeholder="مثال: ضيق نفس بعد المجهود، أخذ عيّنة دم…" />
          </Field>
        </div>
      </div>
      {error ? <p className="mt-3 text-[13px] font-semibold text-rose-600">{error}</p> : null}
    </Sheet>
  )
}
