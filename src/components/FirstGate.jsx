import { useEffect, useRef, useState } from 'react'
import {
  HeartPulse, Loader2, ShieldCheck, ChevronLeft, Stethoscope, UserRound, BedDouble, Eye, EyeOff,
} from 'lucide-react'
import { auth } from '../lib/auth'
import { team } from '../lib/team'
import { SIGNUP_ROLES, rememberRole, roleLabelOf } from '../hooks/roles'
import {
  ACCOUNT_ROLES, loginForRole, signUpWithRole, conflictedRole, lastRoleFor, phoneDigits,
  accountsForPhone, accountEntry,
} from '../hooks/accounts'

// مفتاح على الجهاز نفسه: بيتفعّل بس بعد ما صاحب التطبيق يدخل بحسابه
// ويتأكد السيرفر إنه هو فعلًا صاحب التطبيق. طول ما الجهاز ده بتاعه،
// خانة «الدخول كمالك» بتظهر فيه؛ على أي جهاز تاني ما بتظهرش خالص.
const OWNER_DOOR_KEY = 'nabd-owner-door'

const ROLE_ICONS = { doctor: Stethoscope, nurse: BedDouble, patient: UserRound }

const WORDS = {
  offline: 'مفيش اتصال بالإنترنت — اتأكد من الشبكة وجرّب تاني.',
  genericError: 'حصلت مشكلة مش متوقعة، جرّب تاني.',
  seatsFull: 'التطبيق وصل للحد الأقصى من الحسابات — كلّم الأدمن.',
  tooManySignups: 'محاولات كتير في وقت قصير — استنى شوية وجرّب تاني.',
  tooManyTries: 'محاولات كتير — استنى شوية وجرّب تاني.',
  usernameTaken: 'الرقم ده مسجّل بالفعل بالدور ده — استخدم «عندي حساب» تدخل بيه.',
  signupsClosed: 'التسجيل محتاج يتفتح من صاحب التطبيق مرة واحدة — جرّب تاني بعد شوية أو كلّم التمريض.',
  requestsClosed: 'التطبيق مش بيستقبل طلبات جديدة دلوقتي — كلّم الأدمن.',
  wrongPassword: 'الرقم أو كلمة المرور مش صح للدور اللي اخترته. لو سجلت قريب واستنيت موافقة، حسابك ممكن يكون لسه ما اتفعلش — كلم الأدمن.',
  wrongPin: 'الرقم أو الرقم السري مش صح للدور اللي اخترته.',
  pendingApproval: 'حسابك لسه مستني موافقة الأدمن.',
  passwordMin: 'كلمة المرور ٦ أحرف على الأقل.',
  pinSix: 'الرقم السري لازم ٦ أرقام.',
}

function words(key) {
  return WORDS[key] || WORDS.genericError
}

// كلمة المرور بتتطهر بنفس الطريقة في التسجيل والدخول بالظبط: المسافات
// الزايدة (لوحة مفاتيح الموبايل بتحطها) أو الأرقام العربية هي أشهر سبب
// لرسالة «كلمة المرور غلط» بعد تسجيل ناجح. دالة واحدة للاتنين = نفس القيمة.
function normSecret(pinMode, value) {
  const raw = String(value ?? '').trim()
  return pinMode ? phoneDigits(raw) : raw
}

// كلمة مرور 6+ حروف، وفي وضع الرقم السري 6 أرقام بالظبط.
function secretProblem(pinMode, value) {
  const v = String(value ?? '')
  if (pinMode) return /^\d{6}$/.test(v) ? null : 'pinSix'
  return v.length >= 6 ? null : 'passwordMin'
}

