import { createServiceClient } from '@/lib/supabase/server'
import { getRestaurant } from '@/lib/restaurant'
import { APP_API_VERSION, appJson, appOptions } from '@/lib/customer/appApi'

export const dynamic = 'force-dynamic'

// Everything the phone app needs to show one restaurant's menu and take an order.
export async function GET() {
  let restaurant
  try {
    restaurant = await getRestaurant()
  } catch {
    return appJson({ error: 'not_configured' }, 503)
  }
  const supabase = createServiceClient()
  const [{ data: categories }, { data: items }] = await Promise.all([
    supabase.from('categories').select('id, name, sort_order').order('sort_order'),
    supabase.from('menu_items')
      .select('id, category_id, name, description, price, emoji, image_url, sort_order, options')
      .eq('available', true).order('sort_order'),
  ])
  return appJson({
    app: 'elgatomenu',
    apiVersion: APP_API_VERSION,
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      address: restaurant.address,
      phone: restaurant.phone,
      logo_url: restaurant.logo_url,
      currency_symbol: restaurant.currency_symbol ?? '$',
      tax_rate: Number(restaurant.tax_rate ?? 0),
      tax_included: restaurant.tax_included ?? true,
      service_fee_rate: Number(restaurant.service_fee_rate ?? 0),
      service_fee_fixed: Number(restaurant.service_fee_fixed ?? 0),
      show_price_breakdown: restaurant.show_price_breakdown ?? true,
      payment_policy: restaurant.payment_policy,
      accepted_payment_methods: restaurant.accepted_payment_methods,
      deuna_qr_url: restaurant.deuna_qr_url,
      deuna_account_name: restaurant.deuna_account_name,
      sipi_qr_url: restaurant.sipi_qr_url,
      sipi_account_name: restaurant.sipi_account_name,
      transfer_bank: restaurant.transfer_bank,
      transfer_account_number: restaurant.transfer_account_number,
      transfer_account_name: restaurant.transfer_account_name,
    },
    categories: categories ?? [],
    items: (items ?? []).map(i => ({ ...i, price: Number(i.price) })),
  })
}

export const OPTIONS = appOptions
