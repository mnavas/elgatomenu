import type { Restaurant } from './types'

export interface PriceBreakdown {
  subtotal: number
  taxAmount: number
  serviceFeeAmount: number
  total: number
}

export function calcBreakdown(rawSubtotal: number, restaurant: Restaurant): PriceBreakdown {
  const subtotal = r2(rawSubtotal)
  const taxAmount = restaurant.tax_included ? 0 : r2(subtotal * restaurant.tax_rate)
  const serviceFeeAmount = r2(subtotal * Number(restaurant.service_fee_rate) + Number(restaurant.service_fee_fixed ?? 0))
  return {
    subtotal,
    taxAmount,
    serviceFeeAmount,
    total: r2(subtotal + taxAmount + serviceFeeAmount),
  }
}

function r2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}
