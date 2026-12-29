// The customer's cart and recent orders, kept on their phone: a refresh, a call or a
// trip to the bank's app used to empty the cart and lose the way back to the order.
import type { CartItem, ChosenOption, MenuItem } from './types'

const CART = 'elgatomenu_cart', ORDERS = 'elgatomenu_orders', TABLE = 'elgatomenu_table'
const HOURS = 3600_000

function read<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}
function write(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode: works without memory */ }
}

export const lineKey = (id: string, chosen: ChosenOption[], note: string) => JSON.stringify([id, chosen.map(c => [c.group, c.choice]), note.trim()])

export function makeLine(item: MenuItem, chosen: ChosenOption[], note: string, quantity: number): CartItem {
  return { ...item, key: lineKey(item.id, chosen, note), chosen, note: note.trim(), quantity,
    unitPrice: Math.round((Number(item.price) + chosen.reduce((s, c) => s + Number(c.price), 0)) * 100) / 100 }
}

export function saveCart(cart: CartItem[]) {
  write(CART, { at: Date.now(), lines: cart.map(c => ({ id: c.id, chosen: c.chosen, note: c.note, quantity: c.quantity })) })
}

/** The saved cart priced with today's menu; dishes that ran out or changed their options are dropped. */
export function loadCart(menu: MenuItem[]): CartItem[] {
  const saved = read<{ at: number; lines: { id: string; chosen: ChosenOption[]; note: string; quantity: number }[] }>(CART)
  if (!saved || Date.now() - saved.at > 3 * HOURS || !Array.isArray(saved.lines)) return []
  return saved.lines.flatMap(l => {
    const item = menu.find(m => m.id === l.id)
    if (!item) return []
    const chosen = l.chosen.map(c => {
      const now = item.options?.find(g => g.name === c.group)?.choices.find(x => x.name === c.choice)
      return now && { group: c.group, choice: now.name, price: now.price }
    })
    if (chosen.some(c => !c) || item.options?.some(g => g.required && !chosen.some(c => c!.group === g.name))) return []
    return [makeLine(item, chosen as ChosenOption[], l.note, l.quantity)]
  })
}

export function rememberOrder(id: string) {
  write(ORDERS, [{ id, at: Date.now() }, ...recentOrders().filter(o => o.id !== id)].slice(0, 5))
}
export function recentOrders(): { id: string; at: number }[] {
  return (read<{ id: string; at: number }[]>(ORDERS) ?? []).filter(o => Date.now() - o.at < 6 * HOURS)
}

/** The table from the QR (?mesa=5), remembered while they eat. */
export function currentTable(): string {
  if (typeof window === 'undefined') return ''
  const fromQr = new URLSearchParams(window.location.search).get('mesa')?.trim().slice(0, 10)
  if (fromQr) { write(TABLE, { at: Date.now(), table: fromQr }); return fromQr }
  const saved = read<{ at: number; table: string }>(TABLE)
  return saved && Date.now() - saved.at < 3 * HOURS ? saved.table : ''
}
export const rememberTable = (table: string) => write(TABLE, { at: Date.now(), table })
