import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  HeartPulse, Thermometer, Heart, Droplets, Wind, Pill, Check, Clock, HandHeart,
  Siren, CalendarClock, Apple, Send, CheckCircle2, X, AlertTriangle, FileText,
  Stethoscope, MessageSquare, Pencil, ShieldCheck,
} from 'lucide-react'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { useWard } from '../hooks/useWard'
import { useExtras, doseState, medsForPatient, todayKey } from '../hooks/wardExtras'
import { linkMyFile, useCare, painMeta, DANGER_SIGNS, followMode } from '../hooks/care'
import { useStaff } from '../hooks/useStaff'
import { saveRow } from '../hooks/saveGuard'
import { useToast } from '../hooks/toast'
import { useMsgCenter, chatOfPatient } from '../hooks/msgCenter'
import { riskOf, timeAgo, fmtDateTime } from '../hooks/ward'
import { PainScale, LabsPanel, DangerSignsCard, FollowBadge } from '../components/care'
import { TextInput, PrimaryButton, SectionTitle, EmptyState } from '../components/ui'

const SYMPTOMS = ['دوخة', 'نهجان', 'ألم', 'صداع', 'حرارة', 'كحة', 'غثيان', 'إسهال', 'مافيش شهية', 'أرق']
const EMERGENCY = ['ألم شديد في الصدر', 'صعوبة شديدة في التنفس', 'فقدت الوعي أو دوخة شديدة', 'نزيف أو قيء دم', 'مش قادر أتكلم أو أتحرك']

function Big({ icon: Icon, label, value, unit }) {
  return (
    <div className="rounded-2xl bg-white/12 border border-white/15 px-3 py-3 text-center">
      <Icon size={16} className="mx-auto text-white/80" />
      <p className="font-display font-extrabold text-2xl leading-none mt-1">
        {value == null || value === '' ? '—' : value}
      </p>
      <p className="text-[10px] text-white/70 mt-1">{label}{unit ? ` (${unit})` : ''}</p>
    </div>
  )
}

