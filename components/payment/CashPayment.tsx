'use client'

import Icon from '@/components/ui/Icon'

interface Props {
  orderNumber: number
  total: number
  currencySymbol: string
}

export default function CashPayment({ orderNumber, total, currencySymbol }: Props) {
  return (
    <div className="card-soft overflow-hidden rounded-3xl bg-white ring-1 ring-zinc-200/70 text-center">
      <div className="stage px-6 py-6">
        <p className="text-sm text-white/60">Muestra este número en la caja</p>
        <p className="font-display text-7xl font-semibold leading-none mt-2">#{orderNumber}</p>
      </div>
      <div className="space-y-3 p-5">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-green-50 text-green-700"><Icon name="cash" className="h-6 w-6" /></span>
        <p className="font-display text-3xl font-semibold text-zinc-900 tabular-nums">{currencySymbol}{Number(total).toFixed(2)}</p>
        <p className="text-sm text-zinc-600">Acércate a la caja o espera al mesero.<br />Cuando pagues, tu pedido pasa a la cocina y lo verás aquí.</p>
      </div>
    </div>
  )
}
