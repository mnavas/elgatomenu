import { redirect } from 'next/navigation'
import DashShell from '@/components/dashboard/DashShell'
import { getRestaurant } from '@/lib/restaurant'
import { guardPage } from '@/lib/guard'
import { activeOrders } from '@/lib/orders/server'
import KitchenDashboard from '@/components/dashboard/KitchenDashboard'

export const dynamic = 'force-dynamic'

export default async function KitchenPage() {
  const staff = await guardPage('kitchen')
  const restaurant = await getRestaurant()
  if (!restaurant.kitchen_enabled) redirect(staff.is_admin || staff.can_payment ? '/dashboard' : '/dashboard/sin-acceso')
  return (
    <DashShell>
      <KitchenDashboard restaurant={restaurant} initialOrders={await activeOrders()} />
    </DashShell>
  )
}
