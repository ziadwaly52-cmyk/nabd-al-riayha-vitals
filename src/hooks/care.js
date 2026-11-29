import { useCallback, useMemo } from 'react'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { useStaff } from './useStaff'
import { useDemo } from './demoWard'

// ═══════════════════════════════════════════════════════════════════════
// طبقة المتابعة الإضافية: أوامر طبية، تحاليل، سوائل، مواعيد، خروج،
// عادات صحية، تجهيز قبل التحاليل، وربط حساب المريض بملفه.
// كل السجلات مربوطة بملف المريض ومساحة فريق الجناح.
// ═══════════════════════════════════════════════════════════════════════

export const FOLLOW_MODES = [
  { value: 'self', label: 'المريض بنفسه', short: 'المريض نفسه', tone: 'bg-sky-50 text-sky-700 border-sky-200' },
  { value: 'nurse', label: 'متابعة عبر التمريض', short: 'عبر التمريض', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'family', label: 'متابعة عبر الأسرة / المرافق', short: 'عبر الأسرة', tone: 'bg-violet-50 text-violet-700 border-violet-200' },
]

export function followMode(value) {
  return FOLLOW_MODES.find((m) => m.value === value) || FOLLOW_MODES[0]
}

export const FOLLOW_TYPES = [
  'متابعة يومية',
  'قياس كل ساعة',
  'متابعة أسبوعية',
  'عند الحاجة',
  'متابعة بعد الخروج',
]

