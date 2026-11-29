import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  LogOut, Users2, ShieldCheck, HeartPulse, RefreshCw, Info, Activity, ArrowLeftRight,
  MessageSquare, UserCheck, Lock, ClipboardList,
} from 'lucide-react'
import { team } from '../lib/team'
import { useStaff } from '../hooks/useStaff'
import { useWard } from '../hooks/useWard'
import { WARD_ROLES, STAFF_ROLE_OPTIONS } from '../hooks/roles'
import { displayLogin, sessionPhone } from '../hooks/accounts'
import { SectionTitle } from '../components/ui'
import SwitchAccount from '../components/SwitchAccount'
import InstallApp from '../components/InstallApp'

const APP_NAME = 'Vitals نبض الرعايه'

const ROLE_NOTES = [
  { label: 'مدير الجناح', body: 'إشراف كامل على الملفات والأدوية والتسليم وسجل النشاط — بدون إضافة أعضاء' },
  { label: 'طبيب', body: 'نظرة شاملة، تنبيهات التدهور، الخطط والتعليمات ووصف الأدوية' },
  { label: 'تمريض', body: 'تسجيل مريض جديد، العلامات الحيوية، حاسبة الجرعات، سجل السوائل، الأوامر الطبية، وتسليم الشفت' },
  { label: 'مريض', body: 'صفحة «حالتي» المبسطة: تأكيد الجرعة، رفع التحاليل، المواعيد، التقييم اليومي، وزر الطوارئ' },
]

