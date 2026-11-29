import { ShieldCheck, UserRound } from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { useStaff } from '../hooks/useStaff'
import { fmtDateTime, timeAgo } from '../hooks/ward'
import { SectionTitle, EmptyState } from '../components/ui'

export default function Activity() {
  const staff = useStaff()
  const { data, loading } = useLiveShared('activity', { order: '-at', limit: 200 })
  const rows = staff.demo ? [] : data || []
  const canSee = !!staff.perms?.audit

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#10221f]">سجل النشاط</h1>
        <p className="text-[12.5px] text-slate-500 mt-0.5">
          مين أضاف أو عدّل إيه وامتى — مرجع للفريق كله
        </p>
      </div>

      {!canSee ? (
        <EmptyState
          icon={ShieldCheck}
          title="السجل متاح لصاحب التطبيق ومدير الجناح"
          body="كل عضو بيسجّل بياناته بنفسه، والسجل ده بيوضّح كل تغيير ووقته وصاحبه."
        />
      ) : loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => <div key={i} className="h-16 rounded-2xl bg-white/70 animate-pulse" />)}
        </div>
      ) : rows.length ? (
        <section>
          <SectionTitle>آخر التغييرات ({rows.length})</SectionTitle>
          <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
            {rows.map((r) => (
              <div key={r.id} className="px-4 py-3 flex items-start gap-3">
                <div className="shrink-0 w-9 h-9 rounded-xl bg-primary/10 text-primary grid place-items-center">
                  <UserRound size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] text-[#10221f] leading-snug">
                    <span className="font-bold">{r.byName || 'عضو الفريق'}</span>
                    {r.byRole ? <span className="text-slate-400"> ({r.byRole})</span> : null}
                    {' '}{r.action || 'عدّل بيانات'}
                    {r.target ? <> — <span className="font-semibold">{r.target}</span></> : null}
                  </p>
                  {r.detail ? <p className="text-[11px] text-slate-500 mt-0.5">{r.detail}</p> : null}
                  <p className="text-[10.5px] text-slate-400 mt-1">{fmtDateTime(r.at || r.createdAt)} • {timeAgo(r.at || r.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <EmptyState
          title="لا يوجد نشاط مسجّل بعد"
          body="أول ما يضيف أو يعدّل أي عضو بيانات، هيتسجل هنا باسمه ووقته."
        />
      )}
    </div>
  )
}
