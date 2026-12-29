// The rules of an order's life, in one place: the dashboard, the kitchen, the
// customer's page and the server all ask these questions the same way.
import type { Order, PaymentPolicy } from '@/lib/types'

type O = Pick<Order, 'status'> & { ready_at?: string | null; payment_method?: Order['payment_method'] }

const UNPAID = ['pending_payment', 'receipt_received', 'ocr_processing']

export const isInPerson = (m: Order['payment_method'] | undefined) => m === 'cash' || m === 'card'
export const isPaid = (o: O) => o.status === 'verified' || o.status === 'completed'
export const isUnpaid = (o: O) => UNPAID.includes(o.status)

/** Should the kitchen be cooking this? Paid first, or straight away with "pago al final". */
export function inKitchen(o: O, policy: PaymentPolicy): boolean {
  if (o.ready_at) return false
  return o.status === 'verified' || (policy === 'at_end' && isUnpaid(o))
}

/** Still on the staff's list: something is left to cook, serve or collect. */
export function isActive(o: O, policy: PaymentPolicy): boolean {
  return isUnpaid(o) || inKitchen(o, policy)
}

export type OrderAction = 'verified' | 'completed' | 'rejected' | 'reopened'

/** What happens to an order. Returns the columns to change, or why it can't be done. */
export function applyAction(
  o: O & { is_duplicate?: boolean }, action: OrderAction, policy: PaymentPolicy,
  ctx: { now: string; userId: string; reason?: string; seenInBank?: boolean; paymentMethod?: Order['payment_method'] },
): { update: Record<string, unknown> } | { error: string } {
  switch (action) {
    case 'verified': {
      if (isPaid(o)) return { error: 'Este pedido ya está cobrado' }
      if (!isUnpaid(o)) return { error: 'Este pedido ya no está activo' }
      const method = ctx.paymentMethod ?? o.payment_method
      if (!isInPerson(method) && o.status === 'pending_payment' && !ctx.seenInBank) {
        return { error: 'El cliente todavía no envía el comprobante' }
      }
      // A reused receipt no longer matters if the customer pays at the till instead
      if (o.is_duplicate && !isInPerson(method) && !ctx.reason) return { error: 'Escribe el motivo para aprobar un comprobante repetido' }
      return { update: {
        status: o.ready_at ? 'completed' : 'verified', // already served: nothing left to do
        paid_at: ctx.now, verified_by: ctx.userId,
        ...(method !== o.payment_method ? { payment_method: method } : {}),
        ...(ctx.reason ? { override_reason: ctx.reason } : {}),
      } }
    }
    case 'completed':
      if (!inKitchen(o, policy)) return { error: 'Este pedido no está en cocina' }
      return { update: { ready_at: ctx.now, ...(isPaid(o) ? { status: 'completed' } : {}) } }
    case 'reopened':
      if (!o.ready_at || (!isPaid(o) && !isUnpaid(o))) return { error: 'Este pedido no se puede devolver a cocina' }
      return { update: { ready_at: null, ...(isPaid(o) ? { status: 'verified' } : {}) } }
    case 'rejected':
      if (!isPaid(o) && !isUnpaid(o)) return { error: 'Este pedido ya no está activo' }
      if (isPaid(o) && !ctx.reason) return { error: 'Escribe el motivo para anular un pedido cobrado' }
      return { update: { status: 'rejected', paid_at: null, cancelled_by: ctx.userId, cancel_reason: ctx.reason ?? null, bank_checked_at: null, bank_checked_by: null } }
  }
}
