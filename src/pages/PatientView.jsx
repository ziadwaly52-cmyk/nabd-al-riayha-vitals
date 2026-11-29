import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  HeartPulse, Thermometer, Heart, Droplets, Wind, Phone, HandHeart, Pill,
  Send, CheckCircle2, X, Clock,
} from 'lucide-react'
import { useWard } from '../hooks/useWard'
import { useExtras, doseState, medsForPatient, todayKey } from '../hooks/wardExtras'
import { riskOf, fmtDateTime, timeAgo } from '../hooks/ward'

const SYMPTOMS = ['ألم', 'حرارة', 'كحة', 'ضيق نفس', 'غثيان', 'دوخة', 'إسهال', 'إمساك', 'مافيش شهية', 'أرق']
const REASONS = ['محتاج مساعدة الآن', 'ألم شديد', 'صعوبة في التنفس', 'محتاج الحمام', 'محتاج ماية أو أكل']

function BigVital({ icon: Icon, label, value, unit, tone }) {
  return (
    <div className={`rounded-3xl border ${tone || 'border-black/5 bg-white'} px-4 py-4 text-center shadow-sm`}>
      <Icon size={20} className="mx-auto text-primary/70" />
      <p className="font-display font-extrabold text-[30px] leading-none mt-1.5 text-[#10221f]">
        {value == null || value === '' ? '—' : value}
      </p>
      <p className="text-[11.5px] text-slate-500 mt-1">{label}{unit ? ` (${unit})` : ''}</p>
    </div>
  )
}

