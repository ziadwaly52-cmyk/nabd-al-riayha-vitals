import { useEffect, useMemo, useState } from 'react'
import { useLiveShared } from '../lib/useLive'
import { useOfflineShared } from '../lib/useOffline'
import { supabaseQuery } from '../lib/supabaseclient'
import { useDemo } from './demoWard'
import { useStaff } from './useStaff'
import { groupByPatient, assess, scoreVitals } from './care'

export function useWard() {
  const staff = useStaff()
  const demo = useDemo()
  const isDemo = !!staff.demo && !!demo
  const [supaPatients, setSupaPatients] = useState(null)

  useEffect(() => {
    let alive = true
    supabaseQuery('patients', 'order=created_at.desc.nullslast')
      .then((rows) => {
        if (!alive || !Array.isArray(rows)) return
        const mapped = rows.map((r) => ({
          ...r,
          id: r.id,
          groupId: r.group_id ?? r.groupId ?? null,
          createdByName: r.created_by_name ?? r.createdByName ?? '',
        }))
        setSupaPatients(mapped)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const patientsQ = useLiveShared('patients', { order: 'createdAt', limit: 200 })
  const vitalsQ = useOfflineShared('vitals', { order: 'recordedAt', limit: 600 })

  const patients = isDemo
    ? demo.patients
    : (supaPatients && supaPatients.length > 0 ? supaPatients : patientsQ.data)
  const vitals = isDemo ? demo.vitals : vitalsQ.data

  const readingsByPatient = useMemo(() => groupByPatient(vitals), [vitals])

  const states = useMemo(() => {
    const map = {}
    for (const p of patients) map[p.id] = assess(readingsByPatient[p.id] || [])
    return map
  }, [patients, readingsByPatient])

  const active = useMemo(
    () => patients.filter((p) => p.status !== 'discharged' && p.status !== 'خرج'),
    [patients]
  )

  const needingAttention = useMemo(
    () =>
      active
        .map((p) => ({ patient: p, state: states[p.id] }))
        .filter((x) => x.state && (x.state.state === 'attention' || x.state.state === 'urgent'))
        .sort((a, b) => (b.state.latest ?? 0) - (a.state.latest ?? 0)),
    [active, states]
  )

  return {
    patients,
    activePatients: active,
    vitals,
    readingsByPatient,
    states,
    needingAttention,
    scoreVitals,
    loading: !isDemo && (patientsQ.loading || vitalsQ.loading) && !supaPatients,
    error: isDemo ? null : patientsQ.error || vitalsQ.error,
    isDemo,
  }
}
