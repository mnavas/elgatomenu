import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/server'
import { getRestaurant } from '@/lib/restaurant'
import type { Order } from '@/lib/types'
import PaymentScreen from '@/components/payment/PaymentScreen'

export const dynamic = 'force-dynamic'

export default async function PayPage({
  params,
}: {
  params: Promise<{ orderId: string }>
}) {
  const { orderId } = await params
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) notFound()
  const [restaurant, supabase] = [await getRestaurant(), createServiceClient()]

  const { data: order } = await supabase
    .from('orders')
    .select('id, order_number, status, order_type, table_number, payment_method, total, ready_at, cancel_reason, expires_at, created_at, updated_at')
    .eq('id', orderId)
    .single()

  if (!order) notFound()

  return <PaymentScreen restaurant={restaurant} order={order as Order} />
}
