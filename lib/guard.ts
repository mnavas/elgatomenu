import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/getProfile'
import { can, type Permission } from '@/lib/auth'
import { getRestaurant } from '@/lib/restaurant'
import type { StaffProfile } from '@/lib/types'

/** For staff pages: signed in and allowed here, or sent to the first page they may use. */
export async function guardPage(...perms: Permission[]): Promise<StaffProfile> {
  const staff = await getProfile()
  if (!staff) redirect('/dashboard/login')
  if (perms.some(p => can(staff, p))) return staff
  const { kitchen_enabled } = await getRestaurant()
  if (can(staff, 'payment')) redirect('/dashboard')
  if (can(staff, 'kitchen') && kitchen_enabled) redirect('/dashboard/kitchen')
  if (can(staff, 'menu')) redirect('/dashboard/menu')
  redirect('/dashboard/sin-acceso')
}
