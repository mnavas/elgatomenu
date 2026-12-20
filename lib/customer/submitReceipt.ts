import { createServiceClient } from '@/lib/supabase/server'
import type { Result } from './createOrder'
import { ensureReceiptsBucket } from './receiptsBucket'

// Stores a payment receipt for an order and starts OCR. Shared by the web
// payment page (/api/receipts) and the phone app (/api/app/orders/[id]/receipt).
export async function submitReceipt(formData: FormData): Promise<Result> {
  const orderId = formData.get('orderId') as string | null
  const imageFile = formData.get('image') as File | null
  const submittedVia = (formData.get('submittedVia') as string | null) ?? 'upload'

  if (!orderId || !imageFile) {
    return { status: 400, body: { error: 'Missing orderId or image' } }
  }

  if (!['image/jpeg', 'image/png'].includes(imageFile.type)) {
    return { status: 422, body: { error: 'Only JPEG and PNG images are accepted' } }
  }
  if (imageFile.size > 10 * 1024 * 1024) {
    return { status: 422, body: { error: 'Image must be under 10 MB' } }
  }

  const supabase = createServiceClient()

  const { data: order, error: orderErr } = await supabase
    .from('orders')
    .select('id, status, total, payment_method')
    .eq('id', orderId)
    .single()

  if (orderErr || !order) return { status: 404, body: { error: 'Order not found' } }
  if (order.payment_method === 'cash' || order.payment_method === 'card') {
    return { status: 422, body: { error: 'In-person orders do not require a receipt' } }
  }
  if (order.status !== 'pending_payment') {
    return { status: 422, body: { error: 'Order is not awaiting payment' } }
  }

  const imageBuffer = await imageFile.arrayBuffer()
  const hashBuffer = await crypto.subtle.digest('SHA-256', imageBuffer)
  const hash = Buffer.from(hashBuffer).toString('hex')

  const { data: existing } = await supabase
    .from('receipts')
    .select('id, order_id')
    .eq('image_hash', hash)
    .limit(1)
    .maybeSingle()

  const isDuplicate = !!existing
  const duplicateOrderId = existing?.order_id ?? null

  const ext = imageFile.type === 'image/png' ? 'png' : 'jpg'
  const storagePath = `receipts/${orderId}/${Date.now()}.${ext}`
  try {
    await ensureReceiptsBucket(supabase)
  } catch {
    return { status: 500, body: { error: 'Upload failed' } }
  }
  const { error: uploadErr } = await supabase.storage
    .from('receipts')
    .upload(storagePath, imageBuffer, { contentType: imageFile.type, upsert: true })

  if (uploadErr) return { status: 500, body: { error: 'Upload failed' } }

  const { data: receipt, error: receiptErr } = await supabase
    .from('receipts')
    .insert({
      order_id: orderId,
      storage_path: storagePath,
      image_hash: hash,
      ocr_status: 'pending',
      is_duplicate: isDuplicate,
      duplicate_of_order_id: duplicateOrderId,
      submitted_via: submittedVia,
    })
    .select('id')
    .single()

  if (receiptErr || !receipt) return { status: 500, body: { error: 'Failed to save receipt' } }

  await supabase.from('orders').update({ status: 'receipt_received' }).eq('id', orderId)

  // OCR runs in this same server: call it on the loopback address. The public
  // address (NEXT_PUBLIC_APP_URL) is the computer's LAN IP, which a container
  // can't always reach from inside.
  fetch(`http://127.0.0.1:${process.env.PORT ?? 3000}/api/ocr`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OCR_INTERNAL_SECRET}`,
    },
    body: JSON.stringify({ receiptId: receipt.id }),
  }).catch(() => {})

  return { status: 200, body: { receiptId: receipt.id, isDuplicate, duplicateOrderId } }
}
