import { Link } from 'react-router-dom'
import { Bed, Hash, ChevronLeft, Phone } from 'lucide-react'
import { ScoreBadge, StateChip } from './ui'
import { FollowBadge } from './care'
import { timeAgo } from '../hooks/ward'

export default function PatientCard({ patient, state, compact = false }) {
  const s = state || {}
  return (
    <Link
      to={`/patients/${patient.id}`}
      className="group block rounded-3xl bg-white border border-black/5 shadow-sm hover:shadow-md hover:border-primary/30 active:scale-[.99] transition p-4"
    >
      <div className="flex items-start gap-3">
        <ScoreBadge total={s.latest ?? null} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-display font-bold text-[15px] text-[#10221f] truncate">{patient.name}</h3>
            <span className="shrink-0 text-[10px] font-bold text-slate-400">
              {patient.status && patient.status !== 'مستقر' ? patient.status : ''}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-500">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
              <Hash size={11} />{patient.mrn || '—'}
            </span>
            {patient.bed || patient.ward ? (
              <span className="inline-flex items-center gap-1"><Bed size={11} />{[patient.ward, patient.bed].filter(Boolean).join(' • ')}</span>
            ) : null}
            {!patient.phone && patient.followUpNo ? (
              <span className="inline-flex items-center gap-1"><Phone size={11} />متابعة {patient.followUpNo}</span>
            ) : null}
            {s.latestAt ? <span>{timeAgo(s.latestAt)}</span> : <span className="text-amber-600 font-semibold">لا قراءات</span>}
          </div>
          {!compact ? (
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <StateChip state={s.state || 'none'} delta={s.delta} />
                <FollowBadge patient={patient} size="sm" />
              </div>
              <span className="text-[11px] text-slate-400 inline-flex items-center gap-0.5 group-hover:text-primary transition shrink-0">
                التفاصيل <ChevronLeft size={13} />
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </Link>
  )
}
