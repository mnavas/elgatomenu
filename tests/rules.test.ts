import test from 'node:test'
import assert from 'node:assert/strict'
import { applyAction, inKitchen, isActive } from '../lib/orders/flow'
import { priceLines, cleanOptions, cleanNote } from '../lib/orders/lines'
import { parseMenu } from '../lib/menuPaste'
import { addDays, dayIn, dayRange, isDay } from '../lib/day'
import { summarize, toCsv, ivaOf } from '../lib/sales'
import { calcBreakdown } from '../lib/pricing'
import { parseReceipt } from '../lib/ocr/parser'
import type { Order, Restaurant } from '../lib/types'

const ctx = { now: '2026-12-28T18:00:00Z', userId: 'u1' }
const order = (o: Partial<Order>) => ({ status: 'pending_payment', ready_at: null, payment_method: 'cash', ...o }) as Order

test('the kitchen cooks paid orders, or every order with "pago al final"', () => {
  assert.equal(inKitchen(order({}), 'upfront'), false)
  assert.equal(inKitchen(order({}), 'at_end'), true)
  assert.equal(inKitchen(order({ status: 'verified' }), 'upfront'), true)
  assert.equal(inKitchen(order({ status: 'expired' }), 'at_end'), false)
  assert.equal(inKitchen(order({ status: 'rejected' }), 'at_end'), false)
})

test('paying at the end: served first, collected later, then done', () => {
  const served = applyAction(order({}), 'completed', 'at_end', ctx)
  assert.deepEqual(served, { update: { ready_at: ctx.now } })
  const o = order({ ready_at: ctx.now })
  assert.equal(isActive(o, 'at_end'), true, 'still owes money')
  const paid = applyAction(o, 'verified', 'at_end', ctx)
  assert.equal('update' in paid && paid.update.status, 'completed')
})

test('paying first: nothing is served before the money', () => {
  assert.ok('error' in applyAction(order({}), 'completed', 'upfront', ctx))
  assert.ok('error' in applyAction(order({ payment_method: 'deuna' }), 'verified', 'upfront', ctx), 'no receipt')
  assert.ok('update' in applyAction(order({ payment_method: 'deuna' }), 'verified', 'upfront', { ...ctx, seenInBank: true }))
  const till = applyAction(order({ payment_method: 'deuna' }), 'verified', 'upfront', { ...ctx, paymentMethod: 'cash' })
  assert.equal('update' in till && till.update.payment_method, 'cash')
})

test('a reused receipt and a voided sale both need a reason', () => {
  const dup = { ...order({ payment_method: 'deuna', status: 'receipt_received' }), is_duplicate: true }
  assert.ok('error' in applyAction(dup, 'verified', 'upfront', ctx))
  const ok = applyAction(dup, 'verified', 'upfront', { ...ctx, reason: 'pagó dos veces' })
  assert.equal('update' in ok && ok.update.override_reason, 'pagó dos veces')
  assert.ok('error' in applyAction(order({ status: 'completed' }), 'rejected', 'upfront', ctx))
  const v = applyAction(order({ status: 'completed' }), 'rejected', 'upfront', { ...ctx, reason: 'devuelto' })
  assert.equal('update' in v && v.update.paid_at, null)
})

test('nobody is charged twice, and undo sends a dish back', () => {
  assert.ok('error' in applyAction(order({ status: 'verified' }), 'verified', 'upfront', ctx))
  assert.deepEqual(applyAction(order({ status: 'completed', ready_at: ctx.now }), 'reopened', 'upfront', ctx), { update: { ready_at: null, status: 'verified' } })
  assert.ok('error' in applyAction(order({ status: 'rejected', ready_at: ctx.now }), 'reopened', 'upfront', ctx))
})

