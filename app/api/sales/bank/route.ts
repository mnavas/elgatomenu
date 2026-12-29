import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff } from '@/lib/auth'

// "I see this payment in the bank": the only real proof that a receipt was true.
export async function POST(req: Request) {
  const { staff, denied } = await requireStaff('payment')
  if (denied) return denied
  const body = await req.json().catch(() => null)
  if (!/^[0-9a-f-]{36}$/i.test(String(body?.orderId))) return Response.json({ error: 'Pedido no válido' }, { status: 422 })
  const seen = body.seen === true
  const { data } = await createServiceClient().from('orders')
    .update({ bank_checked_at: seen ? new Date().toISOString() : null, bank_checked_by: seen ? staff.user_id : null })
    .eq('id', body.orderId).not('paid_at', 'is', null).in('payment_method', ['deuna', 'sipi', 'transfer'])
    .select('id, bank_checked_at').maybeSingle()
  if (!data) return Response.json({ error: 'Pedido no encontrado' }, { status: 404 })
  return Response.json(data)
}
