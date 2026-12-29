import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff, pickFields } from '@/lib/auth'
import { cleanOptions } from '@/lib/orders/lines'
import { NextRequest } from 'next/server'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { denied } = await requireStaff('menu')
  if (denied) return denied

  const { id } = await params
  const body = pickFields(await req.json().catch(() => null), ['category_id', 'name', 'description', 'price', 'emoji', 'available', 'sort_order', 'options'])
  if ('price' in body && !(Number(body.price) >= 0 && Number(body.price) < 10000)) return Response.json({ error: 'Ingresa un precio válido.' }, { status: 422 })
  if ('options' in body) {
    const options = cleanOptions(body.options)
    if ('error' in options) return Response.json(options, { status: 422 })
    body.options = options
  }
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('menu_items')
    .update(body)
    .eq('id', id)
    .select()
    .single()
  if (error) return Response.json({ error: error.message }, { status: 400 })
  return Response.json(data)
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { denied } = await requireStaff('menu')
  if (denied) return denied

  const { id } = await params
  const supabase = createServiceClient()
  const { error } = await supabase
    .from('menu_items')
    .delete()
    .eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 400 })
  return new Response(null, { status: 204 })
}
