'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { recentOrders } from '@/lib/cart'
import type { Order } from '@/lib/types'
import Icon from '@/components/ui/Icon'

type Mini = Pick<Order, 'id' | 'order_number' | 'status' | 'ready_at' | 'payment_method'>

function words(o: Mini, atEnd: boolean): string | null {
  if (o.status === 'rejected' || o.status === 'expired') return null
  if (o.ready_at) return '¡Listo!'
  if (o.status === 'verified' || atEnd) return 'En preparación'
  if (o.status === 'pending_payment') return o.payment_method === 'cash' || o.payment_method === 'card' ? 'Paga en la caja' : 'Falta tu comprobante'
  return 'Revisando tu pago'
}

/** The way back to an order from the menu. */
export default function MyOrders({ atEnd }: { atEnd: boolean }) {
  const [orders, setOrders] = useState<Mini[]>([])
  useEffect(() => {
    let alive = true
    const load = async () => {
      const list = await Promise.all(recentOrders().slice(0, 3).map(o => fetch(`/api/orders/${o.id}`).then(r => r.ok ? r.json() : null).catch(() => null)))
      if (alive) setOrders(list.filter(Boolean))
    }
    load()
    const iv = setInterval(load, 8000)
    return () => { alive = false; clearInterval(iv) }
  }, [])
  const shown = orders.map(o => ({ o, text: words(o, atEnd) })).filter(x => x.text)
  if (!shown.length) return null
  return (
    <div className="space-y-2">
      {shown.map(({ o, text }) => (
        <Link key={o.id} href={`/pay/${o.id}`} className="card-soft flex items-center gap-3 px-4 py-3 ring-1 ring-brand-200">
          <span className="font-display text-xl font-semibold text-zinc-900">#{o.order_number}</span>
          <span className={`flex-1 text-sm font-semibold ${o.ready_at ? 'text-green-700' : 'text-brand-700'}`}>{text}</span>
          <span className="text-sm text-zinc-500">Ver pedido</span><Icon name="chevron" className="h-4 w-4 text-zinc-400" />
        </Link>
      ))}
    </div>
  )
}
