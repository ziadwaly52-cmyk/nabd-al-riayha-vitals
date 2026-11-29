import { useEffect, useState } from 'react'
import { db } from '../lib/db'
import { useStaff } from '../hooks/useStaff'
import { useDemo } from '../hooks/demoWard'
import { FOLLOW_MODES, FOLLOW_TYPES } from '../hooks/care'
import { Sheet, Field, TextInput, TextArea, Select, PrimaryButton, ConfirmDialog } from './ui'

// حد أقصى لعدد مرات تعديل ملف المريض بعد إنشائه — بيتحسب على الملف نفسه
// (editCount) عشان يفضل ظاهر لكل الفريق مش على جهاز واحد.
export const MAX_PATIENT_EDITS = 3
export function editsLeftFor(patient) {
  if (!patient?.id) return MAX_PATIENT_EDITS
  return Math.max(0, MAX_PATIENT_EDITS - Number(patient.editCount || 0))
}

const EMPTY = {
  name: '', mrn: '', age: '', gender: 'ذكر', phone: '', followUpNo: '',
  ward: '', bed: '', diagnosis: '', allergies: '', contra: '', bloodType: '',
  diet: '', followType: 'متابعة يومية', followMode: 'self', vitalsEvery: '4',
  guardianName: '', guardianPhone: '', status: 'مستقر', notes: '',
}

function newFileNo() {
  const t = Date.now().toString().slice(-5)
  return `P-${t}`
}

