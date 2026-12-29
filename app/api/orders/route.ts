import { NextRequest } from 'next/server'
import { createOrder } from '@/lib/customer/createOrder'
import { can, requireStaff } from '@/lib/auth'
import { activeOrders, collectedToday } from '@/lib/orders/server'

export const dynamic = 'force-dynamic'

// Staff screens read this on every live change, and every few seconds as a safety net.
export async function GET() {
  const { staff, denied } = await requireStaff('payment', 'kitchen', 'menu')
  if (denied) return denied
  const [orders, collected] = await Promise.all([activeOrders(), can(staff, 'payment') ? collectedToday() : null])
  return Response.json({ orders, collected }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body) return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  const r = await createOrder(body)
  return Response.json(r.body, { status: r.status })
}
