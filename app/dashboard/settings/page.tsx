import DashShell from '@/components/dashboard/DashShell'
import { getRestaurant } from '@/lib/restaurant'
import { guardPage } from '@/lib/guard'
import RestaurantSettings from '@/components/dashboard/RestaurantSettings'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  await guardPage('admin')
  return (
    <DashShell>
      <RestaurantSettings restaurant={await getRestaurant()} />
    </DashShell>
  )
}
