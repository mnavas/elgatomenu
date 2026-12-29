'use client'

import { useMemo, useState } from 'react'
import { parseMenu } from '@/lib/menuPaste'
import type { Category, MenuItem } from '@/lib/types'
import { showToast } from '@/components/ui/Toast'
import { Button } from '@/components/ui/Button'

const EXAMPLE = `Platos fuertes
Seco de pollo - con arroz y maduro 5.50
Hornado con mote y llapingachos 7.50

Sopas
Locro de papa 3.50
Encebollado (con chifles) 4.00

Bebidas
Jugo natural 1.75
Agua 0.75`

/** A whole menu from text, checked before it's saved. */
export default function PasteMenu({ sym, onDone, onClose }: { sym: string; onDone: (c: Category[], i: MenuItem[]) => void; onClose: () => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const parsed = useMemo(() => parseMenu(text), [text])
  const count = parsed.reduce((s, c) => s + c.items.length, 0)

  async function save() {
    setBusy(true)
    try {
      const res = await fetch('/api/menu/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error)
      showToast({ text: `${d.added === 1 ? '1 plato agregado' : `${d.added} platos agregados`}${d.skipped ? `, ${d.skipped} ya estaban` : ''}`, type: 'success' })
      onDone(d.categories, d.items)
    } catch (e) {
      showToast({ text: (e as Error).message || 'No se pudo guardar la carta', type: 'error' })
      setBusy(false)
    }
  }

  return (
    <section className="card-soft space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-zinc-900">Pega tu carta</h2>
          <p className="text-sm text-zinc-600">Cópiala de Word, de WhatsApp o escríbela: una línea por plato con su precio al final. Las líneas sin precio son las categorías.</p>
        </div>
        <button onClick={onClose} className="rounded-lg px-2 py-2 text-sm font-medium text-zinc-500 hover:text-zinc-900">Cerrar</button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={13} placeholder={EXAMPLE} aria-label="Texto de la carta" autoFocus
            className="w-full rounded-2xl border border-zinc-300 bg-white p-4 font-mono text-sm leading-relaxed placeholder:text-zinc-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100" />
          {!text && <button onClick={() => setText(EXAMPLE)} className="text-sm font-medium text-brand-700 hover:underline">Probar con este ejemplo</button>}
        </div>
        <div className="max-h-80 overflow-y-auto rounded-2xl bg-zinc-50 p-4 ring-1 ring-zinc-200/70" aria-live="polite">
          {count === 0 ? <p className="text-sm text-zinc-500">{text.trim() ? 'Todavía no vemos platos con precio. Revisa que cada línea termine en el precio, por ejemplo: Encebollado 4.00' : 'Aquí verás cómo queda antes de guardar.'}</p> : parsed.map((c, i) => (
            <div key={i} className="mb-3">
              <p className="font-display font-semibold text-zinc-900">{c.name}</p>
              {c.items.map((it, j) => (
                <p key={j} className="flex justify-between gap-3 text-sm text-zinc-700"><span>{it.name}{it.description && <span className="text-zinc-500"> · {it.description}</span>}</span><span className="tabular-nums">{sym}{it.price.toFixed(2)}</span></p>
              ))}
            </div>
          ))}
        </div>
      </div>
      <Button onClick={save} loading={busy} disabled={!count} className="w-full">{count ? `Agregar ${count === 1 ? '1 plato' : `${count} platos`} a la carta` : 'Agregar a la carta'}</Button>
    </section>
  )
}
