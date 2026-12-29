'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from '@/components/ui/Icon'
import type { Order, PaymentMethod, Restaurant } from '@/lib/types'
import { useLiveOrders, useNewOrderBell } from '@/lib/useLiveOrders'
import { useBell } from '@/lib/useBell'
import { isUnpaid, isInPerson } from '@/lib/orders/flow'
import DashboardStats from './DashboardStats'
import OrderCard, { type OrderActions } from './OrderCard'
import FraudAlert from './FraudAlert'
import SetupChecklist, { type SetupState } from './SetupChecklist'
import LiveBar from './LiveBar'
import CollectDialog from './CollectDialog'
import { showToast } from '@/components/ui/Toast'

interface Props {
  restaurant: Restaurant
  initialOrders: Order[]
  initialCollected: number
  setup: SetupState | null
}

export default function DashboardScreen({ restaurant, initialOrders, initialCollected, setup }: Props) {
  const policy = restaurant.payment_policy
  const sym = restaurant.currency_symbol ?? '$'
  const { orders, collected, online, refresh } = useLiveOrders(initialOrders, initialCollected)
  const bell = useBell()
  const newIds = useNewOrderBell(orders.map(o => o.id), bell.ring)
  const [collecting, setCollecting] = useState<Order[] | null>(null)
  const [table, setTable] = useState<string | null>(null)

  const toCollect = orders.filter(isUnpaid)
  // A tab in the background still tells how many orders are waiting
  useEffect(() => {
    document.title = toCollect.length ? `(${toCollect.length}) Pedidos — ElGatoMenu` : 'Pedidos — ElGatoMenu'
  }, [toCollect.length])

  const send = useCallback(async (url: string, method: string, body: unknown, done?: string): Promise<boolean> => {
    try {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (!res.ok) {
        const d = await res.json().catch(() => null)
        showToast({ text: d?.error ?? 'No se pudo guardar. Intenta de nuevo.', type: 'error' })
        await refresh()
        return false
      }
      if (done) showToast({ text: done, type: 'success' })
      await refresh()
      return true
    } catch {
      showToast({ text: 'Sin conexión con el servidor. No se guardó.', type: 'error' })
      return false
    }
  }, [refresh])

  const actions: OrderActions = {
    verify: (o, extra) => send(`/api/orders/${o.id}`, 'PATCH', { status: 'verified', ...extra }, `Pedido #${o.order_number} pagado`),
    reject: (o, reason) => send(`/api/orders/${o.id}`, 'PATCH', { status: 'rejected', reason }, `Pedido #${o.order_number} anulado`),
    ready: async o => {
      const ok = await send(`/api/orders/${o.id}`, 'PATCH', { status: 'completed' })
      if (ok) showToast({ text: `Pedido #${o.order_number} entregado`, type: 'success', action: { label: 'Deshacer', run: () => { send(`/api/orders/${o.id}`, 'PATCH', { status: 'reopened' }) } } })
      return ok
    },
    collect: setCollecting,
  }

  async function handleCollect(method: PaymentMethod): Promise<boolean> {
    const list = collecting!
    const total = `${sym}${list.reduce((s, o) => s + Number(o.total), 0).toFixed(2)}`
    const ok = list.length === 1
      ? await send(`/api/orders/${list[0].id}`, 'PATCH', { status: 'verified', paymentMethod: method, seenInBank: true }, `Cobrado: ${total}`)
      : await send('/api/orders/pay-table', 'POST', { orderIds: list.map(o => o.id), paymentMethod: method }, `Mesa ${list[0].table_number} cobrada: ${total}`)
    if (ok) setCollecting(null)
    return ok
  }

  // What staff can act on comes first: a receipt to check or money to collect
  const verificationQueue = [...toCollect].sort((a, b) => Number(waitsForCustomer(a)) - Number(waitsForCustomer(b)))
  const kitchenQueue = orders.filter(o => o.status === 'verified')

  // Paying at the end, people ask for the table's bill, not for order #12
  const bills = useMemo(() => {
    const map = new Map<string, Order[]>()
    if (policy === 'at_end') for (const o of orders.filter(isUnpaid)) {
      if (o.order_type === 'mesa' && o.table_number) map.set(o.table_number, [...(map.get(o.table_number) ?? []), o])
    }
    return [...map].sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }))
  }, [orders, policy])

  const card = (order: Order) => (
    <OrderCard key={order.id} order={order} policy={policy} currencySymbol={sym} isNew={newIds.has(order.id)} actions={actions} />
  )

  const tableOpen = table && bills.some(([t]) => t === table) ? table : null
  const atEndList = tableOpen ? orders.filter(o => o.table_number === tableOpen) : orders

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-zinc-900">Pedidos</h1>
          <LiveBar online={online} bell={bell} />
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
          policy === 'upfront' ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-brand-50 text-brand-700 ring-brand-200'
        }`} title={policy === 'upfront' ? 'Los clientes pagan antes de que se cocine' : 'Los clientes pagan después de comer'}>
          <Icon name={policy === 'upfront' ? 'lock' : 'clock'} className="h-3.5 w-3.5" />
          {policy === 'upfront' ? 'Pago anticipado' : 'Pago al final'}
        </span>
      </div>

      {setup && <SetupChecklist state={setup} />}

      <DashboardStats orders={orders} collected={collected ?? 0} currencySymbol={sym} />
      <FraudAlert orders={orders} onScrollTo={id => document.getElementById(`order-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />

      {orders.length === 0 && (
        <div className="card-soft rise flex flex-col items-center gap-2 py-12 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-zinc-100 text-zinc-400"><Icon name="bell" className="h-8 w-8" strokeWidth={1.5} /></span>
          <p className="font-display text-xl font-semibold text-zinc-800">Todo tranquilo</p>
          <p className="max-w-xs text-sm text-zinc-500">Cuando un cliente pida, el pedido aparece aquí al instante.</p>
        </div>
      )}

      {policy === 'upfront' ? (
        orders.length > 0 && (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Column title="Por cobrar o verificar" count={verificationQueue.length} tone="bg-amber-100 text-amber-800" empty="Nada por cobrar.">{verificationQueue.map(card)}</Column>
            <Column title="En cocina" count={kitchenQueue.length} tone="bg-green-100 text-green-800" empty="La cocina está al día.">{kitchenQueue.map(card)}</Column>
          </div>
        )
      ) : (
        <>
          {bills.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-zinc-900">Cuentas abiertas</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {bills.map(([t, list]) => {
                  const total = list.reduce((s, o) => s + Number(o.total), 0)
                  const cooking = list.filter(o => !o.ready_at).length
                  return (
                    <div key={t} className={`card-soft p-3.5 transition ${tableOpen === t ? 'ring-2 ring-brand-500' : ''}`}>
                      <button onClick={() => setTable(tableOpen === t ? null : t)} aria-pressed={tableOpen === t} className="block w-full text-left">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-zinc-600"><Icon name="chair" className="h-4 w-4 text-brand-500" />Mesa {t}</span>
                        <span className="mt-1 block font-display text-2xl font-semibold tabular-nums text-zinc-900">{sym}{total.toFixed(2)}</span>
                        <span className="block text-xs text-zinc-500">{list.length === 1 ? '1 pedido' : `${list.length} pedidos`} · {cooking ? `${cooking} en cocina` : 'todo servido'}</span>
                      </button>
                      <button onClick={() => setCollecting(list)} className="btn-brand mt-3 w-full rounded-xl py-2.5 text-sm">Cobrar mesa</button>
                    </div>
                  )
                })}
              </div>
            </section>
          )}
          {atEndList.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-3 font-display text-xl font-semibold text-zinc-900">
                {tableOpen ? `Pedidos de la mesa ${tableOpen}` : 'Todos los pedidos activos'}
                {tableOpen && <button onClick={() => setTable(null)} className="font-sans text-sm font-medium text-brand-700 hover:underline">Ver todos</button>}
              </h2>
              <div className="grid items-start gap-3 lg:grid-cols-2">{atEndList.map(card)}</div>
            </section>
          )}
        </>
      )}

      {collecting && (
        <CollectDialog
          title={collecting.length > 1 || (policy === 'at_end' && collecting[0].order_type === 'mesa') ? `mesa ${collecting[0].table_number}` : `pedido #${collecting[0].order_number}`}
          total={Math.round(collecting.reduce((s, o) => s + Number(o.total), 0) * 100) / 100}
          currencySymbol={sym}
          methods={[...new Set<PaymentMethod>(['cash', 'card', ...restaurant.accepted_payment_methods])]}
          initial={isInPerson(collecting[0].payment_method) ? collecting[0].payment_method! : 'cash'}
          onClose={() => setCollecting(null)}
          onCollect={handleCollect}
        />
      )}
    </div>
  )
}

const waitsForCustomer = (o: Order) => o.status === 'pending_payment' && !isInPerson(o.payment_method)

function Column({ title, count, tone, empty, children }: { title: string; count: number; tone: string; empty: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-zinc-900">
        {title} <span className={`rounded-full px-2 py-0.5 font-sans text-xs font-bold ${tone}`}>{count}</span>
      </h2>
      {count === 0 ? <p className="rounded-2xl border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">{empty}</p> : children}
    </section>
  )
}
