# ElGatoMenu

QR ordering for small restaurants whose customers pay by DeUna, bank transfer or cash. It runs on the restaurant's own computer: one installation = one restaurant.

Customers scan the code on their table and order from their phone. The kitchen sees the order at once. Staff collect per table, and at closing time ElGatoMenu lists every digital payment of the day so you can tick it off against your bank: **a receipt photo can be faked, your bank statement can't**.

**No commissions, no monthly fee. The screens are in Spanish.**

<p>
<img src="docs/screenshots/menu.png" width="200" alt="Customer menu">
<img src="docs/screenshots/order.png" width="200" alt="Order summary">
<img src="docs/screenshots/options.png" width="200" alt="Choosing options and leaving a note">
<img src="docs/screenshots/at-end.png" width="200" alt="Order in the kitchen, paid at the end">
</p>
<p>
<img src="docs/screenshots/orders.png" width="400" alt="Open tables and orders">
<img src="docs/screenshots/kitchen.png" width="400" alt="Kitchen board">
<img src="docs/screenshots/sales.png" width="400" alt="Sales and daily close">
<img src="docs/screenshots/paste.png" width="400" alt="Pasting a menu as text">
</p>

---

## Quick start

**Windows 10 or 11**

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and open it once.
2. [Download the ZIP](https://github.com/mnavas/elgatomenu/archive/refs/heads/main.zip), right-click it, choose **Extract All**, and put the folder where it can stay.
3. Double-click **install.bat** and answer its questions. If Windows says it protected your PC, click **More info**, then **Run anyway**.

**After that, on Windows:** open the folder, click its address bar, type `cmd` and press Enter. In the window that opens, type `elgatomenu start` (it prints the address to open), `elgatomenu stop` or `elgatomenu update`. After restarting the computer, just open Docker Desktop: the server comes back by itself, unless you had stopped it.

**Mac**

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and open it once. Then in Terminal:

```bash
curl -fsSL https://github.com/mnavas/elgatomenu/archive/main.tar.gz | tar xz && cd elgatomenu-main && ./elgatomenu install
```

**Linux**

```bash
git clone https://github.com/mnavas/elgatomenu.git
cd elgatomenu
./elgatomenu install
```

Python and Git are optional: without them the installer downloads what it needs.

The wizard asks three questions (your network URL, restaurant name, and owner email/password), then handles everything else automatically.

---

## Documentation

| Guide | Who it's for |
|---|---|
| [Installation & First-Time Setup](docs/install.md) | Setting up ElGatoMenu for the first time — hardware requirements, install steps, configuring restaurant info, building the menu |
| [Daily Use Guide](docs/daily-use.md) | Running the restaurant day-to-day — dashboard, order flow, payment verification, fraud detection, managing the menu mid-service |
| [Administration & Maintenance](docs/admin.md) | Backups, updates, troubleshooting, CLI reference, security |
| [Menu Management & Pricing](docs/menu-management.md) | Tax and service fee configuration, image uploads, pricing formula, menu API reference |

---

## What it does

**For customers** (no app, no account)
- Menu by category with photos, options ("Término", "Extras" with their own price) and a note per dish ("sin cebolla")
- Dine-in or take-away; DeUna, Sipi, bank transfer, cash or card. The amount is copied for them
- Their page follows the order until it's ready

**For the staff**
- Orders arrive live, with a bell. Unpaid tables show as open bills: collect the whole table in one step, with the change worked out
- Pay first (the kitchen starts when the payment is confirmed) or pay at the end (the kitchen starts at once)
- Receipt photos are read automatically (amount, transaction number) and flagged when reused
- Kitchen board for a tablet, oldest first, with a wait timer and an undo
- Printable order ticket for a receipt printer or any other

**For the owner**
- **Ventas**: sales of any day by payment method, hour and dish; the last 7 days; CSV export for a spreadsheet
- **Daily close**: tick each digital payment against the bank, count the cash, see what's missing
- Paste a whole menu as text from Word or WhatsApp
- A QR code per table, all on the same sheet
- Staff accounts limited to the menu, payments or the kitchen
- Backups with the photos included, and a restore that saves what you have first

### What it doesn't do

- **It doesn't issue invoices or notas de venta (SRI).** The ticket is an internal order slip and says so. Keep your current invoicing.
- **It isn't connected to any bank.** Reading a receipt catches reused photos and wrong amounts, not a well-made fake. Checking your bank is what settles it.
- **Customers must be on the restaurant's Wi-Fi**, unless you put the server on the internet yourself. To pay by DeUna or transfer, their phones also need internet.
- No delivery, stock or table reservations.

---

## Ports

| Port (default) | Service | Access |
|---|---|---|
| 3000 | ElGatoMenu app | Share with customers |
| 3001 | Supabase Studio (database admin, no password) | Only on the server itself |
| 8000 | Supabase API | Phones and browsers on your Wi-Fi |

The installer picks the next free port when one is taken by another app, and saves the
choice in `.env` (`WEB_PORT`, `API_PORT`, `STUDIO_PORT`). When the app starts, its log
prints the two links people need: this computer, and the address phones use.

---

## ElGatoMenu app for phones

The phone app is optional: the table QR opens the menu in any phone browser, and a
customer can order, pay and follow the order there without installing anything. Regulars
can also use the ElGatoMenu phone app. They scan the restaurant's QR code
(the same code that opens the web menu), and the restaurant is saved in the app: they order,
pay and follow the order from there, and can add several restaurants. The app talks only to
this server, through the customer API described in [docs/app-api.md](docs/app-api.md); it
needs ElGatoMenu 0.3.0 or later (0.4.0 for options and notes).

**[Download the Android app](https://github.com/mnavas/elgatomenu/releases/latest/download/elgatomenu.apk)**
(`elgatomenu.apk`, in Spanish). Run `./elgatomenu update` on the server first.

<p>
<img src="docs/screenshots/app-restaurants.png" width="200" alt="Phone app: saved restaurants">
<img src="docs/screenshots/app-menu.png" width="200" alt="Phone app: menu">
<img src="docs/screenshots/app-pay.png" width="200" alt="Phone app: paying by transfer">
<img src="docs/screenshots/app-ready.png" width="200" alt="Phone app: order ready">
</p>

---

## CLI

```
./elgatomenu install      First-time setup
./elgatomenu start        Start all containers
./elgatomenu stop         Stop all containers
./elgatomenu restart      Restart all containers
./elgatomenu update       Back up, pull the latest version and rebuild
./elgatomenu logs         Live logs (Ctrl+C to stop)
./elgatomenu status       Show container status
./elgatomenu backup       Save the database and the photos to one file
./elgatomenu restore      Restore from a backup file
./elgatomenu hostname     List all network URLs
./elgatomenu add-owner    Create an owner login account
./elgatomenu reset-password  Reset a dashboard account password
./elgatomenu seed         Re-seed restaurant row from .env
./elgatomenu keys         Show generated secrets
./elgatomenu help         Show all commands
```

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 App Router (TypeScript) |
| Database | PostgreSQL 15 via Supabase self-hosted |
| Auth | Supabase GoTrue |
| Realtime | Supabase Realtime (WebSocket) |
| Storage | Supabase Storage (dish photos, receipt images) |
| OCR | Tesseract.js (server-side Node.js) |
| Styling | Tailwind CSS v4 |
| API gateway | Kong 2.8.1 |
| Container | Docker Compose |

---

## Development

```bash
npm ci
npm run lint && npx tsc --noEmit && npm test     # also run by CI on every push
```

The tests in `tests/e2e/` run a whole service (orders, permissions, close, screens) against
a **test installation**, and wipe its menu and orders. They refuse to run unless the owner is
`owner@example.com`. See the first lines of each file.

---

## Repository layout

```
elgatomenu/
├── app/                          Next.js App Router pages and API routes
│   ├── page.tsx                  Customer menu
│   ├── pay/[orderId]/            Payment and receipt upload
│   ├── dashboard/                Owner dashboard, login, settings, menu editor
│   └── api/                      REST endpoints (orders, receipts, menu, restaurant)
├── components/
│   ├── menu/                     Customer-facing menu components
│   ├── payment/                  Payment screens per method
│   ├── order/                    Order summary and type selector
│   └── dashboard/                Dashboard, order cards, settings, menu editor
├── lib/
│   ├── restaurant.ts             getRestaurant() — cached single row fetch
│   ├── pricing.ts                calcBreakdown() — tax and service fee formula
│   ├── auth.ts                   requireStaff() — who may call which route
│   ├── orders/                   An order's rules: prices, options, kitchen, payment
│   ├── sales.ts                  The day's totals and the close
│   ├── menuPaste.ts              Reads a menu pasted as text
│   ├── types.ts                  TypeScript interfaces
│   ├── session.ts                Anonymous session ID management
│   ├── supabase/                 Client and server Supabase clients
│   ├── ocr/                      Tesseract.js OCR pipeline
│   └── fraud/                    Duplicate detection logic
├── supabase/migrations/          SQL migration files (run in order on fresh installs)
├── tests/                        Rules (unit) and whole-service tests
├── docker/                       Kong config and template
├── docs/                         User and developer documentation
├── docker-compose.yml
├── Dockerfile
├── elgatomenu.py                  Management CLI (Python 3)
├── elgatomenu                     Linux/Mac launcher script
└── elgatomenu.bat                 Windows launcher script
```

---

## License

MIT
