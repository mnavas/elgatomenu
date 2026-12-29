// Customer, till and kitchen in real browser windows, on a TEST install (it wipes the menu and orders!):
//   CHROME=/path/to/chrome node tests/e2e/ui.mjs /path/to/test-install [folder for screenshots]
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const env = Object.fromEntries(readFileSync(`${process.argv[2]}/.env`, 'utf8').split('\n').filter(l => /^[A-Z_]+=./.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
if (env.OWNER_EMAIL !== 'owner@example.com') throw new Error('This is not a test install: refusing to touch it.')
const shots = process.argv[3]; if (shots) mkdirSync(shots, { recursive: true })
const W = `http://localhost:${env.WEB_PORT}`, U = `http://localhost:${env.API_PORT}`
const H = { apikey: env.SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }
const db = async (p, method = 'GET', body) => { const r = await fetch(`${U}/rest/v1/${p}`, { method, headers: H, body: body && JSON.stringify(body) }); const t = await r.text(); if (!r.ok) throw new Error(t); return t ? JSON.parse(t) : null }
let n = 0
const ok = (c, name) => { assert.ok(c, name); n++; console.log('✓', name) }

for (const t of ['receipts', 'order_items', 'orders', 'menu_items', 'categories']) await db(`${t}?id=not.is.null`, 'DELETE')
await db('cash_closings?day=gt.2000-01-01', 'DELETE')
await db('restaurant?id=not.is.null', 'PATCH', { name: 'Mi Restaurante', payment_policy: 'upfront', kitchen_enabled: true, accepted_payment_methods: ['cash'], tax_rate: 0.15, tax_included: true, service_fee_rate: 0, service_fee_fixed: 0, address: null })

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--autoplay-policy=user-gesture-required'] })
const problems = []
const watch = (p, who) => { p.setDefaultTimeout(8000); p.on('pageerror', e => problems.push(`${who}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/WebSocket|Failed to load resource|ERR_/.test(m.text())) problems.push(`${who}: ${m.text()}`) }); return p }
const desk = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'es-EC', timezoneId: 'America/Guayaquil' })
const phone = async () => watch(await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-EC' })).newPage(), 'phone')
const snap = async (p, name, full = false) => { if (shots) { await p.waitForTimeout(700); await p.screenshot({ path: `${shots}/${name}.png`, fullPage: full }) } }

// ── First five minutes ──
const till = watch(await desk.newPage(), 'till')
await till.goto(`${W}/dashboard/login`)
await till.locator('input[type=email]').fill('owner@example.com')
await till.locator('input[type=password]').fill('prueba-1234')
await till.locator('button[type=submit]').click()
await till.getByText('Prepara tu restaurante').waitFor()
// The server remembers the settings for a moment: saving through it clears that
await till.request.patch(`${W}/api/restaurant`, { data: { name: 'Mi Restaurante', payment_policy: 'upfront', kitchen_enabled: true, accepted_payment_methods: ['cash'], address: null } })
await till.reload()
await snap(till, '01-setup')
await till.getByRole('link', { name: /Pon tu carta/ }).click()
await till.getByLabel('Texto de la carta').fill(`Platos fuertes
Hornado cuencano - con mote, llapingachos y curtido 7.50
Seco de pollo - con arroz amarillo y maduro 5.50
Churrasco - con papas, huevo y ensalada 8.50

Sopas
Locro de papa (con queso y aguacate) 3.50
Encebollado (con chifles) 4.00

Bebidas
Jugo natural 1.75
Agua sin gas 0.75`)
await till.getByText('· con mote, llapingachos y curtido').waitFor()
await snap(till, '02-paste')
await till.getByRole('button', { name: 'Agregar 7 platos a la carta' }).click()
await till.getByText('7 platos agregados').waitFor()
ok(true, 'a menu pasted as text is on the menu')
await till.getByRole('button', { name: 'Editar Churrasco' }).click()
await till.getByRole('button', { name: '+ Grupo de opciones' }).click()
await till.getByLabel('Nombre del grupo').fill('Término')
await till.getByLabel('Opción 1', { exact: true }).fill('Medio'); await till.getByLabel('Opción 2', { exact: true }).fill('Bien cocido')
await till.getByRole('button', { name: '+ Grupo de opciones' }).click()
await till.getByLabel('Nombre del grupo').nth(1).fill('Extras')
await till.getByLabel('Obligatorio elegir').nth(1).uncheck(); await till.getByLabel('Puede elegir varias').nth(1).check()
await till.getByLabel('Opción 1', { exact: true }).nth(1).fill('Aguacate'); await till.getByLabel('Precio extra de la opción 1').nth(1).fill('0,75')
await till.getByLabel('Opción 2', { exact: true }).nth(1).fill('Chorizo'); await till.getByLabel('Precio extra de la opción 2').nth(1).fill('1.25')
await snap(till, '03-options')
await till.getByRole('button', { name: 'Guardar', exact: true }).click()
await till.getByText('Término (2) · Extras (2)').waitFor()
await till.getByRole('button', { name: 'Bajar Hornado cuencano' }).click()
await till.waitForTimeout(500)
ok((await db('menu_items?name=eq.Hornado cuencano'))[0].sort_order === 1, 'dishes can be reordered')
await till.getByRole('button', { name: 'Subir Hornado cuencano' }).click(); await till.waitForTimeout(400)
for (const [name, emoji] of Object.entries({ 'Hornado cuencano': '🍖', 'Seco de pollo': '🍗', Churrasco: '🥩', 'Locro de papa': '🥣', Encebollado: '🐟', 'Jugo natural': '🥤', 'Agua sin gas': '💧' })) await db(`menu_items?name=eq.${encodeURIComponent(name)}`, 'PATCH', { emoji })
await till.request.patch(`${W}/api/restaurant`, { data: { name: 'El Gato Cuencano', address: 'Calle Larga 7-45, Cuenca', accepted_payment_methods: ['deuna', 'transfer', 'cash', 'card'], deuna_account_name: 'El Gato Cuencano', transfer_bank: 'Banco Pichincha', transfer_account_number: '2200112233', transfer_account_name: 'El Gato Cuencano' } })
await till.reload(); await snap(till, '04-menu-editor', true)
await till.goto(`${W}/dashboard/share`)
await till.evaluate(() => { window.print = () => { window.printed = true } })
await till.getByPlaceholder('12').fill('6'); await till.getByRole('button', { name: 'Imprimir todas' }).click()
await till.waitForFunction(() => window.printed)
ok(await till.locator('[data-testid=qr-sheet] img').count() === 6, 'six table codes print at once')
if (shots) { await till.emulateMedia({ media: 'print' }); await snap(till, '05-qr-sheet'); await till.emulateMedia({ media: 'screen' }) }

// ── A customer, the till and the kitchen ──
await till.goto(`${W}/dashboard`)
await till.getByText('Todo tranquilo').waitFor()
await till.getByRole('heading', { name: 'Pedidos' }).click() // a tap allows sound
await till.getByText('Sonido encendido').waitFor()
await till.evaluate(() => { window.rings = 0; const o = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.rings++; return o.call(this) } })
const kitchen = watch(await desk.newPage(), 'kitchen')
await kitchen.goto(`${W}/dashboard/kitchen`); await kitchen.getByText('La cocina está al día').waitFor()

const ana = await phone()
await ana.goto(`${W}/?mesa=5`)
await ana.getByRole('button', { name: 'Agregar Churrasco' }).waitFor(); await snap(ana, '10-menu')
await ana.getByRole('button', { name: 'Agregar Churrasco' }).click()
await ana.getByRole('dialog', { name: 'Churrasco' }).waitFor()
await ana.getByRole('button', { name: /^Agregar ·/ }).click()
ok(await ana.getByText('Falta elegir').isVisible(), 'the customer is told what is left to choose')
await ana.getByRole('radio', { name: 'Medio' }).click(); await ana.getByRole('checkbox', { name: /Aguacate/ }).click()
await ana.getByLabel(/Nota para la cocina/).fill('sin cebolla, por favor')
await snap(ana, '11-options')
await ana.getByRole('button', { name: 'Agregar · $9.25' }).click()
await ana.getByRole('button', { name: 'Agregar Jugo natural' }).click()
await ana.reload()
await ana.getByText('2 platos').waitFor()
ok(true, 'the cart survives a refresh')
await ana.getByText('Ver mi pedido').click()
ok(await ana.getByLabel('Número de mesa').inputValue() === '5', 'the table comes from the QR')
await snap(ana, '12-checkout')
await ana.getByRole('radio', { name: /Efectivo/ }).click()
await ana.getByRole('button', { name: /Confirmar pedido/ }).click()
await ana.getByText('Muestra este número en la caja').waitFor()

const card = till.locator('[id^=order-]').first()
await card.waitFor()
ok(await card.getByText('sin cebolla, por favor').isVisible() && await card.getByText('Medio · Aguacate').isVisible(), 'the till sees the order, options and note without reloading')
await till.waitForFunction(() => window.rings > 0); ok(true, 'and hears it')
ok(/^\(1\)/.test(await till.title()), 'the tab says one is waiting')
await card.getByRole('button', { name: 'Cobrar' }).click()
await till.getByRole('button', { name: '$20' }).click()
ok(await till.getByText('$9.00').isVisible(), 'change for 20 on 11.00 is 9.00')
await snap(till, '20-collect')
await till.getByRole('button', { name: 'Ya cobré en efectivo' }).click()
await kitchen.locator('[data-order]').first().waitFor()
ok(await kitchen.getByText('sin cebolla, por favor').isVisible(), 'the kitchen gets the ticket with its note')
await ana.getByText('¡Pago confirmado!').waitFor(); ok(true, 'the customer sees it is paid')
await kitchen.getByRole('button', { name: 'Listo para servir' }).click()
await ana.getByText('¡Tu pedido está listo!').waitFor(); ok(true, 'and that it is ready')
await kitchen.getByRole('button', { name: 'Deshacer' }).click()
await kitchen.locator('[data-order]').first().waitFor(); ok(true, 'a ticket marked by mistake comes back')
await kitchen.getByRole('button', { name: 'Listo para servir' }).click()
await till.getByText('$11.00').first().waitFor(); ok(true, 'collected today keeps the served order')

// A digital payment
await ana.getByRole('link', { name: 'Pedir algo más' }).click()
await ana.getByText('¡Listo!').waitFor(); ok(true, 'the menu shows the way back to the order')
await ana.getByRole('button', { name: 'Agregar Encebollado' }).click(); await ana.getByText('Ver mi pedido').click()
ok(await ana.getByLabel('Número de mesa').inputValue() === '5', 'the second order remembers the table')
await ana.getByRole('radio', { name: /DeUna/ }).click()
await ana.getByRole('button', { name: /Confirmar pedido/ }).click()
await ana.getByText('Elegir la captura del pago').waitFor(); await snap(ana, '13-pay')
await ana.locator('input[type=file]').setInputFiles(new URL('./receipt.jpg', import.meta.url).pathname)
await ana.getByRole('button', { name: 'Enviar comprobante' }).click()
await ana.getByText('Revisando tu pago').waitFor()
await till.getByRole('button', { name: 'Pago correcto, a cocina' }).waitFor()
await till.getByText(/Monto en el comprobante|No se pudo leer/).first().waitFor({ timeout: 30000 })
await till.getByRole('button', { name: 'Pago correcto, a cocina' }).click()
await till.getByText('¿Ya viste el pago en tu banco?').waitFor(); await till.getByRole('button', { name: 'Sí, verificar' }).click()
await kitchen.locator('[data-order]').first().waitFor(); ok(true, 'a DeUna order reaches the kitchen after the receipt')
ok(await kitchen.locator('.overflow-hidden').count() > 0 && await noSideScroll(ana) && await noSideScroll(till), 'nothing scrolls sideways')

// The server goes away
await till.route('**/api/orders', r => r.abort())
await till.getByText('Sin conexión con el servidor').waitFor({ timeout: 20000 }); ok(true, 'the till says when it is not up to date')
await till.unroute('**/api/orders'); await till.getByText('En vivo').waitFor({ timeout: 20000 }); ok(true, 'and recovers alone')

// ── Paying at the end ──
await till.goto(`${W}/dashboard/settings`)
await till.getByRole('button', { name: /Pago al final/ }).click(); await till.getByRole('button', { name: /^Guardar/ }).click()
await till.waitForTimeout(800)
const luis = await phone()
for (const [table, dishes] of [['8', ['Hornado cuencano', 'Jugo natural']], ['8', ['Locro de papa']], ['3', ['Seco de pollo', 'Seco de pollo', 'Agua sin gas']]]) {
  await luis.goto(`${W}/?mesa=${table}`)
  for (const d of dishes) await luis.getByRole('button', { name: new RegExp(`^Agregar (otro )?${d}$`) }).click()
  await luis.getByText('Ver mi pedido').click()
  await luis.getByRole('radio', { name: /Efectivo/ }).click()
  await luis.getByRole('button', { name: /Enviar a cocina/ }).click()
  await luis.getByText('Pedido en la cocina').waitFor()
}
await snap(luis, '14-at-end')
await kitchen.goto(`${W}/dashboard/kitchen`)
await kitchen.locator('[data-order]').nth(3).waitFor(); ok(true, 'paying at the end, the kitchen starts at once')
await kitchen.setViewportSize({ width: 1180, height: 820 }); await snap(kitchen, '21-kitchen')
await till.goto(`${W}/dashboard`)
await till.getByRole('button', { name: 'Cobrar mesa' }).nth(1).waitFor(); await snap(till, '22-tables', true)
ok(await till.getByRole('button', { name: /Mesa 8/ }).getByText('$12.75').isVisible(), 'table 8 owes both orders')
await till.locator('.card-soft', { hasText: 'Mesa 8' }).getByRole('button', { name: 'Cobrar mesa' }).first().click()
await till.getByRole('radio', { name: 'Tarjeta' }).click(); await till.getByRole('button', { name: 'Ya cobré con tarjeta' }).click()
await till.getByText('Mesa 8 cobrada: $12.75').waitFor(); ok(true, 'and pays them at once')

// ── The day ──
const dishes = await db('menu_items')
const at = (d, h) => new Date(Date.now() - d * 864e5 - ((new Date().getUTCHours() + 19) % 24 - h) * 36e5).toISOString()
let seed = 7; const rnd = k => (seed = (seed * 16807) % 2147483647) % k
const past = []
for (let d = 6; d >= 0; d--) for (let i = 0; i < [21, 14, 12, 15, 17, 24, 13][d]; i++) {
  const when = at(d, 12 + rnd(d ? 9 : 5)); if (Date.parse(when) > Date.now()) continue
  past.push({ session_id: 'demo', order_type: 'mesa', table_number: String(1 + rnd(12)), payment_method: ['cash', 'cash', 'deuna', 'deuna', 'transfer', 'card'][rnd(6)], status: 'completed', subtotal: 0, total: 0, created_at: when, paid_at: when, ready_at: when, tax_rate: 0.15, tax_included: true, bank_checked_at: d ? when : rnd(3) ? when : null, lines: Array.from({ length: 1 + rnd(3) }, () => ({ i: dishes[rnd(7)], q: 1 + rnd(2) })) })
}
for (const p of past) p.subtotal = p.total = p.lines.reduce((s, l) => s + l.q * l.i.price, 0)
const saved = await db('orders', 'POST', past.map(({ lines, ...o }) => o)) // eslint-disable-line @typescript-eslint/no-unused-vars
await db('order_items', 'POST', saved.flatMap((o, k) => past[k].lines.map(l => ({ order_id: o.id, name: l.i.name, price: l.i.price, quantity: l.q, subtotal: l.q * l.i.price }))))
const names = ['Ana Prueba', 'Luis Ejemplo', 'Rosa Muestra', 'Juan Demo']
await db('receipts', 'POST', saved.filter(o => ['deuna', 'transfer'].includes(o.payment_method)).map((o, k) => ({ order_id: o.id, storage_path: 'demo', ocr_status: 'done', extracted_tx_id: String(45679000 + k * 37), extracted_amount: o.total, extracted_sender: names[k % 4] })))
await till.goto(`${W}/dashboard/sales`)
await till.getByText('Cuadre del día').waitFor()
const box = till.locator('input[type=checkbox]:not(:checked)').first(); const before = await till.locator('input[type=checkbox]:checked').count()
await box.click(); await till.waitForTimeout(500); await till.reload()
ok(await till.locator('input[type=checkbox]:checked').count() === before + 1, 'a payment ticked in the bank stays ticked')
const cash = parseFloat((await till.getByText('Ventas en efectivo').locator('span').innerText()).replace('$', ''))
await till.getByLabel(/Efectivo contado/).fill((cash - 2).toFixed(2))
ok(await till.getByText('Faltan $2.00').isVisible(), 'the close says what is missing')
await snap(till, '23-sales', true)
await till.getByRole('button', { name: 'Guardar cierre' }).click(); await till.getByText(/Cerrado a las/).waitFor(); ok(true, 'and is saved')
const open = (await db('orders?status=eq.pending_payment&limit=1'))[0]
await till.addInitScript(() => { window.print = () => {} })
await till.goto(`${W}/dashboard/ticket/${open.id}`); ok(await till.getByText('No es factura').isVisible(), 'the ticket says it is not an invoice'); await snap(till, '24-ticket')
const small = watch(await desk.newPage(), 'small'); await small.setViewportSize({ width: 390, height: 844 })
for (const [p, name] of [['', '30-m-orders'], ['/sales', '31-m-sales'], ['/menu', '32-m-menu'], ['/settings', '33-m-settings'], ['/kitchen', '34-m-kitchen']]) {
  await small.goto(`${W}/dashboard${p}`); await small.waitForTimeout(500); ok(await noSideScroll(small), `${p || '/orders'} fits a phone`); await snap(small, name)
}
async function noSideScroll(p) { return p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) }
ok(problems.length === 0, `no errors in any window ${problems.slice(0, 4).join(' | ')}`)
await browser.close()
console.log(`\n${n} checks passed`)
