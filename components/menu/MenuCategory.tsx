import Image from 'next/image'
import type { Category, MenuItem, Restaurant } from '@/lib/types'
import Icon from '@/components/ui/Icon'

interface Props {
  index: number
  category: Category
  items: MenuItem[]
  restaurant: Restaurant
  getQty: (id: string) => number
  onAdd: (item: MenuItem) => void
  onOpen: (item: MenuItem) => void
  onRemove: (id: string) => void
}

// Each category gets its own warm tint behind the dish emoji
const TINTS = ['bg-brand-50', 'bg-amber-50', 'bg-lime-50', 'bg-rose-50', 'bg-orange-50']

export default function MenuCategory({ index, category, items, restaurant, getQty, onAdd, onOpen, onRemove }: Props) {
  const taxLabel = restaurant.show_price_breakdown && restaurant.tax_rate > 0
    ? restaurant.tax_included
      ? 'IVA incl.'
      : `+${parseFloat((restaurant.tax_rate * 100).toFixed(2))}% IVA`
    : null
  const sym = restaurant.currency_symbol ?? '$'
  const tint = TINTS[index % TINTS.length]

  return (
    <section id={`cat-${category.id}`} className="scroll-mt-16">
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="font-display text-2xl font-semibold text-zinc-900">{category.name}</h2>
        <span className="h-px flex-1 bg-gradient-to-r from-zinc-300 to-transparent" />
        <span className="text-xs text-zinc-400">{items.length}</span>
      </div>
      <div className="space-y-2.5">
        {items.map((item, i) => {
          const qty = getQty(item.id)
          return (
            <div
              key={item.id}
              style={{ ['--i' as string]: i }}
              className={`rise card-soft flex items-center gap-3.5 p-3 transition ${qty > 0 ? 'ring-2 ring-brand-400/60' : ''}`}
            >
              <button onClick={() => onOpen(item)} aria-label={`Ver ${item.name}`} className="flex min-w-0 flex-1 items-center gap-3.5 self-stretch text-left">
              {item.image_url ? (
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl">
                  <Image src={item.image_url} alt={item.name} fill className="object-cover" unoptimized />
                </div>
              ) : (
                <span className={`grid h-20 w-20 shrink-0 place-items-center rounded-2xl text-4xl ${tint}`}>
                  {item.emoji || '🍽️'}
                </span>
              )}

              <div className="flex-1 min-w-0 self-stretch flex flex-col justify-center">
                <p className="font-display text-[17px] font-semibold leading-tight text-zinc-900">{item.name}</p>
                {item.description && (
                  <p className="mt-0.5 text-[13px] leading-snug text-zinc-500 line-clamp-2">{item.description}</p>
                )}
                <p className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="font-display text-lg font-semibold text-brand-700">{sym}{Number(item.price).toFixed(2)}</span>
                  {taxLabel && <span className="text-[11px] text-zinc-400">{taxLabel}</span>}
                </p>
                {item.options?.length > 0 && <p className="mt-0.5 text-xs font-medium text-brand-700">Elige: {item.options.map(o => o.name.toLowerCase()).join(', ')}</p>}
              </div>
              </button>

              {qty === 0 ? (
                <button
                  onClick={() => onAdd(item)}
                  aria-label={`Agregar ${item.name}`}
                  className="btn-brand grid h-11 w-11 shrink-0 place-items-center rounded-full self-end"
                >
                  <Icon name="plus" className="h-5 w-5" strokeWidth={2.6} />
                </button>
              ) : (
                <div className="flex shrink-0 flex-col items-center gap-1 self-stretch justify-between rounded-full bg-zinc-100 p-1">
                  <button
                    onClick={() => onAdd(item)}
                    aria-label={`Agregar otro ${item.name}`}
                    className="btn-brand grid h-8 w-8 place-items-center rounded-full"
                  >
                    <Icon name="plus" className="h-4 w-4" strokeWidth={2.6} />
                  </button>
                  <span key={qty} className="animate-pop font-display text-base font-semibold text-zinc-900">{qty}</span>
                  <button
                    onClick={() => onRemove(item.id)}
                    aria-label={`Quitar ${item.name}`}
                    className="grid h-8 w-8 place-items-center rounded-full bg-white text-zinc-700 shadow-soft hover:text-brand-700"
                  >
                    <Icon name="minus" className="h-4 w-4" strokeWidth={2.6} />
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
