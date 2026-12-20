import { NextRequest } from 'next/server'
import { submitReceipt } from '@/lib/customer/submitReceipt'

export async function POST(req: NextRequest) {
  const formData = await req.formData().catch(() => null)
  if (!formData) return Response.json({ error: 'Invalid form data' }, { status: 400 })
  const r = await submitReceipt(formData)
  return Response.json(r.body, { status: r.status })
}