function LinkFile({ patients }) {
  const staff = useStaff()
  const [code, setCode] = useState('')
  const [contact, setContact] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const digits = (s) => String(s || '').replace(/\D/g, '')

  async function link() {
    setError('')
    const c = code.trim()
    if (!c || !contact.trim()) {
      setError('اكتب رقم الملف ورقم الموبايل أو رقم المتابعة')
      return
    }
    const found = (patients || []).find((p) => {
      const sameCode = String(p.mrn || '').trim() === c || String(p.followUpNo || '').trim() === c
      if (!sameCode) return false
      const phone = digits(p.phone)
      const follow = digits(p.followUpNo)
      const guard = digits(p.guardianPhone)
      const typed = digits(contact)
      return (phone && phone === typed) || (follow && follow === typed) || (guard && guard === typed)
    })
    if (!found) {
      setError('مفيش ملف مطابق للأرقام دي — راجع رقم الملف مع التمريض')
      return
    }
    setBusy(true)
    try {
      await linkMyFile({ patient: found, userId: staff.userId })
    } catch (e) {
      setError(e?.say || 'تعذّر ربط الملف، جرّب تاني')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-md mx-auto w-full space-y-4 pt-6">
      <div className="text-center">
        <div className="w-14 h-14 rounded-3xl bg-primary text-white grid place-items-center mx-auto mb-3">
          <ShieldCheck size={26} />
        </div>
        <h1 className="font-display text-xl font-extrabold text-[#10221f]">اربط ملفك الطبي</h1>
        <p className="text-[12.5px] text-slate-500 mt-1 leading-relaxed">
          اكتب رقم ملفك (موجود في كارت المتابعة أو مع التمريض) ورقم الموبايل أو رقم المتابعة المسجّل بيه.
        </p>
      </div>
      <div className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 space-y-3">
        <label className="block">
          <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">رقم الملف</span>
          <TextInput value={code} onChange={(e) => setCode(e.target.value)} placeholder="مثال: P-10245" />
        </label>
        <label className="block">
          <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">رقم الموبايل أو رقم المتابعة</span>
          <TextInput value={contact} onChange={(e) => setContact(e.target.value)} inputMode="tel" placeholder="201012345678 أو 4412" />
        </label>
        <PrimaryButton onClick={link} disabled={busy}>{busy ? 'جارٍ الربط…' : 'ربط الملف'}</PrimaryButton>
        {error ? <p className="text-[12.5px] font-semibold text-rose-600">{error}</p> : null}
        <p className="text-[11px] text-slate-400 leading-relaxed">
          لو ما عندكش رقم متابعة، فريق التمريض يقدر يضيف ملفك ويديك الرقم.
        </p>
      </div>
    </div>
  )
}

export default function PatientHome() {
  const staff = useStaff()
  const { pathname } = useLocation()
  const { patients, readingsByPatient, loading } = useWard()
  const care = useCare()
  const { meds, checkins, addCheckin, askHelp, giveMedication } = useExtras()
  const toast = useToast()
  const section = pathname.endsWith('/appointments') ? 'appointments' : pathname.endsWith('/chat') ? 'chat' : 'overview'

  const { data: links } = useLiveShared('patient_links', { filters: { userId: staff.userId }, limit: 5 })
  const link = (links || [])[0]
  const patient = useMemo(
    () => (patients || []).find((p) => p.id === link?.patientId),
    [patients, link]
  )

  const readings = patient ? readingsByPatient[patient.id] || [] : []
  const latest = readings[0]
  const risk = latest ? riskOf(latest) : null
  const myMeds = useMemo(() => (patient ? medsForPatient(meds, patient.id) : []), [meds, patient])
  const myCheckins = useMemo(
    () => (checkins || []).filter((c) => c.patientId === patient?.id).sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))),
    [checkins, patient]
  )
  const lastCheckin = myCheckins[0]
  const checkedToday = lastCheckin && todayKey(lastCheckin.at || lastCheckin.createdAt) === todayKey()

  const myLabs = useMemo(() => (care.labs || []).filter((l) => l.patientId === patient?.id), [care.labs, patient])
  const myAppts = useMemo(
    () => (care.appointments || []).filter((a) => a.patientId === patient?.id && !a.done)
      .sort((a, b) => String(a.at || '').localeCompare(String(b.at || ''))),
    [care.appointments, patient]
  )
  const myPrep = useMemo(() => (care.prep || []).filter((p) => p.patientId === patient?.id), [care.prep, patient])
  const myDischarge = useMemo(() => (care.discharges || []).filter((d) => d.patientId === patient?.id), [care.discharges, patient])

  const [pain, setPain] = useState(lastCheckin?.pain ?? 0)
  const [symptoms, setSymptoms] = useState([])
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState('')
  const [error, setError] = useState('')
  const [fixOpen, setFixOpen] = useState(false)
  const [quickV, setQuickV] = useState({ temp: '', hr: '', spo2: '', rr: '', sbp: '', dbp: '' })
  const [qBusy, setQBusy] = useState(false)
  const { data: notesData } = useLiveShared('case_notes', patient ? { filters: { patientId: patient.id }, order: '-createdAt' } : { filters: { patientId: '—' }, order: '-createdAt' })
  const chat = notesData || []
  const [msg, setMsg] = useState('')

  // ── إشعارات محادثة المريض مع الفريق (العدّاد + الشريط من فوق) ──
  const msgCenter = useMsgCenter()
  const myChatId = patient ? chatOfPatient(patient.id) : null

  // فاتح تبويب المحادثة؟ بتتقرأ وتتصفّر. قافله؟ رسائل الفريق بتعدّ غير مقروءة.
  useEffect(() => {
    msgCenter.setActiveChat(section === 'chat' ? myChatId : null)
    return () => msgCenter.setActiveChat(null)
  }, [myChatId, section, msgCenter])

  const seenChat = useRef(null)
  useEffect(() => {
    if (!myChatId || !patient || staff.demo) return
    const rows = notesData || []
    if (!rows.length) return
    const me = String(staff.name || '').trim()
    if (seenChat.current === null) {
      msgCenter.prime(myChatId, rows, { me, senderOf: (r) => r.authorName })
      seenChat.current = new Set(rows.map((r) => r.id))
      return
    }
    const fresh = rows.filter((r) => r.id && !seenChat.current.has(r.id))
    seenChat.current = new Set([...seenChat.current, ...rows.map((r) => r.id)])
    const incoming = fresh.filter((r) => {
      if (String(r.kind || '') === 'patient') return false
      const who = String(r.authorName || '').trim()
      return !me || who !== me
    })
    if (!incoming.length) return
    const first = incoming[0]
    msgCenter.notify({
      chatId: myChatId,
      sender: first.authorName || 'الفريق الطبي',
      role: first.authorRole || 'الفريق',
      text: String(first.text || '').replace(/\s+/g, ' ').slice(0, 90),
      sub: 'محادثة ملفك — اضغط للرد',
      link: '/me/chat',
      tone: 'in',
      bump: incoming.length,
    })
  }, [myChatId, patient, notesData, staff.name, staff.demo, msgCenter])

  if (!link) {
    return loading ? <div className="h-40 rounded-3xl bg-white/70 animate-pulse" /> : <LinkFile patients={patients} />
  }
  if (!patient) {
    return (
      <EmptyState
        title={loading ? 'جارٍ تحميل ملفك…' : 'ملفك غير متاح حاليًا'}
        body="اربط ملفك من جديد لو الأرقام اتغيّرت، أو كلّم التمريض."
      />
    )
  }

  const mode = followMode(patient.followMode)
  const stability = !latest
    ? { label: 'تحت المتابعة', body: 'لسه مفيش قراءة مسجّلة النهاردة — التمريض هيسجلها في أقرب وقت.', tone: 'bg-amber-50 border-amber-200 text-amber-900' }
    : risk && (risk.level === 'critical' || risk.level === 'high')
      ? { label: 'محتاج تبليغ الفريق', body: 'في قراءة محتاجة انتباه — الفريق الطبي شايفها. لو حسّيت بتعب جامد اضغط زر الطوارئ.', tone: 'bg-rose-50 border-rose-200 text-rose-900' }
      : risk && risk.level === 'medium'
        ? { label: 'تحت المتابعة', body: 'القراءات مستقرة نسبيًا لكن الفريق بيمتابعك عن قرب.', tone: 'bg-amber-50 border-amber-200 text-amber-900' }
        : { label: 'مستقر', body: 'قراءاتك في المدى المطمئن — كمّل على نفس الروتين 🤍', tone: 'bg-emerald-50 border-emerald-200 text-emerald-900' }

  async function submitCheckin() {
    setSending(true)
    setError('')
    try {
      await addCheckin(patient, { pain, symptoms, note })
      setDone('تم إرسال تقييمك — هيوصل للتمريض والطبيب.')
      setSymptoms([]); setNote('')
    } catch (e) {
      setError(e?.say || 'تعذّر الإرسال، جرّب تاني')
    } finally {
      setSending(false)
    }
  }

  async function fixLast() {
    if (!lastCheckin?.id) return
    setSending(true)
    setError('')
    try {
      await db.updateShared('checkins', lastCheckin.id, { pain, note }, staff.groupId)
      setDone('تم تعديل آخر تقييم سجّلته.')
      setFixOpen(false)
    } catch (e) {
      setError(e?.say || 'تعذّر التعديل، جرّب تاني')
    } finally {
      setSending(false)
    }
  }

  async function saveMyVitals() {
    const fields = ['temp', 'hr', 'spo2', 'rr', 'sbp', 'dbp']
    const nums = {}
    for (const k of fields) {
      const raw = String(quickV[k] ?? '').trim().replace(',', '.')
      if (raw === '') { nums[k] = null; continue }
      const n = Number(raw)
      if (!Number.isFinite(n)) { setError('اكتب الأرقام بالأرقام الإنجليزية بس — من غير حروف'); return }
      nums[k] = n
    }
    if (fields.every((k) => nums[k] == null)) { setError('اكتب قيمة واحدة على الأقل.'); return }
    setQBusy(true)
    setError('')
    try {
      const res = await saveRow(
        'vitals',
        {
          patientId: patient.id,
          patientName: patient.name,
          mrn: patient.mrn || '',
          ...nums,
          avpu: 'A',
          notes: 'قراءة سجّلها المريض بنفسه',
          recordedByName: staff.name || patient.name,
          recordedByRole: 'مريض',
          recordedAt: new Date().toISOString(),
        },
        { groupId: staff.groupId }
      )
      setQuickV({ temp: '', hr: '', spo2: '', rr: '', sbp: '', dbp: '' })
      setDone(
        res.queued
          ? 'قراءتك محفوظة على الجهاز وهتتزامن لوحدها أول ما النت يرجع.'
          : 'تم تسجيل قراءتك — وصلت للتمريض والطبيب على طول.'
      )
    } catch (e) {
      setError(e?.say || 'تعذّر حفظ القراءة، جرّب تاني')
    } finally {
      setQBusy(false)
    }
  }

  async function emergency(reason) {    setError('')
    try {
      await askHelp(patient, `🚨 طوارئ: ${reason}`)
      setDone('تم تنبيه فريق التمريض والطبيب فورًا — حد هيوصلك حالًا.')
    } catch (e) {
      setError(e?.say || 'تعذّر إرسال التنبيه — اتصل بالمستشفى لو الحالة صعبة')
    }
  }

  async function sendMsg() {
    const t = msg.trim()
    if (!t) return
    setSending(true)
    try {
      const res = await saveRow(
        'case_notes',
        {
          patientId: patient.id,
          patientName: patient.name,
          text: t,
          kind: 'patient',
          authorName: staff.name || patient.name,
          authorRole: 'مريض',
          at: new Date().toISOString(),
        },
        { groupId: staff.groupId }
      )
      setMsg('')
      toast.push({ tone: 'sent', title: 'تم إرسال رسالتك للفريق الطبي', body: t })
      if (res.queued) setDone('رسالتك محفوظة وهتتبعت للفريق أول ما النت يرجع.')
    } catch (e) {
      setError(e?.say || 'تعذّر إرسال الرسالة')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-4 max-w-3xl mx-auto w-full">
      <div className="flex items-start gap-3">
        <div className="w-12 h-12 rounded-2xl bg-primary text-white grid place-items-center shrink-0">
          <HeartPulse size={22} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[22px] font-extrabold text-[#10221f] truncate">حالتي — {patient.name}</h1>
          <p className="text-[12px] text-slate-500">
            رقم الملف {patient.mrn || '—'} • {patient.ward || 'متابعة'} {patient.bed ? `• ${patient.bed}` : ''}
          </p>
        </div>
        <FollowBadge patient={patient} size="sm" />
      </div>

      {done ? (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-2">
          <CheckCircle2 size={17} className="text-emerald-600 shrink-0 mt-0.5" />
          <p className="text-[12.5px] text-emerald-800 leading-relaxed flex-1">{done}</p>
          <button onClick={() => setDone('')} className="text-emerald-700"><X size={15} /></button>
        </div>
      ) : null}
      {error ? (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-[12.5px] text-rose-800 font-semibold">{error}</div>
      ) : null}

      {section === 'overview' ? (
        <>
          <section className="rounded-[28px] bg-primary text-white p-5 shadow-lg shadow-primary/20">
            <div className="flex items-center justify-between">
              <p className="text-[11.5px] text-white/75">آخر قراءة {latest ? `— ${timeAgo(latest.recordedAt)}` : ''}</p>
              <span className="text-[10.5px] font-bold bg-white/15 rounded-full px-2.5 py-1">{mode.short}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <Big icon={Thermometer} label="حرارتك" value={latest?.temp} unit="°C" />
              <Big icon={Heart} label="النبض" value={latest?.hr} unit="/د" />
              <Big icon={Droplets} label="الأكسجين" value={latest?.spo2} unit="%" />
              <Big icon={Wind} label="التنفس" value={latest?.rr} unit="/د" />
            </div>
            {latest?.pain != null ? (
              <p className="mt-3 text-[12px] text-white/85">
                درجة الألم: {painMeta(latest.pain)?.face} {latest.pain}/10 — {painMeta(latest.pain)?.label}
              </p>
            ) : null}
          </section>

          <section className={`rounded-3xl border p-4 ${stability.tone}`}>
            <p className="font-display font-extrabold text-[15px]">حالتي دلوقتي: {stability.label}</p>
            <p className="text-[12.5px] mt-1 leading-relaxed">{stability.body}</p>
            {patient.allergies && !/^(لا يوجد|لا)$/i.test(String(patient.allergies).trim()) ? (
              <p className="mt-2 text-[12px] font-bold inline-flex items-center gap-1">
                <AlertTriangle size={13} /> حساسية مسجّلة: {patient.allergies}
              </p>
            ) : null}
            {patient.diet ? (
              <p className="mt-1 text-[11.5px] inline-flex items-center gap-1 opacity-90">
                <Apple size={12} /> النظام الغذائي: {patient.diet}
              </p>
            ) : null}
          </section>

          <section className="rounded-3xl bg-rose-600 text-white p-4 shadow-lg shadow-rose-600/20">
            <h2 className="font-display font-extrabold text-[16px] inline-flex items-center gap-1.5">
              <Siren size={17} /> محتاج مساعدة فورًا؟
            </h2>
            <p className="text-[11.5px] text-white/85 mt-1">اضغط على السبب — الفريق الطبي بيوصله التنبيه حالًا.</p>
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EMERGENCY.map((r) => (
                <button
                  key={r}
                  onClick={() => emergency(r)}
                  className="min-h-[44px] rounded-2xl bg-white/15 border border-white/25 px-3 py-2 text-[12.5px] font-bold text-start active:scale-[.98] transition"
                >
                  {r}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
            <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
              <Pill size={16} className="text-primary" /> دواي وتأكيد الجرعة
            </h2>
            {myMeds.length ? (
              <div className="mt-2.5 space-y-2">
                {myMeds.map((m) => {
                  const st = doseState(m)
                  return (
                    <div key={m.id} className="flex items-center gap-2 rounded-2xl bg-[#f6f8f6] px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-[#10221f] truncate">{m.name} {m.dose ? `— ${m.dose}` : ''}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 inline-flex items-center gap-1">
                          <Clock size={11} /> {(m.times || []).join(' • ') || 'حسب تعليمات التمريض'}
                        </p>
                        {m.lastGivenAt ? (
                          <p className="text-[10.5px] text-emerald-700 mt-0.5">آخر جرعة {timeAgo(m.lastGivenAt)}</p>
                        ) : null}
                      </div>
                      <button
                        onClick={async () => { try { await giveMedication(m, patient); setDone('تم تأكيد أخذ الجرعة — التمريض شايفها.') } catch {} }}
                        className={`shrink-0 h-9 px-3 rounded-xl text-[11.5px] font-bold inline-flex items-center gap-1 ${
                          st.due ? 'bg-primary text-white' : 'bg-white border border-slate-200 text-slate-600'
                        }`}
                      >
                        <Check size={13} /> {st.due ? 'أخدت الجرعة' : 'تأكيد'}
                      </button>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] text-slate-400">لا يوجد دواء مسجّل لك حاليًا.</p>
            )}
          </section>

          <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
            <h2 className="font-display text-[17px] font-bold text-[#10221f]">إزاي حاسس نفسك؟</h2>
            <p className="text-[11.5px] text-slate-500 mt-0.5">
              {checkedToday ? `آخر تقييم ${timeAgo(lastCheckin.at || lastCheckin.createdAt)}` : 'اختار من غير كتابة طويلة — دوس على اللي حاسس بيه.'}
            </p>
            <div className="mt-3">
              <PainScale value={pain} onChange={setPain} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {SYMPTOMS.map((s) => (
                <button
                  key={s}
                  onClick={() => setSymptoms((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))}
                  className={`h-10 px-3.5 rounded-full text-[12.5px] font-semibold border transition ${
                    symptoms.includes(s) ? 'bg-secondary text-white border-secondary' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="أي حاجة تحب تقولها للتمريض أو الدكتور…"
              className="mt-3 w-full resize-none rounded-2xl border border-slate-200 px-3 py-2.5 text-[13.5px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            <PrimaryButton onClick={submitCheckin} disabled={sending} className="mt-2 h-11 text-[13.5px]">
              {sending ? 'جارٍ الإرسال…' : 'إرسال للتيم الطبي'}
            </PrimaryButton>

            {lastCheckin ? (
              <div className="mt-3 rounded-2xl border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11.5px] font-bold text-slate-600">آخر تقييم سجّلته: {fmtDateTime(lastCheckin.at || lastCheckin.createdAt)}</p>
                  <button onClick={() => setFixOpen((v) => !v)} className="text-[11.5px] font-bold text-primary inline-flex items-center gap-1">
                    <Pencil size={12} /> تعديل
                  </button>
                </div>
                {fixOpen ? (
                  <div className="mt-2 space-y-2">
                    <PainScale value={pain} onChange={setPain} />
                    <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="صحّح ملاحظتك" />
                    <PrimaryButton onClick={fixLast} disabled={sending} className="h-10 text-[13px]">حفظ التعديل</PrimaryButton>
                  </div>
                ) : (
                  <p className="text-[12px] text-slate-500 mt-1 leading-relaxed">
                    {painMeta(lastCheckin.pain)?.face} ألم {lastCheckin.pain ?? '—'}/10
                    {lastCheckin.symptoms?.length ? ` • ${lastCheckin.symptoms.join('، ')}` : ''}
                    {lastCheckin.note ? ` — ${lastCheckin.note}` : ''}
                  </p>
                )}
              </div>
            ) : null}
          </section>

          <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
            <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
              <HeartPulse size={16} className="text-primary" /> سجّل قراءتك بنفسك
            </h2>
            <p className="text-[11.5px] text-slate-500 mt-0.5 leading-relaxed">
              لو عندك جهاز قياس في البيت، اكتب اللي طلعلك — التمريض والطبيب بيشوفوها فورًا.
            </p>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { key: 'temp', label: 'الحرارة °C', ph: '37.2' },
                { key: 'hr', label: 'النبض /د', ph: '82' },
                { key: 'spo2', label: 'الأكسجين %', ph: '97' },
                { key: 'rr', label: 'التنفس /د', ph: '18' },
                { key: 'sbp', label: 'الضغط الانقباضي', ph: '120' },
                { key: 'dbp', label: 'الضغط الانبساطي', ph: '80' },
              ].map((f) => (
                <label key={f.key} className="block">
                  <span className="block text-[11px] font-semibold text-slate-600 mb-1">{f.label}</span>
                  <input
                    value={quickV[f.key]}
                    onChange={(e) => setQuickV((v) => ({ ...v, [f.key]: e.target.value }))}
                    inputMode="decimal"
                    placeholder={f.ph}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-[#fbfbf9] px-3 text-[14px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />
                </label>
              ))}
            </div>
            <PrimaryButton onClick={saveMyVitals} disabled={qBusy} className="mt-3 h-11 text-[13.5px]">
              {qBusy ? 'جارٍ الحفظ…' : 'حفظ القراءة'}
            </PrimaryButton>
            <p className="mt-1.5 text-[10.5px] text-slate-400 leading-relaxed">
              لو الأرقام غريبة (حرارة عالية أو أكسجين واطي) الفريق بيوصله تنبيه على طول — ولو تعبان دلوقتي استخدم زر الطوارئ.
            </p>
          </section>

          <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
            <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
              <Apple size={16} className="text-emerald-600" /> متابعة اليوم
            </h2>
            <HabitMini patient={patient} care={care} />
          </section>

          <LabsPanel patient={patient} care={care} perms={{}} />

          {myDischarge.length ? (
            <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
              <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
                <FileText size={16} className="text-slate-500" /> ملخص ما بعد الزيارة
              </h2>
              {myDischarge.slice(0, 2).map((d) => (
                <div key={d.id} className="mt-2 rounded-2xl bg-[#f6f7f5] px-3 py-2.5">
                  <p className="text-[11.5px] font-bold text-slate-600">ملخص {d.kind} — {fmtDateTime(d.at || d.createdAt)}</p>
                  {d.summary ? <p className="text-[12px] text-slate-700 mt-1 leading-relaxed">{d.summary}</p> : null}
                  {d.medsText ? <p className="text-[12px] text-slate-700 mt-1">الأدوية: {d.medsText}</p> : null}
                  {d.followUp ? <p className="text-[12px] text-slate-700 mt-1">المتابعة: {d.followUp}</p> : null}
                </div>
              ))}
            </section>
          ) : null}

          <DangerSignsCard signs={DANGER_SIGNS} />
        </>
      ) : null}

      {section === 'appointments' ? (
        <>
          <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
            <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
              <CalendarClock size={16} className="text-primary" /> مواعيدي القادمة
            </h2>
            {myAppts.length ? (
              <div className="mt-2.5 space-y-2">
                {myAppts.map((a) => {
                  const t = new Date(a.at || 0).getTime()
                  const soon = !Number.isNaN(t) && t - Date.now() < 48 * 60 * 60 * 1000 && t > Date.now()
                  return (
                    <div key={a.id} className={`rounded-2xl px-3 py-2.5 border ${soon ? 'bg-amber-50 border-amber-300' : 'bg-[#f6f7f5] border-black/5'}`}>
                      <p className="text-[13px] font-bold text-[#10221f]">{a.title}</p>
                      <p className="text-[11.5px] text-slate-600">{fmtDateTime(a.at)} {soon ? '• قريب' : ''}</p>
                      {a.notes ? <p className="text-[11.5px] text-slate-500 mt-0.5">{a.notes}</p> : null}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] text-slate-400">لا مواعيد مسجّلة — التمريض هيضيفها بعد الكشف.</p>
            )}
          </section>

          {myPrep.length ? (
            <section className="rounded-3xl bg-amber-50 border border-amber-200 p-4">
              <h2 className="font-display text-[16px] font-bold text-amber-900 inline-flex items-center gap-1.5">
                <AlertTriangle size={16} /> تجهيز قبل التحليل / الإجراء
              </h2>
              <div className="mt-2 space-y-2">
                {myPrep.map((p) => (
                  <div key={p.id} className="rounded-2xl bg-white border border-amber-200 px-3 py-2">
                    <p className="text-[12.5px] font-bold text-[#10221f]">{p.title}</p>
                    <p className="text-[12px] text-slate-700 leading-relaxed mt-0.5">{p.instructions}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <DangerSignsCard signs={DANGER_SIGNS} />
        </>
      ) : null}

      {section === 'chat' ? (
        <section className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
          <div className="px-4 pt-4">
            <h2 className="font-display text-[17px] font-bold text-[#10221f] inline-flex items-center gap-1.5">
              <MessageSquare size={16} className="text-primary" /> محادثة حالتي
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">الطبيب والممرض والمريض في محادثة واحدة لكل حالة</p>
          </div>
          <div className="mt-2 max-h-[26rem] overflow-y-auto divide-y divide-black/5">
            {chat.length ? (
              chat.map((n) => (
                <div key={n.id} className="px-4 py-3">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-bold text-primary">{n.authorName || 'الفريق'}</span>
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
              <p className="px-4 py-8 text-center text-[12.5px] text-slate-400">لا رسائل بعد — ابدأ بسؤال التمريض أو الدكتور.</p>
            )}
          </div>
          <div className="border-t border-black/5 p-3 flex items-end gap-2">
            <textarea
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              rows={1}
              placeholder="اكتب رسالتك للفريق…"
              className="flex-1 resize-none rounded-2xl border border-slate-200 px-3 py-2.5 text-[13.5px] outline-none focus:border-primary"
            />
            <button
              onClick={sendMsg}
              disabled={sending || !msg.trim()}
              className="shrink-0 w-11 h-11 rounded-2xl bg-primary text-white grid place-items-center disabled:opacity-40"
            >
              <Send size={17} />
            </button>
          </div>
        </section>
      ) : null}

      {myLabs.length && section === 'overview' ? null : null}
    </div>
  )
}

function HabitMini({ patient, care }) {
  const today = new Date().toISOString().slice(0, 10)
  const row = (care.habits || []).find((h) => h.patientId === patient.id && String(h.day) === today)
  const [water, setWater] = useState(row?.water ?? 0)
  const [nutrition, setNutrition] = useState(row?.nutrition || '')

  async function save(next) {
    try {
      await care.addHabit(patient, { water: next?.water ?? water, nutrition: next?.nutrition ?? nutrition })
    } catch {}
  }

  return (
    <>
      <div className="mt-2.5 flex items-center gap-2">
        <button onClick={() => { const n = Math.max(0, water - 1); setWater(n); save({ water: n }) }} className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 font-bold">−</button>
        <div className="flex-1 rounded-2xl bg-sky-50 border border-sky-200 px-3 py-2 text-center">
          <p className="font-display font-extrabold text-[17px] text-sky-800 leading-none">{water} / 8</p>
          <p className="text-[10px] text-sky-700 mt-1">كوب ماء النهاردة</p>
        </div>
        <button onClick={() => { const n = water + 1; setWater(n); save({ water: n }) }} className="w-10 h-10 rounded-xl bg-primary text-white font-bold">+</button>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {['ملتزم', 'جزئي', 'غير ملتزم'].map((n) => (
          <button
            key={n}
            onClick={() => { setNutrition(n); save({ nutrition: n }) }}
            className={`h-10 px-3.5 rounded-full text-[12px] font-semibold border ${
              nutrition === n ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            التغذية: {n}
          </button>
        ))}
      </div>
      {patient.diet ? <p className="mt-2 text-[11.5px] text-slate-600">{patient.diet}</p> : null}
    </>
  )
}
