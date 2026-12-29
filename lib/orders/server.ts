import { createServiceClient } from '@/lib/supabase/server'
import { getRestaurant } from '@/lib/restaurant'
import { dayIn, dayRange } from '@/lib/day'
import { isActive } from './flow'
import type { Order, OrderStatus } from '@/lib/types'

export const ORDER_FIELDS = '*, order_items(*), receipt:receipts!receipts_order_id_fkey(*)'

/**
 * Old orders leave the list by themselves: nobody paid in time, or they were paid
 * and served long ago without anyone pressing the button. Nothing did this before,
 * so abandoned orders piled up on the dashboard forever.
 */
export async function tidyOrders(): Promise<void> {
  const supabase = createServiceClient()
  const now = Date.now()
  await supabase.from('orders').update({ status: 'expired' })
    .eq('status', 'pending_payment').lt('expires_at', new Date(now).toISOString())
  await supabase.from('orders').update({ status: 'completed' })
    .eq('status', 'verified').lt('created_at', new Date(now - 18 * 3600_000).toISOString())
}

/** Everything the staff screens show, oldest first. */
export async function activeOrders(): Promise<Order[]> {
  await tidyOrders()
  const supabase = createServiceClient()
  const { payment_policy } = await getRestaurant()
  const { data, error } = await supabase.from('orders').select(ORDER_FIELDS)
    .in('status', ['pending_payment', 'receipt_received', 'ocr_processing', 'verified'])
    .order('created_at', { ascending: true }).limit(500)
  if (error) throw new Error(error.message)
  const orders = (data as Order[]).filter(o => isActive(o, payment_policy))
  await nameDuplicates(orders)
  return orders
}

/** "Already used in order #47": the number people know, not an internal id. */
async function nameDuplicates(orders: Order[]) {
  const ids = orders.map(o => o.receipt?.duplicate_of_order_id).filter(Boolean) as string[]
  if (!ids.length) return
  const { data } = await createServiceClient().from('orders').select('id, order_number, status').in('id', ids)
  for (const o of orders) {
    const d = data?.find(x => x.id === o.receipt?.duplicate_of_order_id)
    if (d && o.receipt) o.receipt.duplicate_of = { order_number: d.order_number, status: d.status as OrderStatus }
  }
}

/** Money collected today, whether or not the dishes were served already. */
export async function collectedToday(): Promise<number> {
  const { timezone } = await getRestaurant()
  const { from, to } = dayRange(dayIn(timezone), timezone)
  const { data } = await createServiceClient().from('orders').select('total').gte('paid_at', from).lt('paid_at', to).limit(5000)
  return (data ?? []).reduce((s, o) => s + Number(o.total), 0)
}

export async function paidOrders(fromDay: string, toDay = fromDay): Promise<Order[]> {
  const { timezone } = await getRestaurant()
  const from = dayRange(fromDay, timezone).from
  const to = dayRange(toDay, timezone).to
  const out: Order[] = []
  // PostgREST returns at most 1000 rows a time
  for (let page = 0; page < 60; page++) {
    const { data, error } = await createServiceClient().from('orders').select(ORDER_FIELDS)
      .gte('paid_at', from).lt('paid_at', to).order('paid_at').order('id').range(page * 1000, page * 1000 + 999)
    if (error) throw new Error(error.message)
    out.push(...(data as Order[]))
    if (data.length < 1000) break
  }
  return out
}
