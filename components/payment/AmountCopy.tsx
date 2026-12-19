'use client'

import { useEffect, useState } from 'react'
import Icon from '@/components/ui/Icon'

/**
 * The amount to pay, big, with copy-to-clipboard. Browsers often block copying until the
 * person taps, so it only says "copiado" when the copy really worked.
 */
export default function AmountCopy({ total, currencySymbol }: { total: number; currencySymbol: string }) {
  const [copied, setCopied] = useState<'no' | 'auto' | 'tap'>('no')

  useEffect(() => {
    navigator.clipboard?.writeText(total.toFixed(2)).then(() => setCopied('auto')).catch(() => {})
  }, [total])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(total.toFixed(2))
      setCopied('tap')
      setTimeout(() => setCopied('auto'), 2000)
    } catch {
      // Clipboard blocked: the amount stays selectable
    }
  }

  return (
    <button
      onClick={handleCopy}
      className="group relative w-full overflow-hidden rounded-3xl p-5 text-center text-white shadow-lift transition active:scale-[.99]"
      style={{ backgroundImage: 'var(--terracota)' }}
    >
      <span className="absolute inset-0 opacity-50" style={{ backgroundImage: 'var(--tile-dark)' }} />
      <p className="relative text-sm font-medium text-white/85">Monto a pagar</p>
      <p className="relative mt-1 font-display text-5xl font-semibold tabular-nums select-all">
        {currencySymbol}{total.toFixed(2)}
      </p>
      <p className="relative mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-sm font-medium">
        {copied === 'no'
          ? <>Toca para copiar el monto</>
          : <><Icon name="check" className="h-4 w-4" strokeWidth={2.6} />{copied === 'tap' ? '¡Copiado!' : 'Copiado — pégalo en tu app'}</>}
      </p>
    </button>
  )
}
