'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Order } from '@/lib/types'
import { createClient } from '@/lib/supabase/client'
import { subscribeAsStaff } from '@/lib/supabase/live'

const SAFETY_NET_MS = 12_000

/**
 * The staff screens' list of orders. A live change only says "something happened";
 * the list itself always comes from the server, so both screens agree. If the live
 * connection drops (Wi-Fi, a sleeping tablet), it's read again every few seconds.
 */
export function useLiveOrders(initial: Order[], initialCollected: number | null) {
  const [orders, setOrders] = useState(initial)
  const [collected, setCollected] = useState(initialCollected)
  const [online, setOnline] = useState(true)
  const latest = useRef(0)

  const refresh = useCallback(async () => {
    const mine = ++latest.current
    try {
      const res = await fetch('/api/orders', { cache: 'no-store', signal: AbortSignal.timeout(8000) })
      // A full load on purpose: it drops the live connection of the old session
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      if (res.status === 401) { window.location.assign('/dashboard/login'); return }
      if (!res.ok) throw new Error(String(res.status))
      const d = await res.json()
      if (mine !== latest.current) return // a newer read is on its way
      setOrders(d.orders); setCollected(d.collected); setOnline(true)
    } catch {
      if (mine === latest.current) setOnline(false)
    }
  }, [])

  useEffect(() => {
    let soon: ReturnType<typeof setTimeout> | undefined
    const ping = () => { clearTimeout(soon); soon = setTimeout(refresh, 150) }
    const stop = subscribeAsStaff(createClient(), sb => sb.channel('staff-orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, ping)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'receipts' }, ping))
    const iv = setInterval(refresh, SAFETY_NET_MS)
    const wake = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', refresh)
    return () => { stop(); clearInterval(iv); clearTimeout(soon); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', refresh) }
  }, [refresh])

  return { orders, collected, online, refresh }
}

/** Rings when an order shows up in `ids` for the first time. */
export function useNewOrderBell(ids: string[], ring: () => void) {
  const seen = useRef<Set<string> | null>(null)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const key = ids.join()
  useEffect(() => {
    const now = key ? key.split(',') : []
    if (!seen.current) { seen.current = new Set(now); return }
    const added = now.filter(i => !seen.current!.has(i))
    if (!added.length) return
    added.forEach(i => seen.current!.add(i))
    ring()
    setFresh(new Set(added))  
    const t = setTimeout(() => setFresh(new Set()), 4000)
    return () => clearTimeout(t)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return fresh
}
