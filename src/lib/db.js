import { createClient } from '@supabase/supabase-js'
import { getAppUserId } from './user'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null

function ensureClient() {
  if (!supabase) {
    const err = new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
    err.say = 'إعدادات قاعدة البيانات غير مكتملة على السيرفر — راجع متغيرات البيئة في Vercel.'
    throw err
  }
  return supabase
}

function makeId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10)
}

function normalizeRow(row) {
  if (!row || typeof row !== 'object') return null
  const payload = row.data && typeof row.data === 'object' ? row.data : {}
  return {
    id: row.id,
    ...payload,
    createdAt: payload.createdAt || row.created_at,
    updatedAt: payload.updatedAt || row.updated_at,
  }
}

function matchesFilterValue(actual, expected) {
  if (expected === undefined) return true
  if (expected === null) return actual === null || actual === undefined
  if (typeof expected === 'object' && !Array.isArray(expected)) {
    if ('eq' in expected) return actual === expected.eq
    if ('ne' in expected) return actual !== expected.ne
    if ('gt' in expected) return actual > expected.gt
    if ('gte' in expected) return actual >= expected.gte
    if ('lt' in expected) return actual < expected.lt
    if ('lte' in expected) return actual <= expected.lte
    if ('in' in expected && Array.isArray(expected.in)) return expected.in.includes(actual)
    if ('between' in expected && Array.isArray(expected.between) && expected.between.length === 2) {
      return actual >= expected.between[0] && actual <= expected.between[1]
    }
  }
  return actual === expected
}

function matchesFilters(item, filters = {}) {
  if (!item || typeof item !== 'object') return false
  if (!filters || typeof filters !== 'object') return true
  return Object.entries(filters).every(([key, val]) => {
    if (key === 'id') return matchesFilterValue(item.id, val)
    return matchesFilterValue(item[key], val)
  })
}

function sortRows(rows, order) {
  const safeRows = Array.isArray(rows) ? rows.filter(Boolean) : []
  if (!order || typeof order !== 'string') return safeRows
  const desc = order.startsWith('-')
  const field = desc ? order.slice(1) : order
  return [...safeRows].sort((a, b) => {
    const av = a?.[field]
    const bv = b?.[field]
    if (av === bv) return 0
    if (av === undefined || av === null) return 1
    if (bv === undefined || bv === null) return -1
    if (av > bv) return desc ? -1 : 1
    if (av < bv) return desc ? 1 : -1
    return 0
  })
}

async function rawSelect(tableName, filters = {}, options = {}) {
  if (!tableName) return []
  const client = ensureClient()
  const { data, error } = await client
    .from('app_data')
    .select('id, collection, data, created_at, updated_at')
    .eq('collection', tableName)
    .order('created_at', { ascending: false })

  if (error) {
    error.say = error.say || 'تحقق من اتصال الإنترنت أو صلاحيات الوصول لقاعدة البيانات.'
    throw error
  }

  let rows = (Array.isArray(data) ? data : [])
    .map(normalizeRow)
    .filter((item) => matchesFilters(item, filters))
  rows = sortRows(rows, options?.order)

  const offset = typeof options?.offset === 'number' && options.offset >= 0 ? options.offset : 0
  const limit = typeof options?.limit === 'number' && options.limit >= 0 ? options.limit : rows.length
  return rows.slice(offset, offset + limit)
}

