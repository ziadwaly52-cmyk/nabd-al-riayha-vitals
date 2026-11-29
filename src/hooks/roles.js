// الأدوار التي يمكن أن يحملها عضو في فريق الجناح.
// صاحب التطبيق (مالك التطبيق) ليس من هذه الأدوار: حسابه واحد فقط، وهو الأعلى دائمًا.
// مدير الجناح يُسنَد من صاحب التطبيق وحده، ويملك إشرافًا كاملًا على الملفات والسجلات
// من غير أن يضيف أعضاء أو يغيّر أدوارًا.
export const WARD_ROLES = [
  { name: 'manager', label: 'مدير الجناح', powers: ['read', 'write'] },
  { name: 'doctor', label: 'طبيب', powers: ['read', 'write'] },
  { name: 'nurse', label: 'تمريض', powers: ['read', 'write'] },
]

// الأدوار اللي أي حد يقدر يختارها بنفسه وقت التسجيل من شاشة الدخول:
// الطبيب، التمريض، والمريض. مدير الجناح مش منها — ده صاحب التطبيق وحده اللي بيسنده.
export const SIGNUP_ROLES = [
  { name: 'doctor', label: 'طبيب' },
  { name: 'nurse', label: 'تمريض' },
  { name: 'patient', label: 'مريض' },
]

// الأدوار اللي تظهر لصاحب التطبيق في لوحة الأعضاء (تبويب Users) — كل الأدوار
// بما فيها مدير الجناح، لأن صاحب التطبيق هو الوحيد اللي بيسندها.
export const STAFF_ROLE_OPTIONS = [
  ...WARD_ROLES.map((r) => ({ name: r.name, label: r.label })),
  { name: 'patient', label: 'مريض' },
]

// مقاعد قديمة بأسماء أدوار لم يبق منها شيء في القائمة الحالية.
const LEGACY_ROLES = {
  member: 'عضو فريق (دور سابق)',
  admin: 'عضو فريق (دور سابق)',
}

// ── تثبيت الدور على الجهاز ────────────────────────────────────────────────
// الدور بيتحدد من السيرفر وقت التسجيل أول مرة. لو الشبكة قطعت أو الدور لسه
// ما وصلش، بنفتكر آخر دور اتثبت على الجهاز عشان الواحد يفضل داخل على شاشته
// بدل ما يتقفل عليه. ده مجرد تلميح للواجهة — الصلاحيات الحقيقية على السيرفر.
const ROLE_CACHE_KEY = 'nabd-role-cache'

function readAll() {
  try {
    const raw = localStorage.getItem(ROLE_CACHE_KEY)
    const obj = raw ? JSON.parse(raw) : {}
    return obj && typeof obj === 'object' ? obj : {}
  } catch { return {} }
}

export function rememberRole(userId, role, name) {
  if (!userId || !role) return
  try {
    const all = readAll()
    all[userId] = { role, name: name || all[userId]?.name || '' }
    localStorage.setItem(ROLE_CACHE_KEY, JSON.stringify(all))
  } catch {}
}

export function cachedRole(userId) {
  if (!userId) return null
  const row = readAll()[userId]
  return row && row.role ? row : null
}

export function roleLabelOf(role) {
  if (role === 'patient') return 'مريض'
  const found = WARD_ROLES.find((r) => r.name === role)
  if (found) return found.label
  return LEGACY_ROLES[role] || role || ''
}

export function isManagerRole(role) {
  return role === 'manager'
}

// الأدوار التي يعرضها «وضع العرض» لصاحب التطبيق وحده — للشرح من غير تسجيل خروج.
export const VIEW_ROLES = [
  {
    key: 'owner',
    label: 'صاحب التطبيق (أدمن)',
    short: 'أدمن',
    desc: 'كل شيء: الملفات، السجلات، إسناد مدير الجناح، وإدارة أعضاء الفريق',
  },
  {
    key: 'manager',
    label: 'مدير الجناح',
    short: 'مدير الجناح',
    desc: 'إشراف كامل على الملفات والأدوية والتسليم — بدون إضافة أعضاء',
  },
  {
    key: 'doctor',
    label: 'طبيب',
    short: 'طبيب',
    desc: 'أوامر طبية للممرض، ملخص الحالة، ورسم بياني للعلامات الحيوية',
  },
  {
    key: 'nurse',
    label: 'ممرض',
    short: 'ممرض',
    desc: 'مهام الأوامر الطبية، حاسبة الجرعات، سجل السوائل، والملاحظات بالوقت',
  },
  {
    key: 'patient',
    label: 'مريض',
    short: 'مريض',
    desc: 'صفحة «حالتي» المبسطة: الأدوية، التحاليل، المواعيد، وزر الطوارئ',
  },
  {
    key: 'guest',
    label: 'زائر (بيانات تجريبية)',
    short: 'زائر',
    desc: 'استعراض فقط على بيانات وهمية لا تُحفظ — للأدمن وحده',
  },
]

