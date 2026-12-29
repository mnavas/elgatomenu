import type { ParsedReceipt } from '@/lib/types'
import type { PaymentMethod } from '@/lib/types'

// DeUna: DEU-1234-12345678
const TX_DEUNA = /DEU-\d{4}-\d{4,8}/i

// Sipi: SIP-123456789
const TX_SIPI = /SIP-\d{4,12}/i

// Generic reference (transfer + fallback): a label, up to a few words, then a number.
// The number needs digits: "Transacción exitosa" used to give the number "exitosa",
// so the next customer's receipt looked like a copy of the first one.
const TX_GENERIC = /(?:comprobante|referencia|documento|c[oó]digo|transacci[oó]n|operaci[oó]n|txid)(?:[^\S\n]+(?:de|del|la|no|nro|n[uú]mero|transferencia|pago|transacci[oó]n))*[.:º°#\s]+((?=[A-Z-]*\d)[A-Z0-9][A-Z0-9-]{4,29})\b/gi

const NUMBER = String.raw`(\d{1,3}(?:[.,]\d{3})+[.,]\d{2}|\d{1,6}[.,]\d{2})(?!\d)`
export const AMOUNT_PATTERNS = {
  labeled: new RegExp(String.raw`(total|monto|pagado|valor|pagaste|transferiste|enviaste)[:\s]*(?:USD|US)?\s*\$?\s*${NUMBER}`, 'i'),
  any: new RegExp(String.raw`(?:\$|USD)\s*${NUMBER}`, 'gi'),
}

export const SENDER_PATTERN =
  /(pagado por|de:|cliente)[:\s]+([A-ZÀ-ÿ][a-zÀ-ÿ]+(?:[^\S\n][A-ZÀ-ÿ][a-zÀ-ÿ]+)+)/i

function normalizeAmount(s: string): number {
  // The last separator is the decimal one: 1.234,50 and 1,234.50 are the same money
  const cents = s.slice(-2)
  return parseFloat(`${s.slice(0, -3).replace(/[.,]/g, '')}.${cents}`)
}

function extractTxId(rawText: string, method: PaymentMethod): string | null {
  if (method === 'deuna') {
    const m = rawText.match(TX_DEUNA)
    if (m) return m[0]
  }
  if (method === 'sipi') {
    const m = rawText.match(TX_SIPI)
    if (m) return m[0]
  }
  // For transfer or as fallback for any method
  for (const m of rawText.matchAll(TX_GENERIC)) {
    const digits = m[1].replace(/\D/g, '').length
    const isDate = /^\d{1,4}-\d{1,2}-\d{1,4}$/.test(m[1])
    if (digits >= 4 && !isDate) return m[1].toUpperCase()
  }
  return null
}

export function parseReceipt(rawText: string, method: PaymentMethod = 'deuna'): ParsedReceipt {
  const txId = extractTxId(rawText, method)

  // Amount — prefer labeled, fall back to largest unlabeled
  let amount: number | null = null
  const labeled = rawText.match(AMOUNT_PATTERNS.labeled)
  if (labeled) {
    amount = normalizeAmount(labeled[2])
  } else {
    const all = [...rawText.matchAll(AMOUNT_PATTERNS.any)]
      .map(m => normalizeAmount(m[1]))
      .filter(n => !isNaN(n) && n > 0)
    if (all.length) amount = Math.max(...all)
  }

  const senderMatch = rawText.match(SENDER_PATTERN)
  const sender = senderMatch ? senderMatch[2].trim() : null

  return { txId, amount, sender, rawText }
}
