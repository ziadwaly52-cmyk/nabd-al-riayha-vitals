import { createContext, useCallback, useContext, useMemo, useState } from 'react'

// جناح تجريبي لوضع العرض: كل ما هنا في الذاكرة فقط ولا يلمس
// أي مجموعة بيانات حقيقية. يُستخدم لشرح التطبيق للتمريض والأطباء.

const at = (minsAgo) => new Date(Date.now() - minsAgo * 60000).toISOString()
const hhmm = (minsAgo) => {
  const d = new Date(Date.now() - minsAgo * 60000)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function seedPatients() {
  return [
    {
      id: 'd1', name: 'أحمد سيد', mrn: '1024', age: 62, gender: 'ذكر', phone: '01000000001',
      ward: 'باطنة', bed: '12-B', diagnosis: 'التهاب رئوي', allergies: 'بنسلين', bloodType: 'O+',
      status: 'تحت الملاحظة', notes: 'يحتاج متابعة الأكسجين كل ساعتين.',
      createdByName: 'ممرض المناوبة', updatedByName: 'د. هالة سامي', createdAt: at(320),
    },
    {
      id: 'd2', name: 'منى عبد الله', mrn: '1031', age: 45, gender: 'أنثى', phone: '01000000002',
      ward: 'باطنة', bed: '08-A', diagnosis: 'التهاب حويصلي', allergies: 'لا يوجد', bloodType: 'A+',
      status: 'تحت الملاحظة', notes: '', createdByName: 'ممرض المناوبة', createdAt: at(400),
    },
    {
      id: 'd3', name: 'محمود فتحي', mrn: '1048', age: 71, gender: 'ذكر', phone: '01000000003',
      ward: 'العناية المتوسطة', bed: 'ICU-3', diagnosis: 'فشل كلوي حاد', allergies: 'سلفا', bloodType: 'B-',
      status: 'حرج', notes: 'مرشح للنقل للعناية المركزة.', createdByName: 'ممرض المناوبة', createdAt: at(500),
    },
    {
      id: 'd4', name: 'سلمى حسن', mrn: '1052', age: 29, gender: 'أنثى', phone: '01000000004',
      ward: 'نساء', bed: '04-C', diagnosis: 'متابعة بعد عملية', allergies: 'لا يوجد', bloodType: 'AB+',
      status: 'مستقر', notes: '', createdByName: 'ممرض المناوبة', createdAt: at(600),
    },
  ]
}

function v(patientId, patientName, mrn, minsAgo, vals, extra = {}) {
  return {
    id: `dv-${patientId}-${minsAgo}`,
    patientId, patientName, mrn,
    temp: null, hr: null, rr: null, sbp: null, dbp: null, spo2: null, avpu: 'A', pain: null, notes: '',
    recordedByName: 'ممرض المناوبة', recordedByRole: 'تمريض',
    ...vals, recordedAt: at(minsAgo), ...extra,
  }
}

function seedVitals() {
  return [
    v('d1', 'أحمد سيد', '1024', 35, { temp: 38.6, hr: 118, rr: 26, sbp: 96, dbp: 60, spo2: 91, pain: 3 }, { notes: 'ضيق نفس متزايد' }),
    v('d1', 'أحمد سيد', '1024', 120, { temp: 37.6, hr: 96, rr: 21, sbp: 118, dbp: 74, spo2: 94 }),
    v('d1', 'أحمد سيد', '1024', 190, { temp: 37.4, hr: 92, rr: 20, sbp: 124, dbp: 78, spo2: 95 }),

    v('d2', 'منى عبد الله', '1031', 60, { temp: 37.5, hr: 86, rr: 18, sbp: 122, dbp: 76, spo2: 97 }, { notes: 'تحسن واضح بعد المحاليل' }),
    v('d2', 'منى عبد الله', '1031', 200, { temp: 38.4, hr: 104, rr: 22, sbp: 108, dbp: 66, spo2: 93 }),
    v('d2', 'منى عبد الله', '1031', 300, { temp: 38.9, hr: 112, rr: 24, sbp: 104, dbp: 64, spo2: 92 }),

    v('d3', 'محمود فتحي', '1048', 40, { temp: 39.2, hr: 134, rr: 30, sbp: 88, dbp: 54, spo2: 89, avpu: 'V', pain: 6 }, { notes: 'تم إبلاغ الطبيب المسؤول' }),
    v('d3', 'محمود فتحي', '1048', 180, { temp: 38.2, hr: 118, rr: 24, sbp: 100, dbp: 62, spo2: 92 }),
  ]
}

function seedNotes() {
  return [
    { id: 'dn1', patientId: 'd1', patientName: 'أحمد سيد', kind: 'note', text: 'الحرارة ارتفعت والأكسجين نزل — محتاج مراجعة الطبيب.', authorName: 'ممرض المناوبة', authorRole: 'تمريض', at: at(30) },
    { id: 'dn2', patientId: 'd3', patientName: 'محمود فتحي', kind: 'instruction', text: 'أكسجين 4 لتر، وإعادة تقييم الوعي كل ساعة. أبلغني فورًا لو الـ SpO2 نزل عن 90%.', authorName: 'د. هالة سامي', authorRole: 'طبيب', at: at(35) },
  ]
}

function seedMeds() {
  return [
    { id: 'dm1', patientId: 'd1', name: 'سيفترياكسون', dose: '1 جم', route: 'وريد', times: ['08:00', '20:00'], note: 'قبل التحليل', active: true, prescribedByName: 'د. هالة سامي', lastGivenAt: at(90), lastGivenBy: 'ممرض المناوبة' },
    { id: 'dm2', patientId: 'd1', name: 'باراسيتامول', dose: '500 مجم', route: 'فم', times: ['06:00', '14:00', '22:00'], note: 'عند الحرارة', active: true, prescribedByName: 'د. هالة سامي', lastGivenAt: at(20), lastGivenBy: 'ممرض المناوبة' },
    { id: 'dm3', patientId: 'd3', name: 'نورأدرينالين', dose: 'حسب الضغط', route: 'وريد', times: ['02:00', '06:00', '10:00', '14:00', '18:00', '22:00'], note: 'متابعة الضغط كل ساعة', active: true, prescribedByName: 'د. هالة سامي' },
    { id: 'dm4', patientId: 'd4', name: 'إيبوبروفين', dose: '400 مجم', route: 'فم', times: ['09:00', '21:00'], note: '', active: true, prescribedByName: 'د. هالة سامي' },
  ]
}

function seedCheckins() {
  return [
    { id: 'dc1', patientId: 'd1', pain: 6, mood: 'تعب', symptoms: ['كحة', 'ضيق نفس', 'حرارة'], note: 'مش قادر أنام من الكحة', byName: 'أحمد سيد', at: at(200) },
    { id: 'dc2', patientId: 'd2', pain: 2, mood: 'أفضل', symptoms: ['دوخة خفيفة'], note: 'أحسن من إمبارح', byName: 'منى عبد الله', at: at(150) },
  ]
}

function seedHandovers() {
  return [
    {
      id: 'dh1', patientId: 'd1', shift: 'صباحي', text: 'أحمد سيد: الأكسجين نزل من 95% لـ91% بعد المجهود، الحرارة 38.6. بلغت الطبيب وسجل قراءة جديدة. يحتاج مراجعة بعد ساعتين.',
      byName: 'ممرض المناوبة', byRole: 'تمريض', at: at(45), ackByName: '', ackAt: null,
    },
  ]
}

const DemoContext = createContext(null)

export function DemoProvider({ children }) {
  const [patients, setPatients] = useState(seedPatients)
  const [vitals, setVitals] = useState(seedVitals)
  const [notes, setNotes] = useState(seedNotes)
  const [meds, setMeds] = useState(seedMeds)
  const [given, setGiven] = useState([])
  const [checkins, setCheckins] = useState(seedCheckins)
  const [handovers, setHandovers] = useState(seedHandovers)
  const [requests, setRequests] = useState([])
  const [messages, setMessages] = useState([])
  // سجلات المتابعة الإضافية (أوامر طبية، تحاليل، سوائل، مواعيد، خروج، عادات)
  const [care, setCare] = useState({
    orders: [], labs: [], fluids: [], appointments: [], discharges: [], habits: [], prep: [], patient_links: [],
  })

  const addCare = useCallback((coll, row) => {
    setCare((c) => ({
      ...c,
      [coll]: [{ id: `demo-${coll}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...row }, ...(c[coll] || [])],
    }))
  }, [])

  const patchCare = useCallback((coll, id, patch) => {
    setCare((c) => ({
      ...c,
      [coll]: (c[coll] || []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }))
  }, [])

  const savePatient = useCallback((form, existing) => {
    const payload = {
      name: form.name,
      mrn: String(form.mrn || '').trim(),
      age: form.age === '' || form.age == null ? null : Number(form.age),
      gender: form.gender,
      phone: String(form.phone || '').replace(/\D/g, ''),
      ward: form.ward,
      bed: form.bed,
      diagnosis: form.diagnosis,
      allergies: form.allergies,
      bloodType: form.bloodType,
      status: form.status,
      notes: form.notes,
      updatedByName: form.updatedByName || 'ممرض تجريبي',
      updatedAt: new Date().toISOString(),
    }
    if (existing?.id) {
      setPatients((list) => list.map((p) => (p.id === existing.id ? { ...p, ...payload } : p)))
      return existing.id
    }
    const id = `demo-${Date.now()}`
    setPatients((list) => [{ id, createdAt: new Date().toISOString(), ...payload }, ...list])
    return id
  }, [])

  const addVitals = useCallback((reading) => {
    setVitals((list) => [{ id: `dv-${Date.now()}`, ...reading }, ...list])
  }, [])

  const addNote = useCallback((note) => {
    setNotes((list) => [{ id: `dn-${Date.now()}`, ...note }, ...list])
  }, [])

  const addMed = useCallback((med) => {
    setMeds((list) => [{ id: `dm-${Date.now()}`, active: true, ...med }, ...list])
  }, [])

  const giveMed = useCallback((medId, byName) => {
    const now = new Date().toISOString()
    setMeds((list) => list.map((m) => (m.id === medId ? { ...m, lastGivenAt: now, lastGivenBy: byName } : m)))
    setGiven((list) => [{ id: `dg-${Date.now()}`, medId, byName, givenAt: now }, ...list])
  }, [])

  const addCheckin = useCallback((checkin) => {
    setCheckins((list) => [{ id: `dc-${Date.now()}`, ...checkin }, ...list])
  }, [])

  const addHandover = useCallback((row) => {
    setHandovers((list) => [{ id: `dh-${Date.now()}`, ...row }, ...list])
  }, [])

  const ackHandover = useCallback((id, byName) => {
    setHandovers((list) => list.map((h) => (h.id === id ? { ...h, ackByName: byName, ackAt: new Date().toISOString() } : h)))
  }, [])

  const addRequest = useCallback((row) => {
    setRequests((list) => [{ id: `dr-${Date.now()}`, status: 'open', ...row }, ...list])
  }, [])

  const resolveRequest = useCallback((id, byName) => {
    setRequests((list) => list.map((r) => (r.id === id ? { ...r, status: 'done', doneByName: byName, doneAt: new Date().toISOString() } : r)))
  }, [])

  const addMessage = useCallback((msg) => {
    setMessages((list) => [{ id: `dmsg-${Date.now()}`, ...msg }, ...list])
  }, [])

  const value = useMemo(
    () => ({
      patients, vitals, notes, meds, given, checkins, handovers, requests, messages,
      care, addCare, patchCare,
      savePatient, addVitals, addNote, addMed, giveMed, addCheckin,
      addHandover, ackHandover, addRequest, resolveRequest, addMessage,
    }),
    [patients, vitals, notes, meds, given, checkins, handovers, requests, messages,
      care, addCare, patchCare,
      savePatient, addVitals, addNote, addMed, giveMed, addCheckin,
      addHandover, ackHandover, addRequest, resolveRequest, addMessage]
  )

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}

export function useDemo() {
  return useContext(DemoContext)
}
