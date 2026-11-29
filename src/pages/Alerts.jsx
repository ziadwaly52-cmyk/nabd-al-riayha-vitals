import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, ArrowDownRight, Clock, ShieldCheck, Pill, HandHeart, Activity, ClipboardList, Check, CalendarClock } from 'lucide-react'
import { useWard } from '../hooks/useWard'
import { useExtras, doseState, medsForPatient, todayKey } from '../hooks/wardExtras'
import { useCare } from '../hooks/care'
import { useStaff } from '../hooks/useStaff'
import { riskOf, RISK_META, timeAgo } from '../hooks/ward'
import PatientCard from '../components/PatientCard'
import { SectionTitle, EmptyState } from '../components/ui'

const OVERDUE_MS = 4 * 60 * 60 * 1000

export default function Alerts() {
  const staff = useStaff()
  const { needingAttention, improving, active, states, readingsByPatient, loading } = useWard()
  const { meds, requests, checkins, resolveRequest } = useExtras()
  const care = useCare()

  // تنبيه التأخر في تسجيل العلامات الحيوية — حسب معدل القياس المحدد لكل حالة
  const overdue = active
    .map((p) => {
      const at = (readingsByPatient[p.id] || [])[0]?.recordedAt
      const every = Number(p.vitalsEvery) > 0 ? Number(p.vitalsEvery) : 4
      return { patient: p, at, every, due: !at || Date.now() - new Date(at).getTime() > every * 60 * 60 * 1000 }
    })
    .filter((x) => x.due)
    .sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))

  const pendingOrders = useMemo(
    () => (care.orders || []).filter((o) => o.status !== 'done')
      .sort((a, b) => (a.priority === 'عاجل' ? -1 : 1)),
    [care.orders]
  )

  const soonAppts = useMemo(() => {
    const limit = Date.now() + 3 * 24 * 60 * 60 * 1000
    return (care.appointments || [])
      .filter((a) => !a.done)
      .filter((a) => {
        const t = new Date(a.at || 0).getTime()
        return !isNaN(t) && t <= limit
      })
      .sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))
  }, [care.appointments])

  // مؤشرات الخطر العالية من آخر قراءة لكل مريض (NEWS2 / MEWS)
  const highRisk = useMemo(() => {
    const out = []
    for (const p of active) {
      const last = (readingsByPatient[p.id] || [])[0]
      if (!last) continue
      const r = riskOf(last)
      if (r.level === 'critical' || r.level === 'high') {
        out.push({ patient: p, risk: r, at: last.recordedAt })
      }
    }
    return out.sort((a, b) => b.risk.top - a.risk.top)
  }, [active, readingsByPatient])

  const dosesDue = useMemo(() => {
    const out = []
    for (const p of active) {
      for (const m of medsForPatient(meds, p.id)) {
        const st = doseState(m)
        if (st.due) out.push({ patient: p, med: m, slot: st.dueSlot })
      }
    }
    return out
  }, [active, meds])

  const openRequests = useMemo(
    () => (requests || []).filter((r) => r.status === 'open').sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))),
    [requests]
  )

  const noCheckin = useMemo(() => {
    const today = todayKey()
    const done = new Set((checkins || []).filter((c) => todayKey(c.at || c.createdAt) === today).map((c) => c.patientId))
    return active.filter((p) => !done.has(p.id))
  }, [active, checkins])

  function resolve(row) {
    try { resolveRequest(row) } catch {}
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#10221f]">التنبيهات</h1>
        <p className="text-[12.5px] text-slate-500 mt-0.5">
          تنبيهات ذكية تتحدث تلقائيًا مع كل قراءة جديدة وكل دواء وكل تقييم من المريض
        </p>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-3xl bg-white/70 animate-pulse" />)}
        </div>
      ) : (
        <>
          {openRequests.length ? (
            <section>
              <SectionTitle>
                <span className="inline-flex items-center gap-1.5">
                  <HandHeart size={16} className="text-secondary" /> طلبات مساعدة من المرضى ({openRequests.length})
                </span>
              </SectionTitle>
              <div className="rounded-3xl bg-white border-2 border-secondary/40 shadow-sm divide-y divide-black/5 overflow-hidden">
                {openRequests.map((r) => (
                  <div key={r.id} className="px-4 py-3 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-bold text-[13px] text-[#10221f] truncate">{r.patientName}</p>
                      <p className="text-[11.5px] text-secondary font-semibold mt-0.5">{r.reason}</p>
                      <p className="text-[10.5px] text-slate-400 mt-0.5">{timeAgo(r.at || r.createdAt)}</p>
                    </div>
                    {staff.perms?.addVitals ? (
                      <button
                        onClick={() => resolve(r)}
                        className="shrink-0 h-9 px-3 rounded-xl bg-emerald-600 text-white text-[11.5px] font-bold inline-flex items-center gap-1 active:scale-95 transition"
                      >
                        <Check size={13} /> تم
                      </button>
                    ) : null}
                    <Link to={`/patients/${r.patientId}`} className="shrink-0 text-[11px] font-bold text-primary">الملف</Link>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <SectionTitle>
              <span className="inline-flex items-center gap-1.5">
                <Activity size={16} className="text-rose-500" /> مؤشرات خطر عالية — NEWS2 / MEWS ({highRisk.length})
              </span>
            </SectionTitle>
            {highRisk.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {highRisk.map(({ patient, risk, at }) => {
                  const meta = RISK_META[risk.level] || RISK_META.low
                  return (
                    <div key={patient.id} className="relative">
                      <PatientCard patient={patient} state={states[patient.id]} />
                      <span className={`absolute top-2 end-3 text-[10px] font-bold rounded-full px-2 py-0.5 ${meta.chip}`}>
                        NEWS2 {risk.news2 ? risk.news2.total : '—'} • MEWS {risk.mews ? risk.mews.total : '—'}
                      </span>
                      <span className="absolute bottom-2 end-3 text-[10px] text-slate-400">{timeAgo(at)}</span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="rounded-3xl border border-emerald-200 bg-emerald-50 px-4 py-4 flex items-center gap-3">
                <ShieldCheck size={20} className="text-emerald-600 shrink-0" />
                <p className="text-[12.5px] text-emerald-800 leading-relaxed">لا مؤشرات خطر عالية في آخر القراءات.</p>
              </div>
            )}
          </section>

          <section>
            <SectionTitle>
              <span className="inline-flex items-center gap-1.5">
                <BellRing size={16} className="text-rose-500" /> تحتاج تدخل ({needingAttention.length})
              </span>
            </SectionTitle>
            {needingAttention.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {needingAttention.map(({ patient, state }) => (
                  <PatientCard key={patient.id} patient={patient} state={state} />
                ))}
              </div>
            ) : (
              <div className="rounded-3xl border border-emerald-200 bg-emerald-50 px-4 py-4 flex items-center gap-3">
                <ShieldCheck size={20} className="text-emerald-600 shrink-0" />
                <p className="text-[12.5px] text-emerald-800 leading-relaxed">لا حالات متدهورة حاليًا.</p>
              </div>
            )}
          </section>

          {dosesDue.length ? (
            <section>
              <SectionTitle>
                <span className="inline-flex items-center gap-1.5">
                  <Pill size={16} className="text-amber-500" /> جرعات أدوية مستحقة ({dosesDue.length})
                </span>
              </SectionTitle>
              <div className="rounded-3xl bg-white border border-amber-200 shadow-sm divide-y divide-black/5 overflow-hidden">
                {dosesDue.map(({ patient, med, slot }) => (
                  <Link key={med.id} to={`/patients/${patient.id}`} className="px-4 py-2.5 flex items-center gap-2 hover:bg-amber-50/40 transition">
                    <Pill size={15} className="text-amber-600 shrink-0" />
                    <span className="text-[12.5px] text-[#10221f] font-semibold truncate">{med.name} {med.dose ? `• ${med.dose}` : ''}</span>
                    <span className="text-[10.5px] text-amber-700 font-bold">{slot}</span>
                    <span className="ms-auto text-[11px] text-slate-500 shrink-0">{patient.name}</span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {pendingOrders.length ? (
            <section>
              <SectionTitle>
                <span className="inline-flex items-center gap-1.5">
                  <ClipboardList size={16} className="text-primary" /> أوامر طبية لسه ما اتنفذتش ({pendingOrders.length})
                </span>
              </SectionTitle>
              <div className="rounded-3xl bg-white border border-primary/30 shadow-sm divide-y divide-black/5 overflow-hidden">
                {pendingOrders.slice(0, 8).map((o) => (
                  <Link key={o.id} to={`/patients/${o.patientId}`} className="px-4 py-2.5 flex items-center gap-2 hover:bg-primary/5 transition">
                    <ClipboardList size={14} className={o.priority === 'عاجل' ? 'text-rose-500 shrink-0' : 'text-primary shrink-0'} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-[#10221f] truncate">{o.text}</p>
                      <p className="text-[10.5px] text-slate-400">{o.patientName} • {o.byName || 'الطبيب'}</p>
                    </div>
                    {o.priority === 'عاجل' ? (
                      <span className="shrink-0 text-[10px] font-bold bg-rose-100 text-rose-700 rounded-full px-2 py-0.5">عاجل</span>
                    ) : null}
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {soonAppts.length ? (
            <section>
              <SectionTitle>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock size={16} className="text-secondary" /> مواعيد قريبة ({soonAppts.length})
                </span>
              </SectionTitle>
              <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
                {soonAppts.slice(0, 8).map((a) => (
                  <Link key={a.id} to={`/patients/${a.patientId}`} className="px-4 py-2.5 flex items-center gap-2 hover:bg-black/[.02] transition">
                    <CalendarClock size={14} className="text-secondary shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold text-[#10221f] truncate">{a.title}</p>
                      <p className="text-[10.5px] text-slate-400">{a.patientName} • {a.at ? new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(a.at)) : ''}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <SectionTitle>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={16} className="text-amber-500" /> تأخر تسجيل العلامات الحيوية ({overdue.length})
              </span>
            </SectionTitle>
            {overdue.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {overdue.map(({ patient, at, every }) => (
                  <div key={patient.id} className="relative">
                    <PatientCard patient={patient} state={states[patient.id]} />
                    <span className="absolute top-2 end-3 text-[10px] font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                      {at ? `آخر قراءة ${timeAgo(at)} • كل ${every} س` : `بدون قراءة • كل ${every} س`}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12.5px] text-slate-400">كل الحالات اتقاست في موعدها.</p>
            )}
          </section>

          {noCheckin.length ? (
            <section>
              <SectionTitle>
                <span className="inline-flex items-center gap-1.5">
                  <ClipboardList size={16} className="text-slate-500" /> لم يرسلوا تقييمهم اليوم ({noCheckin.length})
                </span>
              </SectionTitle>
              <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
                {noCheckin.slice(0, 8).map((p) => (
                  <div key={p.id} className="px-4 py-2.5 flex items-center gap-2">
                    <ClipboardList size={14} className="text-slate-400 shrink-0" />
                    <span className="text-[12.5px] text-[#10221f] font-semibold truncate">{p.name}</span>
                    <span className="ms-auto text-[11px] text-slate-400">{p.bed || p.ward || ''}</span>
                    <Link to={`/patients/${p.id}`} className="text-[11px] font-bold text-primary shrink-0">ملفه</Link>
                  </div>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400 px-1">
                افتح «واجهة المريض» من ملفه على شاشة الغرفة ليقيّم حالته بنفسه.
              </p>
            </section>
          ) : null}

          <section>
            <SectionTitle>
              <span className="inline-flex items-center gap-1.5">
                <ArrowDownRight size={16} className="text-emerald-600" /> تحسّن ملحوظ ({improving.length})
              </span>
            </SectionTitle>
            {improving.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {improving.map(({ patient, state }) => (
                  <PatientCard key={patient.id} patient={patient} state={state} />
                ))}
              </div>
            ) : (
              <p className="text-[12.5px] text-slate-400">لا توجد حالات بتحسّن واضح حتى الآن.</p>
            )}
          </section>

          {!active.length ? (
            <EmptyState
              icon={BellRing}
              title="لا يوجد مرضى مسجّلون"
              body="سجّل مريضًا أولًا لتظهر تنبيهات حالته هنا."
            />
          ) : null}
        </>
      )}
    </div>
  )
}
