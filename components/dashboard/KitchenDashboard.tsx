'use client'

import { useEffect, useState } from 'react'
import type { Order, Restaurant } from '@/lib/types'
import { createClient } from '@/lib/supabase/client'
import { subscribeAsStaff } from '@/lib/supabase/live'
import { showToast } from '@/components/ui/Toast'
import Icon from '@/components/ui/Icon'

interface Props {
  restaurant: Restaurant
  initialOrders: Order[]
}

export default function KitchenDashboard({ initialOrders }: Props) {
  const [orders, setOrders] = useState<Order[]>(initialOrders)
  const supabase = createClient()
  // "Hace N min" stays current
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(iv) }, [])

  // The live event carries only the order row: fetch it with its dishes
  async function withItems(o: Order): Promise<Order> {
    const { data } = await supabase.from('orders').select('*, order_items(*)').eq('id', o.id).single()
    return (data as Order) ?? o
  }
  function upsert(o: Order) {
    // First in, first out: new tickets join the end of the line
    setOrders(prev => prev.find(x => x.id === o.id) ? prev.map(x => x.id === o.id ? { ...x, ...o } : x) : [...prev, o])
  }

  useEffect(() => {
    return subscribeAsStaff(supabase, sb => sb
      .channel('kitchen-orders')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, payload => {
        const o = payload.new as Order
        if (o.status === 'verified') withItems(o).then(upsert)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, payload => {
        const o = payload.new as Order
        if (o.status === 'completed' || o.status === 'rejected') {
          setOrders(prev => prev.filter(x => x.id !== o.id))
        } else if (o.status === 'verified') {
          withItems(o).then(upsert)
        }
      })
    )
  }, [supabase]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleDone(orderId: string) {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed' }),
    })
    if (res.ok) {
      setOrders(prev => prev.filter(o => o.id !== orderId))
    } else {
      const d = await res.json()
      showToast({ text: d.error ?? 'Error', type: 'error' })
    }
  }

  return (
    <div className="stage min-h-[calc(100vh-64px)]">
      <div className="stage-glow -top-32 left-1/3 h-72 w-96 bg-brand-500/25" />
      <div className="max-w-5xl mx-auto px-4 py-7">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-saffron/90">Cocina</p>
            <h1 className="font-display text-4xl font-semibold">Por preparar</h1>
          </div>
          <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 ${orders.length ? 'bg-saffron text-cafe ring-saffron' : 'bg-white/5 text-white/60 ring-white/10'}`}>
            <span className={`h-2 w-2 rounded-full ${orders.length ? 'bg-cafe animate-pulse' : 'bg-white/30'}`} />
            {orders.length === 0 ? 'Sin pedidos' : `${orders.length} pedido${orders.length !== 1 ? 's' : ''}`}
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-white/50">
            <span className="mb-4 grid h-24 w-24 place-items-center rounded-3xl bg-white/5 text-6xl ring-1 ring-white/10">🍳</span>
            <p className="font-display text-2xl text-white/80">La cocina está al día</p>
            <p className="text-sm mt-1">Los pedidos pagados aparecen aquí solos.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {orders.map((order, i) => (
              <KitchenCard key={order.id} order={order} now={now} index={i} onDone={handleDone} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function KitchenCard({ order, now, index, onDone }: { order: Order; now: number; index: number; onDone: (id: string) => void }) {
  const [loading, setLoading] = useState(false)
  const waitMinutes = Math.max(0, Math.floor((now - new Date(order.created_at).getTime()) / 60000))
  const late = waitMinutes >= 20

  async function handleClick() {
    setLoading(true)
    await onDone(order.id)
    setLoading(false)
  }

  return (
    <div style={{ ['--i' as string]: index }}
      className={`rise flex flex-col overflow-hidden rounded-3xl bg-white/[0.06] ring-1 backdrop-blur-md shadow-2xl ${late ? 'ring-brand-400/70' : 'ring-white/10'}`}>
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-white/10">
        <div>
          <span className="font-display text-5xl font-semibold leading-none">#{order.order_number}</span>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-white/90">
            <Icon name={order.order_type === 'mesa' ? 'chair' : 'bag'} className="h-4 w-4 text-saffron" />
            {order.order_type === 'mesa' ? `Mesa ${order.table_number}` : 'Para llevar'}
          </p>
        </div>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${late ? 'bg-brand-500 text-white' : 'bg-white/10 text-white/70'}`}>
          <Icon name="clock" className="h-3.5 w-3.5" />{waitMinutes === 0 ? 'Ahora' : `${waitMinutes} min`}
        </span>
      </div>
      <ul className="flex-1 px-5 py-4 space-y-2.5">
        {(order.order_items ?? []).map(item => (
          <li key={item.id} className="flex items-baseline gap-3">
            <span className="font-display text-3xl font-semibold text-saffron w-10 text-right shrink-0">{item.quantity}×</span>
            <span className="text-lg font-medium text-white">{item.name}</span>
          </li>
        ))}
        {order.notes && <li className="rounded-xl bg-saffron/15 px-3 py-2 text-sm text-saffron">{order.notes}</li>}
      </ul>
      <button
        onClick={handleClick}
        disabled={loading}
        className="m-4 mt-0 flex items-center justify-center gap-2 rounded-2xl bg-green-500 py-3.5 text-base font-bold text-cafe transition hover:bg-green-400 active:scale-[.99] disabled:opacity-50"
      >
        <Icon name="check" className="h-5 w-5" strokeWidth={2.8} />{loading ? 'Marcando…' : 'Listo para servir'}
      </button>
    </div>
  )
}
