'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import type { ChosenOption, MenuItem } from '@/lib/types'
import Icon from '@/components/ui/Icon'

interface Props {
  item: MenuItem
  sym: string
  onClose: () => void
  onAdd: (chosen: ChosenOption[], note: string, quantity: number) => void
}

/** One dish up close: its options, a note for the kitchen, and how many. */
export default function ItemSheet({ item, sym, onClose, onAdd }: Props) {
  const [chosen, setChosen] = useState<ChosenOption[]>([])
  const [note, setNote] = useState('')
  const [qty, setQty] = useState(1)
  const [missing, setMissing] = useState<string | null>(null)
  const unit = Number(item.price) + chosen.reduce((s, c) => s + Number(c.price), 0)

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [onClose])

  function toggle(group: MenuItem['options'][number], choice: { name: string; price: number }) {
    setMissing(null)
    const on = chosen.some(c => c.group === group.name && c.choice === choice.name)
    const rest = group.multiple ? chosen.filter(c => !(c.group === group.name && c.choice === choice.name)) : chosen.filter(c => c.group !== group.name)
    setChosen(on && (group.multiple || !group.required) ? rest : [...rest, { group: group.name, choice: choice.name, price: choice.price }])
  }

  function add() {
    const lacks = item.options?.find(g => g.required && !chosen.some(c => c.group === g.name))
    if (lacks) {
      setMissing(lacks.name)
      document.getElementById(`group-${lacks.name}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    // In the menu's order, so the same choices always make the same cart line
    onAdd(item.options.flatMap(g => g.choices.flatMap(c => chosen.filter(x => x.group === g.name && x.choice === c.name))), note, qty)
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-cafe/60 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={item.name} onClick={e => e.stopPropagation()}
        className="animate-rise flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-crema shadow-2xl">
        <div className="flex-1 overflow-y-auto">
          {item.image_url && <div className="relative h-52 w-full"><Image src={item.image_url} alt={item.name} fill className="object-cover" unoptimized /></div>}
          <div className="space-y-5 p-5">
            <div className="flex items-start gap-3">
              {!item.image_url && <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white text-4xl shadow-soft">{item.emoji || '🍽️'}</span>}
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-2xl font-semibold leading-tight text-zinc-900">{item.name}</h2>
                {item.description && <p className="mt-1 text-sm text-zinc-600">{item.description}</p>}
                <p className="mt-1 font-display text-lg font-semibold text-brand-700">{sym}{Number(item.price).toFixed(2)}</p>
              </div>
              <button onClick={onClose} aria-label="Cerrar" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-zinc-600 shadow-soft"><Icon name="close" className="h-5 w-5" /></button>
            </div>

            {item.options?.map(g => (
              <fieldset key={g.name} id={`group-${g.name}`} className={`rounded-2xl bg-white p-4 ring-1 ${missing === g.name ? 'ring-2 ring-red-500' : 'ring-zinc-200/70'}`}>
                <legend className="contents"><span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-zinc-900">{g.name}</span>
                  <span className={`text-xs ${missing === g.name ? 'font-semibold text-red-700' : 'text-zinc-500'}`}>{missing === g.name ? 'Falta elegir' : g.required ? 'Elige una' + (g.multiple ? ' o más' : '') : g.multiple ? 'Las que quieras' : 'Opcional'}</span>
                </span></legend>
                <div className="mt-2 divide-y divide-zinc-100">
                  {g.choices.map(c => {
                    const on = chosen.some(x => x.group === g.name && x.choice === c.name)
                    return (
                      <button key={c.name} role={g.multiple ? 'checkbox' : 'radio'} aria-checked={on} onClick={() => toggle(g, c)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
                        <span className={`grid h-6 w-6 shrink-0 place-items-center border-2 ${g.multiple ? 'rounded-lg' : 'rounded-full'} ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-zinc-300'}`}>{on && <Icon name="check" className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                        <span className="flex-1 text-zinc-800">{c.name}</span>
                        {c.price > 0 && <span className="text-sm tabular-nums text-zinc-600">+{sym}{Number(c.price).toFixed(2)}</span>}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            ))}

            <label className="block text-sm font-medium text-zinc-700">Nota para la cocina <span className="font-normal text-zinc-500">(opcional)</span>
              <input value={note} onChange={e => setNote(e.target.value)} maxLength={140} placeholder="Ej: sin cebolla"
                className="mt-1.5 w-full rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-base font-normal focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100" />
            </label>
          </div>
        </div>
        <div className="flex items-center gap-3 border-t border-zinc-200/70 bg-crema px-5 pt-3" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))' }}>
          <Stepper qty={qty} onMinus={() => setQty(q => Math.max(1, q - 1))} onPlus={() => setQty(q => Math.min(50, q + 1))} name={item.name} />
          <button onClick={add} className="btn-brand flex-1 rounded-2xl px-4 py-3.5 text-base">Agregar · {sym}{(unit * qty).toFixed(2)}</button>
        </div>
      </div>
    </div>
  )
}

export function Stepper({ qty, onMinus, onPlus, name }: { qty: number; onMinus: () => void; onPlus: () => void; name: string }) {
  return (
    <div className="flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 p-1">
      <button onClick={onMinus} aria-label={`Quitar ${name}`} className="grid h-10 w-10 place-items-center rounded-full bg-white text-zinc-700 shadow-soft"><Icon name="minus" className="h-4 w-4" strokeWidth={2.6} /></button>
      <span className="min-w-7 text-center font-display text-lg font-semibold tabular-nums text-zinc-900">{qty}</span>
      <button onClick={onPlus} aria-label={`Agregar otro ${name}`} className="grid h-10 w-10 place-items-center rounded-full bg-white text-zinc-700 shadow-soft"><Icon name="plus" className="h-4 w-4" strokeWidth={2.6} /></button>
    </div>
  )
}