export const db = {
  async insert(tableName, data, id, options = {}) {
    const client = ensureClient()
    const rowId = id || makeId()
    const now = new Date().toISOString()
    let userId = null
    try {
      userId = getAppUserId()
    } catch {}

    const safeData = data && typeof data === 'object' ? data : {}
    const payload = {
      ...safeData,
      id: rowId,
      ...(userId ? { _createdBy: safeData._createdBy || userId } : {}),
      createdAt: safeData.createdAt || now,
      updatedAt: now,
    }

    const { error } = await client.from('app_data').insert({
      id: rowId,
      collection: tableName,
      data: payload,
      created_at: now,
      updated_at: now,
    })
    if (error) throw error
    return payload
  },

  async insertMany(tableName, rows = [], options = {}) {
    const safeRows = Array.isArray(rows) ? rows : []
    const out = []
    for (const r of safeRows) {
      const customId = options?.idField && r?.[options.idField] ? String(r[options.idField]) : undefined
      out.push(await this.insert(tableName, r, customId, options))
    }
    return out
  },

  async select(tableName, filters = {}, options = {}) {
    return rawSelect(tableName, filters, options)
  },

  async selectAll(tableName, filters = {}, options = {}) {
    return rawSelect(tableName, filters, { ...options, limit: options?.max || 10000 })
  },

  async get(tableName, id) {
    if (!id) return null
    const client = ensureClient()
    const { data, error } = await client
      .from('app_data')
      .select('id, collection, data, created_at, updated_at')
      .eq('collection', tableName)
      .eq('id', id)
      .maybeSingle()

    if (error) throw error
    return normalizeRow(data)
  },

  async update(tableName, id, updates = {}) {
    if (!id) return null
    const client = ensureClient()
    const existing = await this.get(tableName, id)
    if (!existing) return null
    const now = new Date().toISOString()
    const merged = {
      ...existing,
      ...(updates && typeof updates === 'object' ? updates : {}),
      id,
      updatedAt: now,
    }

    const { error } = await client
      .from('app_data')
      .update({
        data: merged,
        updated_at: now,
      })
      .eq('collection', tableName)
      .eq('id', id)

    if (error) throw error
    return merged
  },

  async delete(tableName, id) {
    if (!id) return false
    const client = ensureClient()
    const { error } = await client
      .from('app_data')
      .delete()
      .eq('collection', tableName)
      .eq('id', id)

    if (error) throw error
    return true
  },

  async upsert(tableName, data, id, options = {}) {
    const safeData = data && typeof data === 'object' ? data : {}
    const rowId = id || safeData.id || makeId()
    const existing = await this.get(tableName, rowId)
    if (existing) {
      return this.update(tableName, rowId, safeData)
    }
    return this.insert(tableName, safeData, rowId, options)
  },

  async insertShared(tableName, data, id, options) {
    return this.insert(tableName, data, id, options)
  },

  async insertManyShared(tableName, rows, options) {
    return this.insertMany(tableName, rows, options)
  },

  async selectShared(tableName, filters = {}, options = {}) {
    return this.select(tableName, filters, options)
  },

  async selectAllShared(tableName, filters = {}, options = {}) {
    return this.selectAll(tableName, filters, options)
  },

  async getShared(tableName, id) {
    return this.get(tableName, id)
  },

  async updateShared(tableName, id, data) {
    return this.update(tableName, id, data)
  },

  async deleteShared(tableName, id) {
    return this.delete(tableName, id)
  },

  async upsertShared(tableName, data, id, options) {
    return this.upsert(tableName, data, id, options)
  },

  async count(tableName, filters = {}) {
    const rows = await rawSelect(tableName, filters, {})
    return Array.isArray(rows) ? rows.length : 0
  },

  async countShared(tableName, filters = {}) {
    return this.count(tableName, filters)
  },

  async sum(tableName, field, filters = {}) {
    const rows = await rawSelect(tableName, filters, {})
    return (Array.isArray(rows) ? rows : []).reduce((acc, r) => acc + (Number(r?.[field]) || 0), 0)
  },

  async sumShared(tableName, field, filters = {}) {
    return this.sum(tableName, field, filters)
  },

  async avg(tableName, field, filters = {}) {
    const rows = await rawSelect(tableName, filters, {})
    if (!Array.isArray(rows) || !rows.length) return 0
    return (await this.sum(tableName, field, filters)) / rows.length
  },

  async avgShared(tableName, field, filters = {}) {
    return this.avg(tableName, field, filters)
  },

  async groupBy(tableName, groupField, options = {}) {
    const rows = await rawSelect(tableName, options?.filters || {}, {})
    const map = new Map()
    for (const r of Array.isArray(rows) ? rows : []) {
      const key = r?.[groupField] ?? 'unknown'
      const prev = map.get(key) || { key, count: 0, value: 0 }
      prev.count += 1
      if (options?.field) prev.value += Number(r?.[options.field]) || 0
      map.set(key, prev)
    }
    return [...map.values()]
  },

  async groupByShared(tableName, groupField, options = {}) {
    return this.groupBy(tableName, groupField, options)
  },

  async search(tableName, query = '', options = {}) {
    const q = String(query || '').toLowerCase().trim()
    const rows = await rawSelect(tableName, {}, options)
    if (!q) return Array.isArray(rows) ? rows : []
    return (Array.isArray(rows) ? rows : []).filter((r) => {
      try {
        return JSON.stringify(r).toLowerCase().includes(q)
      } catch {
        return false
      }
    })
  },

  async searchShared(tableName, query = '', options = {}) {
    return this.search(tableName, query, options)
  },

  async increment(tableName, id, field, by = 1) {
    if (!id || !field) return null
    const existing = await this.get(tableName, id)
    if (!existing) return null
    const nextVal = (Number(existing?.[field]) || 0) + Number(by || 1)
    return this.update(tableName, id, { [field]: nextVal })
  },

  async incrementShared(tableName, id, field, by = 1) {
    return this.increment(tableName, id, field, by)
  },

  subscribe(tableName, callback) {
    if (!supabase || typeof callback !== 'function' || !tableName) {
      return { unsubscribe() {} }
    }
    const channel = supabase
      .channel(`realtime:${tableName}:${Date.now()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_data', filter: `collection=eq.${tableName}` },
        (payload) => {
          try {
            callback({
              type: payload?.eventType,
              data: normalizeRow(payload?.new || payload?.old),
            })
          } catch {}
        }
      )
      .subscribe()

    return {
      unsubscribe() {
        try {
          supabase.removeChannel(channel)
        } catch {}
      },
    }
  },

  subscribeShared(tableName, callback) {
    return this.subscribe(tableName, callback)
  },
}
