import { useState, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { useLive, useLiveShared } from './useLive'
import { LIST_DEFAULT_LIMIT } from './_list-limit'
import { outbox } from './outbox'
import { onIdentityChange, identityEpoch } from './_identity-change'
import { trimForCache, mergePending } from './_outbox-core'
import { getAppUserId } from './user'
import { onIdentityCacheClear } from './_identity-cache'

const CACHE_KEY = '__whacka_offline_readcache_v1'
const MAX_SLOTS = 6
const MAX_ROWS = LIST_DEFAULT_LIMIT
const MAX_SLOT_BYTES = 200 * 1024

function safeArr(v) {
  return Array.isArray(v) ? v.filter((x) => x != null) : []
}

function cacheKeyNow() {
  try {
    const uid = getAppUserId()
    return uid ? `${CACHE_KEY}:${uid}` : CACHE_KEY
  } catch {
    return CACHE_KEY
  }
}

function loadCacheMap(cacheKey) {
  try {
    const raw = window.localStorage.getItem(cacheKey)
    const map = raw ? JSON.parse(raw) : {}
    return map && typeof map === 'object' ? map : {}
  } catch {
    return {}
  }
}

function readCache(slotKey) {
  try {
    const slot = loadCacheMap(cacheKeyNow())[slotKey]
    return slot && Array.isArray(slot.rows) ? safeArr(slot.rows) : null
  } catch {
    return null
  }
}

let legacyCleared = false
function writeCache(slotKey, rows) {
  try {
    const cacheKey = cacheKeyNow()
    if (!legacyCleared && cacheKey !== CACHE_KEY) {
      legacyCleared = true
      try { window.localStorage.removeItem(CACHE_KEY) } catch { /* ignore */ }
    }
    const map = loadCacheMap(cacheKey)
    const cleanRows = safeArr(rows)
    map[slotKey] = {
      ts: Date.now(),
      rows: trimForCache(cleanRows, { maxRows: MAX_ROWS, maxBytes: MAX_SLOT_BYTES }),
    }
    for (;;) {
      const keys = Object.keys(map)
      if (keys.length <= MAX_SLOTS) break
      keys.sort((a, b) => (map[a]?.ts || 0) - (map[b]?.ts || 0))
      delete map[keys[0]]
    }
    for (;;) {
      try {
        window.localStorage.setItem(cacheKey, JSON.stringify(map))
        return
      } catch {
        const keys = Object.keys(map).filter((k) => k !== slotKey)
        if (!keys.length) return
        keys.sort((a, b) => (map[a]?.ts || 0) - (map[b]?.ts || 0))
        delete map[keys[0]]
      }
    }
  } catch { /* cache is optional */ }
}

onIdentityCacheClear((uid) => {
  try { window.localStorage.removeItem(`${CACHE_KEY}:${uid}`) } catch { /* ignore */ }
})

function useIdentityEpoch() {
  return useSyncExternalStore(onIdentityChange, identityEpoch, identityEpoch)
}

function createOfflineHook(liveHook, shared) {
  return function useOfflineData(collection, opts = {}) {
    const safeOpts = opts && typeof opts === 'object' ? opts : {}
    const live = liveHook(collection, safeOpts) || {}
    const liveData = useMemo(() => safeArr(live.data), [live.data])
    const filtersKey = JSON.stringify(safeOpts.filters || {})
    const slotKey = `${shared ? 's' : 'p'}:${collection}:${filtersKey}`

    const [tick, setTick] = useState(0)
    const epoch = useIdentityEpoch()
    const lastSyncRef = useRef(0)
    const refetchRef = useRef(live.refetch)
    refetchRef.current = live.refetch

    useEffect(() => {
      try {
        return outbox.subscribe((s) => {
          setTick((t) => t + 1)
          if (s?.lastSyncAt && s.lastSyncAt !== lastSyncRef.current) {
            lastSyncRef.current = s.lastSyncAt
            try { refetchRef.current?.() } catch { /* ignore */ }
          }
        })
      } catch {
        return undefined
      }
    }, [])

    const fresh = !live.loading && !live.error
    useEffect(() => {
      if (fresh) writeCache(slotKey, liveData)
    }, [fresh, liveData, slotKey])

    const stale = Boolean(live.error)
    const cached = useMemo(
      () => (stale ? readCache(slotKey) : null),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [stale, slotKey, tick],
    )

    const base = stale && cached ? cached : liveData

    const pendingRows = useMemo(() => {
      try {
        return safeArr(outbox.pending(collection, { shared }))
      } catch {
        return []
      }
    }, [collection, shared, tick, epoch])

    const data = useMemo(() => {
      try {
        const merged = mergePending(base, pendingRows, safeOpts.order)
        return safeArr(merged)
      } catch {
        return safeArr(base)
      }
    }, [base, pendingRows, safeOpts.order])

    return {
      data,
      loading: Boolean(live.loading),
      error: stale && cached ? null : (live.error || null),
      refetch: live.refetch,
      stale,
      pendingCount: pendingRows.length,
    }
  }
}

export const useOfflineShared = createOfflineHook(useLiveShared, true)
export const useOffline = createOfflineHook(useLive, false)

export function useOutboxStatus() {
  const [s, setS] = useState(() => {
    try { return outbox.status() || { pending: 0, failed: 0, syncing: false, needsAuth: false } }
    catch { return { pending: 0, failed: 0, syncing: false, needsAuth: false } }
  })
  useEffect(() => {
    try { return outbox.subscribe(setS) } catch { return undefined }
  }, [])
  useEffect(() => {
    try { return onIdentityChange(() => setS(outbox.status())) } catch { return undefined }
  }, [])
  return s
}
