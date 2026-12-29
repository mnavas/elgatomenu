import type { OrderItem } from '@/lib/types'

/** Dishes with what the customer chose and wrote. A note is never easy to miss. */
export default function ItemLines({ items, currencySymbol: sym }: { items: OrderItem[]; currencySymbol: string }) {
  return (
    <ul className="space-y-1.5 text-sm text-zinc-700">
      {items.map(i => (
        <li key={i.id}>
          <div className="flex justify-between gap-3">
            <span><span className="font-semibold text-brand-600">{i.quantity}×</span> {i.name}</span>
            <span className="tabular-nums text-zinc-500">{sym}{Number(i.subtotal).toFixed(2)}</span>
          </div>
          {i.options?.length > 0 && <p className="pl-6 text-xs text-zinc-500">{i.options.map(o => o.choice).join(' · ')}</p>}
          {i.notes && <p className="ml-6 mt-0.5 inline-block rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">{i.notes}</p>}
        </li>
      ))}
    </ul>
  )
}
