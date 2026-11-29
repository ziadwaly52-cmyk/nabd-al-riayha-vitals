// Clinical scoring + trend helpers for vital signs.
// The score is an early-warning style aggregate (0–20): the higher, the more the
// patient needs attention. It is recalculated from the readings every time, never
// stored, so a fix to the rules applies to old readings too.

function num(x) {
  if (x === '' || x === null || x === undefined) return null
  const n = Number(x)
  return Number.isFinite(n) ? n : null
}

// Returns { total, parts } or null when the reading has no measurable value.
export function scoreVitals(v = {}) {
  let total = 0
  let parts = 0
  const add = (s) => { total += s; parts += 1 }

  const rr = num(v.rr)
  if (rr != null) add(rr <= 8 ? 3 : rr <= 11 ? 1 : rr <= 20 ? 0 : rr <= 24 ? 2 : 3)

  const spo2 = num(v.spo2)
  if (spo2 != null) add(spo2 <= 91 ? 3 : spo2 <= 93 ? 2 : spo2 <= 95 ? 1 : 0)

  const sbp = num(v.sbp)
  if (sbp != null) add(sbp <= 90 ? 3 : sbp <= 100 ? 2 : sbp <= 110 ? 1 : sbp <= 219 ? 0 : 3)

  const hr = num(v.hr)
  if (hr != null) add(hr <= 40 ? 3 : hr <= 50 ? 1 : hr <= 90 ? 0 : hr <= 110 ? 1 : hr <= 130 ? 2 : 3)

  const temp = num(v.temp)
  if (temp != null) add(temp <= 35 ? 3 : temp <= 36 ? 1 : temp <= 38 ? 0 : temp <= 39 ? 1 : 2)

  if (v.avpu) add(v.avpu === 'A' ? 0 : 3)

  if (!parts) return null
  return { total, parts }
}

// MEWS — Modified Early Warning Score (0–14) محسوب من نفس القراءة.
export function mews(v = {}) {
  let total = 0
  let parts = 0
  const add = (s) => { total += s; parts += 1 }

  const sbp = num(v.sbp)
  if (sbp != null) add(sbp <= 70 ? 3 : sbp <= 80 ? 2 : sbp <= 100 ? 1 : sbp <= 199 ? 0 : 2)

  const hr = num(v.hr)
  if (hr != null) add(hr < 40 ? 2 : hr <= 50 ? 1 : hr <= 100 ? 0 : hr <= 110 ? 1 : hr <= 129 ? 2 : 3)

  const rr = num(v.rr)
  if (rr != null) add(rr < 9 ? 2 : rr <= 14 ? 0 : rr <= 20 ? 1 : rr <= 29 ? 2 : 3)

  const temp = num(v.temp)
  if (temp != null) add(temp < 35 ? 2 : temp <= 38.4 ? 0 : 2)

  if (v.avpu) add(v.avpu === 'A' ? 0 : v.avpu === 'V' ? 1 : v.avpu === 'P' ? 2 : 3)

  if (!parts) return null
  return { total, parts }
}

// NEWS2 — National Early Warning Score 2 (0–20).
export function news2(v = {}) {
  let total = 0
  let parts = 0
  const add = (s) => { total += s; parts += 1 }

  const rr = num(v.rr)
  if (rr != null) add(rr <= 8 ? 3 : rr <= 11 ? 1 : rr <= 20 ? 0 : rr <= 24 ? 2 : 3)

  const spo2 = num(v.spo2)
  if (spo2 != null) add(spo2 <= 91 ? 3 : spo2 <= 93 ? 2 : spo2 <= 95 ? 1 : 0)

  const sbp = num(v.sbp)
  if (sbp != null) add(sbp <= 90 ? 3 : sbp <= 100 ? 2 : sbp <= 110 ? 1 : sbp <= 219 ? 0 : 3)

  const hr = num(v.hr)
  if (hr != null) add(hr <= 40 ? 3 : hr <= 50 ? 1 : hr <= 90 ? 0 : hr <= 110 ? 1 : hr <= 130 ? 2 : 3)

  if (v.avpu) add(v.avpu === 'A' ? 0 : 3)

  const temp = num(v.temp)
  if (temp != null) add(temp <= 35 ? 3 : temp <= 36 ? 1 : temp <= 38 ? 0 : temp <= 39 ? 1 : 2)

  if (!parts) return null
  return { total, parts }
}

