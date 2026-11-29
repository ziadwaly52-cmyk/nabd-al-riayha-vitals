import { Check, ShieldCheck, HeartPulse, Eye, LogIn, UserCog } from 'lucide-react'
import { Sheet } from './ui'
import { VIEW_ROLES } from '../hooks/roles'

const ICONS = {
  owner: ShieldCheck,
  manager: UserCog,
  doctor: HeartPulse,
  nurse: HeartPulse,
  guest: Eye,
}

export default function ViewSwitch({ open, onClose, current, onPick, allowed, onBackToLogin }) {
  const roles = VIEW_ROLES.filter((r) => !allowed || allowed.includes(r.key))
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="وضع العرض"
      subtitle="استعرض التطبيق بنفس شكل كل دور قبل ما تشرحه للفريق"
    >
      <div className="space-y-2">
        {(roles || []).map((role) => {

          const Icon = ICONS[role.key] || HeartPulse
          const active = current === role.key
          return (
            <button
              key={role.key}
              onClick={() => onPick(role.key)}
              className={`w-full text-start rounded-2xl border p-3.5 flex items-start gap-3 transition ${
                active ? 'border-primary bg-primary/5' : 'border-slate-200 bg-white hover:border-primary/40'
              }`}
            >
              <span className={`shrink-0 w-9 h-9 rounded-xl grid place-items-center ${active ? 'bg-primary text-white' : 'bg-primary/10 text-primary'}`}>
                <Icon size={17} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-display font-bold text-[13.5px] text-[#10221f]">{role.label}</span>
                <span className="block text-[11.5px] text-slate-500 mt-0.5 leading-relaxed">{role.desc}</span>
              </span>
              {active ? <Check size={17} className="text-primary shrink-0 mt-1" /> : null}
            </button>
          )
        })}
      </div>

      <p className="mt-3 text-[11.5px] text-slate-500 leading-relaxed px-1">
        الأدوار الحقيقية: صاحب التطبيق (أدمن) هو الوحيد اللي بيضيف الأعضاء ويسند الأدوار — مدير جناح / طبيب / تمريض.
        وضع الزائر بيشتغل على بيانات تجريبية في الذاكرة فقط: تقدر تضيف وتعدّل براحتك ومفيش أي حاجة بتتحفظ أو بتلمس
        ملفات المرضى الحقيقيين.
      </p>

      {onBackToLogin ? (
        <button
          onClick={onBackToLogin}
          className="mt-4 w-full h-11 rounded-2xl bg-white border border-slate-200 text-slate-700 font-semibold text-[13px] inline-flex items-center justify-center gap-2"
        >
          <LogIn size={15} /> رجوع لتسجيل الدخول
        </button>
      ) : null}
    </Sheet>
  )
}
