// Turns a menu typed in Word, WhatsApp or a notebook into categories and dishes:
//
//   Platos fuertes
//   Seco de pollo - con arroz y maduro ... $5,50
//   Encebollado 4.00
//
// A line ending in a price is a dish; a line without one is a category, or the
// description of the dish above when it's indented or in parentheses.

export interface PastedItem { name: string; description: string | null; price: number }
export interface PastedCategory { name: string; items: PastedItem[] }

const PRICE = /[\s.…:\-–—_]*(?:US)?\$?\s*(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:\$|USD|d[oó]lares)?\s*$/i

const tidy = (s: string) => s.replace(/^[\s•·*\-–—]+/, '').replace(/[\s.…:\-–—_]+$/, '').replace(/\*+/g, '').replace(/\s+/g, ' ').trim()
const title = (s: string) => s === s.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(s) ? s[0] + s.slice(1).toLowerCase() : s

export function parseMenu(text: string): PastedCategory[] {
  const out: PastedCategory[] = []
  const current = () => out[out.length - 1] ?? (out.push({ name: 'Carta', items: [] }), out[0])
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue
    const m = raw.match(PRICE)
    const before = m ? tidy(raw.slice(0, m.index)) : ''
    // "Combo 2" or "Mesa 10" ends in a number that isn't a price: it needs decimals, a $ or a separator
    const isPrice = !!m && !!before && (/[.,]\d/.test(m[1]) || /\$|USD|d[oó]lar/i.test(m[0]) || /^\s*(?:[.…:\-–—_]{1,}|\s{2,}|\t)/.test(m[0]))
    if (isPrice) {
      const price = parseFloat(m![1].replace(',', '.'))
      const split = before.match(/^(.+?)(?:\s+[-–—:]\s+|\s*\(|:\s+)(.+?)\)?$/)
      current().items.push({
        name: title(tidy(split ? split[1] : before)).slice(0, 80),
        description: split ? tidy(split[2]).slice(0, 200) : null,
        price,
      })
      continue
    }
    const line = tidy(raw)
    if (!line) continue
    const last = out[out.length - 1]?.items.at(-1)
    if (last && !last.description && /^(\s{2,}|\t|\s*\()/.test(raw)) {
      last.description = line.replace(/^\(|\)$/g, '').slice(0, 200)
      continue
    }
    out.push({ name: title(line).slice(0, 60), items: [] })
  }
  return out.filter(c => c.items.length > 0)
}
