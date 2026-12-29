import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff } from '@/lib/auth'
import { paidOrders } from '@/lib/orders/server'
import { getRestaurant } from '@/lib/restaurant'
import { dayIn, isDay } from '@/lib/day'
import { summarize } from '@/lib/sales'
import { cleanNote } from '@/lib/orders/lines'

export async function POST(req: Request) {
  const { staff, denied } = await requireStaff('payment')
  if (denied) return denied
  const body = await req.json().catch(() => null)
  const counted = Number(body?.counted)
  const { timezone } = await getRestaurant()
  if (!isDay(body?.day) || body.day > dayIn(timezone)) return Response.json({ error: 'Fecha no válida' }, { status: 422 })
  if (body.counted === '' || body.counted == null || !Number.isFinite(counted) || counted < 0 || counted > 1e6) return Response.json({ error: 'Escribe cuánto efectivo contaste' }, { status: 422 })
  const { expectedCash } = summarize(await paidOrders(body.day), timezone)
  const { data, error } = await createServiceClient().from('cash_closings').upsert({
    day: body.day, expected_cash: expectedCash, counted_cash: Math.round(counted * 100) / 100,
    notes: cleanNote(body.notes, 300), closed_by: staff.user_id, closed_at: new Date().toISOString(),
  }).select().single()
  if (error) return Response.json({ error: 'No se pudo guardar el cierre' }, { status: 500 })
  return Response.json(data)
}
