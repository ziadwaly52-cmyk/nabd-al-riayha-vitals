import { useEffect, useMemo, useState } from 'react'
import { Send, RefreshCw, Trash2, TriangleAlert, MessageSquare, WifiOff } from 'lucide-react'
import { outbox } from '../lib/outbox'
import { useOutboxStatus } from '../lib/useOffline'
import { useStaff } from '../hooks/useStaff'
import { useExtras } from '../hooks/wardExtras'
import { timeAgo } from '../hooks/ward'
import { useWard } from '../hooks/useWard'
import { useOnline } from '../components/NetworkBar'
import { useToast } from '../hooks/toast'
import { useMsgCenter, TEAM_CHAT } from '../hooks/msgCenter'

export default function Messages() {
  const staff = useStaff()
  const { messages, sendMessage, isDemo } = useExtras()
  const { patients } = useWard()
  const { pending = 0, failed = 0, syncing = false } = useOutboxStatus() || {}

  const [text, setText] = useState('')
  const [about, setAbout] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [failedRows, setFailedRows] = useState([])

  const online = useOnline()
  const toast = useToast()
  const msgCenter = useMsgCenter()

  // المحادثة مفتوحة على الشاشة: رسائلها بتتقرأ فورًا وعدادها بيتصفّر.
  useEffect(() => {
    msgCenter.setActiveChat(TEAM_CHAT)
    return () => msgCenter.setActiveChat(null)
  }, [msgCenter])

  const refreshFailed = () => {
    try { setFailedRows(outbox.failed() || []) } catch { setFailedRows([]) }
  }

  useEffect(() => {
    refreshFailed()
    const off = outbox.subscribe(() => refreshFailed())
    return () => { try { off && off() } catch {} }
  }, [])

  const list = useMemo(
    () => (messages || []).slice(0, 60),
    [messages]
  )

  async function send() {
    const t = text.trim()
    if (!t) return
    setSending(true)
    setError('')
    try {
      const res = await sendMessage(t, about)
      setText('')
      toast.push({
        tone: 'sent',
        title: 'تم إرسال رسالتك للفريق',
        body: about ? `بخصوص ${about}` : res?.queued ? 'هتتبعت لوحدها أول ما النت يرجع' : t,
      })
    } catch (e) {
      setError(e?.say || 'تعذّر إرسال الرسالة — لو النت فاصل هتتحفظ وتتزامن تلقائيًا')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#10221f]">رسائل الفريق</h1>
        <p className="text-[12.5px] text-slate-500 mt-0.5">تواصل مباشر بين التمريض والأطباء حول الحالات</p>
      </div>

      {!online ? (
        <div className="rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 flex items-start gap-2">
          <WifiOff size={16} className="text-slate-500 shrink-0 mt-0.5" />
          <p className="text-[12px] text-slate-600 leading-relaxed">
            النت فاصل — أي رسالة تكتبها بتتحفظ على الجهاز وتتبعت لوحدها أول ما الاتصال يرجع.
            {' '}محدش هيشوفها غير بعد المزامنة.
          </p>
        </div>
      ) : null}

      {failed ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-[12px] font-bold text-amber-900 inline-flex items-center gap-1.5">
            <TriangleAlert size={14} /> {failed} رسالة اترفضت من السيرفر
          </p>
          <div className="mt-2 space-y-1.5">
            {failedRows.map((row) => (
              <div key={row.id} className="rounded-xl bg-white border border-amber-200 px-3 py-2">
                <p className="text-[11.5px] text-slate-700 line-clamp-2">
                  {row.data?.text || row.payload?.text || 'مدخل محفوظ'}
                </p>
                <p className="text-[10.5px] text-amber-800 mt-0.5">{row.say || row.error || 'مرفوض'}</p>
                <div className="mt-1.5 flex gap-2">
                  <button
                    onClick={() => { outbox.retryFailed(); refreshFailed() }}
                    className="text-[11px] font-bold text-primary inline-flex items-center gap-1"
                  >
                    <RefreshCw size={11} /> إعادة المحاولة
                  </button>
                  <button
                    onClick={() => { outbox.discardFailed(row.id); refreshFailed() }}
                    className="text-[11px] font-bold text-rose-600 inline-flex items-center gap-1"
                  >
                    <Trash2 size={11} /> حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="rounded-3xl bg-white border border-black/5 shadow-sm overflow-hidden">
        <div className="max-h-[26rem] overflow-y-auto divide-y divide-black/5">
          {list.length ? (
            list.map((m) => (
              <div key={m.id} className={`px-4 py-3 ${m._pending ? 'opacity-60' : ''}`}>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="font-bold text-primary">{m.byName || 'عضو الفريق'}</span>
                  {m.byRole ? <span className="text-slate-400">• {m.byRole}</span> : null}
                  {m._pending ? <span className="text-[10px] font-bold text-amber-700">في انتظار المزامنة</span> : null}
                  <span className="ms-auto text-slate-400">{timeAgo(m.at || m.createdAt)}</span>
                </div>
                {m.patientName ? (
                  <p className="mt-1 text-[10.5px] font-bold text-secondary">بخصوص {m.patientName}</p>
                ) : null}
                <p className="mt-1 text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap">{m.text}</p>
              </div>
            ))
          ) : (
            <div className="px-4 py-10 text-center">
              <MessageSquare size={22} className="mx-auto text-slate-300" />
              <p className="mt-2 text-[12.5px] text-slate-400">لا رسائل بعد — اكتب أول رسالة للفريق.</p>
            </div>
          )}
        </div>

        <div className="border-t border-black/5 p-3">
          {patients?.length ? (
            <select
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              className="mb-2 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-[12px] text-slate-600 outline-none focus:border-primary"
            >
              <option value="">بدون ربط بمريض</option>
              {patients.slice(0, 60).map((p) => (
                <option key={p.id} value={p.name}>{p.name}{p.mrn ? ` — ${p.mrn}` : ''}</option>
              ))}
            </select>
          ) : null}
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={1}
              placeholder={`رسالة لـ${staff.roleLabel ? 'باقي الفريق' : 'الفريق'}…`}
              className="flex-1 resize-none rounded-2xl border border-slate-200 px-3 py-2.5 text-[13.5px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition"
            />
            <button
              onClick={send}
              disabled={sending || !text.trim()}
              className="shrink-0 w-11 h-11 rounded-2xl bg-primary text-white grid place-items-center disabled:opacity-40 active:scale-95 transition"
              aria-label="إرسال"
            >
              <Send size={17} />
            </button>
          </div>
          {error ? <p className="mt-2 text-[12px] font-semibold text-rose-600">{error}</p> : null}
          {syncing ? <p className="mt-1 text-[11px] text-slate-400">جارٍ المزامنة…</p> : null}
          {isDemo ? (
            <p className="mt-2 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
              وضع العرض التجريبي — الرسائل في الذاكرة فقط.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}
