import { useEffect, useMemo, useState } from 'react'
import { useLiveShared } from '../lib/useLive'
import { useOfflineShared } from '../lib/useOffline'
import { supabaseQuery } from '../lib/supabaseclient'
import { useDemo } from './demoWard'
import { useStaff } from './useStaff'
import { groupByPatient, assess, scoreVitals } from './care'

function ensureArray(val) {
  return Array.isArray(val) ? val.filter((x) => x != null) : []
}

export function useWard() {
  const staff = useStaff() || {}
  const demo = useDemo()
  const isDemo = Boolean(staff.demo && demo)
  const [supaPatients, setSupaPatients] = useState(null)

  useEffect(() => {
    let alive = true
    supabaseQuery('patients', 'order=created_at.desc.nullslast')
      .then((rows) => {
        if (!alive || !Array.isArray(rows)) return
        const mapped = rows
          .filter((r) => r && typeof r === 'object')
          .map((r) => ({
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

  const patientsQ = useLiveShared('patients', { order: 'createdAt', limit: 200 }) || {}
  const vitalsQ = useOfflineShared('vitals', { order: 'recordedAt', limit: 600 }) || {}

  const patients = useMemo(() => {
    if (isDemo) return ensureArray(demo?.patients)
    if (Array.isArray(supaPatients) && supaPatients.length > 0) return ensureArray(supaPatients)
    return ensureArray(patientsQ.data)
  }, [isDemo, demo?.patients, supaPatients, patientsQ.data])

  const vitals = useMemo(() => {
    if (isDemo) return ensureArray(demo?.vitals)
    return ensureArray(vitalsQ.data)
  }, [isDemo, demo?.vitals, vitalsQ.data])

  const readingsByPatient = useMemo(() => groupByPatient(vitals), [vitals])

  const states = useMemo(() => {
    const map = {}
    for (const p of patients) {
      if (!p || typeof p !== 'object' || !p.id) continue
      map[p.id] = assess(ensureArray(readingsByPatient[p.id]))
    }
    return map
  }, [patients, readingsByPatient])

  const active = useMemo(
    () =>
      patients.filter(
        (p) =>
          p &&
          typeof p === 'object' &&
          p.status !== 'discharged' &&
          p.status !== 'خرج' &&
          p.status !== 'تم الخروج'
      ),
    [patients]
  )

  const needingAttention = useMemo(
    () =>
      active
        .map((p) => ({ patient: p, state: p?.id ? states[p.id] : null }))
        .filter((x) => {
          const st = x.state?.state
          return (
            st === 'attention' ||
            st === 'urgent' ||
            st === 'worsening' ||
            st === 'critical'
          )
        })
        .sort((a, b) => (Number(b.state?.latest) || 0) - (Number(a.state?.latest) || 0)),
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
    loading: !isDemo && Boolean(patientsQ.loading || vitalsQ.loading) && !supaPatients,
    error: isDemo ? null : patientsQ.error || vitalsQ.error || null,
    isDemo,
  }
}