// مقياس الألم بالوجوه والألوان — للمرضى اللي ما بيقروش بسهولة.
export const PAIN_LEVELS = [
  { value: 0, face: '🙂', label: 'مفيش ألم', tone: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { value: 2, face: '😊', label: 'ألم خفيف جدًا', tone: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { value: 4, face: '😐', label: 'ألم خفيف', tone: 'bg-lime-100 text-lime-900 border-lime-300' },
  { value: 6, face: '😣', label: 'ألم متوسط', tone: 'bg-amber-100 text-amber-900 border-amber-300' },
  { value: 8, face: '😖', label: 'ألم شديد', tone: 'bg-orange-100 text-orange-900 border-orange-300' },
  { value: 10, face: '😭', label: 'ألم لا يُحتمل', tone: 'bg-rose-100 text-rose-800 border-rose-300' },
]

export function painMeta(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  if (n <= 1) return PAIN_LEVELS[0]
  if (n <= 3) return PAIN_LEVELS[1]
  if (n <= 5) return PAIN_LEVELS[2]
  if (n <= 7) return PAIN_LEVELS[3]
  if (n <= 9) return PAIN_LEVELS[4]
  return PAIN_LEVELS[5]
}

export const DANGER_SIGNS = [
  'ألم شديد في الصدر أو ضيق نفس مفاجئ',
  'صعوبة في الكلام أو تنميل في اليد أو الوش',
  'فقدان الوعي أو دوخة شديدة تمنع الوقوف',
  'حرارة 39 درجة أو أكتر وإحساس بتعب شديد',
  'قيء متكرر أو دم مع الكحة أو القيء',
  'عدم القدرة على التبول أو ألم شديد في البطن',
]

export function useCare(patientId) {
  const staff = useStaff()
  const demo = useDemo()
  const isDemo = !!staff.demo && !!demo
  const groupId = staff.groupId || null

  const opts = patientId
    ? { filters: { patientId }, order: '-createdAt', limit: 300 }
    : { order: '-createdAt', limit: 300 }

  const ordersQ = useLiveShared('orders', opts)
  const labsQ = useLiveShared('labs', opts)
  const fluidsQ = useLiveShared('fluids', opts)
  const apptQ = useLiveShared('appointments', opts)
  const dischargeQ = useLiveShared('discharges', opts)
  const habitsQ = useLiveShared('habits', opts)
  const prepQ = useLiveShared('prep', opts)

  const pick = (coll, query) => (isDemo ? (demo.care?.[coll] || []) : query.data || [])

  const orders = pick('orders', ordersQ)
  const labs = pick('labs', labsQ)
  const fluids = pick('fluids', fluidsQ)
  const appointments = pick('appointments', apptQ)
  const discharges = pick('discharges', dischargeQ)
  const habits = pick('habits', habitsQ)
  const prep = pick('prep', prepQ)

  const scope = useMemo(
    () => ({ groupId, visibleTo: 'group', writableBy: 'members' }),
    [groupId]
  )

  const write = useCallback(
    async (collection, row) => {
      if (isDemo && demo) {
        demo.addCare(collection, row)
        return
      }
      if (!groupId) {
        const err = new Error('group-missing')
        err.say = 'تعذّر تجهيز مساحة الفريق — اسحب للتحديث وحاول تاني'
        throw err
      }
      await db.insertShared(collection, row, undefined, scope)
    },
    [isDemo, demo, groupId, scope]
  )

  const patch = useCallback(
    async (collection, id, changes) => {
      if (isDemo && demo) {
        demo.patchCare(collection, id, changes)
        return
      }
      await db.updateShared(collection, id, changes, groupId)
    },
    [isDemo, demo, groupId]
  )

  const base = useCallback(
    (patient) => ({
      patientId: patient?.id || '',
      patientName: patient?.name || '',
      mrn: patient?.mrn || '',
      byName: staff.name || '',
      byRole: staff.roleLabel || '',
      createdAt: new Date().toISOString(),
    }),
    [staff.name, staff.roleLabel]
  )

  // ── أوامر طبية تظهر للممرض كمهام ──
  const addOrder = useCallback(
    async (patient, order) => {
      await write('orders', {
        ...base(patient),
        text: order.text || '',
        kind: order.kind || 'إجراء',
        priority: order.priority || 'عادي',
        dueAt: order.dueAt || '',
        status: 'pending',
        doneByName: '',
        doneAt: null,
        at: new Date().toISOString(),
      })
    },
    [write, base]
  )

  const completeOrder = useCallback(
    async (row) => {
      await patch('orders', row.id, {
        status: 'done',
        doneByName: staff.name || '',
        doneByRole: staff.roleLabel || '',
        doneAt: new Date().toISOString(),
      })
    },
    [patch, staff.name, staff.roleLabel]
  )

  const reopenOrder = useCallback(
    async (row) => patch('orders', row.id, { status: 'pending', doneByName: '', doneAt: null }),
    [patch]
  )

  // ── تحاليل وأشعة يرفعها المريض أو التمريض، وتعليق الطبيب ──
  const addLab = useCallback(
    async (patient, lab) => {
      await write('labs', {
        ...base(patient),
        title: lab.title || 'تحليل',
        note: lab.note || '',
        fileUrl: lab.fileUrl || '',
        fileName: lab.fileName || '',
        doctorComment: '',
        doctorName: '',
        commentedAt: null,
        at: new Date().toISOString(),
      })
    },
    [write, base]
  )

  const commentLab = useCallback(
    async (row, comment) => {
      await patch('labs', row.id, {
        doctorComment: comment,
        doctorName: staff.name || '',
        commentedAt: new Date().toISOString(),
      })
    },
    [patch, staff.name]
  )

  // ── سجل السوائل الداخل والخارج ──
  const addFluid = useCallback(
    async (patient, fluid) => {
      await write('fluids', {
        ...base(patient),
        kind: fluid.kind, // 'in' | 'out'
        amountMl: Number(fluid.amountMl) || 0,
        type: fluid.type || '',
        at: new Date().toISOString(),
      })
    },
    [write, base]
  )

  // ── المواعيد والمتابعات ──
  const addAppointment = useCallback(
    async (patient, appt) => {
      await write('appointments', {
        ...base(patient),
        title: appt.title || 'متابعة',
        at: appt.at || new Date().toISOString(),
        place: appt.place || '',
        notes: appt.notes || '',
        done: false,
        at_created: new Date().toISOString(),
      })
    },
    [write, base]
  )

  const completeAppointment = useCallback(
    async (row) => patch('appointments', row.id, { done: true, doneByName: staff.name || '' }),
    [patch, staff.name]
  )

  // ── تجهيز قبل التحاليل / الإجراءات ──
  const addPrep = useCallback(
    async (patient, row) => {
      await write('prep', {
        ...base(patient),
        title: row.title || 'تحليل',
        instructions: row.instructions || '',
        at: row.at || '',
        at_created: new Date().toISOString(),
      })
    },
    [write, base]
  )

  // ── ملخص خروج / تحويل ──
  const saveDischarge = useCallback(
    async (patient, row) => {
      await write('discharges', {
        ...base(patient),
        kind: row.kind || 'خروج',
        summary: row.summary || '',
        medsText: row.medsText || '',
        followUp: row.followUp || '',
        at: row.at || new Date().toISOString(),
      })
    },
    [write, base]
  )

  // ── عادات صحية يومية ──
  const addHabit = useCallback(
    async (patient, habit) => {
      const day = new Date().toISOString().slice(0, 10)
      const existing = (habits || []).find(
        (h) => h.patientId === patient?.id && String(h.day) === day
      )
      if (existing) {
        await patch('habits', existing.id, {
          water: habit.water ?? existing.water,
          nutrition: habit.nutrition ?? existing.nutrition,
          note: habit.note ?? existing.note,
          byName: staff.name || '',
          byRole: staff.roleLabel || '',
          at: new Date().toISOString(),
        })
        return
      }
      await write('habits', {
        ...base(patient),
        day,
        water: habit.water ?? 0,
        nutrition: habit.nutrition || '',
        note: habit.note || '',
        at: new Date().toISOString(),
      })
    },
    [write, patch, base, habits, staff.name, staff.roleLabel]
  )

  const ordersPending = useMemo(() => (orders || []).filter((o) => o.status !== 'done'), [orders])

  return {
    isDemo,
    orders,
    ordersPending,
    labs,
    fluids,
    appointments,
    discharges,
    habits,
    prep,
    loading: isDemo
      ? false
      : ordersQ.loading || labsQ.loading || apptQ.loading || fluidsQ.loading,
    addOrder,
    completeOrder,
    reopenOrder,
    addLab,
    commentLab,
    addFluid,
    addAppointment,
    completeAppointment,
    addPrep,
    saveDischarge,
    addHabit,
    patch,
  }
}

// ربط حساب المريض بملفه — عبر رقم الملف + (موبايل أو رقم متابعة).
export async function linkMyFile({ patient, userId }) {
  await db.insertShared(
    'patient_links',
    {
      userId,
      patientId: patient.id,
      patientName: patient.name,
      mrn: patient.mrn || '',
      at: new Date().toISOString(),
    },
    undefined,
    { visibleTo: 'group' }
  )
}

// الأعضاء النشطين حاليًا في ملف معيّن (آخر نشاط لكل شخص).
export function lastActivityOf(...lists) {
  let best = ''
  for (const list of lists) {
    for (const row of list || []) {
      const t = row?.at || row?.createdAt || row?.doneAt
      if (t && String(t) > best) best = t
    }
  }
  return best || ''
}  export function groupByPatient(rows = []) {
  const map = {};
  for (const row of rows || []) {
    const key = row?.patientId ?? row?.patient_id ?? row?.id ?? "unknown";
    if (!map[key]) map[key] = [];
    map[key].push(row);
  }
  return map;
}
export function scoreVitals(vitals = {}) {
  let score = 0;
  const hr = Number(vitals?.hr ?? vitals?.heartRate);
  const spo2 = Number(vitals?.spo2 ?? vitals?.oxygen);
  const temp = Number(vitals?.temp ?? vitals?.temperature);
  const sys = Number(vitals?.sbp ?? vitals?.systolic);

  if (Number.isFinite(hr) && (hr < 50 || hr > 120)) score += 2;
  if (Number.isFinite(spo2) && spo2 < 92) score += 3;
  else if (Number.isFinite(spo2) && spo2 < 95) score += 1;
  if (Number.isFinite(temp) && (temp >= 38.5 || temp < 35.5)) score += 2;
  if (Number.isFinite(sys) && (sys < 90 || sys > 180)) score += 2;

  return score;
}

export function assess(patientOrVitals = {}) {
  const vitals = patientOrVitals?.latestVitals || patientOrVitals?.vitals || patientOrVitals || {};
  const score = scoreVitals(vitals);
  if (score >= 4) return { level: "high", label: "حرج", score };
  if (score >= 2) return { level: "medium", label: "متوسط", score };
  return { level: "low", label: "مستقر", score };
}

