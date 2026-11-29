import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity, AlertTriangle, ArrowDownRight, Plus, Users, HeartPulse,
  Pill, HandHeart, ClipboardPlus, ShieldCheck, UserRound, ClipboardList,
} from 'lucide-react'
import { useWard } from '../hooks/useWard'
import { useExtras, doseState, medsForPatient } from '../hooks/wardExtras'
import { useCare } from '../hooks/care'
import { useStaff } from '../hooks/useStaff'
import { riskOf, RISK_META, timeAgo } from '../hooks/ward'
import { homeTitleFor } from '../hooks/roles'
import PatientCard from '../components/PatientCard'
import PatientForm from '../components/PatientForm'
import VitalsForm from '../components/VitalsForm'
import { SectionTitle, EmptyState, PrimaryButton } from '../components/ui'

function Stat({ value, label, tone }) {
  return (
    <div className="rounded-2xl bg-white/12 backdrop-blur-sm px-3 py-2.5 border border-white/15">
      <p className={`font-display text-2xl font-extrabold leading-none ${tone || 'text-white'}`}>{value}</p>
      <p className="text-[10.5px] text-white/75 mt-1 leading-tight">{label}</p>
    </div>
  )
}

function MiniTile({ icon: Icon, value, label, tone = 'text-primary', to }) {
  const inner = (
    <>
      <Icon size={17} className={tone} />
      <p className="font-display font-extrabold text-lg leading-none mt-1.5">{value}</p>
      <p className="text-[10.5px] text-slate-500 mt-1 leading-tight">{label}</p>
    </>
  )
  const cls = 'rounded-2xl bg-white border border-black/5 shadow-sm p-3 text-center hover:border-primary/30 transition'
  return to ? <Link to={to} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>
}

