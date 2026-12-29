import DashShell from '@/components/dashboard/DashShell'
import SalesScreen from '@/components/dashboard/SalesScreen'
import { createServiceClient } from '@/lib/supabase/server'
import { getRestaurant } from '@/lib/restaurant'
import { guardPage } from '@/lib/guard'
import { paidOrders } from '@/lib/orders/server'
import { addDays, dayIn, dayRange, isDay } from '@/lib/day'
import { summarize } from '@/lib/sales'

export const dynamic = 'force-dynamic'

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const staff = await guardPage('payment')
  const { dia } = await searchParams
  const { timezone, currency_symbol } = await getRestaurant()
  const today = dayIn(timezone)
  const day = isDay(dia) && dia <= today ? dia : today
  const { from, to } = dayRange(day, timezone)
  const supabase = createServiceClient()
  const [week, { data: voided }, { data: closing }] = await Promise.all([
    paidOrders(addDays(day, -6), day),
    supabase.from('orders').select('id, order_number, total, cancel_reason').eq('status', 'rejected').not('cancel_reason', 'is', null)
      .gte('created_at', from).lt('created_at', to).order('order_number'),
    supabase.from('cash_closings').select('*').eq('day', day).maybeSingle(),
  ])
  const of = (d: string) => week.filter(o => dayIn(timezone, new Date(o.paid_at!)) === d)
  const orders = of(day)
  return (
    <DashShell>
      <SalesScreen
        key={day}
        day={day} today={today} timezone={timezone} sym={currency_symbol ?? '$'} isAdmin={staff.is_admin}
        orders={orders} sales={summarize(orders, timezone)} voided={voided ?? []} closing={closing}
        week={Array.from({ length: 7 }, (_, i) => addDays(day, i - 6)).map(d => ({ day: d, total: summarize(of(d), timezone).total }))}
      />
    </DashShell>
  )
}
