# Changelog

## Unreleased

- **The Android app can be downloaded from the menu** (a line at the end) and from the dashboard's QR page.
- **Phone app: an order can't be placed twice.** If the Wi-Fi fails just as an order is sent, sending it
  again returns the same order instead of cooking everything twice.

## 0.4.1 — 2026-12-29 · Security

**Update now: `./elgatomenu update`.** Your data stays.

- **The database admin (port 3001) answered to the whole network, without a password.** Anyone on the
  same Wi-Fi could read and change everything, accounts included. Now it opens only on the server itself.

## 0.4.0 "De la mesa a la caja" — 2026-12-28

From the table to the till: open bills per table, a daily close against the bank, dish
options, and the doors that were left open, closed. **Update soon if you run 0.3.0**: see
"Security".

Coming from 0.3.0 or earlier: `./elgatomenu backup`, then `./elgatomenu update`. From this
version on, `update` makes the backup itself.

### New
- **Ventas**, a page with any day's sales by payment method, hour and dish, the last seven
  days, and a CSV for your accountant.
- **Cuadre del día.** Tick each DeUna, Sipi or transfer payment as you see it in the bank;
  whatever is left never arrived. Count the cash and see whether it matches.
- **Open bills per table** with *pago al final*, collected in one step.
- **Cobrar** works out the change, and records how the customer really paid.
- **Options and notes per dish**: "Término", "Extras (+0.75)", "sin cebolla".
- **Paste your menu** as text from Word or WhatsApp. Reorder categories and dishes with arrows.
- **All the table QR codes on one print.** A printable order ticket.
- **A bell** for new orders, **Deshacer** in the kitchen, and a clear sign when the
  connection drops.
- Customers see why an order was refused, find their open orders again from the menu, and can
  still send a receipt when the time to pay ran out.
- The customer app API carries options, notes, `ready_at` and `cancel_reason`.

### Security
- **Anyone on the Wi-Fi could write an order already marked as paid** straight into the
  database with the public key every phone receives. Orders now go only through the server.
- **Any staff account could change the DeUna account, the bank details, prices and settings**,
  including a kitchen-only one. Every action now checks the person's permissions.
- A failed lookup of someone's permissions counted as "admin". It now means no access.
- Next.js 16.2.6 → 16.5.3 and its libraries: the old version had published
  remote-code-execution flaws in image handling. `npm audit` reports nothing today.

### Fixed
- **`restore` said "Database restored" and restored nothing** when there was already data. It
  now replaces everything in one step, saves what you have first, and checks the result.
- **Backups had no photos.** They're included now.
- **With *pago al final* the kitchen didn't see orders until they were paid**, and digital
  orders expired in 15 minutes, while people were still eating.
- "Cobrado hoy" dropped as orders were served, and used the browser's idea of "today".
- Unpaid orders never expired. Without a kitchen screen, paid ones never left the list.
- The reader took "exitosa" (from "Transacción exitosa") as the transaction number, so the
  next honest receipt was flagged as reused.
- The reason for approving a reused receipt wasn't saved, though the guide said it was.
- A tax of 12.5 % turned into 13 % when saving the settings; changes took up to 30 seconds to
  reach the menu.
- Orders for millions of plates were accepted. The limit is 50 of each dish.

### Removed
- `supabase/seed.ts`, which wrote to a table that hasn't existed for several versions.

## 0.3.0 — 2026-12-20

ElGatoMenu installed from a clean copy with `./elgatomenu install` (in isolation, with its
own database) and run end to end for the first time: the owner signing in from another device, customers ordering from a phone browser
and from the phone app, staff confirming payments, the kitchen marking orders ready. It
turned up several things that had never worked outside the developer's computer.

### New
- **Phone app support.** A small customer API under `/api/app` (menu, place an order, follow
  it, send the receipt) for the ElGatoMenu phone app. The app adds a restaurant by scanning
  the same QR code that opens the web menu; a table's own code fills in the table number.
  See [docs/app-api.md](docs/app-api.md).
- **Ports that don't collide.** If another app already uses port 3000, 8000, 3001 or 8443, the
  installer takes the next free one and saves it in `.env` (`WEB_PORT`, `API_PORT`,
  `STUDIO_PORT`, `API_HTTPS_PORT`).
- **The startup log prints both links**: this computer, and the address phones on the Wi-Fi
  use (`HOST_LAN_IP` in `.env`; `./elgatomenu update` fills it in on older installs).

### Fixed
- **Pages crashed on every device except the server computer.** Phones and other computers
  open ElGatoMenu over plain `http://192.168…`, where browsers leave out
  `crypto.randomUUID` and the clipboard. Calling them crashed:
  - every toast. A wrong password left "Entrar" spinning forever, with no message.
  - the customer session.
  - the payment page's auto-copy.

  Both now have fallbacks that work on http (`lib/browser.ts`).
