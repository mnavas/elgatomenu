'use client'

import { useCallback, useEffect, useState } from 'react'
import Icon from '@/components/ui/Icon'
import type { Order, Restaurant, StaffProfile } from '@/lib/types'
import { createClient } from '@/lib/supabase/client'
import { subscribeAsStaff } from '@/lib/supabase/live'
import DashboardStats from './DashboardStats'
import OrderCard from './OrderCard'
import FraudAlert from './FraudAlert'
import SetupChecklist from './SetupChecklist'
import { showToast } from '@/components/ui/Toast'

interface Props {
  restaurant: Restaurant
  initialOrders: Order[]
  profile: StaffProfile | null
  menuItemCount: number
}

export default function DashboardScreen({ restaurant, initialOrders, profile, menuItemCount }: Props) {
  const isAdmin = !profile || profile.is_admin
  const [orders, setOrders] = useState<Order[]>(initialOrders)
  const [newOrderIds, setNewOrderIds] = useState<Set<string>>(new Set())
  const supabase = createClient()
  const policy = restaurant.payment_policy

  useEffect(() => {
    return subscribeAsStaff(supabase, sb => sb
      .channel('dashboard-orders')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
      }, payload => {
        if (payload.eventType === 'INSERT') {
          const incoming = payload.new as Order
          setOrders(prev => [incoming, ...prev])
          // The live event carries only the order row: fetch its dishes too
          supabase.from('orders').select('*, order_items(*)').eq('id', incoming.id).single()
            .then(({ data }) => { if (data) setOrders(prev => prev.map(o => o.id === data.id ? { ...o, ...data } : o)) })
          setNewOrderIds(prev => new Set(prev).add(incoming.id))
          setTimeout(() => setNewOrderIds(prev => { const n = new Set(prev); n.delete(incoming.id); return n }), 2000)
        } else if (payload.eventType === 'UPDATE') {
          setOrders(prev => prev.map(o => o.id === payload.new.id ? { ...o, ...(payload.new as Order) } : o))
        }
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'receipts',
      }, payload => {
        const updated = payload.new as { order_id: string } & Record<string, unknown>
        setOrders(prev => prev.map(o =>
          o.id === updated.order_id ? { ...o, receipt: updated as unknown as Order['receipt'] } : o
        ))
      })
    )
  }, [supabase])

  const scrollToOrder = useCallback((orderId: string) => {
    const el = document.getElementById(`order-${orderId}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  async function handleVerify(orderId: string, overrideReason?: string) {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'verified', ...(overrideReason ? { overrideReason } : {}) }),
    })
    if (!res.ok) {
      const d = await res.json()
      showToast({ text: d.error ?? 'Error al verificar', type: 'error' })
    }
  }

  async function handleReject(orderId: string) {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'rejected' }),
    })
    if (!res.ok) {
      const d = await res.json()
      showToast({ text: d.error ?? 'Error al rechazar', type: 'error' })
    }
  }

  // 0 = staff can act now (a receipt to check, or cash/card to collect); 1 = waiting for the customer to pay
  const needsStaff = (o: Order) =>
    o.status === 'receipt_received' || o.status === 'ocr_processing' ||
    o.payment_method === 'cash' || o.payment_method === 'card' ? 0 : 1

  const active = orders.filter(o => o.status !== 'expired' && o.status !== 'completed')

  // Upfront: two sections — pending verification (must act before kitchen), then verified (in kitchen)
  // At-end: one section — all active orders (kitchen started at order time, collect payment later)
  const verificationQueue = active.filter(
    o => o.status === 'receipt_received' ||
         o.status === 'ocr_processing' ||
         (o.status === 'pending_payment' && o.payment_method === 'cash') ||
         (policy === 'upfront' && o.status === 'pending_payment' && o.payment_method !== 'cash')
  ).sort((a, b) => needsStaff(a) - needsStaff(b)) // what staff can act on comes first

  const kitchenQueue = policy === 'upfront'
    ? active.filter(o => o.status === 'verified')
    : active.filter(o => o.status !== 'rejected')

  const renderCard = (order: Order) => (
    <OrderCard
      key={order.id}
      order={order}
      policy={policy}
      currencySymbol={restaurant.currency_symbol ?? '$'}
      isNew={newOrderIds.has(order.id)}
      onVerify={handleVerify}
      onReject={handleReject}
    />
  )

  return (
    <div className="mx-auto max-w-3xl px-4 py-7 space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-zinc-900">Pedidos</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-500">
            <span className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ping rounded-full bg-green-500 opacity-60" /><span className="relative h-2 w-2 rounded-full bg-green-500" /></span>
            En vivo — los pedidos nuevos aparecen solos
          </p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
          policy === 'upfront'
            ? 'bg-amber-50 text-amber-800 ring-amber-200'
            : 'bg-brand-50 text-brand-700 ring-brand-200'
        }`} title={policy === 'upfront' ? 'Los clientes pagan antes de que se cocine' : 'Los clientes pagan después de comer'}>
          <Icon name={policy === 'upfront' ? 'lock' : 'clock'} className="h-3.5 w-3.5" />
          {policy === 'upfront' ? 'Pago anticipado' : 'Pago al final'}
        </span>
      </div>

      {isAdmin && (restaurant.name === 'Mi Restaurante' || menuItemCount === 0) && (
        <SetupChecklist
          nameConfigured={restaurant.name !== 'Mi Restaurante'}
          menuHasItems={menuItemCount > 0}
        />
      )}

      <DashboardStats orders={active} currencySymbol={restaurant.currency_symbol ?? '$'} />
      <FraudAlert orders={active} onScrollTo={scrollToOrder} />

      {active.length === 0 && (
        <div className="card-soft rise flex flex-col items-center gap-2 py-12 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-zinc-100 text-zinc-400"><Icon name="bell" className="h-8 w-8" strokeWidth={1.5} /></span>
          <p className="font-display text-xl font-semibold text-zinc-800">Todo tranquilo</p>
          <p className="max-w-xs text-sm text-zinc-500">Cuando un cliente pida, el pedido aparece aquí al instante.</p>
        </div>
      )}

      {policy === 'upfront' ? (
        <>
          {verificationQueue.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-zinc-900">
                Por cobrar o verificar <span className="rounded-full bg-amber-100 px-2 py-0.5 font-sans text-xs font-bold text-amber-800">{verificationQueue.length}</span>
              </h2>
              {verificationQueue.map(renderCard)}
            </section>
          )}
          {kitchenQueue.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-zinc-900">
                En cocina <span className="rounded-full bg-green-100 px-2 py-0.5 font-sans text-xs font-bold text-green-800">{kitchenQueue.length}</span>
              </h2>
              {kitchenQueue.map(renderCard)}
            </section>
          )}
        </>
      ) : (
        /* at_end: single list, all active. Badges show per-card payment status. */
        kitchenQueue.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-zinc-900">
              Pedidos activos
            </h2>
            {kitchenQueue.map(renderCard)}
          </section>
        )
      )}
    </div>
  )
}
