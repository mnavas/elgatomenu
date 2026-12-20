import { createServiceClient } from './supabase/server'
import type { Restaurant } from './types'

// Saving in Ajustes clears this at once; the short expiry also picks up edits made
// directly in Supabase Studio.
const TTL_MS = 30_000
let _cached: Restaurant | null = null
let _cachedAt = 0

export async function getRestaurant(): Promise<Restaurant> {
  if (_cached && Date.now() - _cachedAt < TTL_MS) return _cached
  const supabase = createServiceClient()
  const { data, error } = await supabase.from('restaurant').select('*').single()
  if (error || !data) throw new Error('Restaurant not configured. Run ./elgatomenu install first.')
  _cached = data as Restaurant
  _cachedAt = Date.now()
  return _cached
}

export function clearRestaurantCache(): void {
  _cached = null
}
