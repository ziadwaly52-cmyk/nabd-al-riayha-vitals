import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Check, HeartPulse, Sparkles, WifiOff, X } from 'lucide-react'

export const BOT_IMG =
  'https://api.whacka.app/storage/v1/object/public/app-images/848fa9e8-3760-4e43-964f-413b77fc2069/images/ward_bot.png?v=1dedca5273'

function roleKeyOf(session) {
  if (!session) return 'nurse'
  if (session.demo) return 'guest'
  if (session.viewing) return session.viewing
  if (session.owner) return 'owner'
  const r = session.member?.role
  if (r === 'doctor' || r === 'nurse' || r === 'manager') return r
  return 'nurse'
}

const COPY = {
  owner: {
    badge: 'مالك التطبيق',
    lines: [
      'مرحبًا بيك في حياة آمنة ومستقرة 🤍',
      'أنا «نبض» — المساعد اللي جوه التطبيق. أنت صاحب التطبيق: بتشوف كل الملفات والقراءات والتنبيهات.',
      'وأنت وحدك اللي بتضيف الأعضاء وتحدد دور كل واحد: مدير جناح / طبيب / تمريض.',
    ],
    powers: [
      'كل الملفات والقراءات والتنبيهات',
      'إسناد الأدوار وإدارة الأعضاء',
      'سجل النشاط وكل السجلات',
    ],
  },
  manager: {
    badge: 'مدير الجناح',
    lines: [
      'مرحبًا بيك في حياة آمنة ومستقرة 🤍',
      'أنا «نبض». أنت مدير الجناح: إشراف كامل على الملفات والأدوية والتسليم وسجل النشاط.',
      'إضافة الأعضاء وتغيير الأدوار مش من صلاحياتك — دي لصاحب التطبيق وحده.',
    ],
    powers: [
      'إضافة وتعديل ملفات المرضى',
      'مراجعة الأدوية والتسليم وسجل النشاط',
      'متابعة التنبيهات وطلبات المساعدة',
    ],
  },
  doctor: {
    badge: 'طبيب',
    lines: [
      'مرحبًا بيك في حياة آمنة ومستقرة 🤍',
      'أنا «نبض». صفحتك هي صفحة الطبيب: نظرة شاملة على الحالات، وتنبيهات التدهور أو التغيّر المفاجئ.',
      'من عندك بتكتب الخطط والتعليمات للتمريض، وبتوصف الأدوية، وبتوضّح ما تم تسليمه في الشفت.',
    ],
    powers: [
      'نظرة شاملة على الحالات',
      'خطط وتعليمات ووصف أدوية',
      'تنبيهات التدهور والرد السريع',
    ],
  },
  nurse: {
    badge: 'تمريض',
    lines: [
      'مرحبًا بيك في حياة آمنة ومستقرة 🤍',
      'أنا «نبض». صفحتك هي صفحة التمريض: إدخال سريع للعلامات الحيوية وملاحظاتك على الحالة.',
      'معاك إعطاء الأدوية في مواعيدها، وتسليم الشفت، وطلب المساعدة من الطبيب برسالة مباشرة.',
    ],
    powers: [
      'إدخال سريع للعلامات الحيوية',
      'ملاحظات التمريض وإعطاء الأدوية',
      'تسليم الشفت والتواصل مع الطبيب',
    ],
  },
  guest: {
    badge: 'زائر — عرض توضيحي',
    lines: [
      'مرحبًا بيك في حياة آمنة ومستقرة 🤍',
      'أنا «نبض». أنت في وضع الزائر: بيانات تجريبية للشرح فقط.',
      'تقدر تضيف وتعدّل براحتك — مفيش أي حاجة بتتحفظ ولا بتلمس ملفات المرضى الحقيقيين.',
    ],
    powers: [
      'استعراض كل الشاشات',
      'تجربة الإدخال والتنبيهات',
      'لا حفظ ولا تعديل في بيانات حقيقية',
    ],
  },
}

function portalTarget() {
  return document.getElementById('app-shell') || document.body
}

