import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff } from '@/lib/auth'

export async function GET() {
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('sort_order')
    .order('name')
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data)
}

export async function POST(req: Request) {
  const { denied } = await requireStaff('menu')
  if (denied) return denied

  const body = await req.json()
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('categories')
    .insert({ name: body.name.trim(), sort_order: body.sort_order ?? 0 })
    .select()
    .single()
  if (error) return Response.json({ error: error.message }, { status: 400 })
  return Response.json(data, { status: 201 })
}
