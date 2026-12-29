'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import type { Restaurant, Order } from '@/lib/types'
import DeUnaQR from './DeUnaQR'
import SipiPayment from './SipiPayment'
import TransferPayment from './TransferPayment'
import CashPayment from './CashPayment'
import CardPayment from './CardPayment'
import AmountCopy from './AmountCopy'
import ReceiptUpload from './ReceiptUpload'
import OrderStatusTimeline from './OrderStatusTimeline'
import Icon from '@/components/ui/Icon'

interface Props {
  restaurant: Restaurant
  order: Order
}

export default function PaymentScreen({ restaurant, order: initialOrder }: Props) {
  const [order, setOrder] = useState<Order>(initialOrder)
  const sym = restaurant.currency_symbol ?? '$'
  const [submitted, setSubmitted] = useState(!['pending_payment', 'expired'].includes(initialOrder.status))
  const [timeLeft, setTimeLeft] = useState<number | null>(null)

  // Cash and card are both in-person payments: no receipt, no countdown
  const isInPersonPayment = order.payment_method === 'cash' || order.payment_method === 'card'

  // Paying after eating: no countdown, and the kitchen is already cooking
  const atEnd = restaurant.payment_policy === 'at_end'

  useEffect(() => {
    if (isInPersonPayment || atEnd) return // no countdown
    const expiresAt = new Date(order.expires_at).getTime()
    function tick() {
      const diff = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))
      setTimeLeft(diff)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [order.expires_at, isInPersonPayment, atEnd])

  // Check the order every few seconds until it's settled
  useEffect(() => {
    if (['rejected', 'completed'].includes(order.status)) return
    const iv = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${order.id}`, { cache: 'no-store' })
        if (!res.ok) return
        const fresh = await res.json() as Partial<Order>
        if (fresh.status !== order.status || fresh.ready_at !== order.ready_at) setOrder(prev => ({ ...prev, ...fresh }))
      } catch { /* offline for a moment: try again next tick */ }
    }, 3000)
    return () => clearInterval(iv)
  }, [order.id, order.status, order.ready_at])

  const handleReceiptSubmitted = useCallback(() => {
    setSubmitted(true)
    setOrder(prev => ({ ...prev, status: 'receipt_received' }))
  }, [])

  const expired = order.status === 'expired' || (!isInPersonPayment && timeLeft === 0 && !submitted)
  const warnExpiry = !isInPersonPayment && timeLeft !== null && timeLeft <= 120 && timeLeft > 0 && !submitted

  if (expired) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6 text-center">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-white text-5xl shadow-soft animate-pop">⏰</span>
        <h1 className="font-display text-2xl font-semibold text-zinc-900">Se acabó el tiempo del pedido #{order.order_number}</h1>
        {!isInPersonPayment && (
          <div className="space-y-3 text-left">
            <p className="text-center text-zinc-600"><strong>¿Ya pagaste?</strong> No pagues otra vez: envía tu comprobante y el restaurante lo revisa.</p>
            <ReceiptUpload orderId={order.id} onSubmitted={handleReceiptSubmitted} />
          </div>
        )}
        <Link href="/" className={isInPersonPayment ? 'btn-brand rounded-2xl px-6 py-3 text-sm' : 'text-sm font-medium text-brand-700 underline'}>
          {isInPersonPayment ? 'Volver a la carta' : 'No pagué: volver a la carta'}
        </Link>
      </div>
    )
  }

  const isVerifiedOrRejected = order.status === 'verified' || order.status === 'rejected' || order.status === 'completed'

  return (
    <div className="mx-auto max-w-md pb-10">
      <header className="stage px-5 pt-6 pb-8 sm:rounded-b-[2rem]">
        <div className="stage-glow -top-16 -right-10 h-48 w-48 bg-brand-500/40" />
        <Link href="/" className="inline-flex items-center gap-0.5 text-sm text-white/60 hover:text-white"><Icon name="back" className="h-4 w-4" />{restaurant.name}</Link>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-saffron/90">Tu pedido</p>
            <h1 className="font-display text-4xl font-semibold leading-none">#{order.order_number}</h1>
            <p className="mt-1.5 text-sm text-white/65">
              {order.order_type === 'mesa' ? `Mesa ${order.table_number ?? ''}` : 'Para llevar'} · {sym}{Number(order.total).toFixed(2)}
            </p>
          </div>
          {!isInPersonPayment && timeLeft !== null && !submitted && (
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums ring-1 ${warnExpiry ? 'bg-amber-400 text-cafe ring-amber-300 animate-pulse' : 'bg-white/10 text-white ring-white/15'}`}
              title="Tiempo para enviar tu comprobante">
              <Icon name="clock" className="h-4 w-4" />{Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
            </span>
          )}
        </div>
      </header>

      <div className="space-y-5 px-4 -mt-4 relative">
      {warnExpiry && (
        <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 text-center border border-amber-200 shadow-soft">
          Te quedan menos de 2 minutos para enviar el comprobante.
        </div>
      )}

      {atEnd && order.status === 'pending_payment' && (
        <>
          <OrderStatusTimeline order={order} atEnd />
          <p className="px-2 text-center text-sm text-zinc-600">Pagas cuando termines de comer{isInPersonPayment ? ': pide la cuenta al mesero o acércate a la caja.' : '. Cuando quieras pagar, hazlo aquí:'}</p>
        </>
      )}

      {/* Show payment UI until verified/rejected, then show timeline only */}
      {!isVerifiedOrRejected && !submitted && (
        <>
          {order.payment_method === 'deuna' && (
            <>
              <DeUnaQR restaurant={restaurant} />
              <AmountCopy total={order.total} currencySymbol={sym} />
            </>
          )}
          {order.payment_method === 'sipi' && (
            <>
              <SipiPayment restaurant={restaurant} />
              <AmountCopy total={order.total} currencySymbol={sym} />
            </>
          )}
          {order.payment_method === 'transfer' && (
            <TransferPayment restaurant={restaurant} total={order.total} />
          )}
          {order.payment_method === 'cash' && !atEnd && (
            <CashPayment orderNumber={order.order_number} total={order.total} currencySymbol={sym} />
          )}
          {order.payment_method === 'card' && !atEnd && (
            <CardPayment orderNumber={order.order_number} total={order.total} currencySymbol={sym} />
          )}

          {/* Receipt upload for digital methods only */}
          {!isInPersonPayment && (
            <ReceiptUpload
              orderId={order.id}
              onSubmitted={handleReceiptSubmitted}
            />
          )}
        </>
      )}

      {/* Status timeline — shown after submission or once order has moved past pending */}
      {(submitted || order.status !== 'pending_payment') && (
        <OrderStatusTimeline order={order} atEnd={atEnd} />
      )}
      <Link href="/" className="block rounded-2xl bg-white py-3 text-center text-sm font-semibold text-brand-700 ring-1 ring-zinc-200">Pedir algo más</Link>
      </div>
    </div>
  )
}
