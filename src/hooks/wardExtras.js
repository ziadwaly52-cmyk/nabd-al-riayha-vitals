import { useCallback } from 'react'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { useOfflineShared } from '../lib/useOffline'
import { outbox } from '../lib/outbox'
import { useStaff } from './useStaff'
import { useDemo } from './demoWard'

// كل ما يخص السجلات الجديدة: الأدوية، التقييم اليومي للمريض، تسليم الشفت،
// طلبات المساعدة، ورسائل الفريق. في وضع العرض تُكتب في الذاكرة فقط.
export function useExtras() {
  const staff = useStaff()
  const demo = useDemo()
  const isDemo = !!staff.demo && !!demo

  const medsQ = useLiveShared('medications', { order: '-createdAt' })
  const givenQ = useLiveShared('med_given', { order: '-givenAt', limit: 500 })
  const checkinsQ = useOfflineShared('checkins', { order: '-createdAt', limit: 500 })
  const handoverQ = useLiveShared('handovers', { order: '-createdAt', limit: 300 })
  const requestsQ = useOfflineShared('help_requests', { order: '-createdAt', limit: 200 })
  const messagesQ = useOfflineShared('team_messages', { order: '-createdAt', limit: 200 })

  const meds = isDemo ? demo.meds : medsQ.data || []
  const given = isDemo ? demo.given : givenQ.data || []
  const checkins = isDemo ? demo.checkins : checkinsQ.data || []
  const handovers = isDemo ? demo.handovers : handoverQ.data || []
  const requests = isDemo ? demo.requests : requestsQ.data || []
  const messages = isDemo ? demo.messages : messagesQ.data || []

  const groupId = staff.groupId || null

  const write = useCallback(
    async (collection, data, opts) => {
      await db.insertShared(collection, data, undefined, {
        // كل أعضاء الجناح (تمريض وأطباء) يقدروا يكمّلوا على نفس السجل
        // (استلام تسليم، إغلاق طلب مساعدة، تحديث موعد دواء).
        groupId, visibleTo: 'group', writableBy: 'members', ...(opts || {}),
      })
    },
    [groupId]
  )

  // مدخلات لازم تنجو من انقطاع النت (تقييم المريض، طلب مساعدة، رسالة):
  // تُحفظ على الجهاز وتتزامن تلقائيًا وبلا تكرار.
  const writeQueued = useCallback(
    async (collection, data) => {
      if (!groupId) {
        const err = new Error('group-missing')
        err.say = 'تعذّر تجهيز مساحة الفريق — اسحب للتحديث وحاول تاني'
        throw err
      }
      await outbox.insertShared(collection, data, { groupId, visibleTo: 'group', writableBy: 'members' })
    },
    [groupId]
  )

  const logActivity = useCallback(
    async (action, target, detail) => {
      if (isDemo || !groupId) return
      try {
        await write('activity', {
          action, target, detail: detail || '',
          byName: staff.name || '', byRole: staff.roleLabel || '',
          at: new Date().toISOString(),
        })
      } catch {}
    },
    [isDemo, groupId, write, staff.name, staff.roleLabel]
  )

  // ── الأدوية ──
  const addMedication = useCallback(
    async (patient, med) => {
      if (isDemo) {
        demo.addMed({ patientId: patient.id, patientName: patient.name, ...med, prescribedByName: staff.name || 'ممرض تجريبي' })
        return
      }
      await write('medications', {
        patientId: patient.id,
        patientName: patient.name,
        mrn: patient.mrn || '',
        name: med.name,
        dose: med.dose || '',
        route: med.route || '',
        times: med.times || [],
        note: med.note || '',
        active: true,
        prescribedByName: staff.name || '',
        prescribedByRole: staff.roleLabel || '',
        lastGivenAt: null,
        lastGivenBy: '',
        createdAt: new Date().toISOString(),
      }, { writableBy: 'members' })
      logActivity('أضاف دواءً', patient.name, `${med.name} ${med.dose || ''}`)
    },
    [isDemo, demo, staff.name, staff.roleLabel, write, logActivity]
  )

  const giveMedication = useCallback(
    async (med, patient) => {
      const now = new Date().toISOString()
      if (isDemo) {
        demo.giveMed(med.id, staff.name || 'ممرض تجريبي')
        return
      }
      await write('med_given', {
        medId: med.id,
        medName: med.name,
        patientId: med.patientId,
        patientName: med.patientName || patient?.name || '',
        givenByName: staff.name || '',
        givenByRole: staff.roleLabel || '',
        givenAt: now,
      })
      await db.updateShared('medications', med.id, { lastGivenAt: now, lastGivenBy: staff.name || '' }, staff.groupId)
      logActivity('أعطى دواءً', med.patientName || patient?.name || '', med.name)
    },
    [isDemo, demo, staff.name, staff.roleLabel, staff.groupId, write, logActivity]
  )

  // ── التقييم اليومي للمريض ──
  const addCheckin = useCallback(
    async (patient, checkin) => {
      const row = {
        patientId: patient.id,
        patientName: patient.name,
        pain: checkin.pain ?? null,
        mood: checkin.mood || '',
        symptoms: checkin.symptoms || [],
        note: checkin.note || '',
        byName: checkin.byName || patient.name,
        at: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      }
      if (isDemo) {
        demo.addCheckin({ ...row, at: row.at })
        return
      }
      await writeQueued('checkins', row)
      logActivity('سجّل تقييم المريض اليومي', patient.name, (row.symptoms || []).join('، '))
    },
    [isDemo, demo, writeQueued, logActivity]
  )

  // ── تسليم الشفت ──
  const addHandover = useCallback(
    async (payload) => {
      const row = {
        ...payload,
        byName: staff.name || '',
        byRole: staff.roleLabel || '',
        at: new Date().toISOString(),
        ackByName: '',
        ackAt: null,
      }
      if (isDemo) {
        demo.addHandover(row)
        return
      }
      await write('handovers', row)
      logActivity('كتب تسليم شفت', payload.patientName || 'الجناح', payload.shift || '')
    },
    [isDemo, demo, staff.name, staff.roleLabel, write, logActivity]
  )

  const ackHandover = useCallback(
    async (row) => {
      if (isDemo) {
        demo.ackHandover(row.id, staff.name || 'ممرض تجريبي')
        return
      }
      await db.updateShared('handovers', row.id, { ackByName: staff.name || '', ackAt: new Date().toISOString() }, staff.groupId)
      logActivity('استلم تسليم الشفت', row.patientName || 'الجناح', '')
    },
    [isDemo, demo, staff.name, staff.groupId, logActivity]
  )

  // ── طلب المساعدة من المريض ──
  const askHelp = useCallback(
    async (patient, reason) => {
      const row = {
        patientId: patient.id,
        patientName: patient.name,
        reason: reason || 'طلب مساعدة',
        status: 'open',
        byName: staff.name || patient.name,
        at: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      }
      if (isDemo) {
        demo.addRequest(row)
        return
      }
      await writeQueued('help_requests', row)
    },
    [isDemo, demo, writeQueued, staff.name]
  )

  const resolveRequest = useCallback(
    async (row) => {
      if (isDemo) {
        demo.resolveRequest(row.id, staff.name || 'ممرض تجريبي')
        return
      }
      await db.updateShared('help_requests', row.id, {
        status: 'done', doneByName: staff.name || '', doneAt: new Date().toISOString(),
      }, staff.groupId)
      logActivity('استجاب لطلب مساعدة', row.patientName || '', row.reason || '')
    },
    [isDemo, demo, staff.name, staff.groupId, logActivity]
  )

  // ── رسائل الفريق ──
  const sendMessage = useCallback(
    async (text, patientName) => {
      const row = {
        text,
        patientName: patientName || '',
        byName: staff.name || '',
        byRole: staff.roleLabel || '',
        at: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      }
      if (isDemo) {
        demo.addMessage(row)
        return { queued: false }
      }
      await writeQueued('team_messages', row)
      return { queued: false }
    },
    [isDemo, demo, staff.name, staff.roleLabel, writeQueued]
  )

  const loading = isDemo
    ? false
    : medsQ.loading || checkinsQ.loading || handoverQ.loading || requestsQ.loading

  return {
    isDemo,
    loading,
    meds,
    given,
    checkins,
    handovers,
    requests,
    messages,
    addMedication,
    giveMedication,
    addCheckin,
    addHandover,
    ackHandover,
    askHelp,
    resolveRequest,
    sendMessage,
    logActivity,
  }
}

// حالة جرعة الدواء: هل فيه جرعة مستحقة لم تُعطَ بعد؟
export function doseState(med, now = new Date()) {
  const times = (med?.times || []).filter(Boolean).slice().sort()
  if (!times.length) return { due: false, dueSlot: null, next: null }
  const toMin = (t) => {
    const [h, m] = String(t).split(':').map(Number)
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
  }
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const lastGiven = med?.lastGivenAt ? new Date(med.lastGivenAt).getTime() : null
  let dueSlot = null
  for (const t of times) {
    const mins = toMin(t)
    if (mins > nowMin) continue
    const slot = new Date(now)
    slot.setHours(Math.floor(mins / 60), mins % 60, 0, 0)
    if (lastGiven && slot.getTime() <= lastGiven) continue
    dueSlot = t
  }
  const next = times.find((t) => toMin(t) > nowMin) || null
  return { due: !!dueSlot, dueSlot, next }
}

export function medsForPatient(meds, patientId) {
  return (meds || []).filter((m) => m.patientId === patientId && m.active !== false)
}

export function todayKey(iso) {
  const d = iso ? new Date(iso) : new Date()
  if (isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}