const NONE = {
  addPatient: false,
  editPatient: false,
  addVitals: false,
  addNote: false,
  prescribe: false,
  giveMeds: false,
  handover: false,
  audit: false,
  manageTeam: false,
  assignRoles: false,
  createOrder: false,
  commentLab: false,
  self: false,
}

const PERMS = {
  // صاحب التطبيق — الحساب الوحيد الذي يضيف الأعضاء ويسند الأدوار.
  owner: {
    addPatient: true, editPatient: true, addVitals: true, addNote: true,
    prescribe: true, giveMeds: true, handover: true, audit: true,
    manageTeam: true, assignRoles: true, createOrder: true, commentLab: true, self: false,
  },
  // مدير الجناح — إشراف سريري كامل وسجل النشاط، بلا إدارة أعضاء.
  manager: {
    addPatient: true, editPatient: true, addVitals: true, addNote: true,
    prescribe: true, giveMeds: true, handover: true, audit: true,
    manageTeam: false, assignRoles: false, createOrder: true, commentLab: true, self: false,
  },
  // الطبيب — يفتح ويعدّل الملف، يكتب الأوامر الطبية والخطط والتعليمات والأدوية.
  doctor: {
    addPatient: true, editPatient: true, addVitals: true, addNote: true,
    prescribe: true, giveMeds: false, handover: true, audit: false,
    manageTeam: false, assignRoles: false, createOrder: true, commentLab: true, self: false,
  },
  // التمريض — يسجّل مريضًا جديدًا، يقرأ ويكتب الملاحظات، يعطي الدواء،
  // ينفّذ الأوامر الطبية، ويستلم الشفت. بلا وصف أدوية أو تعديل خطط.
  nurse: {
    addPatient: true, editPatient: false, addVitals: true, addNote: true,
    prescribe: false, giveMeds: true, handover: true, audit: false,
    manageTeam: false, assignRoles: false, createOrder: false, commentLab: false, self: false,
  },
  // المريض — يشوف ملفه هو بس (صفحة «حالتي»): يؤكد جرعاته، يرفع تحاليله،
  // يطلب مساعدة أو طوارئ، يقيّم يومه، ويتكلم في محادثة حالته.
  patient: {
    addPatient: false, editPatient: false, addVitals: false, addNote: true,
    prescribe: false, giveMeds: false, handover: false, audit: false,
    manageTeam: false, assignRoles: false, createOrder: false, commentLab: false, self: true,
  },
  // مقاعد قديمة باسم «admin»: نفس صلاحيات مدير الجناح السريرية، بدون إدارة أعضاء.
  admin: {
    addPatient: true, editPatient: true, addVitals: true, addNote: true,
    prescribe: true, giveMeds: true, handover: true, audit: true,
    manageTeam: false, assignRoles: false, createOrder: true, commentLab: true, self: false,
  },
  // مقاعد قديمة: وصول سريري أساسي فقط، ولا إشراف.
  member: {
    addPatient: true, editPatient: false, addVitals: true, addNote: true,
    prescribe: false, giveMeds: true, handover: true, audit: false,
    manageTeam: false, assignRoles: false, createOrder: false, commentLab: false, self: false,
  },
  guest: NONE,
}

export function permsFor(roleKey) {
  return PERMS[roleKey] || NONE
}

export function viewRoleLabel(key) {
  const found = VIEW_ROLES.find((r) => r.key === key)
  return found ? found.short : ''
}

export function isPatientSession(session) {
  if (!session) return false
  if (session.viewing) return session.viewing === 'patient'
  return session.member?.role === 'patient'
}

// عنوان الصفحة الرئيسية حسب الدور — كل دور يبدأ من صفحته.
export function homeTitleFor(session) {
  if (!session) return 'لوحة الجناح'
  if (session.demo) return 'عرض توضيحي — جناح تجريبي'
  if (session.owner && !session.viewing) return 'لوحة صاحب التطبيق'
  if (session.viewing === 'patient') return 'حالتي'
  if (session.viewing === 'nurse') return 'صفحة التمريض'
  if (session.viewing === 'doctor') return 'صفحة الطبيب'
  if (session.viewing === 'manager') return 'لوحة مدير الجناح'
  const role = session.member?.role
  if (role === 'patient') return 'حالتي'
  if (role === 'nurse') return 'صفحة التمريض'
  if (role === 'doctor') return 'صفحة الطبيب'
  if (role === 'manager') return 'لوحة مدير الجناح'
  return 'لوحة الجناح'
}
