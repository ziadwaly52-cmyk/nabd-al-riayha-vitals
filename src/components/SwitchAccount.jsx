import { useState } from 'react'
import { ArrowLeftRight, Loader2, KeyRound, Stethoscope, UserRound, BedDouble } from 'lucide-react'
import { Sheet } from './ui'
import { accountsForPhone, loginForRole, lastPhone } from '../hooks/accounts'
import { rememberRole, roleLabelOf } from '../hooks/roles'

const ROLE_ICONS = { doctor: Stethoscope, nurse: BedDouble, patient: UserRound }

// التبديل السريع بين الحسابات: نفس رقم الموبايل اللي عليه أكتر من دور
// (مريض + تمريض مثلًا). الرقم مش بيتكتب تاني — بس كلمة مرور الدور التاني
// للتأكيد، وبعدها بيدخل على لوحة الدور ده على طول.
export default function SwitchAccount({ phone, currentRole, onSwitched }) {
  const number = phone || lastPhone()
  const others = accountsForPhone(number).filter((a) => a.role !== currentRole)
  const [target, setTarget] = useState(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)

  if (!number || !others.length) return null

  function open(acc) {
    setTarget(acc)
    setPassword('')
    setErr(null)
  }

  async function confirm(e) {
    e?.preventDefault?.()
    if (busy || !target) return
    if (!password.trim()) { setErr('أدخل كلمة مرور الحساب التاني.'); return }
    setBusy(true)
    setErr(null)
    try {
      const res = await loginForRole({ phone: number, role: target.role, password: password.trim() })
      if (res?.user?.id) rememberRole(res.user.id, res.role || target.role, res.user.displayName)
      setTarget(null)
      setPassword('')
      await onSwitched?.()
    } catch (e2) {
      const status = e2 && typeof e2.status === 'number' ? e2.status : 0
      const code = (e2 && e2.code) || ''
      if (code === 'ROLE_MISMATCH') {
        setErr(`الرقم ده مربوط بدور «${roleLabelOf(e2.actualRole)}» — جرّب من شاشة الدخول.`)
      } else if (status === 401) {
        setErr(`كلمة المرور مش صح لحساب «${target.label}».`)
      } else if (status === 429) {
        setErr('محاولات كتير — استنى شوية وجرّب تاني.')
      } else if (!status) {
        setErr('مفيش اتصال بالإنترنت — جرّب تاني لما الشبكة ترجع.')
      } else {
        setErr('مش قادرين نفتح الحساب ده دلوقتي، جرّب تاني.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
        {others.map((acc) => {
          const Icon = ROLE_ICONS[acc.role] || UserRound
          return (
            <button
              key={acc.role}
              onClick={() => open(acc)}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-start hover:bg-black/[.02] transition"
            >
              <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary grid place-items-center shrink-0">
                <Icon size={17} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-[13.5px] text-[#10221f]">
                  التبديل إلى حساب {acc.label}
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  {number} • كلمة مرور حساب {acc.label} مطلوبة للتأكيد
                </span>
              </span>
              <ArrowLeftRight size={16} className="text-slate-300 shrink-0" />
            </button>
          )
        })}
      </div>

      <Sheet
        open={!!target}
        onClose={() => { if (!busy) { setTarget(null); setErr(null) } }}
        title={target ? `التبديل إلى حساب ${target.label}` : ''}
        subtitle={number ? `الرقم ${number} — بيتبدّل من غير ما تكتبه تاني` : ''}
      >
        {target ? (
          <form onSubmit={confirm} className="space-y-3">
            <p className="text-[12.5px] text-slate-600 leading-relaxed">
              أدخل كلمة مرور حساب <span className="font-bold">{target.label}</span> — لو دخلت صح
              هتفتح على لوحة {target.label} على طول، وحسابك الحالي ({roleLabelOf(currentRole)}) بيفضل محفوظ.
            </p>
            <label className="block">
              <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5 inline-flex items-center gap-1.5">
                <KeyRound size={13} /> كلمة المرور
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setErr(null) }}
                autoFocus
                autoComplete="current-password"
                dir="ltr"
                maxLength={64}
                placeholder="كلمة مرور الحساب التاني"
                className="w-full h-12 rounded-2xl border border-slate-200 bg-white px-3.5 text-[15px] text-slate-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </label>
            {err ? (
              <p className="rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-[12px] font-semibold px-3.5 py-2.5 leading-relaxed">
                {err}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 rounded-2xl bg-primary text-white font-display font-bold text-[14.5px] inline-flex items-center justify-center gap-2 active:scale-[.99] transition disabled:opacity-70"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : null}
              {busy ? 'جارٍ التبديل…' : `دخول كـ ${target.label}`}
            </button>
          </form>
        ) : null}
      </Sheet>
    </>
  )
}
