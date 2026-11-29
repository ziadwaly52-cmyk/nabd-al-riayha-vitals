import { useEffect, useRef } from 'react'
import { useLiveShared } from '../lib/useLive'
import { useStaff } from '../hooks/useStaff'
import { useDemo } from '../hooks/demoWard'
import { useMsgCenter, TEAM_CHAT, chatOfPatient } from '../hooks/msgCenter'

// بيراقب الرسائل الحيّة ويرسلها لمركز الإشعارات (العدّادات + الشريط).
// الشريط نفسه مش هنا — هنا الحالة بس (msgCenter) والواجهة في MessageBanner.

const GRACE_MS = 3500

function snippet(text, max = 90) {
  const t = String(text || '').replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max)}…` : t
}

function isMine(row, me) {
  const by = String(row?.byName || row?.authorName || '').trim()
  // رسالة من غير اسم — غالبًا رسالتك انت اللي لسه بتتزامن.
  if (!by) return true
  return !!me && by === me
}

export default function MsgWatcher() {
  const staff = useStaff()
  const demo = useDemo()
  const center = useMsgCenter()

  const isDemo = !!staff?.demo && !!demo
  // وضع العرض والبيانات التجريبية: مفيش إشعارات من بيانات حقيقية.
  const active = !isDemo && !staff?.demo && !!staff && !staff.isPatient && !staff.blocked
  const me = String(staff?.name || '').trim()

  const teamQ = useLiveShared('team_messages', { order: '-createdAt', limit: 40 })
  const notesQ = useLiveShared('case_notes', { order: '-createdAt', limit: 60 })

  const seenTeam = useRef(null)
  const seenNotes = useRef(null)
  const since = useRef(Date.now())

  // ── رسائل الفريق ──
  useEffect(() => {
    const rows = teamQ.data || []
    if (!rows.length) return
    if (seenTeam.current === null) {
      if (active) center.prime(TEAM_CHAT, rows, { me, senderOf: (r) => r.byName })
      seenTeam.current = new Set(rows.map((r) => r.id))
      return
    }
    const fresh = rows.filter((r) => r.id && !seenTeam.current.has(r.id))
    seenTeam.current = new Set([...seenTeam.current, ...rows.map((r) => r.id)])
    if (!active || !fresh.length) return
    if (Date.now() - since.current < GRACE_MS) return
    const incoming = fresh.filter((r) => !isMine(r, me))
    if (!incoming.length) return
    const first = incoming[0]
    const who = String(first.byName || '').trim() || 'عضو في الفريق'
    center.notify({
      chatId: TEAM_CHAT,
      sender: who,
      role: first.byRole || '',
      text: snippet(first.text) || 'رسالة جديدة',
      sub: first.patientName ? `بخصوص ${first.patientName}` : `${incoming.length} رسالة جديدة في رسائل الفريق`,
      link: '/messages',
      tone: 'in',
      bump: incoming.length,
    })
  }, [teamQ.data, active, me, center])

  // ── محادثات ملفات الحالات (رسائل المرضى وملاحظات الفريق) ──
  useEffect(() => {
    const rows = notesQ.data || []
    if (!rows.length) return
    if (seenNotes.current === null) {
      if (active) {
        const byPatient = new Map()
        for (const r of rows) {
          if (!r.patientId) continue
          const chatId = chatOfPatient(r.patientId)
          if (!byPatient.has(chatId)) byPatient.set(chatId, [])
          byPatient.get(chatId).push(r)
        }
        for (const [chatId, list] of byPatient) {
          center.prime(chatId, list, { me, senderOf: (r) => r.authorName })
        }
      }
      seenNotes.current = new Set(rows.map((r) => r.id))
      return
    }
    const fresh = rows.filter((r) => r.id && !seenNotes.current.has(r.id))
    seenNotes.current = new Set([...seenNotes.current, ...rows.map((r) => r.id)])
    if (!active || !fresh.length) return
    if (Date.now() - since.current < GRACE_MS) return
    const incoming = fresh.filter((r) => !isMine(r, me))
    if (!incoming.length) return

    // نجمعهم لكل مريض: إشعار واحد لكل محادثة بأحدث رسالة، والعدّاد بيزيد بعددهم.
    const groups = new Map()
    for (const r of incoming) {
      const chatId = chatOfPatient(r.patientId || 'unknown')
      if (!groups.has(chatId)) groups.set(chatId, [])
      groups.get(chatId).push(r)
    }
    for (const [chatId, list] of groups) {
      const first = list[0]
      const fromPatient = String(first.kind || '') === 'patient'
      center.notify({
        chatId,
        sender: fromPatient
          ? (first.authorName || first.patientName || 'مريض')
          : (first.authorName || first.patientName || 'عضو الفريق'),
        role: fromPatient ? 'مريض' : (first.authorRole || ''),
        text: snippet(first.text) || 'رسالة جديدة',
        sub: first.patientName ? `ملف الحالة — ${first.patientName}` : 'محادثة ملف حالة',
        link: first.patientId ? `/patients/${first.patientId}` : '/messages',
        tone: fromPatient ? 'warn' : 'in',
        bump: list.length,
      })
    }
  }, [notesQ.data, active, me, center])

  return null
}
