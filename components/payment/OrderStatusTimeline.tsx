import type { Order, OrderStatus } from '@/lib/types'
import Link from 'next/link'

// Where each status sits on the line. Cash and card are paid at the till, so they
// skip the receipt steps. (The old version took the first step that *mentioned*
// a status, and step 1 mentioned them all, so it never moved past step 1.)
const DIGITAL: { label: string; at: OrderStatus[] }[] = [
  { label: 'Pedido recibido',     at: ['pending_payment'] },
  { label: 'Comprobante enviado', at: ['receipt_received'] },
  { label: 'Verificando pago',    at: ['ocr_processing'] },
  { label: 'En preparación',      at: ['verified'] },
  { label: '¡Listo!',             at: ['completed'] },
]
const IN_PERSON: { label: string; at: OrderStatus[] }[] = [
  { label: 'Pedido recibido',     at: [] },
  { label: 'Paga en la caja',     at: ['pending_payment'] },
  { label: 'En preparación',      at: ['verified'] },
  { label: '¡Listo!',             at: ['completed'] },
]

function stepState(steps: typeof DIGITAL, status: OrderStatus, stepIndex: number): 'done' | 'active' | 'pending' {
  if (status === 'rejected') return 'pending'
  const currentIdx = steps.findIndex(s => s.at.includes(status))
  if (status === 'completed' || currentIdx > stepIndex) return 'done'
  if (currentIdx === stepIndex) return 'active'
  return 'pending'
}

export default function OrderStatusTimeline({ order }: { order: Order }) {
  const rejected = order.status === 'rejected'
  const verified = order.status === 'verified'
  const completed = order.status === 'completed'
  const steps = order.payment_method === 'cash' || order.payment_method === 'card' ? IN_PERSON : DIGITAL

  return (
    <div className="card-soft p-5 space-y-4 rise">
      <h3 className="font-display text-xl font-semibold text-zinc-900">Estado de tu pedido</h3>

      {rejected ? (
        <div className="rounded-xl bg-red-50 p-4 text-center text-red-700 space-y-3">
          <p className="text-2xl">❌</p>
          <p className="font-semibold">Pago rechazado</p>
          <p className="text-sm">El restaurante no pudo confirmar tu pago. Acércate a la caja o intenta con otro método.</p>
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
            const state = stepState(steps, order.status, i)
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
                {state === 'active' && order.status === 'ocr_processing' && (
                  <span className="text-xs text-amber-600 ml-auto">Procesando…</span>
                )}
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
