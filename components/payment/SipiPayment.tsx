'use client'

import type { Restaurant } from '@/lib/types'

interface Props {
  restaurant: Restaurant
}

export default function SipiPayment({ restaurant }: Props) {
  if (!restaurant.sipi_qr_url && !restaurant.sipi_account_name) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
        Sipi no está configurado en este restaurante. Elige otro método de pago.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {restaurant.sipi_qr_url && (
        <div className="card-soft flex flex-col items-center gap-3 rounded-3xl bg-white ring-1 ring-zinc-200/70 p-5">
          <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">Código QR Sipi</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={restaurant.sipi_qr_url}
            alt="QR de pago Sipi"
            className="w-56 h-56 object-contain rounded-2xl"
          />
          {restaurant.sipi_account_name && (
            <p className="text-sm font-medium text-zinc-700">{restaurant.sipi_account_name}</p>
          )}
        </div>
      )}

      {!restaurant.sipi_qr_url && restaurant.sipi_account_name && (
        <div className="card-soft rounded-3xl bg-white ring-1 ring-zinc-200/70 p-5 text-center space-y-1">
          <p className="text-xs text-zinc-500">Cuenta Sipi</p>
          <p className="font-semibold text-zinc-900">{restaurant.sipi_account_name}</p>
        </div>
      )}

      <ol className="grid grid-cols-3 gap-2 text-center text-xs text-zinc-600">
        {['Abre Sipi y escanea el QR', 'Pega el monto y confirma', 'Sube aquí el comprobante'].map((t, i) => (
          <li key={t} className="rounded-2xl bg-white px-2 py-3 ring-1 ring-zinc-200/70">
            <span className="mx-auto mb-1.5 grid h-6 w-6 place-items-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700">{i + 1}</span>{t}
          </li>
        ))}
      </ol>
    </div>
  )
}
