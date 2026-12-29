import type { Order } from '@/lib/types'
import Link from 'next/link'

// Which steps are done. Paying first, the money opens the kitchen; paying at the
// end, the kitchen starts at once and the payment closes the order.
function stepsFor(o: Order, atEnd: boolean): { label: string; done: boolean }[] {
  const paid = o.status === 'verified' || o.status === 'completed'
  const ready = !!o.ready_at || o.status === 'completed'
  const inPerson = o.payment_method === 'cash' || o.payment_method === 'card'
  const sent = paid || o.status === 'receipt_received' || o.status === 'ocr_processing'
  if (atEnd) return [
    { label: 'Pedido en la cocina', done: true },
    { label: '¡Listo!', done: ready },
    { label: sent && !paid ? 'Revisando tu pago' : 'Pagado', done: paid },
  ]
  return [
    { label: 'Pedido recibido', done: true },
    ...(inPerson ? [{ label: 'Paga en la caja', done: paid }] : [{ label: 'Comprobante enviado', done: sent }, { label: 'Revisando tu pago', done: paid }]),
    { label: 'En preparación', done: ready },
    { label: '¡Listo!', done: ready },
  ]
}

export default function OrderStatusTimeline({ order, atEnd }: { order: Order; atEnd: boolean }) {
  const rejected = order.status === 'rejected'
  const completed = !!order.ready_at || order.status === 'completed'
  const verified = order.status === 'verified' && !completed
  const steps = stepsFor(order, atEnd)
  const current = steps.findIndex(s => !s.done)

  return (
    <div className="card-soft p-5 space-y-4 rise">
      <h3 className="font-display text-xl font-semibold text-zinc-900">Estado de tu pedido</h3>

      {rejected ? (
        <div className="rounded-xl bg-red-50 p-4 text-center text-red-700 space-y-3">
          <p className="text-2xl">❌</p>
          <p className="font-semibold">El restaurante no aceptó este pedido</p>
          {order.cancel_reason && <p className="text-sm font-medium">«{order.cancel_reason}»</p>}
          <p className="text-sm">Acércate a la caja si ya pagaste, o haz un pedido nuevo.</p>
          <Link
            href="/"
            className="mt-2 inline-block rounded-xl bg-red-600 px-5 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Volver al menú
          </Link>
        </div>
      ) : (
        <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-3 before:bottom-3 before:w-0.5 before:bg-zinc-200">
          {steps.map((step, i) => {
            const state = step.done ? 'done' : i === current ? 'active' : 'pending'
            return (
              <li key={i} className="relative flex items-center gap-3">
                <div className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ring-4 ring-white ${
                  state === 'done'   ? 'bg-green-600 text-white' :
                  state === 'active' ? 'text-white shadow-glow animate-pulse' :
                                       'bg-zinc-100 text-zinc-400'
                }`} style={state === 'active' ? { backgroundImage: 'var(--terracota)' } : undefined}>
                  {state === 'done' ? '✓' : i + 1}
                </div>
                <span className={`text-sm ${state === 'pending' ? 'text-zinc-400' : 'text-zinc-900 font-medium'}`}>
                  {step.label}
                </span>
              </li>
            )
          })}
        </ol>
      )}

      {completed && (
        <div className="rounded-2xl bg-green-50 p-4 text-center space-y-1 animate-pop">
          <p className="text-3xl">🍽️</p>
          <p className="font-display text-lg text-green-800 font-semibold">¡Tu pedido está listo!</p>
        </div>
      )}

      {verified && (
        <div className="rounded-xl bg-green-50 p-4 text-center space-y-1">
          <p className="text-2xl">🎉</p>
          <p className="text-sm text-green-800 font-semibold">¡Pago confirmado! Tu pedido está en preparación.</p>
        </div>
      )}
    </div>
  )
}