export default function More({ onSignOut, onRefresh, onOpenSwitch, onRoleSwitched, patientMode }) {
  const staff = useStaff()
  const { patients, vitals, active } = useWard()
  const [busy, setBusy] = useState(false)

  const isPatient = patientMode || !!staff.isPatient
  const canManageTeam = !!staff.owner && !staff.demo && !staff.viewing
  // التبديل بين حسابات نفس الرقم — مش في وضع العرض ولا في الجناح التجريبي.
  const myPhone = sessionPhone(staff.member)
  const myRole = staff.member?.role || (isPatient ? 'patient' : '')
  const canSwitchAccounts = !staff.owner && !staff.demo && !staff.viewing && !!myPhone

  function openTeam() {
    if (!canManageTeam) return
    team.openAdmin({ roles: WARD_ROLES, userRoles: STAFF_ROLE_OPTIONS })
  }

  if (isPatient) {
    return (
      <div className="space-y-4 max-w-2xl mx-auto w-full">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#10221f]">حسابي</h1>
          <p className="text-[12.5px] text-slate-500 mt-0.5">بياناتك وروابطك السريعة</p>
        </div>

        <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-5 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary text-white grid place-items-center font-display font-extrabold text-xl">
            {(staff.name || '؟').slice(0, 1)}
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-[16px] text-[#10221f] truncate">{staff.name || 'مريض'}</p>
            <p className="text-[12px] text-slate-500 mt-0.5">
              {staff.roleLabel || 'مريض'}
              {myPhone ? ` • ${myPhone}` : ''}
            </p>
          </div>
        </section>

        {canSwitchAccounts ? (
          <section>
            <SectionTitle>حسابات على نفس الرقم</SectionTitle>
            <SwitchAccount phone={myPhone} currentRole={myRole} onSwitched={onRoleSwitched} />
            <p className="mt-2 text-[11px] text-slate-500 leading-relaxed px-1">
              نفس الرقم ممكن يكون عليه حساب مريض وحساب تمريض — كل واحد بكلمة مروره.
            </p>
          </section>
        ) : null}

        <section className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
          <Link to="/me/appointments" className="px-4 py-3.5 flex items-center gap-3 hover:bg-black/[.02] transition">
            <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary grid place-items-center"><Activity size={17} /></span>
            <span className="flex-1">
              <span className="block font-semibold text-[13.5px] text-[#10221f]">مواعيدي وتجهيز التحاليل</span>
              <span className="block text-[11px] text-slate-500 mt-0.5">المواعيد القادمة وتعليمات الصيام والتجهيز</span>
            </span>
          </Link>
          <Link to="/me/chat" className="px-4 py-3.5 flex items-center gap-3 hover:bg-black/[.02] transition">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 grid place-items-center"><MessageSquare size={17} /></span>
            <span className="flex-1">
              <span className="block font-semibold text-[13.5px] text-[#10221f]">محادثة حالتي</span>
              <span className="block text-[11px] text-slate-500 mt-0.5">الطبيب والممرض في محادثة واحدة</span>
            </span>
          </Link>
        </section>

        <section>
          <SectionTitle>التطبيق على الهاتف</SectionTitle>
          <InstallApp />
        </section>

        <section className="rounded-3xl bg-[#f0f2ef] border border-black/5 p-4 flex gap-3">
          <Lock size={17} className="text-slate-500 shrink-0 mt-0.5" />
          <p className="text-[12px] text-slate-600 leading-relaxed">
            صفحتك تعرض ملفك أنت فقط. لو رقمك أو رقم ملفك اتغيّر، كلّم فريق التمريض لتحديثه.
          </p>
        </section>

        <button
          onClick={async () => { setBusy(true); try { await onSignOut() } finally { setBusy(false) } }}
          disabled={busy}
          className="w-full h-12 rounded-2xl bg-white border border-rose-200 text-rose-600 font-display font-bold text-[14px] inline-flex items-center justify-center gap-2 active:scale-[.99] transition disabled:opacity-50"
        >
          <LogOut size={17} /> {busy ? 'جارٍ الخروج…' : 'تسجيل الخروج'}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#10221f]">إعدادات الفريق</h1>
        <p className="text-[12.5px] text-slate-500 mt-0.5">حسابك، أعضاء الفريق، وأدوارهم</p>
      </div>

      <section className="rounded-3xl bg-white border border-black/5 shadow-sm p-5 flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-primary text-white grid place-items-center font-display font-extrabold text-xl">
          {(staff.name || '؟').slice(0, 1)}
        </div>
        <div className="min-w-0">
          <p className="font-display font-bold text-[16px] text-[#10221f] truncate">{staff.name || 'عضو الفريق'}</p>
          <p className="text-[12px] text-slate-500 mt-0.5">
            {staff.roleLabel || (staff.owner ? 'مالك التطبيق' : 'عضو فريق')}
            {myPhone ? ` • ${myPhone}` : ''}
          </p>
        </div>
        {staff.owner ? (
          <span className="ms-auto shrink-0 inline-flex items-center gap-1 text-[10.5px] font-bold text-primary bg-primary/10 rounded-full px-2.5 py-1">
            <ShieldCheck size={12} /> مالك التطبيق
          </span>
        ) : null}
      </section>

      {canSwitchAccounts ? (
        <section>
          <SectionTitle>حسابات على نفس الرقم</SectionTitle>
          <SwitchAccount phone={myPhone} currentRole={myRole} onSwitched={onRoleSwitched} />
          <p className="mt-2 text-[11px] text-slate-500 leading-relaxed px-1">
            لو الرقم ده مسجل بأكتر من دور (تمريض وطبيب ومريض)، كل حساب بيدخل بكلمة مروره هو —
            والرقم مش هتكتبه تاني.
          </p>
        </section>
      ) : null}

      {staff.canSwitch ? (
        <section>
          <SectionTitle>وضع العرض</SectionTitle>
          <button
            onClick={onOpenSwitch}
            className="w-full rounded-3xl bg-white border border-black/5 shadow-sm p-4 flex items-center gap-3 text-start hover:border-primary/40 transition"
          >
            <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary grid place-items-center shrink-0">
              <ArrowLeftRight size={18} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-display font-bold text-[13.5px] text-[#10221f]">
                اعرض التطبيق كـ {staff.demo ? 'زائر' : staff.viewing ? staff.roleLabel : 'أدمن'}
              </span>
              <span className="block text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                بدّل بين أدمن / مدير جناح / طبيب / ممرض / زائر — للشرح من غير ما تسجّل خروج
              </span>
            </span>
          </button>
        </section>
      ) : null}

      <section>
        <SectionTitle>إدارة من يدخل التطبيق</SectionTitle>
        <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
          <button
            onClick={openTeam}
            disabled={!canManageTeam}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-start disabled:opacity-50 hover:bg-black/[.02] transition"
          >
            <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary grid place-items-center"><Users2 size={17} /></span>
            <span className="flex-1">
              <span className="block font-semibold text-[13.5px] text-[#10221f]">أعضاء الفريق والأدوار</span>
              <span className="block text-[11px] text-slate-500 mt-0.5">
                {canManageTeam
                  ? 'كل واحد بيسجّل ويختار طبيب أو تمريض بنفسه — وأنت من يغيّر الدور أو يوقف حساب'
                  : staff.demo || staff.viewing
                    ? 'غير متاح في وضع العرض ده — ارجع لحسابك للتعديل'
                    : 'صاحب التطبيق فقط هو من يضيف الأعضاء ويسند الأدوار'}
              </span>
            </span>
          </button>
          <Link to="/messages" className="px-4 py-3.5 flex items-center gap-3 hover:bg-black/[.02] transition">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 grid place-items-center"><MessageSquare size={17} /></span>
            <span className="flex-1">
              <span className="block font-semibold text-[13.5px] text-[#10221f]">رسائل الفريق</span>
              <span className="block text-[11px] text-slate-500 mt-0.5">تواصل مباشر بين التمريض والأطباء</span>
            </span>
          </Link>
          {staff.perms?.audit ? (
            <Link to="/activity" className="px-4 py-3.5 flex items-center gap-3 hover:bg-black/[.02] transition">
              <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 grid place-items-center"><ClipboardList size={17} /></span>
              <span className="flex-1">
                <span className="block font-semibold text-[13.5px] text-[#10221f]">سجل النشاط</span>
                <span className="block text-[11px] text-slate-500 mt-0.5">مين أضاف أو عدّل إيه وامتى</span>
              </span>
            </Link>
          ) : null}
          <button
            onClick={onRefresh}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-start hover:bg-black/[.02] transition"
          >
            <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 grid place-items-center"><RefreshCw size={17} /></span>
            <span className="flex-1">
              <span className="block font-semibold text-[13.5px] text-[#10221f]">تحديث البيانات</span>
              <span className="block text-[11px] text-slate-500 mt-0.5">إعادة تحميل ملفات المرضى والقراءات</span>
            </span>
          </button>
        </div>
        {canManageTeam ? (
          <p className="mt-2 text-[11.5px] text-slate-500 leading-relaxed px-1">
            أي حد بيسجّل من شاشة الدخول باسمه ورقم موبايله وكلمة سر وبيختار دوره بنفسه: طبيب أو تمريض —
            وبيدخل فورًا. من لوحة الأعضاء (تبويب Users) تقدر تغيّر دور أي حد أو توقفه، وتسند
            «مدير الجناح» بنفسك — الدور ده ما حدش بيختاره لنفسه.
          </p>
        ) : null}
      </section>

      <section>
        <SectionTitle>صلاحيات كل دور</SectionTitle>
        <div className="rounded-3xl bg-white border border-black/5 shadow-sm divide-y divide-black/5 overflow-hidden">
          {ROLE_NOTES.map((r) => (
            <div key={r.label} className="px-4 py-3 flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary grid place-items-center shrink-0">
                <UserCheck size={16} />
              </span>
              <div className="min-w-0">
                <p className="font-display font-bold text-[13px] text-[#10221f]">{r.label}</p>
                <p className="text-[11.5px] text-slate-500 mt-0.5 leading-relaxed">{r.body}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] text-slate-500 leading-relaxed px-1">
          كل قراءة أو ملاحظة أو تسليم بيتسجل باسم صاحبه ومحدش بيعدّل مدخلات غيره،
          وتعديل ملف المريض والأدوية للطبيب ومدير الجناح. الأدمن (صاحب التطبيق) هو الحساب
          الوحيد اللي بيدير الأعضاء والأدوار.
        </p>
      </section>

      <section>
        <SectionTitle>ملخص الجناح</SectionTitle>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { icon: HeartPulse, value: active.length, label: 'مريض نشط' },
            { icon: Activity, value: vitals.length, label: 'قراءة مسجلة' },
            { icon: Users2, value: patients.length, label: 'ملف إجمالي' },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-white border border-black/5 shadow-sm p-3 text-center">
              <s.icon size={16} className="mx-auto text-primary" />
              <p className="font-display font-extrabold text-lg mt-1 leading-none">{s.value}</p>
              <p className="text-[10.5px] text-slate-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-[#f0f2ef] border border-black/5 p-4 flex gap-3">
        <Lock size={17} className="text-slate-500 shrink-0 mt-0.5" />
        <p className="text-[12px] text-slate-600 leading-relaxed">
          بيانات المرضى محفوظة في مساحة فريق الجناح ومقروءة لأعضائه المعتمدين فقط، والحسابات اللي مش على
          الفريق ما بتوصلش لأي ملف. أي مدخل بيتكتب بدون نت بيتحفظ على الجهاز ويتزامن تلقائيًا لما الاتصال يرجع.
        </p>
      </section>

      <section>
        <SectionTitle>التطبيق على الهاتف</SectionTitle>
        <InstallApp />
        <p className="mt-2 text-[11px] text-slate-500 leading-relaxed px-1">
          التثبيت والإشعارات بيشتغلوا على الرابط المنشور للتطبيق من متصفح الهاتف — مش من داخل المعاينة.
        </p>
      </section>

      <section className="rounded-3xl bg-[#f0f2ef] border border-black/5 p-4 flex gap-3">
        <Info size={17} className="text-slate-500 shrink-0 mt-0.5" />
        <p className="text-[12px] text-slate-600 leading-relaxed">
          مؤشرات NEWS2 وMEWS وحالة الحالة في التطبيق أدوات مساعدة للمتابعة السريعة، وليست بديلًا عن
          التقييم السريري أو بروتوكول المستشفى. القرار النهائي دائمًا للطبيب المسؤول.
        </p>
      </section>

      <button
        onClick={async () => {
          setBusy(true)
          try { await onSignOut() } finally { setBusy(false) }
        }}
        disabled={busy}
        className="w-full h-12 rounded-2xl bg-white border border-rose-200 text-rose-600 font-display font-bold text-[14px] inline-flex items-center justify-center gap-2 active:scale-[.99] transition disabled:opacity-50"
      >
        <LogOut size={17} /> {busy ? 'جارٍ الخروج…' : 'تسجيل الخروج'}
      </button>

      <p className="text-center text-[11px] text-slate-400 pb-2">{APP_NAME} • متابعة المرضى والعلامات الحيوية</p>
    </div>
  )
}