// سبب رفض السيرفر بكلام عربي واضح، من الحالة/الكود اللي رجعوا.
function teamFailureKey(err, step, pinMode) {
  const status = err && typeof err.status === 'number' ? err.status : 0
  const code = (err && err.code) || ''
  if (!status) return code === 'NETWORK' || code === 'TIMEOUT' ? 'offline' : 'genericError'
  if (status === 429) {
    if (code === 'QUOTA_EXCEEDED') return 'seatsFull'
    return step === 'signup' ? 'tooManySignups' : 'tooManyTries'
  }
  if (step === 'login') {
    if (status === 401 && code !== 'GATED') return pinMode ? 'wrongPin' : 'wrongPassword'
    if (status === 403 && code === 'FORBIDDEN') return 'pendingApproval'
  }
  if ((step === 'request' || step === 'signup') && status === 409) return 'usernameTaken'
  if (step === 'signup' && status === 403 && code === 'FORBIDDEN') return 'signupsClosed'
  if (step === 'request' && status === 403 && code === 'FORBIDDEN') return 'requestsClosed'
  return 'genericError'
}

const inputBase =
  'w-full h-12 rounded-2xl border border-slate-200 bg-[#fbfbf9] px-4 text-[15px] text-[#10221f] ' +
  'placeholder:text-slate-400 outline-none transition focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10'