// مستوى الخطر الموحّد من المؤشرين — يستخدم في التنبيهات الملوّنة.
export function riskOf(v = {}) {
  const m = mews(v)
  const n = news2(v)
  const top = Math.max(m?.total ?? 0, n?.total ?? 0)
  let level = 'low'
  if (top >= 7) level = 'critical'
  else if (top >= 5) level = 'high'
  else if (top >= 3) level = 'medium'
  return { mews: m, news2: n, top, level }
}

export const RISK_META = {
  critical: { label: 'خطر عالٍ جدًا', chip: 'bg-rose-600 text-white', text: 'text-rose-700', box: 'bg-rose-50 border-rose-200' },
  high: { label: 'خطر عالٍ', chip: 'bg-rose-100 text-rose-700', text: 'text-rose-700', box: 'bg-rose-50 border-rose-200' },
  medium: { label: 'يحتاج مراقبة', chip: 'bg-amber-100 text-amber-700', text: 'text-amber-700', box: 'bg-amber-50 border-amber-200' },
  low: { label: 'منخفض', chip: 'bg-emerald-100 text-emerald-700', text: 'text-emerald-700', box: 'bg-emerald-50 border-emerald-200' },
}

// readings: array, NEWEST FIRST
export function assess(readings = []) {
  const scored = readings
    .map((r) => ({ reading: r, score: scoreVitals(r) }))
    .filter((x) => x.score)

  if (!scored.length) return { state: 'none', latest: null, previous: null, delta: null, latestAt: readings[0]?.recordedAt || null }

  const latest = scored[0].score.total
  const latestAt = scored[0].reading.recordedAt
  const prevScores = scored.slice(1, 3).map((x) => x.score.total)
  const previous = prevScores.length ? prevScores.reduce((a, b) => a + b, 0) / prevScores.length : null

  if (previous == null) {
    return { state: latest >= 7 ? 'critical' : 'new', latest, previous: null, delta: null, latestAt, latestReading: scored[0].reading }
  }

  const delta = Math.round((latest - previous) * 10) / 10
  let state = 'stable'
  if (latest >= 7 || delta >= 2 || (delta >= 1 && latest >= 5)) state = 'worsening'
  else if (delta <= -2 || (delta <= -1 && previous >= 5)) state = 'improving'

  return { state, latest, previous, delta, latestAt, latestReading: scored[0].reading }
}

// Group readings per patient, newest first.
export function groupByPatient(vitals = []) {
  const map = {}
  for (const r of vitals) {
    if (!r || !r.patientId) continue
    if (!map[r.patientId]) map[r.patientId] = []
    map[r.patientId].push(r)
  }
  for (const k of Object.keys(map)) {
    map[k].sort((a, b) => String(b.recordedAt || '').localeCompare(String(a.recordedAt || '')))
  }
  return map
}

export const AVPU = [
  { value: 'A', label: 'واعٍ (Alert)' },
  { value: 'V', label: 'يستجيب للصوت (Voice)' },
  { value: 'P', label: 'يستجيب للألم (Pain)' },
  { value: 'U', label: 'لا يستجيب (Unresponsive)' },
]

export function text(v) {
  return v === null || v === undefined ? '' : String(v)
}

export function digitsOf(phone) {
  return text(phone).replace(/\D/g, '')
}

export function fmtDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  const f = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  })
  return f.format(d)
}

export function fmtTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(d)
}

export function timeAgo(iso) {
  if (!iso) return '—'
  const d = new Date(iso).getTime()
  if (isNaN(d)) return '—'
  const mins = Math.round((Date.now() - d) / 60000)
  if (mins < 1) return 'الآن'
  if (mins < 60) return `قبل ${mins} دقيقة`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `قبل ${hrs} ساعة`
  const days = Math.round(hrs / 24)
  return `قبل ${days} يوم`
}