export default function PatientForm({ open, onClose, patient, groupId, meName, onSaved }) {
  const staff = useStaff()
  const demo = useDemo()
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)

  const isEdit = !!patient?.id
  const editCount = Number(patient?.editCount || 0)
  const editsLeft = editsLeftFor(patient)
  const limitReached = isEdit && editsLeft <= 0

  useEffect(() => {
    if (!open) return
    setError('')
    setForm(patient ? { ...EMPTY, ...patient, vitalsEvery: String(patient.vitalsEvery ?? 4) } : EMPTY)
  }, [open, patient])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  // الخطوة الأولى: التحقق ثم سؤال «هل أنت متأكد؟» — التعديل ما بيتحفظش غير بعد التأكيد.
  function save() {
    if (limitReached) return
    const phone = String(form.phone || '').replace(/\D/g, '')
    const followUpNo = String(form.followUpNo || '').trim()
    if (!form.name.trim()) {
      setError('اسم المريض مطلوب')
      return
    }
    if (!phone && !followUpNo) {
      setError('لازم رقم موبايل للمريض أو رقم متابعة (للحالات اللي ما معهاش موبايل)')
      return
    }
    setError('')
    if (isEdit) {
      setConfirming(true)
      return
    }
    persist()
  }

  async function persist() {
    setConfirming(false)
    const phone = String(form.phone || '').replace(/\D/g, '')
    const followUpNo = String(form.followUpNo || '').trim()
    setSaving(true)
    setError('')
    const now = new Date().toISOString()
    const payload = {
      name: form.name.trim(),
      // رقم الملف المميز — يتولّد تلقائيًا لو مش مكتوب، وبيستخدم في البحث السريع
      mrn: String(form.mrn || '').trim() || newFileNo(),
      age: form.age === '' || form.age == null ? null : Number(form.age),
      gender: form.gender,
      phone,
      followUpNo,
      guardianName: String(form.guardianName || '').trim(),
      guardianPhone: String(form.guardianPhone || '').replace(/\D/g, ''),
      ward: String(form.ward || '').trim(),
      bed: String(form.bed || '').trim(),
      diagnosis: String(form.diagnosis || '').trim(),
      allergies: String(form.allergies || '').trim(),
      contra: String(form.contra || '').trim(),
      bloodType: String(form.bloodType || '').trim(),
      diet: String(form.diet || '').trim(),
      followType: form.followType,
      followMode: form.followMode,
      vitalsEvery: form.vitalsEvery === '' ? 4 : Number(form.vitalsEvery),
      status: form.status,
      notes: String(form.notes || '').trim(),
      updatedByName: meName || '',
      updatedAt: now,
      // عدّاد التعديلات + سجل مين عدّل وامتى (آخر ٣ تعديلات)
      ...(isEdit
        ? {
            editCount: editCount + 1,
            lastEditByName: meName || '',
            lastEditAt: now,
            editLog: [
              ...(Array.isArray(patient.editLog) ? patient.editLog : []),
              { by: meName || '', at: now },
            ].slice(-MAX_PATIENT_EDITS),
          }
        : { editCount: 0, editLog: [] }),
    }
    if (staff.demo && demo) {
      demo.savePatient(payload, patient)
      onSaved && onSaved()
      onClose()
      setSaving(false)
      return
    }
    try {
      if (patient?.id) {
        await db.updateShared('patients', patient.id, payload, groupId)
      } else {
        await db.insertShared('patients', { ...payload, createdByName: meName || '' }, undefined, {
          groupId,
          visibleTo: 'group',
          writableBy: 'members',
        })
      }
      onSaved && onSaved()
      onClose()
    } catch (e) {
      setError(e?.say || 'تعذّر الحفظ، جرّب مرة أخرى')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={patient ? 'تعديل بيانات المريض' : 'تسجيل مريض جديد'}
      subtitle="الاسم + رقم موبايل أو رقم متابعة يكفي للبدء — والباقي يمكن استكماله بعدين"
      footer={
        <PrimaryButton onClick={save} disabled={saving || limitReached}>
          {saving
            ? 'جارٍ الحفظ…'
            : limitReached
              ? 'تم استهلاك التعديلات المسموحة'
              : isEdit
                ? `حفظ التعديل (${editsLeft} متبقي)`
                : 'حفظ الملف'}
        </PrimaryButton>
      }
    >
      {isEdit ? (
        <div
          className={`mb-3 rounded-2xl px-3.5 py-2.5 text-[12px] font-semibold leading-relaxed ${
            limitReached
              ? 'bg-rose-50 border border-rose-200 text-rose-700'
              : 'bg-amber-50 border border-amber-200 text-amber-800'
          }`}
        >
          {limitReached
            ? 'وصلت للحد الأقصى من التعديلات على الملف ده (٣ مرات). كلّم صاحب التطبيق لو محتاج تعديل تاني.'
            : `متبقي ${editsLeft} من ${MAX_PATIENT_EDITS} تعديلات على الملف ده — كل حفظ بيراجع قبل ما يتعتمد.`}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Field label="اسم المريض *">
            <TextInput value={form.name} onChange={set('name')} placeholder="مثال: أحمد محمود" />
          </Field>
        </div>
        <Field label="رقم الملف" hint="يتولّد تلقائيًا لو سِبته فاضي">
          <TextInput value={form.mrn} onChange={set('mrn')} placeholder="P-10245" />
        </Field>
        <Field label="العمر">
          <TextInput value={form.age ?? ''} onChange={set('age')} inputMode="numeric" placeholder="45" />
        </Field>
        <Field label="النوع">
          <Select value={form.gender} onChange={set('gender')}>
            <option value="ذكر">ذكر</option>
            <option value="أنثى">أنثى</option>
          </Select>
        </Field>
        <Field label="فصيلة الدم">
          <TextInput value={form.bloodType} onChange={set('bloodType')} placeholder="O+" />
        </Field>
        <div className="col-span-2">
          <Field label="موبايل المريض" hint="بصيغة دولية بدون + أو أصفار — مثال 201012345678">
            <TextInput value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="201012345678" />
          </Field>
        </div>
        <div className="col-span-2">
          <Field
            label="رقم متابعة (بديل الموبايل)"
            hint="للحالات اللي ما معهاش موبايل أو ما بتستخدمش التطبيق — رقم كارت أو رقم أسرة"
          >
            <TextInput value={form.followUpNo} onChange={set('followUpNo')} placeholder="مثال: 4412" />
          </Field>
        </div>
        <Field label="اسم المرافق / القريب">
          <TextInput value={form.guardianName} onChange={set('guardianName')} placeholder="ابنه / زوجته" />
        </Field>
        <Field label="موبايل المرافق">
          <TextInput value={form.guardianPhone} onChange={set('guardianPhone')} inputMode="tel" placeholder="201099887766" />
        </Field>
        <Field label="القسم / الجناح">
          <TextInput value={form.ward} onChange={set('ward')} placeholder="باطنة" />
        </Field>
        <Field label="رقم السرير">
          <TextInput value={form.bed} onChange={set('bed')} placeholder="12-B" />
        </Field>
        <div className="col-span-2">
          <Field label="التشخيص">
            <TextInput value={form.diagnosis} onChange={set('diagnosis')} placeholder="التهاب رئوي" />
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="الحساسية (تظهر كشريط تحذير أعلى الملف)">
            <TextInput value={form.allergies} onChange={set('allergies')} placeholder="بنسلين، لاكتوز… أو «لا يوجد»" />
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="موانع / تفاعلات دوائية">
            <TextInput value={form.contra} onChange={set('contra')} placeholder="ممنوع مضادات الالتهاب، قصور كلوي…" />
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="النظام الغذائي المسموح / الممنوع">
            <TextInput value={form.diet} onChange={set('diet')} placeholder="قليل الملح والسوائل — ممنوع السكريات" />
          </Field>
        </div>
        <Field label="نوع المتابعة">
          <Select value={form.followType} onChange={set('followType')}>
            {FOLLOW_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>
        </Field>
        <Field label="كل كام ساعة قياس؟">
          <Select value={form.vitalsEvery} onChange={set('vitalsEvery')}>
            {['1', '2', '4', '6', '8', '12', '24'].map((h) => (
              <option key={h} value={h}>{h} ساعة</option>
            ))}
          </Select>
        </Field>
        <div className="col-span-2">
          <Field label="مين بيسجّل المتابعة اليومية؟" hint="بيظهر كعلامة صغيرة في ملخص الحالة">
            <Select value={form.followMode} onChange={set('followMode')}>
              {FOLLOW_MODES.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="حالة الملف">
            <Select value={form.status} onChange={set('status')}>
              <option value="مستقر">مستقر</option>
              <option value="تحت الملاحظة">تحت الملاحظة</option>
              <option value="حرج">حرج</option>
              <option value="تم الخروج">تم الخروج</option>
            </Select>
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="ملاحظات">
            <TextArea value={form.notes} onChange={set('notes')} placeholder="أي ملاحظات مهمة عن الحالة" />
          </Field>
        </div>
      </div>
      {error ? <p className="mt-3 text-[13px] font-semibold text-rose-600">{error}</p> : null}

      <ConfirmDialog
        open={confirming}
        title="هل أنت متأكد من التعديل؟"
        body={
          <>
            هيتحفظ التعديل على ملف <span className="font-bold text-slate-800">{patient?.name || 'المريض'}</span> باسمك،
            وده هيستهلك تعديل واحد — هيفضل لك{' '}
            <span className="font-bold text-slate-800">{Math.max(0, editsLeft - 1)}</span> من {MAX_PATIENT_EDITS}.
          </>
        }
        confirmLabel="تأكيد التعديل"
        cancelLabel="رجوع"
        busy={saving}
        onConfirm={persist}
        onCancel={() => setConfirming(false)}
      />
    </Sheet>
  )
}
