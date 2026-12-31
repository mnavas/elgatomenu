import { createServiceClient } from '@/lib/supabase/server'
import { getRestaurant } from '@/lib/restaurant'
import { calcBreakdown } from '@/lib/pricing'
import { priceLines, cleanNote, type MenuRow } from '@/lib/orders/lines'
import type { PaymentMethod } from '@/lib/types'

const VALID_PAYMENT_METHODS: PaymentMethod[] = ['deuna', 'sipi', 'transfer', 'cash', 'card']

export interface Result { status: number; body: Record<string, unknown> }

// Places a customer order. Shared by the web menu (/api/orders) and the phone
// app (/api/app/orders), so both price and validate it the same way.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function createOrder(body: any): Promise<Result> {
  const { sessionId, orderType, tableNumber, paymentMethod, items } = body
  // Chosen by the phone, so sending again after a lost answer returns the same order
  const orderId = typeof body.orderId === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.orderId) ? body.orderId : null

  if (typeof sessionId !== 'string' || !sessionId || sessionId.length > 100 || !orderType || !paymentMethod || !Array.isArray(items) || items.length === 0) {
    return { status: 400, body: { error: 'Missing required fields' } }
  }
  if (!['mesa', 'llevar'].includes(orderType)) {
    return { status: 400, body: { error: 'Invalid orderType' } }
  }
  const table = orderType === 'mesa' ? cleanNote(String(tableNumber ?? ''), 10) : null
  if (orderType === 'mesa' && !table) {
    return { status: 400, body: { error: 'Falta el número de mesa' } }
  }
  if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
    return { status: 400, body: { error: 'Invalid paymentMethod' } }
  }

  const restaurant = await getRestaurant()
  if (!restaurant.accepted_payment_methods.includes(paymentMethod)) {
    return { status: 422, body: { error: 'Payment method not accepted by this restaurant' } }
  }

  const supabase = createServiceClient()

  const already = async (): Promise<Result | null> => {
    if (!orderId) return null
    const { data } = await supabase.from('orders').select('id, order_number, total, expires_at')
      .eq('id', orderId).eq('session_id', sessionId).maybeSingle()
    return data && { status: 200, body: { orderId: data.id, orderNumber: data.order_number, total: data.total, expiresAt: data.expires_at } }
  }
  const before = await already()
  if (before) return before

  const menuItemIds = [...new Set(items.map((i: { menuItemId?: unknown }) => String(i?.menuItemId)))]
  if (menuItemIds.some(id => !/^[0-9a-f-]{36}$/i.test(id))) {
    return { status: 422, body: { error: 'One or more items are unavailable or invalid' } }
  }
  const { data: dbItems, error: itemsErr } = await supabase
    .from('menu_items')
    .select('id, price, name, options')
    .in('id', menuItemIds)
    .eq('available', true)

  if (itemsErr || !dbItems) {
    return { status: 500, body: { error: 'Failed to fetch menu items' } }
  }

  const priced = priceLines(items, new Map((dbItems as MenuRow[]).map(i => [i.id, i])))
  if ('error' in priced) return { status: 422, body: { error: priced.error } }

  const { subtotal, taxAmount, serviceFeeAmount, total } = calcBreakdown(priced.subtotal, restaurant)

  // In-person payments (cash/card) get 4-hour expiry — customer is physically present
  const isInPerson = paymentMethod === 'cash' || paymentMethod === 'card'
  // With "pago al final" nobody pays until they've eaten: no 15-minute clock
  const hours = restaurant.payment_policy === 'at_end' ? 12 : isInPerson ? 4 : 0.25
  const expiresAt = new Date(Date.now() + hours * 3600_000).toISOString()

  const { data: order, error: orderErr } = await supabase
    .from('orders')
    .insert({
      ...(orderId ? { id: orderId } : {}),
      session_id: sessionId,
      order_type: orderType,
      table_number: table,
      payment_method: paymentMethod,
      status: 'pending_payment',
      subtotal,
      tax_amount: taxAmount,
      service_fee_amount: serviceFeeAmount,
      total,
      expires_at: expiresAt,
      tax_rate: restaurant.tax_rate,
      tax_included: restaurant.tax_included,
    })
    .select('id, order_number, total, expires_at')
    .single()

  if (orderErr || !order) {
    // Two tries arriving together: the other one made it
    const other = await already()
    if (other) return other
    return { status: 500, body: { error: 'Failed to create order' } }
  }

  const { error: lineErr } = await supabase
    .from('order_items')
    .insert(priced.lines.map(li => ({ ...li, order_id: order.id })))

  if (lineErr) {
    await supabase.from('orders').delete().eq('id', order.id)
    return { status: 500, body: { error: 'Failed to save order items' } }
  }

  return { status: 200, body: {
    orderId: order.id,
    orderNumber: order.order_number,
    total: order.total,
    expiresAt: order.expires_at,
  } }
}
