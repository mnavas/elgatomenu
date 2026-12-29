import { cleanOptions } from '@/lib/orders/lines'
import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff } from '@/lib/auth'

export async function GET() {
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('menu_items')
    .select('*')
    .order('sort_order')
    .order('name')
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}

export async function POST(req: Request) {
  const { denied } = await requireStaff('menu')
  if (denied) return denied

  const body = await req.json().catch(() => null)
  if (!body?.name?.trim() || !(Number(body.price) >= 0 && Number(body.price) < 10000)) return Response.json({ error: 'Escribe el nombre y un precio válido.' }, { status: 422 })
  const options = cleanOptions(body.options)
  if ('error' in options) return Response.json(options, { status: 422 })
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('menu_items')
    .insert({
      category_id:  body.category_id ?? null,
      name:         body.name.trim(),
      description:  body.description?.trim() || null,
      price:        body.price,
      emoji:        body.emoji?.trim() || null,
      available:    body.available ?? true,
      options,
      sort_order:   body.sort_order ?? 0,
    })
    .select()
    .single()
  if (error) return Response.json({ error: error.message }, { status: 400 })
  return Response.json(data, { status: 201 })
}
