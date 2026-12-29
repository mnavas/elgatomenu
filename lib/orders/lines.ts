// Prices what a customer asked for from the menu as it is now. Never trusts a price
// (or an option's price) sent by the phone.
import type { ChosenOption, OptionGroup } from '@/lib/types'

export const MAX_LINES = 40
export const MAX_QTY = 50
export const MAX_NOTE = 140

export interface AskedLine { menuItemId: string; quantity: number; options?: { group: string; choice: string }[]; notes?: string }
export interface MenuRow { id: string; name: string; price: number | string; options?: OptionGroup[] | null }
export interface PricedLine {
  menu_item_id: string; name: string; price: number; quantity: number; subtotal: number
  options: ChosenOption[]; notes: string | null
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** Trims a customer's note and drops line breaks and control characters. */
export function cleanNote(raw: unknown, max = MAX_NOTE): string | null {
  if (typeof raw !== 'string') return null
   
  return raw.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) || null
}

export function priceLines(asked: unknown, menu: Map<string, MenuRow>): { lines: PricedLine[]; subtotal: number } | { error: string } {
  if (!Array.isArray(asked) || asked.length === 0) return { error: 'Missing required fields' }
  if (asked.length > MAX_LINES) return { error: 'Too many lines in one order' }
  const lines: PricedLine[] = []
  for (const a of asked as AskedLine[]) {
    const item = menu.get(a?.menuItemId)
    if (!item) return { error: 'One or more items are unavailable or invalid' }
    const q = Number(a.quantity)
    if (!Number.isInteger(q) || q < 1 || q > MAX_QTY) return { error: `Quantity must be between 1 and ${MAX_QTY}` }

    const groups = item.options ?? []
    const wanted = Array.isArray(a.options) ? a.options : []
    const options: ChosenOption[] = []
    for (const g of groups) {
      const names = new Set(wanted.filter(w => w?.group === g.name).map(w => w.choice))
      const picked = g.choices.filter(c => names.has(c.name))
      if (picked.length !== names.size) return { error: 'One or more items are unavailable or invalid' }
      if (g.required && picked.length === 0) return { error: `Falta elegir: ${g.name} (${item.name})` }
      if (!g.multiple && picked.length > 1) return { error: `Elige solo una opción: ${g.name} (${item.name})` }
      for (const c of picked) options.push({ group: g.name, choice: c.name, price: r2(Number(c.price) || 0) })
    }
    if (wanted.some(w => !groups.some(g => g.name === w?.group))) return { error: 'One or more items are unavailable or invalid' }

    const price = r2(Number(item.price) + options.reduce((s, o) => s + o.price, 0))
    lines.push({ menu_item_id: item.id, name: item.name, price, quantity: q, subtotal: r2(price * q), options, notes: cleanNote(a.notes) })
  }
  return { lines, subtotal: r2(lines.reduce((s, l) => s + l.subtotal, 0)) }
}

/** Checks option groups typed in the menu editor. */
export function cleanOptions(raw: unknown): OptionGroup[] | { error: string } {
  if (raw == null) return []
  if (!Array.isArray(raw) || raw.length > 10) return { error: 'Máximo 10 grupos de opciones por plato' }
  const out: OptionGroup[] = []
  for (const g of raw) {
    const name = cleanNote(g?.name, 40)
    if (!name) return { error: 'Ponle nombre a cada grupo de opciones (por ejemplo: Tamaño)' }
    if (out.some(o => o.name === name)) return { error: `El grupo "${name}" está repetido` }
    const choices: OptionGroup['choices'] = []
    for (const c of Array.isArray(g.choices) ? g.choices : []) {
      const cn = cleanNote(c?.name, 40)
      if (!cn) continue
      const price = Number(c.price || 0)
      if (!Number.isFinite(price) || price < 0 || price > 9999) return { error: `Revisa el precio de "${cn}"` }
      if (choices.some(x => x.name === cn)) return { error: `"${cn}" está repetido en ${name}` }
      choices.push({ name: cn, price: r2(price) })
    }
    if (choices.length === 0) return { error: `Agrega al menos una opción en "${name}"` }
    if (choices.length > 30) return { error: `Máximo 30 opciones en "${name}"` }
    out.push({ name, required: !!g.required, multiple: !!g.multiple, choices })
  }
  return out
}
