// ضمان الحفظ — كل سطر يكتبه أي حد في التطبيق (قراءة، ملاحظة، رسالة) يوصل
// لقاعدة بيانات التطبيق. لو مساحة الفريق ما وصلتش وقت الدخول بنجيبها وقت
// الحفظ نفسه، ولو النت قطع في اللحظة الحرجة بيدخل طابور المزامنة ويتزامن
// لوحده أول ما الاتصال يرجع — بدل ما الكتابة تضيع.
import { db } from '../lib/db'
import { team } from '../lib/team'
import { outbox } from '../lib/outbox'

let cachedGroup = null

// مساحة بيانات التطبيق: نستخدم اللي معانا، وإلا نجيبها من السيرفر لحظة الحفظ.
export async function resolveGroup(groupId) {
  if (groupId) {
    cachedGroup = groupId
    return groupId
  }
  if (cachedGroup) return cachedGroup
  try {
    const gid = await team.usersGroupId()
    if (gid) cachedGroup = gid
    return gid || null
  } catch {
    return null
  }
}

// هل الفشل بسبب الشبكة (نستحق نحفظه في الطابور) ولا السيرفر رفض الكتابة؟
// رفض الصلاحيات أو التحقق بيرجع حالة/كود من السيرفر — ده مش عذر للتخزين المحلي،
// لازم يظهر للمستخدم بصراحة.
function looksOffline(e) {
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  } catch { /* ignore */ }
  if (!e) return true
  if (e.code === 'outbox_full') return false
  if (e.status || e.code) return false
  return true
}

/**
 * يكتب سطر جديد في مجموعة مشتركة بضمان الحفظ.
 * @returns {Promise<{ queued: boolean, groupId: string }>}
 */
export async function saveRow(collection, row, opts = {}) {
  const groupId = await resolveGroup(opts.groupId)
  if (!groupId) {
    const err = new Error('group-missing')
    err.say = 'تعذّر تجهيز مساحة البيانات — اسحب للتحديث وحاول تاني'
    throw err
  }
  const write = {
    groupId,
    visibleTo: opts.visibleTo || 'group',
    writableBy: opts.writableBy || 'members',
  }
  try {
    await db.insertShared(collection, row, undefined, write)
    // لو كان فيه طابور متأخر من قبل، نحاول نصرفه بدل ما يستنى.
    try { if (outbox.status().pending > 0) void outbox.flush() } catch { /* ignore */ }
    return { queued: false, groupId }
  } catch (e) {
    if (!looksOffline(e)) throw e
    await outbox.insertShared(collection, row, write)
    return { queued: true, groupId }
  }
}
