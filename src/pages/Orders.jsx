import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardList, Check, Calculator, Pill, AlertTriangle, HandHeart, ArrowDownRight,
  ArrowUpRight, Clock, RefreshCw,
} from 'lucide-react'
import { useWard } from '../hooks/useWard'
import { useCare } from '../hooks/care'
import { useExtras, doseState, medsForPatient } from '../hooks/wardExtras'
import { useStaff } from '../hooks/useStaff'
import { timeAgo, fmtDateTime } from '../hooks/ward'
import { SectionTitle, EmptyState } from '../components/ui'
import { FollowBadge } from '../components/care'

const SHIFT_MS = 8 * 60 * 60 * 1000

function ensureArray(val) {
  return Array.isArray(val) ? val.filter(Boolean) : []
}

export default function Orders() {
  const staff = useStaff() || {}
  const ward = useWard() || {}
  const care = useCare() || {}
  const extras = useExtras() || {}

  const active = ensureArray(ward.active)
  const readingsByPatient = ward.readingsByPatient && typeof ward.readingsByPatient === 'object' ? ward.readingsByPatient : {}
  const states = ward.states && typeof ward.states === 'object' ? ward.states : {}

  const orders = ensureArray(care.orders)
  const completeOrder = typeof care.completeOrder === 'function' ? care.completeOrder : async () => {}

  const meds = ensureArray(extras.meds)
  const requests = ensureArray(extras.requests)
  const giveMedication = typeof extras.giveMedication === 'function' ? extras.giveMedication : async () => {}
  const resolveRequest = typeof extras.resolveRequest === 'function' ? extras.resolveRequest : async () => {}

  const [tab, setTab] = useState('pending')
  const [busy, setBusy] = useState('')

  const patientById = useMemo(() => {
    const map = {}
    for (const p of active) {
      if (p?.id != null) map[p.id] = p
    }
    return map
  }, [active])

  const pending = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'done')
        .sort((a, b) => (a.priority === 'عاجل' ? -1 : 1)),
    [orders]
  )

  const doneToday = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    return orders
      .filter((o) => o.status === 'done' && String(o.doneAt || '').slice(0, 10) === today)
      .sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || '')))
  }, [orders])

  const dosesDue = useMemo(() => {
    const out = []
    for (const p of active) {
      for (const m of medsForPatient(meds, p.id)) {
        const st = doseState(m)
        if (st?.due) out.push({ patient: p, med: m, slot: st.dueSlot })
      }
    }
    return out
  }, [active, meds])

  const openRequests = useMemo(
    () => requests.filter((r) => r.status === 'open'),
    [requests]
  )

  const handover = useMemo(() => {
    const now = Date.now()
    return active
      .map((p) => {
        const readings = ensureArray(readingsByPatient[p.id])
        const last = readings[0]
        const at = last?.recordedAt ? new Date(last.recordedAt).getTime() : 0
        const changed = Boolean(at && !Number.isNaN(at) && now - at < SHIFT_MS)
        return {
          patient: p,
          state: states[p.id],
          last,
          recent: changed,
          orders: pending.filter((o) => o.patientId === p.id).length,
        }
      })
      .filter((x) => x.recent || x.orders > 0)
      .sort((a, b) => (b.state?.latest ?? 0) - (a.state?.latest ?? 0))
  }, [active, readingsByPatient, states, pending])

  async function markDone(order) {
    if (!order?.id) return
    setBusy(order.id)
    try {
      await completeOrder(order)
    } catch {} finally {
      setBusy('')
    }
  }

  async function give(med, patient) {
    if (!med?.id) return
    setBusy(med.id)
    try {
      await giveMedication(med, patient)
    } catch {} finally {
      setBusy('')
    }
  }

  async function handleResolve(req) {
    if (!req) return
    try {
      await resolveRequest(req)
    } catch {}
  }

  const visibleOrders = tab === 'pending' ? pending : doneToday

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#10221f]">المهام والوردية</h1>
          <p className="text-[12.5px] text-slate-500 mt-0.5">أوامر الطبيب، الجرعات المستحقة، وتجهيز تسليم الوردية</p>
        </div>
        <Link
          to="/calc"
          className="shrink-0 h-11 px-3.5 rounded-2xl bg-white border border-primary/30 text-primary font-bold text-[12.5px] inline-flex items-center gap-1.5 active:scale-95 transition"
        >
          <Calculator size={15} /> حاسبة
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-white border border-black/5 shadow-sm px-3 py-2.5 text-center">
          <ClipboardList size={15} className="mx-auto text-primary" />
          <p className="font-display font-extrabold text-lg leading-none mt-1">{pending.length}</p>
          <p className="text-[10px] text-slate-500 mt-1">مهام معلّقة</p>
        </div>
        <div className="rounded-2xl bg-white border border-black/5 shadow-sm px-3 py-2.5 text-center">
          <Pill size={15} className="mx-auto text-amber-500" />
          <p className="font-display font-extrabold text-lg leading-none mt-1">{dosesDue.length}</p>
          <p className="text-[10px] text-slate-500 mt-1">جرعات مستحقة</p>
        </div>
        <div className="rounded-2xl bg-white border border-black/5 shadow-sm px-3 py-2.5 text-center">
          <HandHeart size={15} className="mx-auto text-secondary" />
          <p className="font-display font-extrabold text-lg leading-none mt-1">{openRequests.length}</p>
          <p className="text-[10px] text-slate-500 mt-1">طلبات مرضى</p>
        </div>
      </div>

      {openRequests.length ? (
        <section>
          <SectionTitle>
            <span className="inline-flex items-center gap-1.5">
              <HandHeart size={16} className="text-secondary" /> طلبات واصلة من المرضى
            </span>
          </SectionTitle>
          <div className="rounded-3xl bg-white border-2 border-secondary/40 shadow-sm divide-y divide-black/5 overflow-hidden">
            {openRequests.slice(0, 6).map((r, idx) => (
              <div key={r.id || idx} className="px-4 py-2.5 flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-bold text-[#10221f] truncate">{r.patientName}</p>
                  <p className="text-[11px] text-secondary font-semibold truncate">{r.reason}</p>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">{timeAgo(r.at || r.createdAt)}</span>
                {staff?.perms?.giveMeds ? (
                  <button
                    onClick={() => handleResolve(r)}
                    className="shrink-0 h-8 px-2.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Check size={12} /> تم
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {dosesDue.length ? (
        <section>
          <SectionTitle>
            <span className="inline-flex items-center gap-1.5">
              <Pill size={16} className="text-amber-500" /> جرعات مستحقة الآن
            </span>
          </SectionTitle>
          <div className="rounded-3xl bg-white border border-amber-200 shadow-sm divide-y divide-black/5 overflow-hidden">
            {dosesDue.slice(0, 10).map(({ patient, med, slot }, idx) => (
              <div key={med.id || idx} className="px-4 py-2.5 flex items-center gap-2">
                <Pill size={14} className="text-amber-600 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold text-[#10221f] truncate">
                    {med.name} {med.dose ? `• ${med.dose}` : ''}
                  </p>
                  <p className="text-[10.5px] text-slate-400">
                    {patient?.name} • موعدها {slot}
                  </p>
                </div>
                {staff?.perms?.giveMeds ? (
                  <button
                    onClick={() => give(med, patient)}
                    disabled={busy === med.id}
                    className="shrink-0 h-8 px-2.5 rounded-xl bg-primary text-white text-[11px] font-bold disabled:opacity-50"
                  >
                    أعطيت
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <SectionTitle>
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw size={16} className="text-primary" /> تسليم الوردية السريع
          </span>
        </SectionTitle>
        {handover.length ? (
          <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
            {handover.slice(0, 8).map(({ patient, state, last, orders: patientOrders }, idx) => (
              <Link
                key={patient.id || idx}
                to={`/patients/${patient.id}`}
                className="px-4 py-2.5 flex items-center gap-2 hover:bg-black/[.02]"
              >
                <span
                  className={`shrink-0 w-7 h-7 rounded-lg grid place-items-center ${
                    (state?.latest ?? 0) >= 5
                      ? 'bg-rose-100 text-rose-600'
                      : state?.state === 'improving'
                        ? 'bg-emerald-100 text-emerald-600'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {state?.state === 'improving' ? (
                    <ArrowDownRight size={14} />
                  ) : (state?.latest ?? 0) >= 5 ? (
                    <ArrowUpRight size={14} />
                  ) : (
                    <Clock size={14} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-bold text-[#10221f] truncate">{patient.name}</p>
                  <p className="text-[10.5px] text-slate-500">
                    {last?.recordedAt ? `آخر قياس ${timeAgo(last.recordedAt)}` : 'لا قراءات'}
                    {patientOrders ? ` • ${patientOrders} مهمة معلّقة` : ''}
                  </p>
                </div>
                <FollowBadge patient={patient} size="sm" />
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-[12.5px] text-slate-400">لا تغيّرات في الوردية الحالية.</p>
        )}
      </section>

      <div className="flex gap-1.5">
        {[
          { k: 'pending', l: 'مهام معلّقة' },
          { k: 'done', l: 'منفّذة اليوم' },
        ].map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={`h-9 px-3.5 rounded-full text-[12.5px] font-bold border transition ${
              tab === t.k ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {t.l}
          </button>
        ))}
      </div>

      <section className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
        {visibleOrders.length ? (
          <div className="divide-y divide-black/5">
            {visibleOrders.map((o, idx) => {
              const p = patientById[o.patientId]
              return (
                <div key={o.id || idx} className="px-4 py-3 flex items-start gap-2.5">
                  <span
                    className={`shrink-0 w-8 h-8 rounded-xl grid place-items-center ${
                      o.status === 'done'
                        ? 'bg-emerald-100 text-emerald-600'
                        : o.priority === 'عاجل'
                          ? 'bg-rose-100 text-rose-600'
                          : 'bg-primary/10 text-primary'
                    }`}
                  >
                    {o.status === 'done' ? (
                      <Check size={15} />
                    ) : o.priority === 'عاجل' ? (
                      <AlertTriangle size={15} />
                    ) : (
                      <ClipboardList size={15} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[12.5px] font-semibold text-[#10221f] leading-relaxed ${
                        o.status === 'done' ? 'line-through opacity-70' : ''
                      }`}
                    >
                      {o.text}
                    </p>
                    <p className="text-[10.5px] text-slate-400 mt-0.5">
                      {o.patientName} • {o.kind}
                      {o.dueAt ? ` • مستحق ${fmtDateTime(o.dueAt)}` : ''} • {o.byName || 'الطبيب'}
                    </p>
                    {o.status === 'done' ? (
                      <p className="text-[10.5px] text-emerald-700 font-semibold">
                        نُفّذت بواسطة {o.doneByName || 'التمريض'} — {timeAgo(o.doneAt)}
                      </p>
                    ) : null}
                  </div>
                  {staff?.perms?.giveMeds && o.status !== 'done' ? (
                    <button
                      onClick={() => markDone(o)}
                      disabled={busy === o.id}
                      className="shrink-0 h-8 px-2.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <Check size={12} /> منفّذة
                    </button>
                  ) : null}
                  {p ? (
                    <Link to={`/patients/${p.id}`} className="shrink-0 text-[10.5px] font-bold text-primary">
                      الملف
                    </Link>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="p-4">
            <EmptyState
              icon={ClipboardList}
              title={tab === 'pending' ? 'لا مهام معلّقة' : 'لا مهام منفّذة اليوم'}
              body={
                tab === 'pending'
                  ? 'الأوامر الطبية الجديدة تظهر هنا للممرض علطول.'
                  : 'أول ما التمريض يعلّم «منفّذة» هتلاقيها هنا.'
              }
            />
          </div>
        )}
      </section>
    </div>
  )
}
