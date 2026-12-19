'use client'

import { useState } from 'react'
import type { Restaurant } from '@/lib/types'
import Icon from '@/components/ui/Icon'

interface Props {
  restaurant: Restaurant
  total: number
}

export default function TransferPayment({ restaurant, total }: Props) {
  if (!restaurant.transfer_bank && !restaurant.transfer_account_number) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
        Transferencia bancaria no está configurada. Elige otro método de pago.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="card-soft rounded-3xl bg-white ring-1 ring-zinc-200/70 p-5 space-y-3">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500"><Icon name="bank" className="h-4 w-4 text-brand-600" />Datos para transferir</p>

        {restaurant.transfer_bank && (
          <Row label="Banco" value={restaurant.transfer_bank} />
        )}
        {restaurant.transfer_account_name && (
          <Row label="Beneficiario" value={restaurant.transfer_account_name} />
        )}
        {restaurant.transfer_account_number && (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-zinc-500">N° de cuenta</p>
              <p className="font-mono text-lg font-semibold tracking-wide text-zinc-900">{restaurant.transfer_account_number}</p>
            </div>
            <CopyButton text={restaurant.transfer_account_number} label="Copiar número de cuenta" />
          </div>
        )}

        <div className="border-t border-zinc-200 pt-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-zinc-500">Monto a transferir</p>
            <p className="font-display text-3xl font-semibold tabular-nums text-brand-700">{restaurant.currency_symbol ?? '$'}{Number(total).toFixed(2)}</p>
          </div>
          <CopyButton text={Number(total).toFixed(2)} label="Copiar monto" />
        </div>
      </div>

      <ol className="grid grid-cols-3 gap-2 text-center text-xs text-zinc-600">
        {['Abre la app de tu banco', 'Transfiere el monto exacto', 'Sube aquí el comprobante'].map((t, i) => (
          <li key={t} className="rounded-2xl bg-white px-2 py-3 ring-1 ring-zinc-200/70">
            <span className="mx-auto mb-1.5 grid h-6 w-6 place-items-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700">{i + 1}</span>{t}
          </li>
        ))}
      </ol>
    </div>
  )
}

// Says "Copiado" only when the copy really worked
function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle')
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState('ok') } catch { setState('fail') }
    setTimeout(() => setState('idle'), 2000)
  }
  return (
    <button onClick={copy} aria-label={label}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${state === 'ok' ? 'bg-green-100 text-green-700' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'}`}>
      <Icon name={state === 'ok' ? 'check' : 'copy'} className="h-3.5 w-3.5" />
      {state === 'ok' ? 'Copiado' : state === 'fail' ? 'Mantén presionado para copiar' : 'Copiar'}
    </button>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="font-medium text-zinc-900">{value}</p>
    </div>
  )
}
