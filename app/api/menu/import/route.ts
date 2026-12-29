import { createServiceClient } from '@/lib/supabase/server'
import { requireStaff } from '@/lib/auth'
import { parseMenu } from '@/lib/menuPaste'

// Adds a menu pasted as text. Dishes join a category that already has that name;
// a dish that's already there is left alone, so pasting twice doesn't double it.
export async function POST(req: Request) {
  const { denied } = await requireStaff('menu')
  if (denied) return denied
  const body = await req.json().catch(() => null)
  const parsed = parseMenu(String(body?.text ?? '').slice(0, 50_000))
  const count = parsed.reduce((s, c) => s + c.items.length, 0)
  if (!count) return Response.json({ error: 'No encontramos platos con precio en ese texto' }, { status: 422 })
  if (count > 500) return Response.json({ error: 'Son demasiados platos de una vez (máximo 500)' }, { status: 422 })

  const supabase = createServiceClient()
  const [{ data: cats }, { data: items }] = await Promise.all([
    supabase.from('categories').select('*'), supabase.from('menu_items').select('name, category_id'),
  ])
  const norm = (s: string) => s.trim().toLowerCase()
  const known = [...(cats ?? [])]
  let added = 0, skipped = 0
  for (const c of parsed) {
    let cat = known.find(k => norm(k.name) === norm(c.name))
    if (!cat) {
      const { data, error } = await supabase.from('categories').insert({ name: c.name, sort_order: known.length }).select().single()
      if (error) return Response.json({ error: error.message }, { status: 500 })
      cat = data; known.push(data)
    }
    const have = new Set((items ?? []).filter(i => i.category_id === cat.id).map(i => norm(i.name)))
    const base = have.size
    const fresh = c.items.filter(i => { const n = norm(i.name); if (have.has(n)) { skipped++; return false } have.add(n); return true })
    if (!fresh.length) continue
    const rows = fresh.map((i, n) => ({ ...i, category_id: cat.id, sort_order: base + n }))
    const { error } = await supabase.from('menu_items').insert(rows)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    items?.push(...rows)
    added += fresh.length
  }
  const [{ data: categories }, { data: all }] = await Promise.all([
    supabase.from('categories').select('*').order('sort_order').order('name'),
    supabase.from('menu_items').select('*').order('sort_order').order('name'),
  ])
  return Response.json({ added, skipped, categories, items: all })
}
