'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import CatMark from '@/components/ui/CatMark'
import Icon from '@/components/ui/Icon'

export interface NavPerms { admin: boolean; payment: boolean; menu: boolean; kitchen: boolean; kitchenEnabled: boolean }

/** One labelled navigation bar for every staff page, showing only what this person may use. */
export default function DashNav({ restaurantName, perms }: { restaurantName: string; perms: NavPerms }) {
  const pathname = usePathname()
  const router = useRouter()
  const tabs = useRef<HTMLElement>(null)

  // On a phone the open tab may be further right than the screen
  useEffect(() => {
    const nav = tabs.current, on = nav?.querySelector<HTMLElement>('[aria-current]')
    if (nav && on) nav.scrollLeft = on.offsetLeft - (nav.clientWidth - on.clientWidth) / 2
  }, [pathname])

  const items = [
    { href: '/dashboard', label: 'Pedidos', icon: 'orders', show: perms.admin || perms.payment },
    { href: '/dashboard/kitchen', label: 'Cocina', icon: 'kitchen', show: (perms.admin || perms.kitchen) && perms.kitchenEnabled },
    { href: '/dashboard/sales', label: 'Ventas', icon: 'chart', show: perms.admin || perms.payment },
    { href: '/dashboard/menu', label: 'Carta', icon: 'menu', show: perms.admin || perms.menu },
    { href: '/dashboard/share', label: 'Código QR', icon: 'share', show: perms.admin },
    { href: '/dashboard/users', label: 'Equipo', icon: 'users', show: perms.admin },
    { href: '/dashboard/settings', label: 'Ajustes', icon: 'settings', show: perms.admin },
  ].filter(i => i.show)

  async function logout() {
    await createClient().auth.signOut()
    router.push('/dashboard/login')
    router.refresh()
  }

  return (
    <header className="stage sticky top-0 z-30 shadow-lift print:hidden">
      <div className="stage-glow -top-24 right-10 h-48 w-72 bg-brand-500/30" />
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 pt-3 pb-2 lg:pb-3">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5">
          <CatMark className="h-9 w-9 shrink-0 drop-shadow-[0_4px_12px_rgb(226_85_44/.5)]" />
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-semibold leading-tight">{restaurantName}</span>
            <span className="block text-[11px] uppercase tracking-[0.16em] text-white/45">ElGatoMenu</span>
          </span>
        </Link>
        <nav className="ml-auto hidden items-center gap-1 lg:flex">
          {items.map(i => <Tab key={i.href} {...i} active={i.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(i.href)} />)}
        </nav>
        <button onClick={logout} title="Cerrar sesión" aria-label="Cerrar sesión"
          className="ml-auto grid h-9 w-9 place-items-center rounded-xl text-white/55 hover:bg-white/10 hover:text-white lg:ml-1">
          <Icon name="logout" className="h-[18px] w-[18px]" />
        </button>
      </div>
      {/* Phones: the tabs scroll sideways under the name */}
      <nav ref={tabs} className="relative flex gap-1 overflow-x-auto px-3 pb-2.5 lg:hidden [scrollbar-width:none]">
        {items.map(i => <Tab key={i.href} {...i} active={i.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(i.href)} />)}
      </nav>
    </header>
  )
}

function Tab({ href, label, icon, active }: { href: string; label: string; icon: string; active: boolean }) {
  return (
    <Link href={href} aria-current={active ? 'page' : undefined}
      className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
        active ? 'bg-white text-cafe shadow-soft' : 'text-white/70 hover:bg-white/10 hover:text-white'
      }`}>
      <Icon name={icon} className={`h-4 w-4 ${active ? 'text-brand-600' : ''}`} />
      {label}
    </Link>
  )
}
