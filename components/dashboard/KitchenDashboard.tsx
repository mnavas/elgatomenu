'use client'

import { useEffect, useState } from 'react'
import type { Order, Restaurant } from '@/lib/types'
import { useLiveOrders, useNewOrderBell } from '@/lib/useLiveOrders'
import { useBell } from '@/lib/useBell'
import { inKitchen } from '@/lib/orders/flow'
import { showToast } from '@/components/ui/Toast'
import Icon from '@/components/ui/Icon'
import LiveBar from './LiveBar'

interface Props { restaurant: Restaurant; initialOrders: Order[] }

/** When the kitchen could start: at once with "pago al final", otherwise when it was paid. */
const startedAt = (o: Order) => new Date((o.status === 'verified' && o.paid_at) || o.created_at).getTime()

export default function KitchenDashboard({ restaurant, initialOrders }: Props) {
  const policy = restaurant.payment_policy
  const live = useLiveOrders(initialOrders, null)
  const bell = useBell()
  // Hidden at once when tapped; the server confirms a moment later
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const since = (o: Order) => policy === 'at_end' ? new Date(o.created_at).getTime() : startedAt(o)
  const orders = live.orders.filter(o => inKitchen(o, policy) && !hidden.has(o.id)).sort((a, b) => since(a) - since(b))
  const newIds = useNewOrderBell(live.orders.filter(o => inKitchen(o, policy)).map(o => o.id), bell.ring)

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(iv) }, [])

  // Keep the tablet awake while the kitchen screen is open (needs https; ignored elsewhere)
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(l => { lock = l }).catch(() => {}) }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => { document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}) }
  }, [])

  async function mark(order: Order, status: 'completed' | 'reopened') {
    const show = () => setHidden(p => { const n = new Set(p); n.delete(order.id); return n })
    if (status === 'completed') setHidden(p => new Set(p).add(order.id))
    try {
      const res = await fetch(`/api/orders/${order.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error)
      if (status === 'completed') showToast({ text: `#${order.order_number} listo`, type: 'success', action: { label: 'Deshacer', run: () => mark(order, 'reopened') } })
      await live.refresh()
    } catch (e) {
      showToast({ text: (e as Error).message || 'No se guardó. Revisa la conexión.', type: 'error' })
    }
    show()
  }

  // The same dish on several tickets is cooked together
  const totals = new Map<string, number>()
  for (const o of orders) for (const i of o.order_items ?? []) totals.set(i.name, (totals.get(i.name) ?? 0) + i.quantity)
  const together = [...totals].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 8)

  return (
    <div className="stage min-h-[calc(100vh-64px)]">
      <div className="stage-glow -top-32 left-1/3 h-72 w-96 bg-brand-500/25" />
      <div className="max-w-7xl mx-auto px-4 py-7">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-saffron/90">Cocina</p>
            <h1 className="font-display text-4xl font-semibold">Por preparar</h1>
            <LiveBar online={live.online} bell={bell} dark />
          </div>
          <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 ${orders.length ? 'bg-saffron text-cafe ring-saffron' : 'bg-white/5 text-white/60 ring-white/10'}`}>
            {orders.length === 0 ? 'Sin pedidos' : `${orders.length} pedido${orders.length !== 1 ? 's' : ''}`}
          </span>
        </div>

        {together.length > 0 && orders.length > 1 && (
          <div className="mb-5 flex flex-wrap items-center gap-2" aria-label="Total por plato">
            <span className="text-sm text-white/60">En total:</span>
            {together.map(([name, n]) => (
              <span key={name} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium"><b className="text-saffron">{n}×</b> {name}</span>
            ))}
          </div>
        )}

        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-white/50">
            <span className="mb-4 grid h-24 w-24 place-items-center rounded-3xl bg-white/5 text-6xl ring-1 ring-white/10">🍳</span>
            <p className="font-display text-2xl text-white/80">La cocina está al día</p>
            <p className="text-sm mt-1">{policy === 'at_end' ? 'Los pedidos aparecen aquí apenas el cliente los hace.' : 'Los pedidos pagados aparecen aquí solos.'}</p>
          </div>
        ) : (
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {orders.map(order => (
              <KitchenCard key={order.id} order={order} minutes={Math.max(0, Math.floor((now - since(order)) / 60000))} isNew={newIds.has(order.id)} onDone={() => mark(order, 'completed')} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function KitchenCard({ order, minutes, isNew, onDone }: { order: Order; minutes: number; isNew: boolean; onDone: () => void }) {
  const late = minutes >= 20
  return (
    <div data-order={order.order_number}
      className={`rise flex flex-col overflow-hidden rounded-3xl bg-cafe-800 ring-1 shadow-2xl ${isNew ? 'ring-4 ring-saffron' : late ? 'ring-2 ring-brand-400' : 'ring-white/10'}`}>
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-white/10">
        <div>
          <span className="font-display text-5xl font-semibold leading-none">#{order.order_number}</span>
          <p className="mt-1.5 flex items-center gap-1.5 text-base font-semibold text-white/90">
            <Icon name={order.order_type === 'mesa' ? 'chair' : 'bag'} className="h-5 w-5 text-saffron" />
            {order.order_type === 'mesa' ? `Mesa ${order.table_number}` : 'Para llevar'}
          </p>
        </div>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold ${late ? 'bg-brand-500 text-white' : 'bg-white/10 text-white/80'}`}>
          <Icon name="clock" className="h-4 w-4" />{minutes === 0 ? 'Ahora' : `${minutes} min`}
        </span>
      </div>
      <ul className="flex-1 px-5 py-4 space-y-3">
        {(order.order_items ?? []).map(item => (
          <li key={item.id} className="flex items-baseline gap-3">
            <span className="font-display text-3xl font-semibold text-saffron w-10 text-right shrink-0">{item.quantity}×</span>
            <span className="min-w-0">
              <span className="block text-lg font-medium text-white">{item.name}</span>
              {item.options?.length > 0 && <span className="block text-base text-white/80">{item.options.map(o => o.choice).join(' · ')}</span>}
              {item.notes && <span className="mt-1 inline-block rounded-lg bg-saffron px-2.5 py-1 text-base font-semibold text-cafe">{item.notes}</span>}
            </span>
          </li>
        ))}
        {order.notes && <li className="rounded-xl bg-saffron/15 px-3 py-2 text-sm text-saffron">{order.notes}</li>}
      </ul>
      <button onClick={onDone}
        className="m-4 mt-0 flex items-center justify-center gap-2 rounded-2xl bg-green-500 py-4 text-lg font-bold text-cafe transition hover:bg-green-400 active:scale-[.99]">
        <Icon name="check" className="h-5 w-5" strokeWidth={2.8} />Listo para servir
      </button>
    </div>
  )
}
