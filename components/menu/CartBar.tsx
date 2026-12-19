import type { CartItem, Restaurant } from '@/lib/types'
import { calcBreakdown } from '@/lib/pricing'
import Icon from '@/components/ui/Icon'

interface Props {
  cart: CartItem[]
  restaurant: Restaurant
  onOpen: () => void
}

export default function CartBar({ cart, restaurant, onOpen }: Props) {
  const totalItems = cart.reduce((s, c) => s + c.quantity, 0)
  const subtotal   = cart.reduce((s, c) => s + Number(c.price) * c.quantity, 0)
  const { total }  = calcBreakdown(subtotal, restaurant)

  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 px-4 animate-rise" style={{ paddingBottom: 'max(1.25rem, calc(0.75rem + env(safe-area-inset-bottom, 0px)))' }}>
      <button
        onClick={onOpen}
        className="stage mx-auto flex w-full max-w-2xl items-center gap-3 rounded-[1.4rem] py-3 pl-3 pr-4 text-left shadow-lift transition active:scale-[.99]"
      >
        <span key={totalItems} className="animate-pop grid h-11 w-11 place-items-center rounded-2xl font-display text-lg font-semibold shadow-glow" style={{ backgroundImage: 'var(--terracota)' }}>
          {totalItems}
        </span>
        <span className="flex-1">
          <span className="block font-semibold leading-tight">Ver mi pedido</span>
          <span className="block text-xs text-white/60">{totalItems === 1 ? '1 plato' : `${totalItems} platos`}</span>
        </span>
        <span className="font-display text-xl font-semibold">{restaurant.currency_symbol ?? '$'}{total.toFixed(2)}</span>
        <Icon name="chevron" className="h-5 w-5 text-white/50" />
      </button>
    </div>
  )
}