export default function PatientView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { patients, readingsByPatient } = useWard()
  const { meds, checkins, addCheckin, askHelp, isDemo } = useExtras()

  const patient = patients.find((p) => p.id === id)
  const readings = readingsByPatient[id] || []
  const latest = readings[0]

  const [pain, setPain] = useState(0)
  const [mood, setMood] = useState('')
  const [symptoms, setSymptoms] = useState([])
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState('')
  const [error, setError] = useState('')

  const myMeds = useMemo(() => medsForPatient(meds, id), [meds, id])
  const lastCheckin = useMemo(
    () => (checkins || []).filter((c) => c.patientId === id).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))[0],
    [checkins, id]
  )
  const checkedToday = lastCheckin && todayKey(lastCheckin.at || lastCheckin.createdAt) === todayKey()

  const risk = latest ? riskOf(latest) : null

  function toggleSymptom(s) {
    setSymptoms((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]))
  }

  async function submitCheckin() {
    setSending(true)
    setError('')
    try {
      await addCheckin(patient, { pain, mood, symptoms, note })
      setDone('تم إرسال تقييمك — شكرًا، هيوصلك للتمريض والطبيب.')
      setPain(0); setMood(''); setSymptoms([]); setNote('')
    } catch (e) {
      setError(e?.say || 'تعذّر الإرسال، جرّب مرة تانية')
    } finally {
      setSending(false)
    }
  }

  async function callHelp(reason) {
    setError('')
    try {
      await askHelp(patient, reason)
      setDone('تم إبلاغ فريق التمريض بطلبك — حد هيوصلك حالًا.')
    } catch (e) {
      setError(e?.say || 'تعذّر إرسال الطلب، جرّب مرة تانية')
    }
  }

  if (!patient) {
    return (
      <div className="h-full grid place-items-center bg-[rgb(var(--color-bg))] px-6">
        <div className="text-center">
          <p className="font-display font-bold text-slate-700">الملف غير موجود</p>
          <button onClick={() => navigate(-1)} className="mt-3 text-primary font-bold text-sm">رجوع</button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto bg-[rgb(var(--color-bg))]">
      <div className="max-w-3xl mx-auto w-full px-4 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-[calc(2rem+env(safe-area-inset-bottom,0px))] space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary text-white grid place-items-center shrink-0">
            <HeartPulse size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-extrabold text-[#10221f] truncate">{patient.name}</h1>
            <p className="text-[12px] text-slate-500">
              {[patient.ward, patient.bed].filter(Boolean).join(' • ') || 'جناح الرعاية'} • رقم {patient.mrn || '—'}
            </p>
          </div>
          <button
            onClick={() => navigate(-1)}
            className="shrink-0 h-10 px-3 rounded-2xl bg-white border border-slate-200 text-slate-600 text-[12px] font-bold inline-flex items-center gap-1 active:scale-95 transition"
          >
            <X size={14} /> خروج
          </button>
        </div>

        {done ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-2">
            <CheckCircle2 size={17} className="text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-[12.5px] text-emerald-800 leading-relaxed flex-1">{done}</p>
            <button onClick={() => setDone('')} className="text-emerald-700"><X size={15} /></button>
          </div>
        ) : null}

        <section className="rounded-[28px] bg-primary text-white p-5 shadow-lg shadow-primary/20">
          <p className="text-[11.5px] text-white/75">آخر قراءة {latest ? `— ${timeAgo(latest.recordedAt)}` : ''}</p>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { icon: Thermometer, label: 'حرارتك', value: latest?.temp, unit: '°C' },
              { icon: Heart, label: 'النبض', value: latest?.hr, unit: '/د' },
              { icon: Droplets, label: 'الأكسجين', value: latest?.spo2, unit: '%' },
              { icon: Wind, label: 'التنفس', value: latest?.rr, unit: '/د' },
            ].map((v) => (
              <div key={v.label} className="rounded-2xl bg-white/12 border border-white/15 px-3 py-3 text-center">
                <v.icon size={16} className="mx-auto text-white/80" />
                <p className="font-display font-extrabold text-2xl leading-none mt-1">
                  {v.value == null || v.value === '' ? '—' : v.value}
                </p>
                <p className="text-[10.5px] text-white/70 mt-1">{v.label}{v.unit ? ` (${v.unit})` : ''}</p>
              </div>
            ))}
          </div>
          {risk ? (
            <p className="mt-3 text-[11.5px] text-white/80 leading-relaxed">
              {risk.level === 'low'
                ? 'قراءاتك في المدى المطمئن — كمل على نفس الروتين وفريق التمريض بيتابعك.'
                : 'فريق التمريض شايف القراءة دي وبيمتابعك — لو حسّيت بتعب جامد اضغط «محتاج مساعدة الآن».'}
            </p>
          ) : (
            <p className="mt-3 text-[11.5px] text-white/80">لسه مفيش قراءة مسجّلة النهاردة — التمريض هيسجلها في أقرب وقت.</p>
          )}
        </section>

        <section>
          <h2 className="font-display text-[17px] font-bold text-[#10221f] mb-2">محتاج مساعدة؟</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {REASONS.map((r) => (
              <button
                key={r}
                onClick={() => callHelp(r)}
                className="h-12 rounded-2xl bg-white border border-black/5 shadow-sm text-[13.5px] font-bold text-[#10221f] inline-flex items-center justify-center gap-2 active:scale-[.98] transition"
              >
                <HandHeart size={16} className="text-secondary" /> {r}
              </button>
            ))}
            {patient.phone ? (
              <a
                href={`tel:${String(patient.phone).replace(/\D/g, '')}`}
                className="h-12 rounded-2xl bg-primary text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 active:scale-[.98] transition"
              >
                <Phone size={16} /> اتصل بالمستشفى
              </a>
            ) : null}
          </div>
        </section>

        <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
          <h2 className="font-display text-[17px] font-bold text-[#10221f] flex items-center gap-2">
            <Pill size={16} className="text-primary" /> دواك النهاردة
          </h2>
          {myMeds.length ? (
            <div className="mt-2.5 space-y-2">
              {myMeds.map((m) => {
                const st = doseState(m)
                return (
                  <div key={m.id} className="flex items-center gap-3 rounded-2xl bg-[#f6f8f6] px-3 py-2.5">
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-bold text-[#10221f] truncate">{m.name} {m.dose ? `— ${m.dose}` : ''}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 inline-flex items-center gap-1">
                        <Clock size={11} /> {(m.times || []).join(' • ') || 'حسب تعليمات التمريض'}
                      </p>
                    </div>
                    <span className={`shrink-0 text-[10.5px] font-bold rounded-full px-2 py-1 ${
                      st.due ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {st.due ? `موعدها ${st.dueSlot}` : st.next ? `القادم ${st.next}` : 'تم'}
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="mt-2 text-[12.5px] text-slate-400">لا يوجد دواء مسجّل لك حاليًا.</p>
          )}
        </section>

        <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
          <h2 className="font-display text-[17px] font-bold text-[#10221f]">تقييمك اليومي</h2>
          <p className="text-[11.5px] text-slate-500 mt-0.5">
            {checkedToday
              ? `آخر تقييم ${timeAgo(lastCheckin.at || lastCheckin.createdAt)} — تقدر تبعت تقييم جديد لو حالتك اتغيرت.`
              : 'قول لنا إحساسك النهاردة — ده بيساعد التمريض والطبيب يربطوا الأعراض بالقراءات.'}
          </p>

          <div className="mt-3">
            <p className="text-[12.5px] font-semibold text-slate-700 mb-1.5">درجة الألم: <span className="text-secondary font-extrabold">{pain}</span> من 10</p>
            <input
              type="range"
              min={0}
              max={10}
              value={pain}
              onChange={(e) => setPain(Number(e.target.value))}
              className="w-full accent-[rgb(var(--color-secondary))]"
            />
          </div>

          <div className="mt-3">
            <p className="text-[12.5px] font-semibold text-slate-700 mb-1.5">إيه اللي حاسس بيه؟</p>
            <div className="flex flex-wrap gap-1.5">
              {SYMPTOMS.map((s) => (
                <button
                  key={s}
                  onClick={() => toggleSymptom(s)}
                  className={`h-9 px-3 rounded-full text-[12px] font-semibold border transition ${
                    symptoms.includes(s)
                      ? 'bg-secondary text-white border-secondary'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            <p className="text-[12.5px] font-semibold text-slate-700 mb-1.5">حالتك بشكل عام</p>
            <div className="flex flex-wrap gap-1.5">
              {['أفضل', 'زي ما أنا', 'تعبان أكتر'].map((m) => (
                <button
                  key={m}
                  onClick={() => setMood(m)}
                  className={`h-9 px-3 rounded-full text-[12px] font-semibold border transition ${
                    mood === m ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="أي حاجة تحب تقولها للتمريض أو الدكتور…"
            className="mt-3 w-full resize-none rounded-2xl border border-slate-200 px-3 py-2.5 text-[13.5px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition"
          />

          <button
            onClick={submitCheckin}
            disabled={sending}
            className="mt-3 w-full h-12 rounded-2xl bg-primary text-white font-display font-bold text-[14.5px] inline-flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[.99] transition"
          >
            <Send size={16} /> {sending ? 'جارٍ الإرسال…' : 'إرسال التقييم للتمريض والطبيب'}
          </button>
          {error ? <p className="mt-2 text-[12.5px] font-semibold text-rose-600">{error}</p> : null}
          {isDemo ? (
            <p className="mt-2 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
              وضع العرض التجريبي — التقييم بيتحفظ في الذاكرة فقط للتجربة.
            </p>
          ) : null}
        </section>

        {lastCheckin ? (
          <p className="text-center text-[11px] text-slate-400">
            آخر تقييم أرسلته: {fmtDateTime(lastCheckin.at || lastCheckin.createdAt)}
          </p>
        ) : null}
      </div>
    </div>
  )
}
