import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff } from '@/lib/auth'
import { NextRequest } from 'next/server'

// Staff only: the receipt photo a customer uploaded, so it can be checked by eye.
// Streamed through the app (not a storage link) so it works from any device on
// the network, whatever address the storage service has inside Docker.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { denied } = await requireStaff('payment')
  if (denied) return denied

  const supabase = createServiceClient()
  const { data: receipt } = await supabase.from('receipts').select('storage_path').eq('id', id).single()
  if (!receipt) return new Response('Not found', { status: 404 })

  const { data: file } = await supabase.storage.from('receipts').download(receipt.storage_path)
  if (!file) return new Response('Not found', { status: 404 })
  return new Response(file, {
    headers: { 'Content-Type': file.type || 'image/jpeg', 'Cache-Control': 'private, max-age=3600' },
  })
}
