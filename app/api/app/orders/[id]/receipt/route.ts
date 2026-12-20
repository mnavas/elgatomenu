import { submitReceipt } from '@/lib/customer/submitReceipt'
import { appJson, appOptions } from '@/lib/customer/appApi'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const formData = await req.formData().catch(() => null)
  if (!formData) return appJson({ error: 'Invalid form data' }, 400)
  formData.set('orderId', id)
  if (!formData.get('submittedVia')) formData.set('submittedVia', 'upload')
  const r = await submitReceipt(formData)
  return appJson(r.body, r.status)
}

export const OPTIONS = appOptions
