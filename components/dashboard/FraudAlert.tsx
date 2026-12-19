'use client'

import { useState } from 'react'
import type { Order } from '@/lib/types'
import Icon from '@/components/ui/Icon'

interface Props {
  orders: Order[]
  onScrollTo: (orderId: string) => void
}

export default function FraudAlert({ orders, onScrollTo }: Props) {
  const [dismissed, setDismissed] = useState(false)
  const flagged = orders.filter(o => o.receipt?.is_duplicate)
  if (flagged.length === 0 || dismissed) return null
  const latest = flagged[0]

  return (
    <div className="rise rounded-3xl bg-red-50 ring-1 ring-red-200 p-4 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-500 text-white"><Icon name="alert" className="h-5 w-5" /></span>
        <div className="flex-1">
          <p className="font-semibold text-red-800 text-sm">
            {flagged.length} alerta{flagged.length > 1 ? 's' : ''} de comprobante duplicado
          </p>
          <p className="text-xs text-red-600 mt-0.5">
            Última: Orden #{latest.order_number} — comprobante ya usado anteriormente
          </p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-red-400 hover:text-red-600 text-lg leading-none"
          aria-label="Descartar alerta"
        >
          ×
        </button>
      </div>
      <button
        onClick={() => onScrollTo(latest.id)}
        className="ml-12 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
      >
        Ver orden #{latest.order_number}
      </button>
    </div>
  )
}
