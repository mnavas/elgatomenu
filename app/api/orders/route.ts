import { NextRequest } from 'next/server'
import { createOrder } from '@/lib/customer/createOrder'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body) return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  const r = await createOrder(body)
  return Response.json(r.body, { status: r.status })
}
