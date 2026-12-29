'use client'

import Icon from '@/components/ui/Icon'

export interface DraftGroup { name: string; required: boolean; multiple: boolean; choices: { name: string; price: string }[] }

const input = 'rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500'

/** Sizes, sides, extras: what the customer picks for one dish. */
export default function OptionsEditor({ groups, onChange, sym }: { groups: DraftGroup[]; onChange: (g: DraftGroup[]) => void; sym: string }) {
  const edit = (i: number, g: Partial<DraftGroup>) => onChange(groups.map((x, n) => n === i ? { ...x, ...g } : x))
  return (
    <div className="space-y-3 border-t border-zinc-200 pt-3">
      <p className="text-xs font-medium text-zinc-600">Opciones del plato <span className="font-normal text-zinc-500">(tamaño, acompañante, extras…)</span></p>
      {groups.map((g, i) => (
        <div key={i} className="space-y-2 rounded-xl bg-white p-3 ring-1 ring-zinc-200">
          <div className="flex gap-2">
            <input value={g.name} onChange={e => edit(i, { name: e.target.value })} maxLength={40} placeholder="Nombre. Ej: Acompañante" aria-label="Nombre del grupo" className={`${input} min-w-0 flex-1 font-semibold`} />
            <button type="button" onClick={() => onChange(groups.filter((_, n) => n !== i))} aria-label={`Quitar el grupo ${g.name}`} className="grid h-10 w-10 place-items-center rounded-lg text-zinc-500 hover:text-red-600"><Icon name="trash" className="h-5 w-5" /></button>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-700">
            <label className="flex min-h-8 items-center gap-2"><input type="checkbox" checked={g.required} onChange={e => edit(i, { required: e.target.checked })} className="h-4 w-4 accent-brand-600" />Obligatorio elegir</label>
            <label className="flex min-h-8 items-center gap-2"><input type="checkbox" checked={g.multiple} onChange={e => edit(i, { multiple: e.target.checked })} className="h-4 w-4 accent-brand-600" />Puede elegir varias</label>
          </div>
          {g.choices.map((c, j) => {
            const set = (v: Partial<typeof c>) => edit(i, { choices: g.choices.map((x, n) => n === j ? { ...x, ...v } : x) })
            return (
              <div key={j} className="flex items-center gap-2">
                <input value={c.name} onChange={e => set({ name: e.target.value })} maxLength={40} placeholder={['Arroz', 'Papas fritas', 'Menestra'][j] ?? 'Otra opción'} aria-label={`Opción ${j + 1}`} className={`${input} min-w-0 flex-1`} />
                <span className="text-sm text-zinc-500">+{sym}</span>
                <input value={c.price} onChange={e => set({ price: e.target.value })} inputMode="decimal" placeholder="0" aria-label={`Precio extra de la opción ${j + 1}`} className={`${input} w-16`} />
                <button type="button" onClick={() => edit(i, { choices: g.choices.filter((_, n) => n !== j) })} aria-label={`Quitar opción ${j + 1}`} className="grid h-9 w-9 place-items-center text-zinc-400 hover:text-red-600"><Icon name="close" className="h-4 w-4" /></button>
              </div>
            )
          })}
          <button type="button" onClick={() => edit(i, { choices: [...g.choices, { name: '', price: '' }] })} className="text-sm font-medium text-brand-700 hover:underline">+ Otra opción</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...groups, { name: '', required: true, multiple: false, choices: [{ name: '', price: '' }, { name: '', price: '' }] }])}
        className="rounded-lg border border-dashed border-zinc-400 px-3 py-2 text-sm font-medium text-zinc-700 hover:border-brand-400 hover:text-brand-700">+ Grupo de opciones</button>
    </div>
  )
}
