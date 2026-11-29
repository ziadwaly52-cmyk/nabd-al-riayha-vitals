// ── حسابات التطبيق: (رقم الموبايل + الدور) هو المفتاح ────────────────────────
// الحساب بقى مميزًا بالتركيبة «رقم الموبايل + الدور» مش بالرقم لوحده:
// نفس الرقم يقدر يكون له حساب «مريض» وحساب «تمريض» وحساب «طبيب»، ولكل واحد
// كلمة مرور مستقلة تمامًا. ده بيتعمل عن طريق إن اسم الدخول (handle) اللي
// بيتسجل في السيرفر = الرقم متبوع بالدور: 0551234567_patient.
//
// الرقم لوحده هو اللي المستخدم بيكتبه في الشاشة؛ بنضيف عليه الدور هنا في مكان
// واحد، عشان التسجيل والدخول والتبديل بين الحسابات يستخدموا نفس القيمة بالظبط.
//
// وفي نفس الملف: سجل الحسابات المعروفة على الجهاز (بدون أي كلمة مرور — بصمة
// مشفّرة فقط) عشان نقدر نمنع نفس كلمة المرور لدورين، ونعرض «التبديل إلى
// حساب المريض/التمريض» من غير ما نطلب الرقم تاني.

import { team } from '../lib/team'
import { roleLabelOf } from './roles'

const ACCOUNTS_KEY = 'nabd-accounts'
const LAST_PHONE_KEY = 'nabd-last-phone'

// الأدوار اللي بيدخل بها الناس التطبيق (أدوار الحساب الشخصي).
export const ACCOUNT_ROLES = [
  { name: 'doctor', label: 'طبيب' },
  { name: 'nurse', label: 'تمريض' },
  { name: 'patient', label: 'مريض' },
]

const ROLE_NAMES = ACCOUNT_ROLES.map((r) => r.name)

// ٠-٩ و ۰-۹ تتكتب زي 0-9، وبعد كده أرقام بس: المسافات و+ و- مش جزء من الرقم.
export function phoneDigits(v) {
  return String(v ?? '')
    .replace(/[٠-٩۰-۹]/g, (d) => {
      const c = d.charCodeAt(0)
      return String(c - (c >= 0x06f0 ? 0x06f0 : 0x0660))
    })
    .replace(/\D/g, '')
}

// اسم الدخول اللي بيتسجل في السيرفر: الرقم_الدور
export function accountHandle(phone, role) {
  const digits = phoneDigits(phone)
  if (!digits) return ''
  return role ? `${digits}_${role}` : digits
}

// عكس العملية: من اسم الدخول نعرف الرقم والدور.
// الحسابات القديمة اللي اتسجلت قبل فصل الأدوار اسم دخولها = الرقم فقط.
export function parseHandle(handle) {
  const raw = String(handle ?? '').trim().toLowerCase()
  if (!raw) return null
  const m = /^([0-9]+)[_\-.]([a-z]{3,20})$/.exec(raw)
  if (m && ROLE_NAMES.concat(['manager', 'admin', 'member']).includes(m[2])) {
    return { phone: m[1], role: m[2], legacy: false }
  }
  const digits = phoneDigits(raw)
  if (digits) return { phone: digits, role: null, legacy: /^[0-9]+$/.test(raw) }
  return null
}

// الرقم اللي بيتعرض للواحد في الشاشة (من غير لاحقة الدور).
export function displayLogin(handle) {
  const p = parseHandle(handle)
  return p ? p.phone : String(handle ?? '')
}

// رقم الموبايل بتاع الجلسة الحالية: من اسم الدخول، أو آخر رقم اتسجل على الجهاز.
export function sessionPhone(member) {
  const fromHandle = parseHandle(member?.handle)?.phone
  return fromHandle || lastPhone()
}

export function lastPhone() {
  try { return localStorage.getItem(LAST_PHONE_KEY) || '' } catch { return '' }
}

export function setLastPhone(phone) {
  const digits = phoneDigits(phone)
  if (!digits) return
  try { localStorage.setItem(LAST_PHONE_KEY, digits) } catch {}
}

// ── سجل الحسابات على الجهاز ─────────────────────────────────────────────────
// { "0551234567": { lastRole, roles: { nurse: { name, hash, legacy } } } }
// مفيش كلمة مرور هنا: بنخزن بصمة SHA-256 عشان نقارن بيها بس.
function readRegistry() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY)
    const obj = raw ? JSON.parse(raw) : {}
    return obj && typeof obj === 'object' ? obj : {}
  } catch { return {} }
}

function writeRegistry(all) {
  try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(all)) } catch {}
}

async function passwordHash(phone, password) {
  const text = `nabd|${phoneDigits(phone)}|${String(password ?? '')}`
  try {
    if (!globalThis.crypto?.subtle) return ''
    const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
  } catch { return '' }
}

