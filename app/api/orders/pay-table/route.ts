import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff } from '@/lib/auth'
import type { PaymentMethod } from '@/lib/types'

const METHODS: PaymentMethod[] = ['deuna', 'sipi', 'transfer', 'cash', 'card']

// One bill for a whole table: everything it ordered, paid at once.
export async function POST(req: Request) {
  const { staff, denied } = await requireStaff('payment')
  if (denied) return denied
  const body = await req.json().catch(() => null)
  const ids: string[] = Array.isArray(body?.orderIds) ? [...new Set<string>(body.orderIds.map(String))].slice(0, 50) : []
  const method = body?.paymentMethod as PaymentMethod
  if (!ids.length || ids.some(i => !/^[0-9a-f-]{36}$/i.test(i)) || !METHODS.includes(method)) return Response.json({ error: 'Faltan datos del cobro' }, { status: 422 })

  const supabase = createServiceClient()
  const { data: orders } = await supabase.from('orders')
    .select('id, status, ready_at, total, table_number, receipt:receipts!receipts_order_id_fkey(is_duplicate)').in('id', ids)
  if (!orders || orders.length !== ids.length) return Response.json({ error: 'Algún pedido ya no existe' }, { status: 404 })
  if (new Set(orders.map(o => o.table_number)).size > 1) return Response.json({ error: 'Los pedidos son de mesas distintas' }, { status: 422 })
  const unpaid = ['pending_payment', 'receipt_received', 'ocr_processing']
  if (orders.some(o => !unpaid.includes(o.status))) return Response.json({ error: 'Algún pedido de la mesa ya cambió. Revisa la lista.' }, { status: 409 })
  if (method !== 'cash' && method !== 'card' && orders.some(o => (o.receipt as unknown as { is_duplicate?: boolean } | null)?.is_duplicate)) {
    return Response.json({ error: 'Un comprobante de esta mesa está repetido. Revísalo en su pedido.' }, { status: 422 })
  }

  const paid = { paid_at: new Date().toISOString(), verified_by: staff.user_id, payment_method: method }
  let total = 0
  for (const [served, status] of [[false, 'verified'], [true, 'completed']] as const) {
    const group = orders.filter(o => !!o.ready_at === served)
    if (!group.length) continue
    let q = supabase.from('orders').update({ ...paid, status }).in('id', group.map(o => o.id)).in('status', unpaid)
    q = served ? q.not('ready_at', 'is', null) : q.is('ready_at', null)
    const { data, error } = await q.select('id, total')
    if (error) return Response.json({ error: 'No se pudo registrar el cobro' }, { status: 500 })
    total += data.reduce((s, o) => s + Number(o.total), 0)
    if (data.length !== group.length) return Response.json({ error: 'Un pedido de la mesa cambió mientras cobrabas. Revisa la lista.' }, { status: 409 })
  }
  return Response.json({ paid: ids.length, total })
}
