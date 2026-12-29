import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff } from '@/lib/auth'

// Saves the order of categories, or of the dishes inside one: ids from first to last.
export async function POST(req: Request) {
  const { denied } = await requireStaff('menu')
  if (denied) return denied
  const body = await req.json().catch(() => null)
  const table = body?.type === 'categories' ? 'categories' : body?.type === 'items' ? 'menu_items' : null
  if (!table || !Array.isArray(body.ids) || body.ids.length > 500) return Response.json({ error: 'Orden no válido' }, { status: 422 })
  const supabase = createServiceClient()
  const results = await Promise.all(body.ids.map((id: string, i: number) => supabase.from(table).update({ sort_order: i }).eq('id', id)))
  if (results.some(r => r.error)) return Response.json({ error: 'No se pudo guardar el orden' }, { status: 500 })
  return Response.json({ ok: true })
}