export function rememberAccount(phone, role, { name, hash, legacy } = {}) {
  const digits = phoneDigits(phone)
  if (!digits || !role) return
  const all = readRegistry()
  const row = all[digits] && typeof all[digits] === 'object' ? all[digits] : { roles: {} }
  const roles = row.roles && typeof row.roles === 'object' ? row.roles : {}
  const prev = roles[role] || {}
  roles[role] = {
    name: name || prev.name || '',
    hash: hash || prev.hash || '',
    legacy: typeof legacy === 'boolean' ? legacy : !!prev.legacy,
  }
  all[digits] = { lastRole: role, roles }
  writeRegistry(all)
}

// بعد أي دخول ناجح: نتأكد إن الحساب مسجل على الجهاز، ونحدّث اسمه وبصمة كلمة مروره.
export async function rememberCredential({ phone, role, password, name, legacy }) {
  const digits = phoneDigits(phone)
  if (!digits || !role) return
  const hash = await passwordHash(digits, password)
  rememberAccount(digits, role, { name, hash, legacy })
  setLastPhone(digits)
}

// آخر دور اتفتح بيه نفس الرقم على الجهاز (لتلميح شاشة الدخول).
export function lastRoleFor(phone) {
  const row = readRegistry()[phoneDigits(phone)]
  return ROLE_NAMES.includes(row?.lastRole) ? row.lastRole : null
}

export function accountEntry(phone, role) {
  const digits = phoneDigits(phone)
  const row = readRegistry()[digits]
  return row?.roles?.[role] || null
}

// كل الأدوار المسجلة لنفس الرقم على الجهاز ده — للتبديل السريع بين الحسابات.
export function accountsForPhone(phone) {
  const digits = phoneDigits(phone)
  const row = readRegistry()[digits]
  if (!row?.roles) return []
  return Object.keys(row.roles)
    .filter((r) => ROLE_NAMES.includes(r))
    .map((r) => ({ role: r, label: roleLabelOf(r), name: row.roles[r]?.name || '' }))
}

// هل كلمة المرور دي مستخدمة في دور تاني لنفس الرقم؟ بيرجع اسم الدور المتطابق أو null.
export async function conflictedRole(phone, role, password) {
  const digits = phoneDigits(phone)
  const row = readRegistry()[digits]
  if (!row?.roles) return null
  const others = Object.keys(row.roles).filter((r) => r !== role && row.roles[r]?.hash)
  if (!others.length) return null
  const hash = await passwordHash(digits, password)
  if (!hash) return null
  const hit = others.find((r) => row.roles[r].hash === hash)
  return hit || null
}

// ── الدخول ──────────────────────────────────────────────────────────────────
function isBadCredentials(err) {
  const status = err && typeof err.status === 'number' ? err.status : 0
  return status === 401 && (err.code || '') !== 'GATED'
}

function roleMismatch(actualRole) {
  const e = new Error('role mismatch')
  e.code = 'ROLE_MISMATCH'
  e.actualRole = actualRole || ''
  return e
}

// دخول بدور محدد: بنجرب اسم الدخول الجديد (الرقم_الدور)، ولو ما لقيناه بنجرب
// شكل الحسابات القديمة (الرقم فقط) — عشان اللي سجل قبل التحديث ما يتقفلش عليه.
export async function loginForRole({ phone, role, password }) {
  const digits = phoneDigits(phone)
  if (!digits) {
    const e = new Error('phone required'); e.code = 'PHONE_REQUIRED'; throw e
  }
  const compound = accountHandle(digits, role)
  const known = accountEntry(digits, role)
  const order = []
  if (known?.legacy) order.push(digits)
  order.push(compound)
  if (!known) order.push(digits)

  let firstError = null
  for (const handle of order) {
    try {
      const res = await team.login({ handle, password })
      if (!res?.user?.id) {
        const e = new Error('empty'); e.code = 'EMPTY'; throw e
      }
      // الحساب القديم ممكن يكون بدور مختلف: منسجلوش بالدور الغلط، بنقول للواحد.
      if (res.role && res.role !== role) {
        try { team.logout() } catch {}
        throw roleMismatch(res.role)
      }
      await rememberCredential({
        phone: digits,
        role,
        password,
        name: res.user.displayName || '',
        legacy: handle === digits,
      })
      return res
    } catch (err) {
      if (err?.code === 'ROLE_MISMATCH') throw err
      if (!firstError) firstError = err
      // الشبكة أو حد المحاولات: محاولة تانية مش هتفيد، وبتاكل من حد المحاولات.
      if (!isBadCredentials(err)) throw err
    }
  }
  throw firstError || Object.assign(new Error('login failed'), { status: 401 })
}

// تسجيل حساب جديد بدور محدد (نفس الدور لنفس الرقم مستحيل، والدور بيتثبت من أول مرة).
export async function signUpWithRole({ phone, role, password, displayName }) {
  const digits = phoneDigits(phone)
  const handle = accountHandle(digits, role)
  const res = await team.signUp({ handle, password, displayName, role })
  if (res?.pending) {
    // لسه مستني موافقة: بنفتكر الرقم عشان الدخول بعد كده يبقى أسهل.
    rememberAccount(digits, role, { name: displayName || '' })
    setLastPhone(digits)
    return res
  }
  await rememberCredential({
    phone: digits,
    role,
    password,
    name: displayName || res?.user?.displayName || '',
    legacy: false,
  })
  return res
}
