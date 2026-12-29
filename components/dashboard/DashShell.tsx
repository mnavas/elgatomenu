import { getRestaurant } from '@/lib/restaurant'
import { getProfile, isAdmin } from '@/lib/getProfile'
import DashNav from './DashNav'

/** Wraps a staff page with the shared navigation bar. */
export default async function DashShell({ children }: { children: React.ReactNode }) {
  const [restaurant, profile] = await Promise.all([getRestaurant(), getProfile()])
  const admin = isAdmin(profile)
  return (
    <div className="min-h-screen">
      <DashNav
        restaurantName={restaurant.name}
        perms={{ admin, payment: !!profile?.can_payment, menu: !!profile?.can_menu, kitchen: !!profile?.can_kitchen, kitchenEnabled: !!restaurant.kitchen_enabled }}
      />
      {children}
    </div>
  )
}
