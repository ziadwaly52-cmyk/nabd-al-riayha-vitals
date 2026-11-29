import { useCallback, useEffect, useState } from 'react'
import { Bell, BellOff, CheckCircle2, Download, Share, Smartphone, AlertTriangle } from 'lucide-react'
import { push } from '../lib/push'
import { useToast } from '../hooks/toast'

// بطاقة «ثبّت التطبيق على هاتفك» + تفعيل الإشعارات.
// كل الحالة بتتقري من المنصة وقت العرض: هل التطبيق متثبّت؟ هل المتصفح عارض التثبيت؟
// وزر التثبيت بيستخدم نافذة التثبيت الأصلية بتاعة المتصفح (مش صورة ولا شرح).

function readState() {
  let canInstall = false
  let installed = false
  let ios = false
  let permission = 'default'
  try {
    canInstall = push.canInstall()
    installed = push.isInstalled()
    ios = push.isIOS()
    permission = push.getPermission()
  } catch {
    /* أجهزة قديمة: نسيب القيم الافتراضية */
  }
  return { canInstall, installed, ios, permission }
}

export default function InstallApp() {
  const toast = useToast()
  const [s, setS] = useState(readState)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  const refresh = useCallback(() => setS(readState()), [])

  // المتصفح ممكن يعرض التثبيت بعد ما الشاشة تكون ظاهرة — بنستنى الحدث ونحدّث.
  useEffect(() => {
    const onBefore = () => refresh()
    const onInstalled = () => {
      refresh()
      toast.push({ tone: 'sent', title: 'تم تثبيت التطبيق', body: 'افتحه من الأيقونة على شاشتك الرئيسية' })
    }
    window.addEventListener('beforeinstallprompt', onBefore)
    window.addEventListener('appinstalled', onInstalled)
    refresh()
    return () => {
      window.removeEventListener('beforeinstallprompt', onBefore)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [refresh, toast])

  async function install() {
    setBusy(true)
    setNote('')
    try {
      const outcome = await push.promptInstall()
      if (outcome === 'accepted') {
        toast.push({ tone: 'sent', title: 'تم تثبيت التطبيق', body: 'هتلاقي أيقونته على شاشتك الرئيسية' })
      } else if (outcome === 'dismissed') {
        setNote('التثبيت اتلغى — تقدر تجرّب تاني في أي وقت.')
      } else {
        setNote('المتصفح ده مش بيسمح بفتح نافذة التثبيت من جوه الصفحة. استخدم قائمة المتصفح: «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».')
      }
    } finally {
      setBusy(false)
      refresh()
    }
  }

  async function enableNotifications() {
    setBusy(true)
    setNote('')
    try {
      const perm = await push.requestPermission()
      if (perm === 'granted') {
        await push.subscribe()
        toast.push({ tone: 'sent', title: 'الإشعارات اتفعّلت', body: 'هتوصلك تنبيهات الرسائل والمواعيد' })
      } else if (perm === 'denied') {
        setNote('الإشعارات مرفوضة من إعدادات المتصفح. افتح إعدادات الموقع في المتصفح واسمح بالإشعارات.')
      } else {
        setNote('لسه ما اتاخدش إذن الإشعارات. اضغط الزر تاني واختار «سماح».')
      }
    } catch {
      setNote('مش قادر أفعّل الإشعارات دلوقتي. جرّب تاني بعد شوية.')
    } finally {
      setBusy(false)
      refresh()
    }
  }

  const permissionLabel =
    s.permission === 'granted' ? 'الإشعارات مفعّلة' : s.permission === 'denied' ? 'الإشعارات مرفوضة' : 'الإشعارات مش مفعّلة'

  return (
    <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-4">
      <div className="flex items-start gap-3">
        <span className={`shrink-0 w-10 h-10 rounded-xl grid place-items-center ${s.installed ? 'bg-emerald-50 text-emerald-600' : 'bg-primary/10 text-primary'}`}>
          {s.installed ? <CheckCircle2 size={18} /> : <Smartphone size={18} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display font-bold text-[13.5px] text-[#10221f]">
            {s.installed ? 'التطبيق مثبّت على هاتفك' : 'ثبّت التطبيق على هاتفك'}
          </p>
          <p className="text-[11.5px] text-slate-500 mt-0.5 leading-relaxed">
            {s.installed
              ? 'بيفتح من الأيقونة زي أي تطبيق — بدون شريط المتصفح، وشاشته كاملة.'
              : 'أيقونة على الشاشة الرئيسية، شاشة كاملة بدون شريط المتصفح، وفتح أسرع في المرة الجاية.'}
          </p>
        </div>
      </div>

      {!s.installed && s.canInstall ? (
        <button
          onClick={install}
          disabled={busy}
          className="mt-3 w-full h-11 rounded-2xl bg-primary text-white font-display font-bold text-[13.5px] inline-flex items-center justify-center gap-2 active:scale-[.99] transition disabled:opacity-50"
        >
          <Download size={16} /> {busy ? 'جارٍ الفتح…' : 'تثبيت التطبيق على الهاتف'}
        </button>
      ) : null}

      {!s.installed && !s.canInstall && s.ios ? (
        <div className="mt-3 rounded-2xl bg-[#f6f7f4] border border-black/5 p-3 space-y-2">
          <p className="text-[11.5px] font-bold text-[#10221f]">على آيفون/آيباد — ٣ خطوات:</p>
          <ol className="text-[11.5px] text-slate-600 leading-relaxed space-y-1.5 list-none">
            <li className="flex gap-2">
              <span className="shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary grid place-items-center text-[10.5px] font-bold">1</span>
              افتح رابط التطبيق في متصفح Safari (لو فاتحه من جوه تطبيق تاني، اضغط «فتح في Safari»).
            </li>
            <li className="flex gap-2">
              <span className="shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary grid place-items-center text-[10.5px] font-bold">2</span>
              اضغط زر المشاركة <Share size={12} className="inline mx-0.5 -mt-0.5" /> في شريط Safari تحت.
            </li>
            <li className="flex gap-2">
              <span className="shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary grid place-items-center text-[10.5px] font-bold">3</span>
              اختار «إضافة إلى الشاشة الرئيسية» ثم «إضافة» — وافتح التطبيق من الأيقونة الجديدة.
            </li>
          </ol>
        </div>
      ) : null}

      {!s.installed && !s.canInstall && !s.ios ? (
        <p className="mt-3 text-[11.5px] text-slate-500 leading-relaxed">
          لو مفيش زر تثبيت فوق: من قائمة المتصفح (⋮) اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».
          ولو فاتح التطبيق من داخل المعاينة، التثبيت بيشتغل من الرابط المنشور على متصفح الهاتف.
        </p>
      ) : null}

      <div className="mt-4 pt-3 border-t border-black/5">
        <div className="flex items-center gap-2 mb-2">
          {s.permission === 'granted' ? <Bell size={15} className="text-emerald-600" /> : <BellOff size={15} className="text-slate-400" />}
          <p className="text-[12.5px] font-bold text-[#10221f]">{permissionLabel}</p>
        </div>
        {s.permission !== 'granted' ? (
          <button
            onClick={enableNotifications}
            disabled={busy}
            className="w-full h-10 rounded-2xl bg-white border border-primary/30 text-primary font-display font-bold text-[12.5px] inline-flex items-center justify-center gap-2 active:scale-[.99] transition disabled:opacity-50"
          >
            <Bell size={15} /> تفعيل إشعارات الرسائل والمواعيد
          </button>
        ) : (
          <p className="text-[11.5px] text-slate-500 leading-relaxed">
            هتوصلك تنبيهات الرسائل وتذكيرات المواعيد حتى لو التطبيق مقفول.
          </p>
        )}
        {s.ios && !s.installed ? (
          <p className="mt-2 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-2 leading-relaxed">
            على آيفون لازم تثبّت التطبيق على الشاشة الرئيسية الأول، وبعدها تفتحه من الأيقونة وتفعّل الإشعارات.
          </p>
        ) : null}
      </div>

      {note ? (
        <p className="mt-2 text-[11.5px] text-slate-600 bg-[#f6f7f4] border border-black/5 rounded-xl px-2.5 py-2 leading-relaxed flex gap-1.5">
          <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-500" /> {note}
        </p>
      ) : null}
    </section>
  )
}
