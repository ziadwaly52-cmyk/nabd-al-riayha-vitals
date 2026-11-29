import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import {
  ChevronRight, Phone, MessageCircle, MessageSquare, Plus, Pencil, Activity,
  Thermometer, Heart, Wind, Droplets, Brain, AlertTriangle, Send, Hash, Bed,
} from 'lucide-react'
import { db } from '../lib/db'
import { share } from '../lib/share'
import { useLiveShared } from '../lib/useLive'
import { useWard } from '../hooks/useWard'
import { useStaff } from '../hooks/useStaff'
import { saveRow } from '../hooks/saveGuard'
import { useDemo } from '../hooks/demoWard'
import { scoreVitals, assess, digitsOf, fmtDateTime, timeAgo, AVPU, riskOf, RISK_META } from '../hooks/ward'
import Chart from '../components/Chart'
import PatientForm, { editsLeftFor } from '../components/PatientForm'
import VitalsForm from '../components/VitalsForm'
import Medications from '../components/Medications'
import Checkins from '../components/Checkins'
import Handover from '../components/Handover'
import {
  AllergyBanner, FollowBadge, OrdersPanel, LabsPanel, FluidsPanel,
  AppointmentsPanel, HabitsPanel, DischargePanel,
} from '../components/care'
import { useCare, followMode, painMeta } from '../hooks/care'
import { useExtras } from '../hooks/wardExtras'
import { STATE_META, ScoreBadge, SectionTitle, EmptyState } from '../components/ui'
import { useToast } from '../hooks/toast'
import { useMsgCenter, chatOfPatient } from '../hooks/msgCenter'

function num(x) {
  if (x === '' || x === null || x === undefined) return null
  const n = Number(x)
  return Number.isFinite(n) ? n : null
}

function Delta({ value, prev, unit = '' }) {
  if (value == null || prev == null) return null
  const d = Math.round((value - prev) * 10) / 10
  if (d === 0) return <span className="text-[10px] text-slate-400">ثابت</span>
  return (
    <span className={`text-[10px] font-bold ${d > 0 ? 'text-rose-500' : 'text-emerald-600'}`}>
      {d > 0 ? '+' : ''}{d}{unit}
    </span>
  )
}

function VitalTile({ icon: Icon, label, value, unit, prevValue, tone }) {
  return (
    <div className="rounded-2xl bg-white border border-black/5 shadow-sm px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-slate-400">
        <Icon size={13} />
        <span className="text-[10.5px] font-semibold">{label}</span>
      </div>
      <div className="flex items-baseline gap-1 mt-1">
        <span className={`font-display font-extrabold text-lg leading-none ${tone || 'text-[#10221f]'}`}>
          {value == null ? '—' : value}
        </span>
        {unit ? <span className="text-[10px] text-slate-400">{unit}</span> : null}
        <span className="ms-auto"><Delta value={value} prev={prevValue} /></span>
      </div>
    </div>
  )
}

