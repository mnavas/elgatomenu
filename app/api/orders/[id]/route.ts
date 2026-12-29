import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff, can } from '@/lib/auth'
import { getRestaurant } from '@/lib/restaurant'
import { applyAction, type OrderAction } from '@/lib/orders/flow'
import { cleanNote } from '@/lib/orders/lines'
import type { PaymentMethod } from '@/lib/types'
import { NextRequest } from 'next/server'

const ACTIONS: OrderAction[] = ['verified', 'rejected', 'completed', 'reopened']
const METHODS: PaymentMethod[] = ['deuna', 'sipi', 'transfer', 'cash', 'card']

// Public: the customer's own pages check their order by id (a random UUID only
// that customer has). Only what those pages show.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: 'Order not found' }, { status: 404 })
  const { data } = await createServiceClient()
    .from('orders')
    .select('id, order_number, status, payment_method, table_number, total, ready_at, cancel_reason, expires_at, updated_at')
    .eq('id', id)
    .single()
  if (!data) return Response.json({ error: 'Order not found' }, { status: 404 })
  return Response.json(data, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json().catch(() => null)
  const action = body?.status as OrderAction
  if (!ACTIONS.includes(action)) {
    return Response.json({ error: `Status must be one of: ${ACTIONS.join(', ')}` }, { status: 422 })
  }
  const paymentMethod = body.paymentMethod as PaymentMethod | undefined
  if (paymentMethod && !METHODS.includes(paymentMethod)) return Response.json({ error: 'Método de pago no válido' }, { status: 422 })

  // Money is for people who charge; the kitchen says when a dish is ready
  const { staff, denied } = await requireStaff('payment', ...(action === 'completed' || action === 'reopened' ? ['kitchen' as const] : []))
  if (denied) return denied

  const supabase = createServiceClient()
  const { data: order } = await supabase
    .from('orders')
    .select('id, status, ready_at, payment_method, receipt:receipts!receipts_order_id_fkey(is_duplicate)')
    .eq('id', id)
    .single()
  if (!order) return Response.json({ error: 'Pedido no encontrado' }, { status: 404 })

  const receipt = order.receipt as unknown as { is_duplicate?: boolean } | null
  const { payment_policy } = await getRestaurant()
  const result = applyAction({ ...order, is_duplicate: receipt?.is_duplicate }, action, payment_policy, {
    now: new Date().toISOString(), userId: staff.user_id, paymentMethod,
    reason: cleanNote(body.reason ?? body.overrideReason) ?? undefined, seenInBank: body.seenInBank === true && can(staff, 'payment'),
  })
  if ('error' in result) return Response.json({ error: result.error }, { status: 422 })

  // Only if nobody changed it meanwhile: two people can press at the same time
  let q = supabase.from('orders').update(result.update).eq('id', id).eq('status', order.status)
  q = order.ready_at ? q.not('ready_at', 'is', null) : q.is('ready_at', null)
  const { data: updated, error } = await q.select().maybeSingle()
  if (error) return Response.json({ error: 'No se pudo actualizar el pedido' }, { status: 500 })
  if (!updated) return Response.json({ error: 'Otra persona acaba de cambiar este pedido' }, { status: 409 })
  return Response.json(updated)
}
