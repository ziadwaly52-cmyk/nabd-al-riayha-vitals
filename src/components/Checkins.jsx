import { useMemo } from 'react'
import { ClipboardList, Link2 } from 'lucide-react'
import { useExtras } from '../hooks/wardExtras'
import { riskOf, RISK_META, fmtDateTime, timeAgo } from '../hooks/ward'
import { SectionTitle } from './ui'

function nearestReading(readings, iso) {
  if (!readings?.length || !iso) return null
  const t = new Date(iso).getTime()
  if (isNaN(t)) return null
  let best = null
  let bestDiff = Infinity
  for (const r of readings) {
    const rt = new Date(r.recordedAt).getTime()
    if (isNaN(rt)) continue
    const diff = Math.abs(rt - t)
    if (diff < bestDiff) { bestDiff = diff; best = r }
  }
  // لا نربط قراءة بعيدة أكثر من 6 ساعات — الرابط يبقى صادقًا
  return bestDiff <= 6 * 60 * 60 * 1000 ? best : null
}

export default function Checkins({ patient, readings }) {
  const { checkins } = useExtras()

  const list = useMemo(
    () =>
      (checkins || [])
        .filter((c) => c.patientId === patient?.id)
        .sort((a, b) => String(b.at || b.createdAt || '').localeCompare(String(a.at || a.createdAt || ''))),
    [checkins, patient?.id]
  )

  return (
    <section>
      <SectionTitle>
        <span className="inline-flex items-center gap-1.5">
          <ClipboardList size={16} className="text-secondary" /> تقييم المريض اليومي ({list.length})
        </span>
      </SectionTitle>

      {list.length ? (
        <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
          {list.slice(0, 8).map((c) => {
            const reading = nearestReading(readings, c.at || c.createdAt)
            const risk = reading ? riskOf(reading) : null
            const meta = risk ? (RISK_META[risk.level] || RISK_META.low) : null
            return (
              <div key={c.id} className="px-4 py-3">
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="font-bold text-secondary">{c.byName || 'المريض'}</span>
                  <span className="ms-auto text-slate-400">{timeAgo(c.at || c.createdAt)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {c.pain != null ? (
                    <span className="text-[10.5px] font-bold rounded-full px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200">
                      ألم {c.pain}/10
                    </span>
                  ) : null}
                  {c.mood ? (
                    <span className="text-[10.5px] font-bold rounded-full px-2 py-0.5 bg-slate-100 text-slate-600">
                      {c.mood}
                    </span>
                  ) : null}
                  {(c.symptoms || []).map((s) => (
                    <span key={s} className="text-[10.5px] rounded-full px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200">
                      {s}
                    </span>
                  ))}
                </div>
                {c.note ? <p className="mt-1.5 text-[12.5px] text-slate-700 leading-relaxed">{c.note}</p> : null}
                {reading && meta ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[10.5px] text-slate-500">
                    <Link2 size={11} className="text-slate-400" />
                    مرتبط بقراءة {fmtDateTime(reading.recordedAt)}
                    <span className={`font-bold rounded-full px-2 py-0.5 ${meta.chip}`}>
                      NEWS2 {risk.news2 ? risk.news2.total : '—'} • MEWS {risk.mews ? risk.mews.total : '—'}
                    </span>
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : (
        <p className="rounded-2xl bg-white border border-dashed border-slate-300 px-4 py-5 text-center text-[12.5px] text-slate-400">
          المريض لم يرسل تقييمه اليومي بعد — افتح «واجهة المريض» على شاشة الغرفة ليقيّم حالته بنفسه.
        </p>
      )}
    </section>
  )
}
