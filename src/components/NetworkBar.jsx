import { useEffect, useState } from 'react'
import { WifiOff, RefreshCw, CloudUpload, TriangleAlert } from 'lucide-react'
import { useOutboxStatus } from '../lib/useOffline'
import { outbox } from '../lib/outbox'

export function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false))
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
}

// شريط حالة الشبكة: يوضّح إن النت فاصل وإن في مدخلات محفوظة بتنتظر التزامن.
export default function NetworkBar() {
  const online = useOnline()
  const { pending = 0, failed = 0, syncing = false } = useOutboxStatus() || {}

  if (online && !pending && !failed) return null

  return (
    <div
      className={`shrink-0 px-4 md:px-8 py-2 flex items-center gap-2 text-[11.5px] font-semibold border-b ${
        online ? 'bg-sky-50 text-sky-900 border-sky-200' : 'bg-slate-800 text-white border-slate-700'
      }`}
    >
      {online ? <CloudUpload size={14} className="shrink-0" /> : <WifiOff size={14} className="shrink-0" />}
      <span className="flex-1 min-w-0 truncate">
        {online
          ? syncing
            ? 'جارٍ تزامن المدخلات المحفوظة…'
            : failed
              ? `${failed} مدخل لم يُقبل من السيرفر — افتح صفحة الرسائل لمراجعته`
              : `${pending} مدخل محفوظ محليًا — هيتزامن تلقائيًا`
          : 'لا يوجد اتصال — القراءات والرسائل الجديدة بتتحفظ على الجهاز وهتتزامن أول ما النت يرجع'}
      </span>
      {online && (pending || failed) ? (
        <button
          onClick={() => outbox.flush()}
          className="shrink-0 rounded-full bg-white/80 border border-sky-200 px-2.5 py-1 text-[11px] font-bold active:scale-95 transition inline-flex items-center gap-1"
        >
          <RefreshCw size={11} /> مزامنة الآن
        </button>
      ) : null}
      {!online ? <TriangleAlert size={14} className="shrink-0 opacity-70" /> : null}
    </div>
  )
}