export default function FirstGate({ appName, onSignedIn }) {
  // الشاشة الافتراضية لأي حد مش مسجل دخوله = تسجيل الدخول؛ إنشاء حساب خيار تاني.
  const [mode, setMode] = useState('signin') // 'signin' | 'signup'
  const [name, setName] = useState('')
  const [phone, setPhone] = useState(() => {
    try { return localStorage.getItem('nabd-last-phone') || '' } catch { return '' }
  })
  const [password, setPassword] = useState('')
  const [role, setRole] = useState(() => {
    try { return lastRoleFor(localStorage.getItem('nabd-last-phone') || '') || 'patient' } catch { return 'patient' }
  })
  const [busy, setBusy] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [err, setErr] = useState(null)
  const [note, setNote] = useState(null)
  const [pinMode, setPinMode] = useState(false)
  const [cfg, setCfg] = useState(null)
  const [ownerDoor, setOwnerDoor] = useState(() => {
    try { return localStorage.getItem(OWNER_DOOR_KEY) === '1' } catch { return false }
  })
  const [ownerBusy, setOwnerBusy] = useState(false)
  const taps = useRef({ n: 0, t: 0 })

  // الأدوار المعروضة للتسجيل = الأدوار المفتوحة فعلًا على السيرفر (لو الإعداد
  // وصل)؛ لو لأ، بنعرض التلاتة ونخلي السيرفر هو اللي يرد.
  const openRoleNames = Array.isArray(cfg?.signup?.signupRoles) ? cfg.signup.signupRoles : null
  const offeredRoles = openRoleNames && openRoleNames.length
    ? SIGNUP_ROLES.filter((r) => openRoleNames.includes(r.name))
    : SIGNUP_ROLES
  const signupRoles = offeredRoles.length ? offeredRoles : SIGNUP_ROLES
  const chosenRole = signupRoles.some((r) => r.name === role) ? role : signupRoles[0]?.name || 'patient'
  // الدخول: التلاتة دايمًا (الدور جزء من هوية الحساب، مش من إعدادات التسجيل).
  const loginRole = ACCOUNT_ROLES.some((r) => r.name === role) ? role : 'patient'

  useEffect(() => {
    let alive = true
    team
      .config()
      .then((c) => {
        if (!alive) return
        setCfg(c || null)
        setPinMode(c?.loginConfig?.pin === true)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [])

  // ضغط ٥ مرات على شعار التطبيق = الباب بيظهر لحد ما صاحب التطبيق
  // يدخل بحسابه ويتأكد؛ ولو حد تاني دخل منه بيرجع يختفي على طول.
  function tapLogo() {
    const now = Date.now()
    if (now - taps.current.t > 1800) taps.current.n = 0
    taps.current.n += 1
    taps.current.t = now
    if (taps.current.n >= 5) {
      taps.current.n = 0
      setOwnerDoor(true)
      setErr(null)
      setNote(null)
    }
  }

  function switchMode(next) {
    setMode(next)
    setErr(null)
    setNote(null)
    setPassword('')
  }

  // تحويل تلقائي لتسجيل الدخول: الرقم مسجل قبل كده، فمفيش داعي لتسجيل جديد.
  function goSignin(roleToUse, message) {
    if (roleToUse) setRole(roleToUse)
    setMode('signin')
    setPassword('')
    setErr(null)
    setNote(message)
  }

  // الحساب موجود بالفعل (نفس الرقم + نفس الدور): بنحاول ندخله بنفس كلمة المرور
  // اللي كتبها — لو صح بيدخل على طول، ولو لأ بنحوّله لشاشة الدخول.
  async function enterExisting(handle, roleToUse, secret) {
    try {
      const res = await loginForRole({ phone: handle, role: roleToUse, password: secret })
      if (res?.user?.id) {
        rememberRole(res.user.id, res.role || roleToUse, res.user.displayName)
        await onSignedIn?.()
        return true
      }
    } catch {}
    return false
  }

  const alreadyMessage = (r) =>
    `هذا الرقم مسجل بالفعل بدور «${roleLabelOf(r)}» — جارٍ تحويلك لتسجيل الدخول. اكتب كلمة المرور اللي أنشأتها.`

  async function submitSignup(e) {
    e.preventDefault()
    if (busy) return
    setErr(null)
    setNote(null)
    const handle = phoneDigits(phone)
    if (handle.length < 6) { setErr('أدخل رقم موبايل صحيح — ٦ أرقام على الأقل.'); return }
    const secret = normSecret(pinMode, password)
    const problem = secretProblem(pinMode, secret)
    if (problem) { setErr(words(problem)); return }
    setBusy(true)
    try {
      // الرقم + الدور مسجلين على الجهاز ده؟ يبقى مش حساب جديد: ندخله على طول.
      if (accountEntry(handle, chosenRole)) {
        if (await enterExisting(handle, chosenRole, secret)) return
        goSignin(chosenRole, alreadyMessage(chosenRole))
        return
      }
      // نفس الرقم مسموح له بأكتر من دور — بشرط كلمة مرور مختلفة لكل دور.
      const clash = await conflictedRole(handle, chosenRole, secret)
      if (clash) {
        setErr(
          `كلمة المرور دي مستخدمة في حساب «${roleLabelOf(clash)}» بنفس الرقم. ` +
          'يجب استخدام كلمة مرور مختلفة عن كلمة مرور حسابك الآخر.'
        )
        return
      }
      const res = await signUpWithRole({
        phone: handle,
        role: chosenRole,
        password: secret,
        displayName: name.trim(),
      })
      if (res?.pending) {
        setNote('تم إرسال حسابك، ومستني موافقة الأدمن. بعد الموافقة تدخل بنفس الرقم وكلمة السر.')
        setMode('signin')
        return
      }
      // الدور بيتثبت من أول مرة على الجهاز كمان، عشان الدخول بعد كده
      // يفتح شاشته هو مش شاشة تانية.
      if (res?.user?.id) rememberRole(res.user.id, res.role || chosenRole, name.trim() || res.user.displayName)
      await onSignedIn?.()
    } catch (e2) {
      const key = teamFailureKey(e2, 'signup', pinMode)
      // السيرفر قال «الرقم + الدور مسجلين قبل كده»: مفيش تسجيل جديد ولا سجل
      // مكرر — بنجرب ندخله بنفس كلمة السر، ولو ما ظبطتش بنحوّله للدخول.
      if (key === 'usernameTaken') {
        if (await enterExisting(handle, chosenRole, secret)) return
        goSignin(chosenRole, alreadyMessage(chosenRole))
        return
      }
      setErr(words(key))
    } finally {
      setBusy(false)
    }
  }

  async function submitSignin(e) {
    e.preventDefault()
    if (busy) return
    setErr(null)
    setNote(null)
    const handle = phoneDigits(phone)
    if (!handle) { setErr('أدخل رقم الموبايل.'); return }
    const secret = normSecret(pinMode, password)
    if (!secret) { setErr(pinMode ? 'أدخل الرقم السري.' : 'أدخل كلمة المرور.'); return }
    setBusy(true)
    try {
      const res = await loginForRole({ phone: handle, role: loginRole, password: secret })
      if (res?.user?.id) rememberRole(res.user.id, res.role || loginRole, res.user.displayName)
      await onSignedIn?.()
    } catch (e2) {
      // الحساب موجود بس بدور تاني: بنقوله يختار الدور الصح فوق.
      if (e2?.code === 'ROLE_MISMATCH') {
        setErr(`الرقم ده مسجل بدور «${roleLabelOf(e2.actualRole)}» — اختار «${roleLabelOf(e2.actualRole)}» فوق وجرّب تاني.`)
        if (ACCOUNT_ROLES.some((r) => r.name === e2.actualRole)) setRole(e2.actualRole)
        return
      }
      setErr(words(teamFailureKey(e2, 'login', pinMode)))
    } finally {
      setBusy(false)
    }
  }

  async function ownerSignIn() {
    if (ownerBusy) return
    setOwnerBusy(true)
    setErr(null)
    setNote(null)
    try {
      const user = await auth.signIn()
      if (!user) return
      // باب المالك بيتثبت على الجهاز ده بس لو الحساب اللي دخل هو فعلًا
      // صاحب التطبيق. أي حساب تاني بيرجع الباب يختفي ومحدش يشوفه.
      if (import.meta.env.VITE_APP_OWNER_ID && !auth.isAppOwner()) {
        try { localStorage.removeItem(OWNER_DOOR_KEY) } catch {}
        setOwnerDoor(false)
        setErr('الحساب ده مش صاحب التطبيق. سجّل بحسابك العادي من النموذج فوق.')
        return
      }
      try { localStorage.setItem(OWNER_DOOR_KEY, '1') } catch {}
      setOwnerDoor(true)
      rememberRole(user.id, 'owner', user.displayName)
      await onSignedIn?.()
    } catch {
      setErr('مش قادرين نفتح تسجيل دخول المالك دلوقتي، جرّب تاني.')
    } finally {
      setOwnerBusy(false)
    }
  }

  const isSignup = mode === 'signup'
  const rolesToShow = isSignup ? signupRoles : ACCOUNT_ROLES
  const activeRole = isSignup ? chosenRole : loginRole
  // الأدوار التانية المسجلة بنفس الرقم على الجهاز ده (تلميح مش إلزام).
  const otherKnown = phoneDigits(phone).length >= 6
    ? accountsForPhone(phone).filter((a) => a.role !== activeRole)
    : []

  return (
    <div className="h-full overflow-y-auto bg-[rgb(var(--color-bg))]">
      <div className="min-h-full w-full px-4 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] pt-[calc(env(safe-area-inset-top,0px)+1.75rem)]">
        <div className="mx-auto w-full max-w-md">
          <div className="text-center">
            <button
              type="button"
              onClick={tapLogo}
              aria-label={appName}
              className="w-16 h-16 rounded-[22px] bg-primary text-white grid place-items-center mx-auto shadow-lg shadow-primary/25 active:scale-95 transition"
            >
              <HeartPulse size={28} />
            </button>
            {/* العنوان الرئيسي والنبذة التعريفية: نص مقروء بيتعرض قبل تسجيل الدخول
                (اسم التطبيق + وظيفته) وبيوصف التطبيق للقارئ وللبحث. */}
            <h1 className="font-display font-extrabold text-[21px] text-[#10221f] mt-2.5 leading-snug">
              نبض الرعايه Vitals <span className="block text-[14.5px] font-bold text-primary mt-1">متابعة المرضى والعلامات الحيوية</span>
            </h1>
            <p className="text-[12.5px] font-semibold text-slate-500 mt-1.5">
              تنسيق الرعاية التمريضية والطبية — للتمريض والأطباء والمرضى
            </p>
            <p className="text-[11.5px] text-slate-600 mt-2 leading-relaxed max-w-[21rem] mx-auto">
              نبض الرعاية تطبيق تمريض ومتابعة مرضى: سجّل ملفات المرضى وتاريخهم الطبي، وتابع العلامات الحيوية
              (الضغط، النبض، الحرارة، التنفس، تشبع الأكسجين) مع تنبيهات ذكية عند تدهور الحالة، رسم بياني
              لتطور القراءات، مفكرة تسليم الشفت، وتواصل مباشر بين فريق التمريض والطبيب والمريض.
            </p>
            <p dir="ltr" className="text-[11px] text-slate-500 mt-1.5 leading-relaxed max-w-[21rem] mx-auto">
              Vitals — patient monitoring and vital signs tracking app for nurses, doctors and patients:
              patient records, vital signs charts, smart deterioration alerts and shift handover notes.
            </p>
          </div>

          <div className="mt-5 rounded-[26px] bg-white border border-black/[.06] shadow-[0_10px_40px_-24px_rgba(16,34,31,.5)] p-5">
            <h2 className="font-display font-extrabold text-[22px] text-[#10221f]">
              {isSignup ? 'إنشاء حساب' : 'تسجيل الدخول'}
            </h2>
            <p className="text-[12px] text-slate-500 mt-1 leading-relaxed">
              {isSignup
                ? 'اختار دورك، واكتب رقم موبايلك وكلمة مرور خاصة بالدور ده.'
                : 'اختار نوع حسابك، وبعدين رقم الموبايل وكلمة مروره. لو أول مرة تدخل التطبيق، اضغط «إنشاء حساب جديد» تحت.'}
            </p>

            {isSignup && cfg?.signup?.signup === 'invite' ? (
              <p className="mt-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[11.5px] font-semibold px-3.5 py-2.5 leading-relaxed">
                التسجيل لسه مقفول على السيرفر — صاحب التطبيق بيفتحه مرة واحدة من حسابه. جرّب برضه، ولو ما فتحش كلّمه.
              </p>
            ) : null}

            <form onSubmit={isSignup ? submitSignup : submitSignin} className="mt-4 space-y-3.5">
              {isSignup ? (
                <label className="block">
                  <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">
                    الاسم الظاهر <span className="text-slate-400 font-normal">(اختياري)</span>
                  </span>
                  <input
                    className={inputBase}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="اسمك"
                    autoComplete="name"
                    maxLength={40}
                  />
                </label>
              ) : null}

              <div>
                <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  {isSignup ? 'دوري' : 'نوع الحساب'}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {rolesToShow.map((r) => {
                    const Icon = ROLE_ICONS[r.name] || UserRound
                    const active = (isSignup ? chosenRole : loginRole) === r.name
                    return (
                      <button
                        key={r.name}
                        type="button"
                        onClick={() => { setRole(r.name); setErr(null) }}
                        className={`h-[52px] rounded-2xl border text-[12.5px] font-bold inline-flex flex-col items-center justify-center gap-0.5 transition ${
                          active
                            ? 'bg-primary text-white border-primary shadow-md shadow-primary/20'
                            : 'bg-[#fbfbf9] text-slate-600 border-slate-200 hover:border-primary/40'
                        }`}
                      >
                        <Icon size={15} />
                        {r.label}
                      </button>
                    )
                  })}
                </div>
                <p className="text-[10.5px] text-slate-400 mt-1.5 leading-relaxed">
                  {isSignup
                    ? 'الدور بيتثبّت على الحساب من أول مرة، وكل دور بكلمة مرور مستقلة.'
                    : 'لو نفس الرقم له أكتر من حساب، كل حساب بيدخل بكلمة مروره هو.'}
                </p>
                {otherKnown.length ? (
                  <div className="mt-1.5 rounded-xl bg-primary/[.06] border border-primary/20 px-2.5 py-2">
                    <p className="text-[10.5px] font-bold text-primary leading-relaxed">
                      هذا الرقم مسجل بالفعل بدور {otherKnown.map((a) => a.label).join(' · ')} — تقدر تدخل بيه على طول:
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {otherKnown.map((a) => (
                        <button
                          key={a.role}
                          type="button"
                          onClick={() => goSignin(a.role, alreadyMessage(a.role))}
                          className="h-7 rounded-full bg-white border border-primary/30 text-primary text-[10.5px] font-bold px-2.5 active:scale-95 transition"
                        >
                          دخول كـ {a.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <label className="block">
                <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">رقم الموبايل</span>
                <input
                  className={inputBase + ' tracking-[.06em]'}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="مثال: 0551234567"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="auto"
                  maxLength={16}
                />
              </label>

              <label className="block">
                <span className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  {pinMode ? 'الرقم السري' : 'كلمة المرور'}
                  <span className="text-slate-400 font-normal"> — خاصة بالدور ده</span>
                </span>
                <div className="relative">
                  <input
                    className={inputBase + ' pe-12'}
                    type={pinMode ? 'tel' : showPw ? 'text' : 'password'}
                    inputMode={pinMode ? 'numeric' : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={pinMode ? '٦ أرقام' : '٦ أحرف على الأقل'}
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    dir="ltr"
                    maxLength={64}
                  />
                  {!pinMode ? (
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="absolute top-1/2 -translate-y-1/2 end-2 w-9 h-9 grid place-items-center rounded-xl text-slate-400 hover:text-primary transition"
                    >
                      {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  ) : null}
                </div>
              </label>

              {err ? (
                <p className="rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-[12px] font-semibold px-3.5 py-2.5 leading-relaxed">
                  {err}
                </p>
              ) : null}
              {note ? (
                <p className="rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-800 text-[12px] font-semibold px-3.5 py-2.5 leading-relaxed">
                  {note}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-12 rounded-2xl bg-primary text-white font-display font-bold text-[15px] inline-flex items-center justify-center gap-2 active:scale-[.99] transition disabled:opacity-70"
              >
                {busy ? <Loader2 size={17} className="animate-spin" /> : null}
                {busy ? 'لحظة…' : isSignup ? 'إنشاء الحساب والدخول' : `دخول كـ ${roleLabelOf(isSignup ? chosenRole : loginRole)}`}
              </button>
            </form>

            <div className="mt-4 flex items-center gap-2">
              <span className="h-px flex-1 bg-black/5" />
              <span className="text-[10.5px] text-slate-400 font-semibold">
                {isSignup ? 'عندك حساب فعلًا؟' : 'أول مرة معانا؟'}
              </span>
              <span className="h-px flex-1 bg-black/5" />
            </div>
            <button
              type="button"
              onClick={() => switchMode(isSignup ? 'signin' : 'signup')}
              className="mt-2.5 w-full h-11 rounded-2xl bg-white border border-slate-200 text-[13px] font-bold text-[#10221f] inline-flex items-center justify-center gap-1.5 hover:border-primary/50 hover:text-primary active:scale-[.99] transition"
            >
              {isSignup ? 'تسجيل الدخول بحساب موجود' : 'إنشاء حساب جديد'}
              <ChevronLeft size={15} />
            </button>

            {!isSignup ? (
              <p className="mt-2.5 text-center text-[10.5px] text-slate-400 leading-relaxed">
                نسيت كلمة مرور الدور ده؟ كلّم الأدمن يعيد تعيينها.
              </p>
            ) : null}
          </div>

          {ownerDoor ? (
            <div className="mt-4 rounded-[22px] border border-dashed border-primary/35 bg-primary/[.04] p-3.5">
              <p className="text-[10.5px] font-bold text-primary inline-flex items-center gap-1.5">
                <ShieldCheck size={13} /> خاص بصاحب التطبيق فقط
              </p>
              <button
                type="button"
                onClick={ownerSignIn}
                disabled={ownerBusy}
                className="mt-2 w-full h-11 rounded-2xl bg-white border border-primary/30 text-primary font-bold text-[12.5px] inline-flex items-center justify-center gap-2 active:scale-[.99] transition disabled:opacity-70"
              >
                {ownerBusy ? <Loader2 size={15} className="animate-spin" /> : null}
                {ownerBusy ? 'جارٍ الفتح…' : 'الدخول كمالك التطبيق'}
              </button>
              <p className="text-[10px] text-slate-500 mt-1.5 leading-relaxed">
                بحساب Whacka اللي بنيت بيه التطبيق. بعد الدخول تقدر تعرض التطبيق كطبيب أو ممرض
                أو مريض من خانة «وضع العرض»، وتدير أعضاء الفريق.
              </p>
            </div>
          ) : null}

          <p className="mt-5 text-center text-[10.5px] text-slate-400">
            دخولك محمي، وبيانات المرضى بتظهر لناس التطبيق بس.
          </p>
        </div>
      </div>
    </div>
  )
}
