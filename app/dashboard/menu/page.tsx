import DashShell from '@/components/dashboard/DashShell'
import { createServiceClient } from '@/lib/supabase/server'
import { getRestaurant } from '@/lib/restaurant'
import { guardPage } from '@/lib/guard'
import MenuEditor from '@/components/dashboard/MenuEditor'
import type { Category, MenuItem } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function MenuPage() {
  await guardPage('menu')
  const supabase = createServiceClient()
  const [{ data: categories }, { data: items }, restaurant] = await Promise.all([
    supabase.from('categories').select('*').order('sort_order').order('name'),
    supabase.from('menu_items').select('*').order('sort_order').order('name'),
    getRestaurant(),
  ])
  return (
    <DashShell>
      <MenuEditor initialCategories={(categories ?? []) as Category[]} initialItems={(items ?? []) as MenuItem[]} currencySymbol={restaurant.currency_symbol ?? '$'} />
    </DashShell>
  )
}
