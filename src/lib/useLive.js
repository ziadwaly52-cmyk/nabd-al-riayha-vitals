import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react'
import { db } from './db'
import { LIST_DEFAULT_LIMIT } from './_list-limit'
import { onRealtimeResync } from './_realtime-share'
import { onIdentityChange, identityEpoch } from './_identity-change'
import { dropCachedReads } from './_live-refresh'
import { earliestLinkExpiry, LINK_RENEW_MARGIN_MS } from './_private-files'
import { includeOf, linkedCollections, linkedIds, linkedChangeMatters } from './_include'

const DEBOUNCE_MS = 300
const MAX_WAIT_MS = 2000
const MIN_READ_GAP_MS = 1500
const RECOVERY_MIN_GAP_MS = 5000

function safeArray(v) {
  return Array.isArray(v) ? v.filter((item) => item != null) : []
}

function useIdentityEpoch() {
  return useSyncExternalStore(onIdentityChange, identityEpoch, identityEpoch)
}

function createLiveHook(selectFn, subscribeFn, shared) {
  return function useLiveData(collection, opts = {}) {
    const safeOpts = opts && typeof opts === 'object' ? opts : {}
    const { filters, limit = LIST_DEFAULT_LIMIT, order } = safeOpts
    const include = includeOf(safeOpts)
    const filtersKey = JSON.stringify(filters || {})
    const includeKey = include ? JSON.stringify(include) : ''

    const [data, setData] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    const paramsRef = useRef({})
    paramsRef.current = { collection, filters, limit, order, include }

    const runRef = useRef(() => {})
    const refetch = useCallback(() => {
      try {
        return runRef.current()
      } catch {
        return undefined
      }
    }, [])

    const epoch = useIdentityEpoch()
    const shownEpochRef = useRef(epoch)

    useEffect(() => {
      let alive = true
      if (shownEpochRef.current !== epoch) {
        shownEpochRef.current = epoch
        setData([])
        setError(null)
      }
      setLoading(true)

      let lastRunAt = 0
      let lastNoticeAt = 0
      let shownLinks = new Map()
      let renewTimer = null

      const renewLinks = (rows) => {
        if (renewTimer) {
          clearTimeout(renewTimer)
          renewTimer = null
        }
        try {
          const exp = earliestLinkExpiry(safeArray(rows))
          if (exp == null) return
          renewTimer = setTimeout(() => {
            renewTimer = null
            if (alive) run(true)
          }, Math.max(60_000, exp - Date.now() - LINK_RENEW_MARGIN_MS))
        } catch {
          // ignore link timer issues
        }
      }

      const run = async (fresh) => {
        lastRunAt = Date.now()
        const p = paramsRef.current
        if (!p?.collection) {
          if (alive) {
            setData([])
            setLoading(false)
          }
          return
        }
        if (fresh) {
          try {
            dropCachedReads(p.collection, lastNoticeAt)
          } catch {
            // ignore cache drop failure
          }
        }
        try {
          const queryOpts = p.include
            ? { limit: p.limit, order: p.order, include: p.include }
            : { limit: p.limit, order: p.order }
          const rows = await selectFn(p.collection, p.filters || {}, queryOpts)
          const cleanRows = safeArray(rows)
          if (alive) {
            setData(cleanRows)
            setError(null)
            renewLinks(cleanRows)
            if (p.include) {
              try {
                shownLinks = linkedIds(cleanRows, p.include) || new Map()
              } catch {
                shownLinks = new Map()
              }
            }
          }
        } catch (e) {
          if (alive) {
            setError(e || new Error('تعذّر تحميل البيانات.'))
          }
        } finally {
          if (alive) setLoading(false)
        }
      }

      runRef.current = run
      run(false)

      let timer = null
      let firstPendingAt = 0
      const schedule = () => {
        if (!alive) return
        const now = Date.now()
        lastNoticeAt = now
        if (!firstPendingAt) firstPendingAt = now
        if (timer) clearTimeout(timer)
        const fireAt = Math.max(
          Math.min(now + DEBOUNCE_MS, firstPendingAt + MAX_WAIT_MS),
          lastRunAt + MIN_READ_GAP_MS
        )
        timer = setTimeout(() => {
          firstPendingAt = 0
          timer = null
          run(true)
        }, Math.max(0, fireAt - now))
      }

      let sub = null
      try {
        sub = subscribeFn(collection, schedule)
      } catch {
        sub = null
      }

      const linkedSubs = []
      try {
        for (const l of safeArray(linkedCollections(include, collection, shared))) {
          try {
            const s = l?.shared
              ? db.subscribeShared(l.collection, onLinked(l.collection))
              : db.subscribe(l.collection, onLinked(l.collection))
            if (s) linkedSubs.push(s)
          } catch {
            // ignore linked subscription failure
          }
        }
      } catch {
        // ignore linked collections failure
      }

      function onLinked(linkedCollection) {
        return (ev) => {
          try {
            if (linkedChangeMatters(ev, shownLinks.get(linkedCollection))) schedule()
          } catch {
            // ignore
          }
        }
      }

      let lastRecoveryAt = 0
      const recover = () => {
        if (!alive) return
        const now = Date.now()
        if (now - lastRecoveryAt < RECOVERY_MIN_GAP_MS) return
        lastRecoveryAt = now
        schedule()
      }

      let offResync = null
      try {
        offResync = onRealtimeResync(recover)
      } catch {
        offResync = null
      }

      const hasDom = typeof document !== 'undefined' && typeof window !== 'undefined'
      const onVisible = () => {
        if (document.visibilityState === 'visible') recover()
      }
      const onOnline = () => recover()

      if (hasDom) {
        try {
          document.addEventListener('visibilitychange', onVisible)
          window.addEventListener('online', onOnline)
        } catch {
          // ignore
        }
      }

      return () => {
        alive = false
        if (timer) clearTimeout(timer)
        if (renewTimer) clearTimeout(renewTimer)
        try {
          if (typeof offResync === 'function') offResync()
        } catch {
          // ignore
        }
        if (hasDom) {
          try {
            document.removeEventListener('visibilitychange', onVisible)
            window.removeEventListener('online', onOnline)
          } catch {
            // ignore
          }
        }
        try {
          if (sub && typeof sub.unsubscribe === 'function') sub.unsubscribe()
        } catch {
          // ignore
        }
        for (const s of linkedSubs) {
          try {
            if (s && typeof s.unsubscribe === 'function') s.unsubscribe()
          } catch {
            // ignore
          }
        }
      }
    }, [collection, filtersKey, includeKey, limit, order, epoch])

    return { data: safeArray(data), loading: Boolean(loading), error, refetch }
  }
}

export const useLiveShared = createLiveHook(
  (c, f, o) => db.selectShared(c, f, o),
  (c, cb) => db.subscribeShared(c, cb),
  true
)

export const useLive = createLiveHook(
  (c, f, o) => db.select(c, f, o),
  (c, cb) => db.subscribe(c, cb),
  false
)
