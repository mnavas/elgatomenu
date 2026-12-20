import { createOrder } from '@/lib/customer/createOrder'
import { appJson, appOptions } from '@/lib/customer/appApi'

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body) return appJson({ error: 'Invalid JSON' }, 400)
  const r = await createOrder(body)
  return appJson(r.body, r.status)
}

export const OPTIONS = appOptions
