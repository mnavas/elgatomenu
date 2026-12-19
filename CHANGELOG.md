# Changelog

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