const menu = new Map([
  ['a', { id: 'a', name: 'Churrasco', price: '8.50', options: [
    { name: 'Término', required: true, multiple: false, choices: [{ name: 'Medio', price: 0 }, { name: 'Bien cocido', price: 0 }] },
    { name: 'Extras', required: false, multiple: true, choices: [{ name: 'Huevo', price: 0.75 }, { name: 'Aguacate', price: 1.1 }] }] }],
  ['b', { id: 'b', name: 'Locro', price: 3, options: [] }],
])
const line = (o: object) => priceLines([{ menuItemId: 'a', quantity: 1, options: [{ group: 'Término', choice: 'Medio' }], ...o }], menu)

test('lines are priced from the menu, never from the phone', () => {
  const r = line({ quantity: 2, price: 0.01, options: [{ group: 'Término', choice: 'Medio' }, { group: 'Extras', choice: 'Huevo', price: -5 }, { group: 'Extras', choice: 'Aguacate' }] })
  assert.ok('lines' in r)
  assert.equal(r.subtotal, 20.7)
  assert.equal(r.lines[0].options[1].price, 0.75)
})

test('bad orders are refused', () => {
  for (const q of [0, -1, 1.5, 51, 'x', null]) assert.ok('error' in line({ quantity: q }), String(q))
  assert.ok('error' in line({ options: [] }), 'required option missing')
  assert.ok('error' in line({ options: [{ group: 'Término', choice: 'Medio' }, { group: 'Término', choice: 'Bien cocido' }] }))
  assert.ok('error' in line({ options: [{ group: 'Término', choice: 'Crudo' }] }))
  assert.ok('error' in line({ options: [{ group: 'Término', choice: 'Medio' }, { group: 'Gratis', choice: 'Todo' }] }))
  assert.ok('error' in priceLines([{ menuItemId: 'zz', quantity: 1 }], menu))
  assert.ok('error' in priceLines([], menu))
  assert.ok('error' in priceLines([null], menu))
})

test('the same dish can come twice with different notes', () => {
  const r = priceLines([{ menuItemId: 'b', quantity: 1, notes: ' sin\nqueso ' }, { menuItemId: 'b', quantity: 1 }], menu)
  assert.ok('lines' in r)
  assert.deepEqual(r.lines.map(l => l.notes), ['sin queso', null])
  assert.equal(cleanNote('x'.repeat(500))!.length, 140)
})

test('options typed in the editor are checked', () => {
  assert.deepEqual(cleanOptions([{ name: ' Tamaño ', required: true, choices: [{ name: 'Grande', price: '1.5' }, { name: '' }] }]),
    [{ name: 'Tamaño', required: true, multiple: false, choices: [{ name: 'Grande', price: 1.5 }] }])
  assert.ok('error' in cleanOptions([{ name: 'A', choices: [] }]))
  assert.ok('error' in cleanOptions([{ name: 'A', choices: [{ name: 'x', price: -1 }] }]))
  assert.ok('error' in cleanOptions('nope'))
})

test('a menu pasted from anywhere', () => {
  const r = parseMenu(`*PLATOS FUERTES*
• Seco de pollo - con arroz y maduro ........ $5,50
Hornado 7.50
  con mote y llapingachos
Combo 2 $6
Encebollado (con chifles) 4

SOPAS:
Locro de papa\t3.50 USD
Combo 3
Jugo $1.75
`)
  assert.deepEqual(r.map(c => c.name), ['Platos fuertes', 'Sopas', 'Combo 3'])
  assert.deepEqual(r[0].items[0], { name: 'Seco de pollo', description: 'con arroz y maduro', price: 5.5 })
  assert.deepEqual(r[0].items[1], { name: 'Hornado', description: 'con mote y llapingachos', price: 7.5 })
  assert.deepEqual(r[0].items[2], { name: 'Combo 2', description: null, price: 6 })
  assert.equal(r[1].items[0].price, 3.5)
  assert.deepEqual(parseMenu('hola\nqué tal'), [])
  assert.equal(parseMenu('Arroz 2.50')[0].name, 'Carta')
})

