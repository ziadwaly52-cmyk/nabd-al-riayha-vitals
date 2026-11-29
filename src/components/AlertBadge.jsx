import { useEffect, useMemo } from 'react'
import { useLiveShared } from '../lib/useLive'
import { useOfflineShared } from '../lib/useOffline'
import { assess, groupByPatient, riskOf } from '../hooks/ward'

// عدّاد التنبيهات الحيّة لفريق التمريض والطبيب — يتحدث من نفسه مع كل قراءة
// أو طلب مساعدة جديد من مريض، بدون تحديث الصفحة.
export function useAlertCount() {
  const req = useLiveShared('help_requests', { order: '-createdAt', limit: 120 })
  const pat = useLiveShared('patients', { order: '-createdAt' })
  const vit = useOfflineShared('vitals', { order: '-recordedAt', limit: 400 })

  return useMemo(() => {
    const open = (req.data || []).filter((r) => r.status === 'open').length
    const byPatient = groupByPatient(vit.data || [])
    const active = (pat.data || []).filter((p) => p.status !== 'تم الخروج')
    let urgent = 0
    for (const p of active) {
      const readings = byPatient[p.id] || []
      const st = assess(readings)
      if (st.state === 'worsening' || st.state === 'critical') { urgent += 1; continue }
      const last = readings[0]
      if (last) {
        const risk = riskOf(last)
        if (risk.level === 'high' || risk.level === 'critical') urgent += 1
      }
    }
    return open + urgent
  }, [req.data, pat.data, vit.data])
}

// بيحسب العدّاد مرة واحدة ويبلّغ الشلة اللي فوقه — بدل ما كل عنصر تنقل
// يعمل اشتراك لوحده.
export default function AlertCountProbe({ onCount }) {
  const n = useAlertCount()
  useEffect(() => { onCount(n) }, [n, onCount])
  return null
}
