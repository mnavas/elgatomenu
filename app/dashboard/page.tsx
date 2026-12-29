import DashShell from '@/components/dashboard/DashShell'
import { createServiceClient } from '@/lib/supabase/server'
import { getRestaurant } from '@/lib/restaurant'
import { guardPage } from '@/lib/guard'
import { activeOrders, collectedToday } from '@/lib/orders/server'
import DashboardScreen from '@/components/dashboard/DashboardScreen'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const staff = await guardPage('payment')
  const supabase = createServiceClient()
  const count = (t: string) => supabase.from(t).select('id', { count: 'exact', head: true }).then(r => r.count ?? 0)
  const [restaurant, orders, collected, dishes, everOrdered] = await Promise.all([
    getRestaurant(), activeOrders(), collectedToday(), count('menu_items'), count('orders'),
  ])
  const digital = restaurant.accepted_payment_methods.filter(m => m !== 'cash' && m !== 'card')
  return (
    <DashShell>
      <DashboardScreen
        restaurant={restaurant}
        initialOrders={orders}
        initialCollected={collected}
        setup={staff.is_admin && everOrdered === 0 ? {
          name: restaurant.name !== 'Mi Restaurante',
          menu: dishes > 0,
          payment: digital.length > 0 && digital.every(m => m === 'transfer' ? restaurant.transfer_account_number : m === 'deuna' ? restaurant.deuna_qr_url : restaurant.sipi_qr_url),
        } : null}
      />
    </DashShell>
  )
}
