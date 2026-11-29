import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Calculator, Droplets, Syringe, ChevronRight, Info } from 'lucide-react'
import { useWard } from '../hooks/useWard'
import { TextInput, SectionTitle } from '../components/ui'

const TABS = [
  { key: 'dose', label: 'جرعة حسب الوزن', icon: Syringe },
  { key: 'drip', label: 'معدل التنقيط', icon: Droplets },
  { key: 'infusion', label: 'سرعة المحلول', icon: Calculator },
]

function Result({ big, unit, note, tone = 'text-primary' }) {
  return (
    <div className="rounded-2xl bg-primary/5 border border-primary/20 px-4 py-3">
      <p className="text-[11px] text-slate-500 font-semibold">النتيجة</p>
      <p className={`font-display font-extrabold text-[26px] leading-none mt-1 ${tone}`}>
        {big === null || big === undefined || Number.isNaN(big) ? '—' : big}
        <span className="text-[13px] font-bold text-slate-500 ms-1">{unit}</span>
      </p>
      {note ? <p className="text-[11.5px] text-slate-600 mt-1.5 leading-relaxed">{note}</p> : null}
    </div>
  )
}

export default function DoseCalc() {
  const { active } = useWard()
  const [tab, setTab] = useState('dose')

  // جرعة حسب الوزن
  const [weight, setWeight] = useState('70')
  const [mgPerKg, setMgPerKg] = useState('15')
  const [concentration, setConcentration] = useState('250')
  const [maxDose, setMaxDose] = useState('')

  // معدل التنقيط
  const [volume, setVolume] = useState('500')
  const [hours, setHours] = useState('8')
  const [dropFactor, setDropFactor] = useState('20')

  const dose = useMemo(() => {
    const w = Number(weight)
    const perKg = Number(mgPerKg)
    if (!w || !perKg) return { mg: null, ml: null }
    let total = w * perKg
    const cap = Number(maxDose)
    if (cap > 0 && total > cap) total = cap
    const conc = Number(concentration)
    return {
      mg: Math.round(total * 10) / 10,
      ml: conc > 0 ? Math.round((total / conc) * 100) / 100 : null,
    }
  }, [weight, mgPerKg, concentration, maxDose])

  const drip = useMemo(() => {
    const v = Number(volume)
    const h = Number(hours)
    const f = Number(dropFactor)
    if (!v || !h || !f) return {}
    const mlPerHour = v / h
    const mlPerMin = mlPerHour / 60
    return {
      mlPerHour: Math.round(mlPerHour * 10) / 10,
      mlPerMin: Math.round(mlPerMin * 10) / 10,
      drops: Math.round(mlPerMin * f),
    }
  }, [volume, hours, dropFactor])

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#10221f]">حاسبة الجرعات والمحاليل</h1>
        <p className="text-[12.5px] text-slate-500 mt-0.5">
          حسابات سريعة للممرض — والنتيجة لازم تتأكد مع أمر الطبيب قبل التنفيذ
        </p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`shrink-0 h-10 px-3.5 rounded-2xl text-[12.5px] font-bold border inline-flex items-center gap-1.5 transition ${
              tab === t.key ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'dose' ? (
        <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">وزن المريض (كجم)</span>
              <TextInput value={weight} onChange={(e) => setWeight(e.target.value)} inputMode="decimal" />
            </label>
            <label className="block">
              <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">الجرعة (مجم/كجم)</span>
              <TextInput value={mgPerKg} onChange={(e) => setMgPerKg(e.target.value)} inputMode="decimal" />
            </label>
            <label className="block">
              <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">تركيز الأمبول (مجم/مل)</span>
              <TextInput value={concentration} onChange={(e) => setConcentration(e.target.value)} inputMode="decimal" />
            </label>
            <label className="block">
              <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">أقصى جرعة (اختياري)</span>
              <TextInput value={maxDose} onChange={(e) => setMaxDose(e.target.value)} inputMode="decimal" placeholder="مجم" />
            </label>
          </div>
          <Result
            big={dose.mg}
            unit="مجم"
            note={dose.ml != null ? `يعادل ${dose.ml} مل من الأمبول بهذا التركيز` : ''}
          />
        </section>
      ) : null}

      {tab === 'drip' ? (
        <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <label className="block">
              <span className="block text-[12px] font-semibold text-slate-700 mb-1.5">الحجم (مل)</span>
              <TextInput value={volume} onChange={(e) => setVolume(e.target.value)} inputMode="numeric" />
            </label>
            <label className="block">
              <span className="block text-[12px] font-semibold text-slate-700 mb-1.5">المدة (ساعة)</span>
              <TextInput value={hours} onChange={(e) => setHours(e.target.value)} inputMode="decimal" />
            </label>
            <label className="block">
              <span className="block text-[12px] font-semibold text-slate-700 mb-1.5">معامل النقطة</span>
              <TextInput value={dropFactor} onChange={(e) => setDropFactor(e.target.value)} inputMode="numeric" />
            </label>
          </div>
          <Result
            big={drip.drops}
            unit="نقطة/دقيقة"
            note={`${drip.mlPerHour ?? '—'} مل/ساعة • ${drip.mlPerMin ?? '—'} مل/دقيقة — المعامل 20 للكبسولة العادية و60 للـ micro`}
          />
        </section>
      ) : null}

      {tab === 'infusion' ? (
        <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">حجم المحلول (مل)</span>
              <TextInput value={volume} onChange={(e) => setVolume(e.target.value)} inputMode="numeric" />
            </label>
            <label className="block">
              <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">على كام ساعة</span>
              <TextInput value={hours} onChange={(e) => setHours(e.target.value)} inputMode="decimal" />
            </label>
          </div>
          <Result
            big={drip.mlPerHour}
            unit="مل/ساعة"
            note={`${drip.mlPerMin ?? '—'} مل/دقيقة — استخدم مضخة المحلول واضبطها على هذا الرقم`}
          />
        </section>
      ) : null}

      <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-2">
        <Info size={15} className="text-amber-700 shrink-0 mt-0.5" />
        <p className="text-[11.5px] text-amber-900 leading-relaxed">
          الحاسبة أداة مساعدة للحساب فقط. راجع أمر الطبيب وبروتوكول المستشفى، وخُد بالك من حدود
          الجرعة القصوى في الأطفال وكبار السن وأصحاب وظائف الكبد والكلى.
        </p>
      </div>

      {active.length ? (
        <section>
          <SectionTitle>افتح حالة من هنا</SectionTitle>
          <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
            {active.slice(0, 6).map((p) => (
              <Link key={p.id} to={`/patients/${p.id}`} className="px-4 py-2.5 flex items-center gap-2 hover:bg-black/[.02]">
                <span className="text-[12.5px] font-semibold text-[#10221f] truncate">{p.name}</span>
                <span className="text-[10.5px] text-slate-400">{p.mrn || ''}</span>
                <ChevronRight size={15} className="ms-auto text-slate-300 rotate-180" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
