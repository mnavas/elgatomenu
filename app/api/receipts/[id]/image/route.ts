import { createServiceClient, AUTH_COOKIE } from '@/lib/supabase/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest } from 'next/server'

// Staff only: the receipt photo a customer uploaded, so it can be checked by eye.
// Streamed through the app (not a storage link) so it works from any device on
// the network, whatever address the storage service has inside Docker.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const cookieStore = await cookies()
  const auth = createServerClient(
    process.env.SUPABASE_INTERNAL_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookieOptions: AUTH_COOKIE,
      cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await auth.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const supabase = createServiceClient()
  const { data: receipt } = await supabase.from('receipts').select('storage_path').eq('id', id).single()
  if (!receipt) return new Response('Not found', { status: 404 })

  const { data: file } = await supabase.storage.from('receipts').download(receipt.storage_path)
  if (!file) return new Response('Not found', { status: 404 })
  return new Response(file, {
    headers: { 'Content-Type': file.type || 'image/jpeg', 'Cache-Control': 'private, max-age=3600' },
  })
}
