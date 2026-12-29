// The whole service through the server, on a TEST install (it wipes the menu and orders!):
//   node tests/e2e/api.mjs /path/to/test-install
// The owner of that install must be owner@example.com / prueba-1234.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const env = Object.fromEntries(readFileSync(`${process.argv[2]}/.env`, 'utf8').split('\n').filter(l => /^[A-Z_]+=./.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
if (env.OWNER_EMAIL !== 'owner@example.com') throw new Error('This is not a test install: refusing to touch it.')
const W = `http://localhost:${env.WEB_PORT}`, U = `http://localhost:${env.API_PORT}`
const svc = { apikey: env.SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }
const J = { 'Content-Type': 'application/json' }
let n = 0
const ok = (cond, name) => { assert.ok(cond, name); n++; console.log('✓', name) }
const db = async (path, method = 'GET', body) => { const r = await fetch(`${U}/rest/v1/${path}`, { method, headers: svc, body: body && JSON.stringify(body) }); const t = await r.text(); if (!r.ok) throw new Error(`${path}: ${t}`); return t ? JSON.parse(t) : null }

async function login(email) {
  const s = await (await fetch(`${U}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: env.ANON_KEY, ...J }, body: JSON.stringify({ email, password: 'prueba-1234' }) })).text()
  const v = 'base64-' + Buffer.from(s).toString('base64url'), name = 'sb-localhost-auth-token'
  const parts = v.match(/.{1,3180}/g)
  const Cookie = parts.length === 1 ? `${name}=${v}` : parts.map((p, i) => `${name}.${i}=${p}`).join('; ')
  const f = async (path, method = 'GET', body) => { const r = await fetch(W + path, { method, headers: { Cookie, ...J }, body: body && JSON.stringify(body) }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {} ; return { status: r.status, body: j, text: t } }
  f.token = JSON.parse(s).access_token
  return f
}

// A clean restaurant
for (const t of ['receipts', 'order_items', 'orders', 'menu_items', 'categories', 'staff_profiles']) await db(`${t}?id=not.is.null`, 'DELETE')
await db('cash_closings?day=gt.2000-01-01', 'DELETE')
const users = (await (await fetch(`${U}/auth/v1/admin/users`, { headers: svc })).json()).users
for (const u of users.filter(u => u.email !== 'owner@example.com')) await fetch(`${U}/auth/v1/admin/users/${u.id}`, { method: 'DELETE', headers: svc })

const owner = await login('owner@example.com')
const setup = p => owner('/api/restaurant', 'PATCH', p)
await setup({ payment_policy: 'upfront', kitchen_enabled: true, accepted_payment_methods: ['deuna', 'transfer', 'cash', 'card'], tax_rate: 0.15, tax_included: true, service_fee_rate: 0, service_fee_fixed: 0, deuna_account_name: 'La Esquina' })
for (const [who, perm] of [['cocina', 'can_kitchen'], ['caja', 'can_payment'], ['carta', 'can_menu']]) {
  const r = await owner('/api/staff', 'POST', { name: who, email: `${who}@example.com`, password: 'prueba-1234', [perm]: true })
  assert.equal(r.status, 200, r.text)
}
const [cocina, caja, carta] = [await login('cocina@example.com'), await login('caja@example.com'), await login('carta@example.com')]

// ── The menu ──
const imp = await carta('/api/menu/import', 'POST', { text: 'Platos fuertes\nSeco de pollo - con arroz 5.50\nChurrasco 8,50\n\nBebidas\nJugo natural $1.75' })
ok(imp.status === 200 && imp.body.added === 3 && imp.body.categories.length === 2, 'a pasted menu becomes 2 categories and 3 dishes')
ok((await carta('/api/menu/import', 'POST', { text: 'PLATOS FUERTES\nSeco de pollo 9.99' })).body.skipped === 1, 'pasting it again does not double or reprice a dish')
const items = Object.fromEntries((await db('menu_items')).map(i => [i.name, i]))
const steak = items['Churrasco'], stew = items['Seco de pollo'], juice = items['Jugo natural']
const opts = [{ name: 'Término', required: true, multiple: false, choices: [{ name: 'Medio', price: 0 }, { name: 'Bien cocido', price: 0 }] }, { name: 'Extras', multiple: true, choices: [{ name: 'Huevo', price: 0.75 }] }]
ok((await carta(`/api/menu/items/${steak.id}`, 'PATCH', { options: opts, id: stew.id })).body.options.length === 2, 'options are saved, and nothing but the listed fields')

const place = async (lines, o = {}, api = '/api/orders') => { const r = await fetch(W + api, { method: 'POST', headers: J, body: JSON.stringify({ sessionId: 'test', orderType: 'mesa', tableNumber: '5', paymentMethod: 'cash', items: lines, ...o }) }); return { status: r.status, body: await r.json() } }
const L = (item, quantity = 1, more = {}) => ({ menuItemId: item.id, quantity, ...more })
const medio = { options: [{ group: 'Término', choice: 'Medio' }] }
const row = async id => (await db(`orders?id=eq.${id}&select=*,order_items(*)`))[0]
const act = (who, id, status, more = {}) => who(`/api/orders/${id}`, 'PATCH', { status, ...more })
const board = async who => (await who('/api/orders')).body.orders.map(o => o.id)

// ── Doors that were open ──
const anon = (path, method, body, token = env.ANON_KEY) => fetch(`${U}/rest/v1/${path}`, { method, headers: { apikey: env.ANON_KEY, Authorization: `Bearer ${token}`, ...J }, body: body && JSON.stringify(body) })
const fake = { session_id: 'x', order_type: 'mesa', table_number: '66', payment_method: 'cash', status: 'verified', subtotal: 0, total: 0 }
ok(!(await anon('orders', 'POST', fake)).ok, 'a visitor cannot write a paid order into the database')
ok(!(await anon('orders', 'POST', fake, cocina.token)).ok, 'nor can an employee')
ok(!(await anon('orders?select=id', 'GET')).ok, 'a visitor cannot list orders')
ok(!(await anon('cash_closings?select=day', 'GET', null, cocina.token)).ok, 'an employee cannot read closings from the database')
ok((await cocina('/api/restaurant', 'PATCH', { deuna_account_name: 'LADRON' })).status === 403, 'the kitchen cannot change where the money goes')
ok((await caja('/api/restaurant/payment-qr?method=deuna', 'DELETE')).status === 403, 'nor can the till remove the DeUna QR')
ok((await cocina(`/api/menu/items/${stew.id}`, 'PATCH', { price: 0.01 })).status === 403, 'the kitchen cannot change prices')
ok((await fetch(`${W}/api/orders`)).status === 401, 'the list of orders needs a sign-in')
ok((await caja('/api/sales/csv?from=2026-01-01&to=2026-12-31')).status === 403, 'only the owner downloads the accounts')

// ── Ordering ──
for (const q of [0, -3, 1.5, 9999999]) ok((await place([L(stew, q)])).status === 422, `${q} plates is refused`)
ok((await place([L(steak)])).body.error.includes('Término'), 'a required option cannot be skipped')
ok((await place([L(stew)], { tableNumber: ' ' })).status === 400, 'a table order needs its table')
const o1 = await place([L(steak, 2, { options: [...medio.options, { group: 'Extras', choice: 'Huevo', price: -9 }], notes: 'sin sal' }), L(steak, 1, medio), L(juice)])
ok(o1.status === 200 && o1.body.total === 28.75, 'options are priced by the server: 2×9.25 + 8.50 + 1.75')
const r1 = await row(o1.body.orderId)
ok(r1.order_items.some(i => i.notes === 'sin sal' && i.options.length === 2) && r1.tax_rate === 0.15, 'the note, the options and the IVA rate are kept with the order')

// ── Paying first ──
ok(!(await board(cocina)).includes('zzz') && (await act(cocina, r1.id, 'completed')).status === 422, 'an unpaid order cannot be served')
ok((await act(cocina, r1.id, 'verified')).status === 403, 'the kitchen cannot charge')
ok((await act(caja, r1.id, 'verified', { paymentMethod: 'card' })).body.payment_method === 'card', 'the till charges, and can correct the method')
ok((await act(caja, r1.id, 'verified')).status === 422, 'it cannot be charged twice')
ok((await act(cocina, r1.id, 'completed')).body.status === 'completed', 'the kitchen marks it ready')
ok((await act(cocina, r1.id, 'reopened')).body.status === 'verified' && (await act(cocina, r1.id, 'completed')).status === 200, 'and can undo it')
ok((await caja('/api/orders')).body.collected === 28.75, 'collected today still counts what was already served')
const race = await place([L(juice)])
const both = await Promise.all([act(caja, race.body.orderId, 'verified'), act(owner, race.body.orderId, 'rejected')])
ok(both.filter(r => r.status === 200).length >= 1 && ['verified', 'rejected'].includes((await row(race.body.orderId)).status), 'two people pressing at once leave one clear result')
if ((await row(race.body.orderId)).status === 'verified') await act(caja, race.body.orderId, 'rejected', { reason: 'prueba' })

// ── Receipts ──
const png = readFileSync(new URL('./receipt.jpg', import.meta.url))
const sendReceipt = async id => { const fd = new FormData(); fd.set('orderId', id); fd.set('image', new File([png], 'r.jpg', { type: 'image/jpeg' })); return (await fetch(`${W}/api/receipts`, { method: 'POST', body: fd })).json() }
const d1 = (await place([L(juice, 2)], { paymentMethod: 'deuna' })).body
ok((await act(caja, d1.orderId, 'verified')).status === 422, 'a digital order without a receipt is not paid by accident')
ok((await sendReceipt(d1.orderId)).isDuplicate === false, 'the first receipt is clean')
for (let i = 0; i < 60 && (await row(d1.orderId)).status !== 'receipt_received' || (await db(`receipts?order_id=eq.${d1.orderId}`))[0].ocr_status !== 'done'; i++) { if (i > 60) break; await new Promise(r => setTimeout(r, 500)) }
ok((await db(`receipts?order_id=eq.${d1.orderId}`))[0].ocr_status === 'done', 'the receipt is read')
await act(caja, d1.orderId, 'verified')
const d2 = (await place([L(juice)], { paymentMethod: 'deuna' })).body
ok((await sendReceipt(d2.orderId)).isDuplicate === true, 'the same receipt again is flagged')
const flagged = (await caja('/api/orders')).body.orders.find(o => o.id === d2.orderId)
ok(flagged.receipt.duplicate_of.order_number === d1.orderNumber, 'and says which order used it first')
ok((await act(caja, d2.orderId, 'verified')).status === 422, 'it needs a reason')
ok((await act(caja, d2.orderId, 'verified', { overrideReason: 'pagó dos juntos' })).body.override_reason === 'pagó dos juntos', 'which is kept')
const late = (await place([L(juice)], { paymentMethod: 'transfer' })).body
await db(`orders?id=eq.${late.orderId}`, 'PATCH', { expires_at: '2026-01-01T00:00:00Z' })
ok(!(await board(caja)).includes(late.orderId) && (await row(late.orderId)).status === 'expired', 'an abandoned order leaves the list by itself')
ok(!!(await sendReceipt(late.orderId)).receiptId && (await board(caja)).includes(late.orderId), 'someone who paid just too late can still send the receipt')
await act(caja, late.orderId, 'rejected', { reason: 'no llegó' })

// ── Paying at the end ──
await setup({ payment_policy: 'at_end' })
const t1 = (await place([L(stew, 2)], { tableNumber: '8' })).body, t2 = (await place([L(juice, 2)], { tableNumber: '8', paymentMethod: 'deuna' })).body, other = (await place([L(juice)], { tableNumber: '9' })).body
ok((await board(cocina)).includes(t1.orderId) && (await board(cocina)).includes(t2.orderId), 'the kitchen gets the order at once')
ok(Date.parse(t2.expiresAt) - Date.now() > 10 * 3600e3, 'and nobody has 15 minutes to eat')
ok((await act(cocina, t1.orderId, 'completed')).body.ready_at && (await board(caja)).includes(t1.orderId), 'served but unpaid stays on the bill')
const pub = await (await fetch(`${W}/api/orders/${t1.orderId}`)).json()
ok(pub.ready_at && !('verified_by' in pub) && !('session_id' in pub), 'the customer sees it is ready, and nothing internal')
ok((await caja('/api/orders/pay-table', 'POST', { orderIds: [t1.orderId, other.orderId], paymentMethod: 'cash' })).status === 422, 'two tables cannot go on one bill')
ok((await cocina('/api/orders/pay-table', 'POST', { orderIds: [t1.orderId], paymentMethod: 'cash' })).status === 403, 'the kitchen cannot charge a table')
const bill = await caja('/api/orders/pay-table', 'POST', { orderIds: [t1.orderId, t2.orderId], paymentMethod: 'cash' })
ok(bill.body.total === 14.5, 'the table pays once: 11.00 + 3.50')
ok((await row(t1.orderId)).status === 'completed' && (await row(t2.orderId)).status === 'verified', 'what was served is done; what is cooking stays in the kitchen')
ok((await caja('/api/orders/pay-table', 'POST', { orderIds: [t1.orderId, t2.orderId], paymentMethod: 'cash' })).status === 409, 'a table cannot be charged twice')

// ── The day ──
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' }).format(new Date())
ok((await caja('/api/sales/bank', 'POST', { orderId: d1.orderId, seen: true })).body.bank_checked_at, 'a DeUna payment is ticked as seen in the bank')
ok((await caja('/api/sales/bank', 'POST', { orderId: t1.orderId, seen: true })).status === 404, 'cash is not')
const close = await caja('/api/sales/close', 'POST', { day, counted: 14, notes: 'faltó cambio' })
ok(close.body.expected_cash === 14.5 && close.body.counted_cash === 14, 'the close compares 14.50 sold with 14.00 counted')
ok((await caja('/api/sales/close', 'POST', { day, counted: '' })).status === 422, 'an empty count is not zero')
const csv = (await owner(`/api/sales/csv?from=${day}&to=${day}`)).text
ok(csv.includes('28,75') && csv.trim().split('\r\n').length === 6, 'the accountant file has every paid order and only those')
ok((await caja(`/dashboard/sales`)).text.includes('Cuadre del d'), 'the sales page opens')
ok((await act(caja, r1.id, 'rejected')).status === 422 && (await act(caja, r1.id, 'rejected', { reason: 'devuelto' })).status === 200, 'a sale is voided only with a reason')

// ── Phone app ──
const m = await (await fetch(`${W}/api/app/menu`)).json()
ok(m.apiVersion === 1 && m.items.find(i => i.name === 'Churrasco').options.length === 2, 'the app sees the options')
const appOrder = await place([L(stew)], {}, '/api/app/orders')
const view = await (await fetch(`${W}/api/app/orders/${appOrder.body.orderId}`)).json()
ok(view.status === 'pending_payment' && view.order_items[0].name === 'Seco de pollo', 'an app from before 0.4.0 can still order')
console.log(`\n${n} checks passed`)