export default function WelcomeBot({ open, session, onClose }) {
  const copy = COPY[roleKeyOf(session)] || COPY.nurse
  const baseLines = Array.isArray(copy.lines) ? copy.lines : []
  const powersList = Array.isArray(copy.powers) ? copy.powers : []
  const name = session?.demo ? 'يا دكتور' : session?.name || ''
  const lines = useMemo(() => {
    const first = baseLines[0] || ''
    const greet = name && !session?.demo ? `${first.split(' 🤍')[0]} ${name} 🤍` : first
    return [greet, ...baseLines.slice(1)]
  }, [baseLines, name, session?.demo])

  const [step, setStep] = useState(0)
  const [typed, setTyped] = useState('')
  const [showPowers, setShowPowers] = useState(false)
  const timer = useRef(null)

  useEffect(() => {
    if (!open) return
    setStep(0)
    setTyped('')
    setShowPowers(false)
  }, [open])

  useEffect(() => {
    if (!open) return
    const full = lines[step] || ''
    setTyped('')
    let i = 0
    clearInterval(timer.current)
    timer.current = setInterval(() => {
      i += 1
      setTyped(full.slice(0, i))
      if (i >= full.length) clearInterval(timer.current)
    }, 22)
    return () => clearInterval(timer.current)
  }, [open, step, lines])

  if (!open) return null

  const last = step >= lines.length - 1

  function next() {
    if (!last) {
      setStep((s) => s + 1)
      return
    }
    onClose?.()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[70] overflow-y-auto bg-[#08211f]"
      style={{ height: 'var(--visual-height, 100dvh)' }}
    >
      <div className="absolute inset-0 ward-grid opacity-40 pointer-events-none" />
      <div className="absolute -top-24 -right-16 w-64 h-64 rounded-full bg-primary/40 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 -left-16 w-56 h-56 rounded-full bg-secondary/25 blur-3xl pointer-events-none" />

      <div className="relative min-h-full flex flex-col px-5 pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 text-white/90 px-3 py-1.5 text-[11px] font-semibold backdrop-blur">
            <Sparkles size={13} /> نبض — المساعد
          </span>
          <button
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 grid place-items-center rounded-full bg-white/10 text-white/80 active:scale-95 transition"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center py-6">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-primary/40 blur-2xl scale-110" />
            <img
              src={BOT_IMG}
              alt="نبض — المساعد"
              className="relative w-36 h-36 md:w-44 md:h-44 object-contain drop-shadow-2xl rise"
            />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-secondary text-white text-[10.5px] font-bold px-3 py-1 whitespace-nowrap shadow-lg">
              {copy.badge}
            </span>
          </div>

          <div className="w-full max-w-md mt-7 rounded-[26px] bg-white/95 backdrop-blur px-5 py-4 shadow-2xl rise">
            <p className="font-display text-[16px] font-bold leading-relaxed text-[#10221f] min-h-[72px]">
              {typed}
              <span className="inline-block w-[2px] h-[16px] align-middle bg-primary animate-pulse ms-0.5" />
            </p>

            {last && showPowers ? (
              <ul className="mt-3 space-y-1.5 border-t border-black/5 pt-3">
                {powersList.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-[12.5px] text-slate-600">
                    <Check size={14} className="text-primary mt-0.5 shrink-0" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {last ? (
            <div className="w-full max-w-md mt-3 grid grid-cols-2 gap-2">
              <button
                onClick={() => setShowPowers((v) => !v)}
                className="h-11 rounded-2xl bg-white/10 border border-white/20 text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[.98] transition"
              >
                <HeartPulse size={15} /> صلاحياتي
              </button>
              <button
                onClick={next}
                className="h-11 rounded-2xl bg-secondary text-white text-[13px] font-display font-bold inline-flex items-center justify-center gap-1.5 shadow-lg shadow-secondary/30 active:scale-[.98] transition"
              >
                يلا نبدأ <ArrowLeft size={16} />
              </button>
            </div>
          ) : (
            <div className="w-full max-w-md mt-3 flex items-center gap-2">
              <div className="flex-1 flex items-center gap-1.5">
                {lines.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${i <= step ? 'bg-secondary flex-1' : 'bg-white/20 w-4'}`}
                  />
                ))}
              </div>
              <button
                onClick={next}
                className="h-11 px-5 rounded-2xl bg-white text-[#0b1f1d] text-[13px] font-display font-bold inline-flex items-center gap-1.5 active:scale-[.98] transition"
              >
                التالي <ArrowLeft size={16} />
              </button>
            </div>
          )}
        </div>

        <p className="relative flex items-center justify-center gap-1.5 text-[10.5px] text-white/50 text-center">
          <WifiOff size={12} /> لو الشبكة قطعت، مدخلاتك بتتحفظ وتتزامن لوحدها أول ما النت يرجع
        </p>
      </div>
    </div>,
    portalTarget()
  )
}

export function BotFab({ onClick }) {
  return (
    <button
      onClick={onClick}
      aria-label="افتح المساعد نبض"
      className="fixed z-30 end-4 bottom-[calc(74px+env(safe-area-inset-bottom,0px))] md:end-8 md:bottom-8 w-14 h-14 rounded-full bg-white shadow-xl shadow-black/15 border border-primary/20 grid place-items-center active:scale-95 transition overflow-hidden"
    >
      <img src={BOT_IMG} alt="" className="w-11 h-11 object-contain" />
    </button>
  )
}
