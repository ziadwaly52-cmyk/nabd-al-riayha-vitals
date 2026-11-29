import { useMemo, useState } from 'react'
import { Search, Plus, Users, HeartPulse, ArrowDownWideNarrow, Clock3 } from 'lucide-react'
import { useWard } from '../hooks/useWard'
import { useStaff } from '../hooks/useStaff'
import { FOLLOW_TYPES } from '../hooks/care'
import PatientCard from '../components/PatientCard'
import PatientForm from '../components/PatientForm'
import { EmptyState } from '../components/ui'

const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'attention', label: 'تحت انتباه' },
  { key: 'improving', label: 'تتحسن' },
  { key: 'none', label: 'لا قراءات' },
  { key: 'discharged', label: 'خرجوا' },
]

const SORTS = [
  { key: 'priority', label: 'حسب الأولوية', icon: ArrowDownWideNarrow },
  { key: 'updated', label: 'آخر تحديث', icon: Clock3 },
]

export default function Patients() {
  const staff = useStaff()
  const { patients, states, readingsByPatient, loading } = useWard()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [followType, setFollowType] = useState('all')
  const [sort, setSort] = useState('priority')
  const [showAdd, setShowAdd] = useState(false)

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    const rows = patients.filter((p) => {
      const st = states[p.id] || {}
      const discharged = p.status === 'تم الخروج'
      if (filter === 'discharged' ? !discharged : discharged) return false
      if (filter === 'attention' && !(st.state === 'worsening' || st.state === 'critical')) return false
      if (filter === 'improving' && st.state !== 'improving') return false
      if (filter === 'none' && (readingsByPatient[p.id] || []).length) return false
      if (followType !== 'all' && (p.followType || '') !== followType) return false
      if (!term) return true
      return [p.name, p.mrn, p.followUpNo, p.bed, p.ward, p.diagnosis, p.phone, p.guardianPhone, p.guardianName]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term))
    })

    const lastUpdate = (p) => {
      const r = (readingsByPatient[p.id] || [])[0]
      return String(r?.recordedAt || p.updatedAt || p.createdAt || '')
    }

    return rows.sort((a, b) => {
      if (sort === 'updated') return lastUpdate(b).localeCompare(lastUpdate(a))
      // الأولوية: الأخطر أولًا، وبعدها اللي ما اتقاستش من فترة طويلة
      const sa = states[a.id]?.latest ?? -1
      const sb = states[b.id]?.latest ?? -1
      if (sb !== sa) return sb - sa
      const ra = readingsByPatient[a.id]?.[0]?.recordedAt || ''
      const rb = readingsByPatient[b.id]?.[0]?.recordedAt || ''
      return String(ra).localeCompare(String(rb))
    })
  }, [patients, states, readingsByPatient, q, filter, followType, sort])

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#10221f]">المرضى</h1>
          <p className="text-[12.5px] text-slate-500 mt-0.5">ابحث بالاسم أو رقم الملف أو رقم المتابعة</p>
        </div>
        {staff.perms?.addPatient ? (
          <button
            onClick={() => setShowAdd(true)}
            className="shrink-0 h-11 px-4 rounded-2xl bg-primary text-white font-display font-bold text-[13.5px] inline-flex items-center gap-1.5 shadow-lg shadow-primary/20 active:scale-95 transition"
          >
            <Plus size={16} /> مريض جديد
          </button>
        ) : (
          <span className="shrink-0 h-11 px-3.5 rounded-2xl bg-white border border-slate-200 text-slate-500 font-semibold text-[12px] inline-flex items-center gap-1.5">
            <Plus size={15} /> للفريق فقط
          </span>
        )}
      </div>

      <div className="relative">
        <Search size={17} className="absolute top-1/2 -translate-y-1/2 start-3.5 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث… رقم الملف، اسم، أو رقم متابعة"
          className="w-full h-12 rounded-2xl border border-slate-200 bg-white ps-10 pe-4 text-[15px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1.5">
          {SORTS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSort(s.key)}
              className={`shrink-0 h-9 px-3 rounded-full text-[12px] font-bold border inline-flex items-center gap-1.5 transition ${
                sort === s.key ? 'bg-secondary text-white border-secondary' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              <s.icon size={13} /> {s.label}
            </button>
          ))}
        </div>
        <select
          value={followType}
          onChange={(e) => setFollowType(e.target.value)}
          className="h-9 rounded-full border border-slate-200 bg-white px-3 text-[12px] font-semibold text-slate-600 outline-none focus:border-primary"
        >
          <option value="all">كل أنواع المتابعة</option>
          {FOLLOW_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      <div className="-mx-1 px-1 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`shrink-0 h-9 px-3.5 rounded-full text-[12.5px] font-semibold border transition ${
              filter === f.key
                ? 'bg-primary text-white border-primary shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:border-primary/40'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-3xl bg-white/70 animate-pulse" />)}
        </div>
      ) : list.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {list.map((p) => <PatientCard key={p.id} patient={p} state={states[p.id]} />)}
        </div>
      ) : (
        <EmptyState
          icon={q ? Search : HeartPulse}
          title={q ? 'لا نتائج مطابقة' : 'لا يوجد مرضى في هذا التصنيف'}
          body={q ? 'جرّب رقم الملف أو جزءًا من الاسم أو رقم المتابعة.' : 'سجّل مريضًا جديدًا ليظهر هنا مع متابعة حالته.'}
        />
      )}

      <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-2">
        <Users size={13} /> إجمالي الملفات: {patients.length}
      </div>

      <PatientForm
        open={showAdd}
        onClose={() => setShowAdd(false)}
        groupId={staff.groupId}
        meName={staff.name}
      />
    </div>
  )
}
