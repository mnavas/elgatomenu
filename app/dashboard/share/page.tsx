import { guardPage } from '@/lib/guard'
import DashShell from '@/components/dashboard/DashShell'
import { getRestaurant } from '@/lib/restaurant'
import ShareMenu from '@/components/dashboard/ShareMenu'

export const dynamic = 'force-dynamic'

export default async function SharePage() {
  await guardPage('admin')

  const restaurant = await getRestaurant()
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

  return (
    <DashShell>
      <ShareMenu restaurantName={restaurant.name} appUrl={appUrl} />
    </DashShell>
  )
}
