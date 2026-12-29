import { createServiceClient } from '@/lib/supabase/server'
import { appJson, appOptions } from '@/lib/customer/appApi'

export const dynamic = 'force-dynamic'

// One order as its customer sees it. The id is a random UUID that only the
// phone that placed the order knows; staff-only fields (receipts, OCR,
// who verified it) are left out.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return appJson({ error: 'Order not found' }, 404)
  const { data } = await createServiceClient()
    .from('orders')
    .select('id, order_number, order_type, table_number, payment_method, status, subtotal, tax_amount, service_fee_amount, total, ready_at, cancel_reason, expires_at, created_at, updated_at, order_items(name, price, quantity, subtotal, options, notes)')
    .eq('id', id)
    .single()
  if (!data) return appJson({ error: 'Order not found' }, 404)
  return appJson(data)
}

export const OPTIONS = appOptions
