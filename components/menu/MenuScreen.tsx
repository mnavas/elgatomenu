'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Restaurant, Category, ChosenOption, MenuItem, CartItem } from '@/lib/types'
import { APP_DOWNLOAD_URL } from '@/lib/apps'
import MenuCategory from './MenuCategory'
import CartBar from './CartBar'
import ItemSheet from './ItemSheet'
import MyOrders from './MyOrders'
import { currentTable, loadCart, makeLine, rememberOrder, saveCart } from '@/lib/cart'
import { showToast } from '@/components/ui/Toast'
import OrderSummary from '@/components/order/OrderSummary'
import Icon from '@/components/ui/Icon'

interface Props {
  restaurant: Restaurant
  categories: Category[]
  menuItems: MenuItem[]
}

export default function MenuScreen({ restaurant, categories, menuItems }: Props) {
  const [cart, setCart] = useState<CartItem[]>([])
  const [showSummary, setShowSummary] = useState(false)
  const router = useRouter()

  const [open, setOpen] = useState<MenuItem | null>(null)
  const [loaded, setLoaded] = useState(false)
  const closeSheet = useCallback(() => setOpen(null), [])

  useEffect(() => {
    currentTable() // remembers the table in the QR for later orders
    /* eslint-disable react-hooks/set-state-in-effect -- the cart is kept on the phone, which the server can't read */
    setCart(loadCart(menuItems))
    setLoaded(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (loaded) saveCart(cart) }, [cart, loaded])

  function addLine(item: MenuItem, chosen: ChosenOption[], note: string, quantity: number) {
    const line = makeLine(item, chosen, note, quantity)
    setCart(prev => prev.some(c => c.key === line.key)
      ? prev.map(c => c.key === line.key ? { ...c, quantity: Math.min(50, c.quantity + quantity) } : c)
      : [...prev, line])
  }

  // "+" on a plain dish adds it at once; a dish with options opens to ask
  function addItem(item: MenuItem) {
    if (item.options?.length) setOpen(item)
    else addLine(item, [], '', 1)
  }

  function changeLine(key: string, by: number) {
    setCart(prev => prev.map(c => c.key === key ? { ...c, quantity: Math.min(50, c.quantity + by) } : c).filter(c => c.quantity > 0))
  }

  function removeItem(itemId: string) {
    const last = cart.findLast(c => c.id === itemId)
    if (last) changeLine(last.key, -1)
  }

  function getQty(itemId: string) {
    return cart.reduce((s, c) => c.id === itemId ? s + c.quantity : s, 0)
  }

  function handleOrderCreated(orderId: string) {
    rememberOrder(orderId)
    saveCart([])
    router.push(`/pay/${orderId}`)
  }

  // A dish ran out while they were choosing: show today's menu, keep the rest of the cart
  function handleStale() {
    router.refresh()
    setShowSummary(false)
  }
  useEffect(() => {
    if (!loaded) return
    const gone = cart.filter(c => !menuItems.some(m => m.id === c.id))
    if (gone.length) {
      setCart(prev => prev.filter(c => menuItems.some(m => m.id === c.id))) // eslint-disable-line react-hooks/set-state-in-effect -- the menu changed under the cart
      showToast({ text: `Se acabó: ${gone.map(g => g.name).join(', ')}`, type: 'error' })
    }
  }, [menuItems]) // eslint-disable-line react-hooks/exhaustive-deps

  const itemsByCategory = categories.map(cat => ({
    category: cat,
    items: menuItems.filter(item => item.category_id === cat.id),
  })).filter(g => g.items.length > 0)

  const uncategorized = menuItems.filter(item => !item.category_id)
  const sections = [
    ...itemsByCategory.map(g => ({ id: g.category.id, name: g.category.name })),
    ...(uncategorized.length ? [{ id: 'uncategorized', name: 'Otros' }] : []),
  ]

  // Highlight the category on screen in the sticky bar (scroll-spy)
  const [active, setActive] = useState(sections[0]?.id)
  useEffect(() => {
    const els = sections.map(s => document.getElementById(`cat-${s.id}`)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver(entries => {
      const top = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (top) setActive(top.target.id.replace('cat-', ''))
    }, { rootMargin: '-120px 0px -60% 0px' })
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [sections.length]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.getElementById(`chip-${active}`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [active])

  function jumpTo(id: string) {
    const el = document.getElementById(`cat-${id}`)
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'smooth' })
  }

  return (
    <div className="mx-auto max-w-2xl pb-36">
      {/* Hero */}
      <header className="stage px-5 pt-8 pb-7 sm:rounded-b-[2rem]">
        <div className="stage-glow -top-20 -right-16 h-56 w-56 bg-brand-500/40" />
        <div className="flex items-center gap-4">
          {restaurant.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={restaurant.logo_url} alt="" className="h-16 w-16 rounded-2xl object-cover ring-2 ring-white/15 shadow-lg" />
          ) : (
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-3xl font-display font-semibold shadow-lg ring-2 ring-white/15" style={{ backgroundImage: 'var(--terracota)' }}>
              {restaurant.name.trim()[0]?.toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-saffron/90">Nuestra carta</p>
            <h1 className="font-display text-[30px] leading-[1.05] font-semibold">{restaurant.name}</h1>
            {restaurant.address && (
              <p className="mt-1 flex items-center gap-1 text-sm text-white/65"><Icon name="pin" className="h-3.5 w-3.5" />{restaurant.address}</p>
            )}
          </div>
        </div>
      </header>

      {/* Sticky category bar */}
      {sections.length > 1 && (
        <nav className="sticky top-0 z-10 -mt-px border-b border-zinc-200/70 bg-crema/90 backdrop-blur-md">
          <div className="flex gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]">
            {sections.map(s => (
              <button key={s.id} id={`chip-${s.id}`} onClick={() => jumpTo(s.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  active === s.id ? 'bg-cafe text-white shadow-soft' : 'bg-white text-zinc-600 ring-1 ring-zinc-200 hover:text-zinc-900'
                }`}>
                {s.name}
              </button>
            ))}
          </div>
        </nav>
      )}

      <div className="px-4 pt-5 space-y-8">
        <MyOrders atEnd={restaurant.payment_policy === 'at_end'} />
        {itemsByCategory.length === 0 && uncategorized.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
            <span className="grid h-20 w-20 place-items-center rounded-3xl bg-white text-5xl shadow-soft">🍽️</span>
            <p className="font-display text-xl font-semibold text-zinc-800">La carta está siendo preparada</p>
            <p className="text-sm text-zinc-400">En breve estará disponible. Pide al personal si necesitas ayuda.</p>
          </div>
        ) : (
          <>
            {itemsByCategory.map(({ category, items }, ci) => (
              <MenuCategory
                index={ci}
                key={category.id}
                category={category}
                items={items}
                restaurant={restaurant}
                getQty={getQty}
                onAdd={addItem}
                onOpen={setOpen}
                onRemove={removeItem}
              />
            ))}
            {uncategorized.length > 0 && (
              <MenuCategory
                index={itemsByCategory.length}
                category={{ id: 'uncategorized', name: 'Otros', sort_order: 99 }}
                items={uncategorized}
                restaurant={restaurant}
                getQty={getQty}
                onAdd={addItem}
                onOpen={setOpen}
                onRemove={removeItem}
              />
            )}
            <p className="pt-2 text-center text-sm text-zinc-500">
              ¿Vienes seguido?{' '}
              <a href={APP_DOWNLOAD_URL} className="inline-block py-2 font-semibold text-brand-600 underline">Descarga la app para Android</a>
            </p>
          </>
        )}
      </div>

      {cart.length > 0 && (
        <CartBar cart={cart} restaurant={restaurant} onOpen={() => setShowSummary(true)} />
      )}

      {open && (
        <ItemSheet item={open} sym={restaurant.currency_symbol ?? '$'} onClose={closeSheet}
          onAdd={(chosen, note, qty) => { addLine(open, chosen, note, qty); setOpen(null) }} />
      )}

      {showSummary && cart.length > 0 && (
        <OrderSummary
          restaurant={restaurant}
          cart={cart}
          onClose={() => setShowSummary(false)}
          onChange={changeLine}
          onStale={handleStale}
          onOrderCreated={handleOrderCreated}
        />
      )}
    </div>
  )
}