export default function PatientDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const staff = useStaff()
  const demoData = useDemo()
  const { patients, readingsByPatient, loading } = useWard()
  const care = useCare(id)
  const extras = useExtras()
  const [showVitals, setShowVitals] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [note, setNote] = useState('')
  const [noteKind, setNoteKind] = useState('note')
  const [sending, setSending] = useState(false)
  const [noteError, setNoteError] = useState('')
  const toast = useToast()
  const msgCenter = useMsgCenter()

  // محادثة ملف الحالة مفتوحة — عدّادها بيتصفّر ورسائلها الجديدة ما بتزودش العداد.
  useEffect(() => {
    if (!id) return
    msgCenter.setActiveChat(chatOfPatient(id))
    return () => msgCenter.setActiveChat(null)
  }, [id, msgCenter])

  const patient = patients.find((p) => p.id === id)
  const readings = readingsByPatient[id] || []
  const info = assess(readings)
  const meta = STATE_META[info.state] || STATE_META.none
  const MetaIcon = meta.icon

  const { data: notesData } = useLiveShared('case_notes', { filters: { patientId: id }, order: '-createdAt' })
  const caseNotes = staff.demo && demoData
    ? demoData.notes.filter((n) => n.patientId === id)
    : notesData || []
  const latest = readings[0]
  const previous = readings[1]
  const risk = latest ? riskOf(latest) : null
  const riskMeta = risk ? (RISK_META[risk.level] || RISK_META.low) : null

  const chartSpec = useMemo(() => {
    const chrono = [...readings].slice(0, 10).reverse()
    const points = chrono
      .map((r) => ({ at: r.recordedAt, v: scoreVitals(r)?.total }))
      .filter((x) => x.v != null)
    if (points.length < 2) return null
    return {
      kind: 'line',
      labels: points.map((p) => {
        const d = new Date(p.at)
        return isNaN(d.getTime()) ? '' : `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
      }),
      series: [{ name: 'مؤشر الحالة', data: points.map((p) => p.v) }],
      options: { title: 'اتجاه مؤشر الحالة' },
    }
  }, [readings])

  // رسم بياني لتطور العلامات الحيوية (النبض + الأكسجين) للطبيب
  const vitalsChartSpec = useMemo(() => {
    const trend = readings
      .filter((r) => r.hr != null && r.hr !== '' && r.spo2 != null && r.spo2 !== '')
      .slice(0, 12)
      .reverse()
    if (trend.length < 2) return null
    return {
      kind: 'line',
      labels: trend.map((r) => {
        const d = new Date(r.recordedAt)
        return isNaN(d.getTime()) ? '' : `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
      }),
      series: [
        { name: 'النبض', data: trend.map((r) => Number(r.hr)) },
        { name: 'الأكسجين %', data: trend.map((r) => Number(r.spo2)) },
      ],
      options: { title: 'تطور النبض والأكسجين' },
    }
  }, [readings])

  async function sendNote() {
    const text = note.trim()
    if (!text) return
    setSending(true)
    setNoteError('')
    if (staff.demo && demoData) {
      demoData.addNote({
        patientId: id,
        patientName: patient?.name || '',
        text,
        authorName: staff.name || 'ممرض تجريبي',
        authorRole: staff.roleLabel || '',
        at: new Date().toISOString(),
      })
      setNote('')
      setSending(false)
      return
    }
    try {
      await saveRow(
        'case_notes',
        {
          patientId: id,
          patientName: patient?.name || '',
          text,
          kind: noteKind,
          authorName: staff.name || '',
          authorRole: staff.roleLabel || '',
          at: new Date().toISOString(),
        },
        { groupId: staff.groupId }
      )
      setNote('')
      toast.push({ tone: 'sent', title: 'تم إرسال رسالتك في ملف الحالة', body: patient?.name || text })
    } catch (e) {
      setNoteError(e?.say || 'تعذّر إرسال الملاحظة')
    } finally {
      setSending(false)
    }
  }

  if (loading && !patient) {
    return (
      <div className="space-y-3">
        <div className="h-28 rounded-3xl bg-white/70 animate-pulse" />
        <div className="h-40 rounded-3xl bg-white/70 animate-pulse" />
      </div>
    )
  }

  if (!patient) {
    return (
      <EmptyState
        title="الملف غير موجود"
        body="قد يكون الملف محذوفًا أو أنك لم تسجّل الدخول بالحساب الصحيح."
        action={<button onClick={() => navigate('/patients')} className="text-primary font-bold text-sm">رجوع لقائمة المرضى</button>}
      />
    )
  }

  const phone = digitsOf(patient.phone)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link to="/patients" className="w-9 h-9 rounded-full bg-white border border-black/5 grid place-items-center text-slate-600">
          <ChevronRight size={18} />
        </Link>
        <span className="text-[12px] text-slate-500">ملف المريض</span>
      </div>

      {patient ? <AllergyBanner patient={patient} /> : null}

      <section className="rise rounded-[28px] bg-white border border-black/5 shadow-sm p-5">
        <div className="flex items-start gap-3">
          <ScoreBadge total={info.latest} />
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-xl font-extrabold text-[#10221f] truncate">{patient.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-500">
              <span className="inline-flex items-center gap-1"><Hash size={11} />{patient.mrn || '—'}</span>
              <span className="inline-flex items-center gap-1"><Bed size={11} />{[patient.ward, patient.bed].filter(Boolean).join(' • ') || '—'}</span>
              {patient.age ? <span>{patient.age} سنة</span> : null}
              {patient.gender ? <span>{patient.gender}</span> : null}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <FollowBadge patient={patient} size="sm" />
              {patient.followType ? (
                <span className="text-[10px] font-bold text-slate-500 bg-slate-100 rounded-full px-2 py-0.5">{patient.followType}</span>
              ) : null}
              {patient.followUpNo && !patient.phone ? (
                <span className="text-[10px] font-bold text-slate-500 bg-slate-100 rounded-full px-2 py-0.5">متابعة #{patient.followUpNo}</span>
              ) : null}
            </div>
          </div>
          {staff.perms?.editPatient ? (
            <div className="shrink-0 flex flex-col items-center gap-1">
              <button
                onClick={() => setShowEdit(true)}
                disabled={editsLeftFor(patient) <= 0}
                className={`w-9 h-9 rounded-full grid place-items-center active:scale-95 transition ${
                  editsLeftFor(patient) <= 0
                    ? 'bg-slate-100 text-slate-300'
                    : 'bg-black/5 text-slate-600'
                }`}
                aria-label="تعديل الملف"
              >
                <Pencil size={15} />
              </button>
              <span
                className={`text-[9.5px] font-bold ${
                  editsLeftFor(patient) <= 0 ? 'text-rose-500' : 'text-slate-400'
                }`}
              >
                {editsLeftFor(patient) <= 0 ? 'مقفول' : `${editsLeftFor(patient)} تعديل`}
              </span>
            </div>
          ) : null}
        </div>

        <div className={`mt-4 rounded-2xl border ${meta.box} px-4 py-3 flex items-start gap-3`}>
          <div className={`w-9 h-9 rounded-full bg-white/70 grid place-items-center shrink-0 ${meta.text}`}>
            <MetaIcon size={18} />
          </div>
          <div className="min-w-0">
            <p className={`font-display font-bold text-[14px] ${meta.text}`}>{meta.label}</p>
            <p className="text-[11.5px] text-slate-600 leading-relaxed mt-0.5">
              {info.delta !== null && info.delta !== undefined && info.delta !== 0
                ? `${info.delta > 0 ? 'ارتفاع' : 'انخفاض'} ${Math.abs(info.delta)} نقطة عن متوسط آخر قراءتين • `
                : ''}
              {meta.sub}
            </p>
          </div>
        </div>

        {risk ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              { key: 'news2', label: 'NEWS2', value: risk.news2 },
              { key: 'mews', label: 'MEWS', value: risk.mews },
            ].map((s) => (
              <div key={s.key} className="rounded-2xl bg-[#f6f8f6] border border-black/5 px-3 py-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500">{s.label}</span>
                <span className={`font-display font-extrabold text-[15px] ${riskMeta.text}`}>
                  {s.value ? s.value.total : '—'}
                </span>
              </div>
            ))}
          </div>
        ) : null}
        {risk ? (
          <p className={`mt-2 text-[11px] font-bold rounded-full px-2.5 py-1 inline-block ${riskMeta.chip}`}>
            {riskMeta.label}
          </p>
        ) : null}

        <CaseSummary patient={patient} latest={latest} risk={risk} care={care} extras={extras} readings={readings} notes={caseNotes} />

        {phone ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <a
              href={`tel:${phone}`}
              className="h-11 rounded-2xl bg-primary text-white font-semibold text-[12.5px] inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <Phone size={15} /> اتصال
            </a>
            <button
              onClick={() => share.whatsapp(phone, `مرحباً ${patient.name}، معك فريق التمريض بمستشفى … نطمئن على حالتك.`)}
              className="h-11 rounded-2xl bg-emerald-600 text-white font-semibold text-[12.5px] inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <MessageCircle size={15} /> واتساب
            </button>
            <button
              onClick={() => share.sms(phone, `مرحباً ${patient.name}، نطمئن على حالتك — فريق التمريض.`)}
              className="h-11 rounded-2xl bg-white border border-slate-200 text-slate-700 font-semibold text-[12.5px] inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <MessageSquare size={15} /> رسالة
            </button>
          </div>
        ) : (
          <p className="mt-3 text-[11.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded-2xl px-3 py-2">
            لا يوجد رقم موبايل للمريض — أضِفه من تعديل الملف لتتمكن من التواصل معه.
          </p>
        )}
      </section>

      {staff.perms?.addVitals ? (
        <button
          onClick={() => setShowVitals(true)}
          className="w-full h-14 rounded-3xl bg-primary text-white font-display font-bold text-[15px] inline-flex items-center justify-center gap-2 shadow-lg shadow-primary/25 active:scale-[.99] transition"
        >
          <Plus size={18} /> تسجيل علامات حيوية جديدة
        </button>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 text-[12px] text-slate-500">
          وضع الزائر للاستعراض فقط — تسجيل القراءات متاح للممرض والطبيب والأدمن.
        </div>
      )}

      <Link
        to={`/patient-view/${patient.id}`}
        className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 flex items-center gap-3 hover:border-primary/40 transition"
      >
        <span className="w-9 h-9 rounded-xl bg-secondary/10 text-secondary grid place-items-center shrink-0">
          <Brain size={17} />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-display font-bold text-[13.5px] text-[#10221f]">واجهة المريض</span>
          <span className="block text-[11px] text-slate-500 mt-0.5">
            شاشة مبسّطة للغرفة: قراءات واضحة، طلب مساعدة، وتقييم يومي
          </span>
        </span>
        <ChevronRight size={18} className="text-slate-300 rotate-180" />
      </Link>

      <section>
        <SectionTitle aside={latest ? <span className="text-[11px] text-slate-400">{timeAgo(latest.recordedAt)}</span> : null}>
          آخر قراءة
        </SectionTitle>
        {latest ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
            <VitalTile icon={Thermometer} label="الحرارة" value={num(latest.temp)} unit="°C" prevValue={num(previous?.temp)} tone={num(latest.temp) >= 38 ? 'text-rose-600' : undefined} />
            <VitalTile icon={Heart} label="النبض" value={num(latest.hr)} unit="/د" prevValue={num(previous?.hr)} tone={num(latest.hr) >= 111 || num(latest.hr) <= 50 ? 'text-rose-600' : undefined} />
            <VitalTile icon={Activity} label="ضغط الدم" value={latest.sbp && latest.dbp ? `${latest.sbp}/${latest.dbp}` : num(latest.sbp) ?? '—'} prevValue={null} tone={num(latest.sbp) <= 100 ? 'text-rose-600' : undefined} />
            <VitalTile icon={Wind} label="التنفس" value={num(latest.rr)} unit="/د" prevValue={num(previous?.rr)} tone={num(latest.rr) >= 21 ? 'text-rose-600' : undefined} />
            <VitalTile icon={Droplets} label="الأكسجين" value={num(latest.spo2)} unit="%" prevValue={num(previous?.spo2)} tone={num(latest.spo2) <= 93 ? 'text-rose-600' : undefined} />
            <VitalTile icon={Brain} label="الوعي" value={(AVPU.find((a) => a.value === latest.avpu) || AVPU[0]).label.split(' ')[0]} prevValue={null} />
          </div>
        ) : (
          <EmptyState
            title="لا توجد قراءات بعد"
            body="سجّل أول قراءة للعلامات الحيوية ليبدأ التطبيق في مقارنة الحالة وإظهار التحسّن أو التدهور."
            action={staff.perms?.addVitals ? <button onClick={() => setShowVitals(true)} className="text-primary font-bold text-sm">تسجيل الآن</button> : null}
          />
        )}
      </section>

      {chartSpec ? (
        <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 space-y-3">
          <Chart spec={chartSpec} />
          <p className="text-[11px] text-slate-400 leading-relaxed">
            المؤشر يجمع التنفس والأكسجين والضغط والنبض والحرارة والوعي (0–20). الرقم الأعلى يعني حاجة أكبر للتدخل.
          </p>
          {vitalsChartSpec ? (
            <>
              <Chart spec={vitalsChartSpec} />
              <p className="text-[11px] text-slate-400 leading-relaxed">
                اتجاه النبض والأكسجين عبر آخر القراءات — الخط الصاعد في النبض مع نزول الأكسجين مؤشر يستاهل مراجعة.
              </p>
            </>
          ) : null}
        </section>
      ) : null}

      <section>
        <SectionTitle>سجل القراءات</SectionTitle>
        {readings.length ? (
          <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
            {readings.slice(0, 12).map((r) => {
              const s = scoreVitals(r)
              return (
                <div key={r.id} className="px-4 py-3 flex items-center gap-3">
                  <div className={`shrink-0 w-9 h-9 rounded-xl grid place-items-center text-[13px] font-extrabold ${
                    (s?.total ?? 0) >= 7 ? 'bg-rose-100 text-rose-700'
                      : (s?.total ?? 0) >= 5 ? 'bg-amber-100 text-amber-700'
                        : (s?.total ?? 0) >= 3 ? 'bg-sky-100 text-sky-700'
                          : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {s ? s.total : '—'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-slate-600">
                      <span>{fmtDateTime(r.recordedAt)}</span>
                      <span className="text-slate-300">•</span>
                      <span>{r.temp ? `${r.temp}°` : ''} {r.hr ? `${r.hr} نبضة` : ''} {r.spo2 ? `${r.spo2}%` : ''}</span>
                    </div>
                    <p className="text-[10.5px] text-slate-400 mt-0.5 truncate">
                      {r.recordedByName || 'فريق التمريض'}{r.notes ? ` — ${r.notes}` : ''}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="text-[12.5px] text-slate-400">لا سجل بعد.</p>
        )}
      </section>

      <OrdersPanel patient={patient} care={care} perms={staff.perms} />

      <LabsPanel patient={patient} care={care} perms={staff.perms} />

      <FluidsPanel patient={patient} care={care} canWrite={!!staff.perms?.addVitals} />

      <AppointmentsPanel patient={patient} care={care} canWrite={!!staff.perms?.addVitals} />

      <HabitsPanel patient={patient} care={care} canWrite={!!staff.perms?.addVitals} />

      <Medications patient={patient} />

      <Checkins patient={patient} readings={readings} />

      <DischargePanel patient={patient} care={care} canWrite={!!staff.perms?.editPatient} />

      <Handover patient={patient} />

      <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
        <SectionTitle>ملف المريض</SectionTitle>
        <dl className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-[12.5px]">
          {[
            ['التشخيص', patient.diagnosis],
            ['الحساسية', patient.allergies],
            ['موانع', patient.contra],
            ['النظام الغذائي', patient.diet],
            ['فصيلة الدم', patient.bloodType],
            ['موبايل', patient.phone],
            ['رقم المتابعة', patient.followUpNo],
            ['المرافق', [patient.guardianName, patient.guardianPhone].filter(Boolean).join(' • ')],
            ['نوع المتابعة', patient.followType],
            ['بيمتابع بواسطة', followMode(patient.followMode).label],
            ['حالة الملف', patient.status],
            ['مسجّل بواسطة', patient.createdByName],
            ['آخر تعديل بواسطة', patient.updatedByName],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-[10.5px] text-slate-400">{k}</dt>
              <dd className="text-slate-800 font-semibold truncate">{v || '—'}</dd>
            </div>
          ))}
        </dl>
        {patient.notes ? (
          <p className="mt-3 rounded-2xl bg-[#f6f7f5] px-3 py-2.5 text-[12.5px] text-slate-600 leading-relaxed">
            {patient.notes}
          </p>
        ) : null}
      </section>

      <section>
        <SectionTitle>مناقشة الحالة بين الفريق</SectionTitle>
        <div className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
          <div className="max-h-80 overflow-y-auto divide-y divide-black/5">
            {caseNotes.length ? (
              caseNotes.map((n) => (
                <div key={n.id} className="px-4 py-3">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-bold text-primary">{n.authorName || 'عضو الفريق'}</span>
                    {n.authorRole ? <span className="text-slate-400">• {n.authorRole}</span> : null}
                    {n.kind === 'instruction' ? (
                      <span className="text-[10px] font-bold text-secondary bg-secondary/10 rounded-full px-1.5 py-0.5">تعليمات</span>
                    ) : null}
                    <span className="ms-auto text-slate-400">{timeAgo(n.at || n.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-[12.5px] text-slate-700 leading-relaxed whitespace-pre-wrap">{n.text}</p>
                </div>
              ))
            ) : (
              <p className="px-4 py-6 text-center text-[12.5px] text-slate-400">
                لا ملاحظات بعد — اكتب أول ملاحظة لتنبيه الطبيب أو باقي الفريق.
              </p>
            )}
          </div>
          {staff.perms?.addNote ? (
            <div className="border-t border-black/5 p-3">
              {staff.perms?.prescribe ? (
                <div className="flex gap-1.5 mb-2">
                  {[{ k: 'note', l: 'ملاحظة' }, { k: 'instruction', l: 'تعليمات للتمريض' }].map((opt) => (
                    <button
                      key={opt.k}
                      onClick={() => setNoteKind(opt.k)}
                      className={`h-8 px-3 rounded-full text-[11.5px] font-bold border transition ${
                        noteKind === opt.k ? 'bg-primary text-white border-primary' : 'bg-white text-slate-500 border-slate-200'
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="flex items-end gap-2">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={1}
                placeholder="اكتب ملاحظة للفريق…"
                className="flex-1 resize-none rounded-2xl border border-slate-200 px-3 py-2.5 text-[13.5px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition"
              />
              <button
                onClick={sendNote}
                disabled={sending || !note.trim()}
                className="shrink-0 w-11 h-11 rounded-2xl bg-primary text-white grid place-items-center disabled:opacity-40 active:scale-95 transition"
                aria-label="إرسال"
              >
                <Send size={17} />
              </button>
              </div>
            </div>
          ) : (
            <p className="border-t border-black/5 px-4 py-3 text-[11.5px] text-slate-500">
              وضع الزائر لا يسمح بإضافة ملاحظات — سجّل الدخول كممرض أو طبيب للمشاركة في المناقشة.
            </p>
          )}
          {noteError ? <p className="px-4 pb-3 text-[12px] text-rose-600 font-semibold">{noteError}</p> : null}
        </div>
      </section>

      {(info.state === 'worsening' || info.state === 'critical') ? (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-start gap-2.5">
          <AlertTriangle size={17} className="text-rose-600 shrink-0 mt-0.5" />
          <p className="text-[12.5px] text-rose-800 leading-relaxed">
            الحالة تسوء — أبلغ الطبيب المسؤول فورًا وسجّل القراءة التالية بعد أقرب وقت.
          </p>
        </div>
      ) : null}

      <VitalsForm
        open={showVitals}
        onClose={() => setShowVitals(false)}
        patient={patient}
        groupId={staff.groupId}
        meName={staff.name}
        meRole={staff.roleLabel}
      />
      <PatientForm
        open={showEdit}
        onClose={() => setShowEdit(false)}
        patient={patient}
        groupId={staff.groupId}
        meName={staff.name}
      />
    </div>
  )
}

// ملخص الحالة: العلامات الحيوية + الأدوية + المهام + الملاحظات في عرض واحد مرتب
function CaseSummary({ patient, latest, risk, care, extras, readings, notes }) {
  const meds = (extras?.meds || []).filter((m) => m.patientId === patient.id && m.active !== false)
  const pendingOrders = (care?.orders || []).filter((o) => o.patientId === patient.id && o.status !== 'done')
  const labs = (care?.labs || []).filter((l) => l.patientId === patient.id)
  const openLabs = labs.filter((l) => !l.doctorComment)
  const appts = (care?.appointments || [])
    .filter((a) => a.patientId === patient.id && !a.done)
    .sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))
  const nextAppt = appts[0]
  const lastNote = (notes || [])[0]
  const lastFluid = (care?.fluids || [])
    .filter((f) => f.patientId === patient.id)
    .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))[0]
  const pain = latest?.pain != null ? painMeta(latest.pain) : null

  const items = [
    {
      k: 'آخر قياس',
      v: latest ? timeAgo(latest.recordedAt) : 'لا قراءات',
      sub: risk ? `NEWS2 ${risk.news2 ? risk.news2.total : '—'}` : '',
      tone: latest ? 'text-[#10221f]' : 'text-amber-700',
    },
    {
      k: 'الأدوية النشطة',
      v: `${meds.length}`,
      sub: meds.length ? meds.slice(0, 2).map((m) => m.name).join(' • ') : 'لا أدوية',
      tone: 'text-[#10221f]',
    },
    {
      k: 'مهام معلّقة',
      v: `${pendingOrders.length}`,
      sub: pendingOrders.length ? pendingOrders[0].text : 'كل الأوامر منفّذة',
      tone: pendingOrders.length ? 'text-rose-600' : 'text-emerald-700',
    },
    {
      k: 'تحاليل بدون تعليق',
      v: `${openLabs.length}`,
      sub: labs.length ? `إجمالي ${labs.length} تحليل` : 'لا تحاليل',
      tone: openLabs.length ? 'text-secondary' : 'text-[#10221f]',
    },
    {
      k: 'أقرب موعد',
      v: nextAppt ? fmtDateTime(nextAppt.at) : '—',
      sub: nextAppt ? nextAppt.title : 'لا مواعيد',
      tone: 'text-[#10221f]',
    },
    {
      k: 'درجة الألم',
      v: pain ? `${pain.face} ${latest.pain}/10` : '—',
      sub: pain ? pain.label : 'لم تُسجل',
      tone: 'text-[#10221f]',
    },
  ]

  return (
    <section className="mt-4 rounded-2xl border border-black/5 bg-[#f8faf8] p-3.5">
      <div className="flex items-center justify-between">
        <p className="font-display font-bold text-[13.5px] text-[#10221f]">ملخص الحالة</p>
        <span className="text-[10.5px] text-slate-400">
          {lastFluid ? `آخر سائل ${timeAgo(lastFluid.at || lastFluid.createdAt)}` : 'لا سجلات سوائل'}
        </span>
      </div>
      <div className="mt-2.5 grid grid-cols-2 md:grid-cols-3 gap-2">
        {items.map((it) => (
          <div key={it.k} className="rounded-xl bg-white border border-black/5 px-2.5 py-2 min-w-0">
            <p className="text-[10px] text-slate-400">{it.k}</p>
            <p className={`font-display font-bold text-[13px] truncate ${it.tone}`}>{it.v}</p>
            {it.sub ? <p className="text-[10px] text-slate-400 truncate mt-0.5">{it.sub}</p> : null}
          </div>
        ))}
      </div>
      {lastNote ? (
        <div className="mt-2.5 rounded-xl bg-white border border-black/5 px-2.5 py-2">
          <p className="text-[10px] text-slate-400">
            آخر ملاحظة — {lastNote.authorName || 'عضو الفريق'} • {timeAgo(lastNote.at || lastNote.createdAt)}
          </p>
          <p className="text-[12px] text-slate-700 mt-0.5 leading-relaxed line-clamp-2">{lastNote.text}</p>
        </div>
      ) : null}
      <p className="mt-2 text-[10.5px] text-slate-400">
        آخر نشاط على الملف: {timeAgo(patient.updatedAt || latest?.recordedAt)} • {readings.length} قراءة مسجّلة
      </p>
    </section>
  )
}
