# ElGatoMenu

Self-hosted restaurant ordering and payment web app. One installation = one restaurant. Customers browse the menu on their phones, place orders, and pay digitally. The owner gets a real-time dashboard to verify receipts and manage orders.

**No commissions. No cloud dependency. One command to install.**

<p>
<img src="docs/screenshots/menu.png" width="200" alt="Customer menu">
<img src="docs/screenshots/order.png" width="200" alt="Order summary">
<img src="docs/screenshots/pay.png" width="200" alt="Paying by transfer">
<img src="docs/screenshots/ready.png" width="200" alt="Order ready">
</p>
<p>
<img src="docs/screenshots/orders.png" width="400" alt="Staff dashboard">
<img src="docs/screenshots/kitchen.png" width="400" alt="Kitchen board">
</p>

---

## Quick start

```bash
git clone https://github.com/youruser/elgatomenu
cd elgatomenu
./elgatomenu install
```

Windows:
```
elgatomenu install
```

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

- **Customer menu** — browse dishes by category with photos, prices, and tax labels
- **Cart and checkout** — choose dine-in or takeout, select payment method, see full price breakdown (subtotal + IVA + service charge)
- **Digital payments** — DeUna QR, Sipi, bank transfer: amount auto-copied to clipboard, 15-min countdown, receipt upload
- **In-person payments** — cash and card orders go straight to the kitchen queue; staff verifies after collecting
- **OCR fraud detection** — Tesseract.js reads every receipt, checks for duplicate transaction IDs and reused image files
- **Real-time dashboard** — new orders appear instantly with their dishes; see the receipt photo, verify or reject with one click
- **Kitchen board** — a dark, big-type screen for a kitchen tablet; paid orders arrive live, oldest first, with a wait timer
- **Live order status for customers** — their page moves from "paid" to "ready" by itself
- **Phone app support** — a small customer API (`/api/app/*`) for the ElGatoMenu phone app: scan the QR to add the restaurant, then order, pay and track
- **QR codes** — print one for the whole room or one per table; a table's own code fills in the table number at checkout
- **Menu editor** — add/edit/delete categories and dishes, upload photos, toggle availability instantly
- **Settings** — restaurant info, payment methods and account details, tax rate, service charge

---

## Ports

| Port (default) | Service | Access |
|---|---|---|
| 3000 | ElGatoMenu app | Share with customers |
| 3001 | Supabase Studio (admin panel) | Keep private |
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
needs ElGatoMenu 0.3.0 or later.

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
./elgatomenu update       Pull latest version and rebuild
./elgatomenu logs         Live logs (Ctrl+C to stop)
./elgatomenu status       Show container status
./elgatomenu backup       Back up the database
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
│   ├── types.ts                  TypeScript interfaces
│   ├── session.ts                Anonymous session ID management
│   ├── supabase/                 Client and server Supabase clients
│   ├── ocr/                      Tesseract.js OCR pipeline
│   └── fraud/                    Duplicate detection logic
├── supabase/migrations/          SQL migration files (run in order on fresh installs)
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
