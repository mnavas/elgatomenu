import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff, pickFields } from '@/lib/auth'
import { NextRequest } from 'next/server'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { denied } = await requireStaff('menu')
  if (denied) return denied

  const { id } = await params
  const body = await req.json()
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('categories')
    .update(pickFields(body, ['name', 'sort_order']))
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
    .from('categories')
    .delete()
    .eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 400 })
  return new Response(null, { status: 204 })
}