export default function Home() {
    const staff = useStaff() || {}
  const ward = useWard() || {}
  const active = Array.isArray(ward.active) ? ward.active : []
  const needingAttention = Array.isArray(ward.needingAttention) ? ward.needingAttention : []
  const improving = Array.isArray(ward.improving) ? ward.improving : []
  const states = ward.states || {}
  const readingsByPatient = ward.readingsByPatient || {}
  const loading = Boolean(ward.loading)
  const error = ward.error || null
  const extras = useExtras() || {}
  const meds = Array.isArray(extras.meds) ? extras.meds : []
  const requests = Array.isArray(extras.requests) ? extras.requests : []
  const checkins = Array.isArray(extras.checkins) ? extras.checkins : []
  const care = useCare() || {}
  const pendingOrders = useMemo(
    () => (Array.isArray(care.orders) ? care.orders : []).filter((o) => o && o.status === 'pending'),
    [care.orders]
  )
  const [showAdd, setShowAdd] = useState(false)
  const [quickPatient, setQuickPatient] = useState(null)

  const first = (staff?.me?.displayName || staff?.me?.name || '').split(' ')[0] || ''
  const title = homeTitleFor(staff)
  const isNurseView = !!staff?.perms?.addVitals
  const isDoctorView = !!staff?.perms?.editPatient


  const stability = useMemo(() => {
    let stable = 0
    let watch = 0
    let critical = 0
    let last = ''
    for (const p of active) {
      const s = states[p.id] || {}
      const score = s.latest ?? 0
      if (s.state === 'worsening' || s.state === 'critical' || score >= 5) critical += 1
      else if (s.state === 'none' || s.state === 'new' || score >= 3) watch += 1
      else stable += 1
      if (s.latestAt && String(s.latestAt) > last) last = s.latestAt
    }
    return { stable, watch, critical, last }
  }, [active, states])

  const dosesDue = useMemo(() => {
    const out = []
    for (const p of active) {
      for (const m of medsForPatient(meds, p.id)) {
        if (doseState(m).due) out.push({ patient: p, med: m })
      }
    }
    return out
  }, [active, meds])

  const openRequests = useMemo(
    () => (requests || []).filter((r) => r.status === 'open'),
    [requests]
  )

  const todayCheckins = useMemo(
    () => (checkins || []).filter((c) => {
      const d = new Date(c.at || c.createdAt || 0)
      return !isNaN(d.getTime()) && Date.now() - d.getTime() < 24 * 60 * 60 * 1000
    }),
    [checkins]
  )

  const quickList = useMemo(
    () => active.slice(0, 6).map((p) => ({ patient: p, state: states[p.id] })),
    [active, states]
  )
const withoutReading = [];

  return (
    <div className="space-y-5">
      <section className="rise relative overflow-hidden rounded-[28px] bg-primary text-white p-5 shadow-xl shadow-primary/20">
        <div className="absolute inset-0 ward-grid opacity-60" />
        <div className="absolute inset-x-0 bottom-0 h-12 ecg-line" />
        <div className="relative">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[11px] text-white/70 font-semibold">{title}</p>
              <h1 className="font-display text-[26px] font-extrabold leading-tight mt-0.5 truncate">
                أهلاً {first || 'بالفريق'}
              </h1>
              {staff?.roleLabel ? <p className="text-[12px] text-white/70 mt-0.5">{staff.roleLabel}</p> : null}
            </div>
            <div className="w-11 h-11 rounded-2xl bg-white/15 grid place-items-center shrink-0">
              {isNurseView || isDoctorView ? <HeartPulse size={20} /> : <Activity size={20} />}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat value={active.length} label="مريض تحت المتابعة" />
            <Stat value={needingAttention.length} label="يحتاجون انتباه" tone="text-amber-200" />
            <Stat value={dosesDue.length} label="جرعات مستحقة" tone="text-sky-200" />
          </div>
        </div>
      </section>

      {staff?.groupError ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-800">
          تعذّر تجهيز مساحة الفريق، اسحب للتحديث أو أعد فتح التطبيق.
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12.5px] text-rose-700">
          تعذّر تحميل البيانات. {error?.say || ''}
        </div>
      ) : null}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
        <MiniTile icon={AlertTriangle} value={needingAttention.length} label="تنبيهات حرجة" tone="text-rose-500" to="/alerts" />
        <MiniTile icon={Pill} value={dosesDue.length} label="جرعات مستحقة" tone="text-amber-500" to="/orders" />
        <MiniTile icon={ClipboardList} value={pendingOrders.length} label="أوامر للممرض" tone="text-primary" to="/orders" />
        <MiniTile icon={HandHeart} value={openRequests.length} label="طلبات مساعدة" tone="text-secondary" to="/alerts" />
        <MiniTile icon={ClipboardPlus} value={todayCheckins.length} label="تقييمات اليوم" tone="text-emerald-600" to="/alerts" />
      </div>

      <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[15px] font-bold text-[#10221f]">مؤشر الاستقرار اليومي</h2>
          <span className="text-[10.5px] text-slate-400">
            {stability.last ? `آخر تحديث ${timeAgo(stability.last)}` : 'لا قراءات بعد'}
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-2.5 py-2 text-center">
            <p className="font-display font-extrabold text-[18px] text-emerald-800 leading-none">{stability.stable}</p>
            <p className="text-[10px] text-emerald-700 mt-1">مستقرة</p>
          </div>
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-2.5 py-2 text-center">
            <p className="font-display font-extrabold text-[18px] text-amber-800 leading-none">{stability.watch}</p>
            <p className="text-[10px] text-amber-700 mt-1">تحت الملاحظة</p>
          </div>
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-2.5 py-2 text-center">
            <p className="font-display font-extrabold text-[18px] text-rose-700 leading-none">{stability.critical}</p>
            <p className="text-[10px] text-rose-700 mt-1">تحتاج تدخل سريع</p>
          </div>
        </div>
      </section>

      {staff?.perms?.addVitals ? (
        <section>
          <SectionTitle aside={<Link to="/patients" className="text-[12px] font-semibold text-primary">كل المرضى</Link>}>
            <span className="inline-flex items-center gap-1.5">
              <ClipboardPlus size={16} className="text-primary" /> إدخال سريع للعلامات الحيوية
            </span>
          </SectionTitle>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {[0, 1].map((i) => <div key={i} className="h-16 rounded-2xl bg-white/70 animate-pulse" />)}
            </div>
          ) : quickList.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {(quickList || []).map(({ patient, state }) => {


                const last = readingsByPatient[patient.id]?.[0]
                const risk = last ? riskOf(last) : null
                const meta = risk ? (RISK_META[risk.level] || RISK_META.low) : null
                return (
                  <div key={patient.id} className="rounded-2xl bg-white border border-black/5 shadow-sm px-3.5 py-3 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-bold text-[13.5px] text-[#10221f] truncate">{patient.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {[patient.bed, patient.mrn ? `#${patient.mrn}` : ''].filter(Boolean).join(' • ') || 'بدون سرير'}
                        {' '}• {state?.latestAt ? timeAgo(state.latestAt) : 'لا قراءات'}
                      </p>
                    </div>
                    {meta ? (
                      <span className={`shrink-0 text-[10px] font-bold rounded-full px-2 py-0.5 ${meta.chip}`}>
                        {risk.news2 ? `N${risk.news2.total}` : '—'}
                      </span>
                    ) : null}
                    <button
                      onClick={() => setQuickPatient(patient)}
                      className="shrink-0 h-9 px-3 rounded-xl bg-primary text-white text-[11.5px] font-bold inline-flex items-center gap-1 active:scale-95 transition"
                    >
                      <Plus size={13} /> قراءة
                    </button>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-[12.5px] text-slate-400">لا مرضى تحت المتابعة حاليًا.</p>
          )}
        </section>
      ) : null}

      {dosesDue.length ? (
        <section>
          <SectionTitle>
            <span className="inline-flex items-center gap-1.5">
              <Pill size={16} className="text-amber-500" /> أدوية مستحقة الآن ({dosesDue.length})
            </span>
          </SectionTitle>
          <div className="rounded-3xl bg-white border border-amber-200 shadow-sm divide-y divide-black/5 overflow-hidden">
            {dosesDue.slice(0, 6).map(({ patient, med }) => (
              <Link key={med.id} to={`/patients/${patient.id}`} className="px-4 py-2.5 flex items-center gap-2 hover:bg-amber-50/40 transition">
                <Pill size={15} className="text-amber-600 shrink-0" />
                <span className="text-[12.5px] text-[#10221f] font-semibold truncate">
                  {med.name} {med.dose ? `• ${med.dose}` : ''}
                </span>
                <span className="ms-auto text-[11px] text-slate-500 shrink-0">{patient.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        {staff.perms?.addPatient ? (
          <button
            onClick={() => setShowAdd(true)}
            className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 text-start hover:border-primary/40 active:scale-[.99] transition"
          >
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary grid place-items-center mb-2">
              <Plus size={18} />
            </div>
            <p className="font-display font-bold text-[13.5px] text-[#10221f]">مريض جديد</p>
            <p className="text-[11px] text-slate-500 mt-0.5">تسجيل ملف بالرقم</p>
          </button>
        ) : (
          <Link
            to="/patients"
            className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 text-start hover:border-primary/40 active:scale-[.99] transition"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-500 grid place-items-center mb-2">
              <Users size={18} />
            </div>
            <p className="font-display font-bold text-[13.5px] text-[#10221f]">قائمة المرضى</p>
            <p className="text-[11px] text-slate-500 mt-0.5">تسجيل ملف جديد للطبيب أو مدير الجناح</p>
          </Link>
        )}
        <Link
          to="/alerts"
          className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 hover:border-primary/40 active:scale-[.99] transition"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 grid place-items-center mb-2">
            <AlertTriangle size={18} />
          </div>
          <p className="font-display font-bold text-[13.5px] text-[#10221f]">التنبيهات</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {needingAttention.length ? `${needingAttention.length} حالة تحتاج متابعة` : 'لا تنبيهات الآن'}
          </p>
        </Link>
      </div>

      <section>
        <SectionTitle aside={needingAttention.length ? <Link to="/alerts" className="text-[12px] font-semibold text-primary">عرض الكل</Link> : null}>
          <span className="inline-flex items-center gap-1.5">
            <Activity size={16} className="text-rose-500" /> تحتاج انتباه عاجل
          </span>
        </SectionTitle>
        {loading ? (
          <div className="space-y-2">
            {[0, 1].map((i) => <div key={i} className="h-24 rounded-3xl bg-white/70 animate-pulse" />)}
          </div>
        ) : needingAttention.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {needingAttention.slice(0, 4).map(({ patient, state }) => (
              <PatientCard key={patient.id} patient={patient} state={state} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50 px-4 py-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-600 grid place-items-center shrink-0">
              <HeartPulse size={18} />
            </div>
            <p className="text-[12.5px] text-emerald-800 leading-relaxed">
              كل الحالات المسجّلة مستقرة الآن — استمر في تسجيل القراءات كل فترة.
            </p>
          </div>
        )}
      </section>

      {improving.length ? (
        <section>
          <SectionTitle>
            <span className="inline-flex items-center gap-1.5">
              <ArrowDownRight size={16} className="text-emerald-600" /> حالات تتحسن
            </span>
          </SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {improving.slice(0, 4).map(({ patient, state }) => (
              <PatientCard key={patient.id} patient={patient} state={state} />
            ))}
          </div>
        </section>
      ) : null}

      {withoutReading.length ? (
        <section>
          <SectionTitle aside={<Link to="/patients" className="text-[12px] font-semibold text-primary">كل المرضى</Link>}>
            <span className="inline-flex items-center gap-1.5">
              <Users size={16} className="text-slate-500" /> بانتظار أول قراءة
            </span>
          </SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {withoutReading.slice(0, 4).map((p) => (
              <PatientCard key={p.id} patient={p} state={states[p.id]} />
            ))}
          </div>
        </section>
      ) : null}

      {staff.perms?.audit ? (
        <Link
          to="/activity"
          className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 flex items-center gap-3 hover:border-primary/40 transition"
        >
          <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary grid place-items-center shrink-0">
            <ShieldCheck size={17} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-display font-bold text-[13.5px] text-[#10221f]">سجل النشاط</span>
            <span className="block text-[11px] text-slate-500 mt-0.5">مين أضاف أو عدّل إيه وامتى</span>
          </span>
        </Link>
      ) : (
        <div className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-500 grid place-items-center shrink-0">
            <UserRound size={17} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-display font-bold text-[13.5px] text-[#10221f]">كل تغيير بيتسجل باسم صاحبه</span>
            <span className="block text-[11px] text-slate-500 mt-0.5">
              بياناتك محفوظة في مساحة فريق الجناح، وكل قراءة أو ملاحظة مربوطة باسم من كتبها.
            </span>
          </span>
        </div>
      )}

      {!loading && !active.length ? (
        <EmptyState
          icon={Users}
          title="ابدأ بتسجيل أول مريض"
          body="أدخل رقم المريض وبياناته، وبعدها سجّل العلامات الحيوية ليظهر لك اتجاه الحالة: تتحسن أم تتدهور."
          action={staff.perms?.addPatient ? <div className="max-w-xs mx-auto"><PrimaryButton onClick={() => setShowAdd(true)}>تسجيل مريض</PrimaryButton></div> : null}
        />
      ) : null}

      <PatientForm
        open={showAdd}
        onClose={() => setShowAdd(false)}
        groupId={staff.groupId}
        meName={staff.name}
      />
      <VitalsForm
        open={!!quickPatient}
        onClose={() => setQuickPatient(null)}
        patient={quickPatient}
        groupId={staff.groupId}
        meName={staff.name}
        meRole={staff.roleLabel}
      />
    </div>
  )
}
