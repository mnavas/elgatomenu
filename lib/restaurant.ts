import { createServiceClient } from './supabase/server'
import type { Restaurant } from './types'

// Saving in Ajustes clears this at once; the short expiry also picks up edits made
// directly in Supabase Studio.
const TTL_MS = 30_000
// Kept on globalThis: Next bundles pages and API routes separately, so a plain
// variable is two variables. Saving cleared one while the menu went on showing the old
// name and payment methods from the other for up to 30 seconds.
const store = globalThis as unknown as { __restaurant?: { value: Restaurant; at: number } }

export async function getRestaurant(): Promise<Restaurant> {
  if (store.__restaurant && Date.now() - store.__restaurant.at < TTL_MS) return store.__restaurant.value
  const supabase = createServiceClient()
  const { data, error } = await supabase.from('restaurant').select('*').single()
  if (error || !data) throw new Error('Restaurant not configured. Run ./elgatomenu install first.')
  store.__restaurant = { value: data as Restaurant, at: Date.now() }
  return store.__restaurant.value
}

export function clearRestaurantCache(): void {
  store.__restaurant = undefined
}
