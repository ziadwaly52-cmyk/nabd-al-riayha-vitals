import { useMemo } from 'react'
import { useLiveShared } from '../lib/useLive'
import { useOfflineShared } from '../lib/useOffline'
import { useDemo } from './demoWard'
import { useStaff } from './useStaff'
import { groupByPatient, assess, scoreVitals } from './ward'

// Live patient list + all recent vital readings, shaped for the screens.
// In the presentation mode the same shapes are built from the sandbox ward
// (in-memory demo data) instead of the real collections.
export function useWard() {
  const staff = useStaff()
  const demo = useDemo()
  const isDemo = !!staff.demo && !!demo

  const patientsQ = useLiveShared('patients', { order: '-createdAt' })
  const vitalsQ = useOfflineShared('vitals', { order: '-recordedAt', limit: 900 })

  const patients = isDemo ? demo.patients : patientsQ.data || []
  const vitals = isDemo ? demo.vitals : vitalsQ.data || []

  const readingsByPatient = useMemo(() => groupByPatient(vitals), [vitals])

  const states = useMemo(() => {
    const map = {}
    for (const p of patients) map[p.id] = assess(readingsByPatient[p.id] || [])
    return map
  }, [patients, readingsByPatient])

  const active = useMemo(() => patients.filter((p) => p.status !== 'تم الخروج'), [patients])

  const needingAttention = useMemo(
    () =>
      active
        .map((p) => ({ patient: p, state: states[p.id] }))
        .filter((x) => x.state && (x.state.state === 'worsening' || x.state.state === 'critical'))
        .sort((a, b) => (b.state.latest ?? 0) - (a.state.latest ?? 0)),
    [active, states]
  )

  const improving = useMemo(
    () =>
      active
        .map((p) => ({ patient: p, state: states[p.id] }))
        .filter((x) => x.state && x.state.state === 'improving')
        .sort((a, b) => (b.state.delta ?? 0) - (a.state.delta ?? 0)),
    [active, states]
  )

  const withoutReading = useMemo(
    () => active.filter((p) => !(readingsByPatient[p.id] || []).length),
    [active, readingsByPatient]
  )

  return {
    patients,
    active,
    vitals,
    readingsByPatient,
    states,
    needingAttention,
    improving,
    withoutReading,
    loading: isDemo ? false : patientsQ.loading || vitalsQ.loading,
    error: isDemo ? null : patientsQ.error || vitalsQ.error,
  }
}

export function readingsFor(readingsByPatient, patientId) {
  return readingsByPatient[patientId] || []
}

export { scoreVitals, assess }
