import { getProfile } from '@/lib/getProfile'
import type { StaffProfile } from '@/lib/types'

export type Permission = 'menu' | 'payment' | 'kitchen' | 'admin'

export function can(p: StaffProfile | null, perm: Permission): boolean {
  if (!p) return false
  if (p.is_admin) return true
  return perm === 'menu' ? p.can_menu : perm === 'payment' ? p.can_payment : perm === 'kitchen' ? p.can_kitchen : false
}

/**
 * For API routes: the signed-in person if they hold one of these permissions,
 * otherwise the response to send back. Being signed in is not enough: a kitchen
 * account could change the DeUna QR and send the customers' money elsewhere.
 */
export async function requireStaff(...perms: Permission[]): Promise<{ staff: StaffProfile; denied?: undefined } | { staff?: undefined; denied: Response }> {
  const staff = await getProfile()
  if (!staff) return { denied: Response.json({ error: 'Inicia sesión de nuevo' }, { status: 401 }) }
  if (!perms.some(p => can(staff, p))) return { denied: Response.json({ error: 'Tu cuenta no tiene permiso para esto' }, { status: 403 }) }
  return { staff }
}

/** Only the listed fields of a request body: nothing else can be written. */
export function pickFields(body: unknown, allowed: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries((body ?? {}) as object).filter(([k, v]) => allowed.includes(k) && v !== undefined))
}
