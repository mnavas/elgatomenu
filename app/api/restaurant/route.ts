import { createServiceClient } from '@/lib/supabase/server'
import { getRestaurant, clearRestaurantCache } from '@/lib/restaurant'
import { requireStaff, pickFields } from '@/lib/auth'

const FIELDS = ['name', 'address', 'phone', 'ruc', 'currency_symbol', 'show_price_breakdown', 'kitchen_enabled', 'timezone',
  'payment_policy', 'accepted_payment_methods', 'deuna_qr_url', 'deuna_account_name', 'sipi_qr_url', 'sipi_account_name',
  'transfer_bank', 'transfer_account_number', 'transfer_account_name', 'tax_rate', 'tax_included', 'service_fee_rate', 'service_fee_fixed']

export async function GET() {
  const restaurant = await getRestaurant()
  return Response.json(restaurant)
}

export async function PATCH(req: Request) {
  const { denied } = await requireStaff('admin')
  if (denied) return denied

  const body = pickFields(await req.json().catch(() => null), FIELDS)
  if (Object.keys(body).length === 0) return Response.json({ error: 'Nada que guardar' }, { status: 422 })
  if ('timezone' in body) {
    try { new Intl.DateTimeFormat('es', { timeZone: String(body.timezone) }) } catch {
      return Response.json({ error: 'Zona horaria no válida' }, { status: 422 })
    }
  }
  const { id } = await getRestaurant()
  const { data, error } = await createServiceClient()
    .from('restaurant').update(body).eq('id', id).select().single()

  if (error) return Response.json({ error: error.message }, { status: 400 })
  clearRestaurantCache()
  return Response.json(data)
}