- **No file could be uploaded**: receipt photos, dish photos, payment QR images. The storage
  service's database role couldn't take on the caller's role and couldn't see its own
  tables. New migration `006_storage_roles.sql` (applied by `./elgatomenu update`). The
  private `receipts` bucket is also created on first use; nothing created it before.
- **Receipts stayed "Procesando" forever.** The OCR worker file was missing from the
  production build, so reading a receipt hung. OCR is now packaged correctly, carries its
  Spanish data (no internet needed), and gives up after 90 seconds so staff can check the
  photo by eye.
- **Docker builds used this computer's `node_modules` and copied `.env` (with secrets) into
  the build.** A `.dockerignore` keeps them out; the browser's Supabase address and key now
  come in as build arguments from `.env`.
- Fonts are bundled (`@fontsource`) instead of downloaded from Google during the build.
- The installer warned "Supabase did not become ready in time" on every install. Its check
  didn't send the API key.
- Supabase Studio couldn't open any table (its `meta` service was missing) and always showed
  "unhealthy".
- `.env` was written with the restaurant name and owner email twice; it's now readable only
  by you (`0600`).
- OCR was called on the public network address from inside the container; it now uses the
  loopback address.
- The web app container has a health check (`/api/health`).
- Restaurant settings changed directly in Supabase Studio now show up within 30 seconds
  (they waited for a restart); saving in **Ajustes** still applies at once.

### Updating
Run `./elgatomenu update`. It rebuilds the app, saves your network address for the startup
links, and applies the new database migration. Photos uploaded before the update didn't
exist (uploads failed), so there's nothing to migrate.

## 0.2.1 — 2026-12-18

### Fixed
- **Signing in did nothing on a real install.** The browser stores the session in a cookie named after the public API address (`sb-192-…`). The server looked for one named after the internal Docker address (`sb-kong-…`), found none and sent you back to the login page. All 18 server-side session checks now use the browser's cookie name.

## 0.2.0 — 2026-12-18

A new look, "terracota y café", and live updates that actually work.

### Look and feel
- Warm terracotta and coffee colours, an azulejo tile pattern, Fraunces for titles and prices, and a cat logo (also the app icon when installed on a phone).
- Customer menu: a header with the restaurant's name, a category bar that follows your scroll, larger dish cards with a +/− stepper, and a cart bar that shows the plate count and total.
- Checkout in three numbered steps (what you ordered, where you eat, how you pay), with icon cards instead of radio buttons.
- Payment page: a header with the order number and a countdown; copy buttons say "Copiado" only when copying worked; numbered how-to-pay steps; a big order number for cash and card.
- Order progress for cash and card skips the receipt steps.
- Staff dashboard: one top bar on every page (Pedidos, Cocina, Carta, Código QR, Equipo, Ajustes); stats with icons; orders staff can act on come first.
- Order cards show the **receipt photo** (tap to enlarge), so a receipt can be checked by eye.
- Kitchen: a dark board readable from across the kitchen, big quantities, wait time that keeps counting and turns red after 20 minutes, and oldest orders first.
- Sign-in page with a preview of what the app does.
- **Per-table QR codes:** the Código QR page takes an optional table number. That table's code opens the menu with `?mesa=N`, and checkout starts with the table filled in. The printed card shows the restaurant, the table and the QR (the dashboard bar no longer prints).

### Fixed
- **Live updates never worked.** The dashboard, the kitchen and the customer's page only changed on reload. Five things were broken:
  - Realtime was called by the wrong name ("Tenant not found").
  - Its database schema was missing.
  - Orders weren't published to it.
  - Staff had no permission to read changes.
  - Login tokens had an empty role.
  
  All five are fixed. Screens also wait for the staff session before subscribing, and the customer's page checks its order every few seconds.
- **Security:** anyone on the network could create an account through the public sign-up endpoint and get admin access. Sign-up is now off; the owner creates accounts.
- The payment page showed "page not found" and the dashboard came up empty: the database couldn't tell which of two links between receipts and orders to follow.
- New orders in the dashboard and the kitchen now show their dishes.
- The order progress never moved past "Pedido recibido".
- "Cobrado hoy" (collected today) dropped orders as soon as the kitchen marked them ready.
- The realtime service crash-looped on Docker setups with a low open-file limit.
- The install manifest pointed to app icons that didn't exist.
- `./elgatomenu start` hid the real network address behind 127.0.1.1. It now prints both the "this computer" and "on your network" links.

### Updating
`./elgatomenu update` now applies database changes and refreshes `docker/kong.yml`. Staff may need to sign in again once.
