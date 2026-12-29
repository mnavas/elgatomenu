import { requireStaff } from '@/lib/auth'
import { paidOrders } from '@/lib/orders/server'
import { getRestaurant } from '@/lib/restaurant'
import { isDay } from '@/lib/day'
import { toCsv } from '@/lib/sales'

export async function GET(req: Request) {
  const { denied } = await requireStaff('admin')
  if (denied) return denied
  const q = new URL(req.url).searchParams
  const from = q.get('from'), to = q.get('to')
  if (!isDay(from) || !isDay(to) || from > to) return Response.json({ error: 'Revisa las fechas' }, { status: 422 })
  const { timezone } = await getRestaurant()
  return new Response(toCsv(await paidOrders(from, to), timezone), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="ventas_${from}_${to}.csv"`, 'Cache-Control': 'no-store' },
  })
}