test('a dinner in Ecuador belongs to that day, not to tomorrow in UTC', () => {
  const tz = 'America/Guayaquil'
  assert.equal(dayIn(tz, new Date('2026-12-29T01:30:00Z')), '2026-12-28')
  assert.deepEqual(dayRange('2026-12-28', tz), { from: '2026-12-28T05:00:00.000Z', to: '2026-12-29T05:00:00.000Z' })
  assert.deepEqual(dayRange('2026-03-29', 'Europe/Madrid'), { from: '2026-03-28T23:00:00.000Z', to: '2026-03-29T22:00:00.000Z' })
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.ok(isDay('2028-02-29')); assert.ok(!isDay('2026-02-30')); assert.ok(!isDay('hoy'))
})

const sale = (o: Partial<Order>) => ({ id: 'x', order_number: 1, order_type: 'mesa', table_number: '4', payment_method: 'cash', paid_at: '2026-12-29T01:30:00Z',
  subtotal: 11.5, tax_amount: 0, service_fee_amount: 0, total: 11.5, tax_rate: 0.15, tax_included: true, bank_checked_at: null,
  order_items: [{ name: 'Locro', quantity: 2, subtotal: 11.5 }], ...o }) as unknown as Order

test('the day adds up', () => {
  const s = summarize([sale({}), sale({ payment_method: 'deuna', total: 0.1 }), sale({ payment_method: 'deuna', total: 0.2, bank_checked_at: 'x' })], 'America/Guayaquil')
  assert.equal(s.total, 11.8)
  assert.equal(s.expectedCash, 11.5)
  assert.deepEqual(s.unchecked, { count: 1, total: 0.1 })
  assert.deepEqual(s.byHour, [{ hour: 20, total: 11.8 }])
  assert.equal(s.topDishes[0].quantity, 6)
  assert.deepEqual(summarize([], 'America/Guayaquil').byHour, [])
})

test('the accountant gets the IVA, and a table name can not run as a formula', () => {
  assert.equal(ivaOf(sale({})), 1.5)
  assert.equal(ivaOf(sale({ tax_included: false, tax_amount: 1.73 })), 1.73)
  assert.equal(ivaOf(sale({ tax_rate: null })), null)
  const csv = toCsv([sale({ table_number: '=1+1' })], 'America/Guayaquil')
  assert.match(csv, /"'=1\+1"/)
  assert.match(csv, /2026-12-28;20:30;1;/)
  assert.match(csv, /;11,50;1,50;sí;/)
})

test('cents do not drift', () => {
  const r = { tax_included: false, tax_rate: 0.15, service_fee_rate: 0.1, service_fee_fixed: 0 } as Restaurant
  assert.deepEqual(calcBreakdown(0.1 + 0.2, r), { subtotal: 0.3, taxAmount: 0.05, serviceFeeAmount: 0.03, total: 0.38 })
})

test('receipts: the number is a number, and thousands are not cents', () => {
  const p = (t: string) => { const r = parseReceipt(t, 'transfer'); return [r.txId, r.amount] }
  assert.deepEqual(p('Transacción exitosa\nMonto: $12,50'), [null, 12.5])
  assert.deepEqual(p('Transferencia exitosa\nNo. de comprobante: 45678912\nValor $ 1.234,50'), ['45678912', 1234.5])
  assert.deepEqual(p('Número de transacción 0098-77123\nPagaste $4.00'), ['0098-77123', 4])
  assert.deepEqual(p('Comprobante de transferencia\nReferencia: AB12345\nTotal USD 1,050.25'), ['AB12345', 1050.25])
  assert.deepEqual(p('Transacción 2026-12-28\n$3.00 comisión $0.41'), [null, 3])
  assert.equal(parseReceipt('Pagado por: Ana Prueba\nComprobante: 45678912', 'deuna').sender, 'Ana Prueba')
  assert.deepEqual(parseReceipt('DEU-2026-12345678 $5.00', 'deuna').txId, 'DEU-2026-12345678')
})
