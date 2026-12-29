# Customer app API (`/api/app`)

The ElGatoMenu phone app talks only to this server, through these endpoints. They're
public and cookie-free (anyone on the network can open the menu anyway), and they allow
any origin (CORS), so the app's browser preview works too. Staff features are not here.

The app finds the server from the restaurant's QR code: the menu link printed on the
**Código QR** page, e.g. `http://192.168.1.50:3000/?mesa=5`. The address before the path
is the server; `mesa` is the table.

All responses are JSON. Errors are `{ "error": "<message>" }` with a 4xx/5xx status.

## `GET /api/app/menu`

Everything needed to show the menu and take an order.

```json
{
  "app": "elgatomenu",
  "apiVersion": 1,
  "restaurant": {
    "id": "uuid", "name": "El Gato Cuencano", "address": "…", "phone": "…", "logo_url": null,
    "currency_symbol": "$", "tax_rate": 0.15, "tax_included": false,
    "service_fee_rate": 0.10, "service_fee_fixed": 0, "show_price_breakdown": true,
    "payment_policy": "upfront", "accepted_payment_methods": ["deuna", "transfer", "cash"],
    "deuna_qr_url": "…", "deuna_account_name": "…", "sipi_qr_url": null, "sipi_account_name": null,
    "transfer_bank": "…", "transfer_account_number": "…", "transfer_account_name": "…"
  },
  "categories": [{ "id": "uuid", "name": "Sopas", "sort_order": 2 }],
  "items": [{ "id": "uuid", "category_id": "uuid", "name": "Locro de papa", "description": "…",
              "price": 4.5, "emoji": "🥣", "image_url": null, "sort_order": 1,
              "options": [{ "name": "Término", "required": true, "multiple": false,
                            "choices": [{ "name": "Medio", "price": 0 }] }] }]
}
```

`options` (0.4.0) is `[]` for a dish without any. An app that doesn't know it can still order
those dishes; a dish with a required option is refused.

Only available dishes are listed. `503 { "error": "not_configured" }` if the restaurant
hasn't been set up yet.

## `POST /api/app/orders`

Same rules and prices as the web menu (both use `lib/customer/createOrder.ts`).

```json
{ "sessionId": "phone-uuid", "orderType": "mesa", "tableNumber": "5",
  "paymentMethod": "transfer", "items": [{ "menuItemId": "uuid", "quantity": 2,
              "options": [{ "group": "Término", "choice": "Medio" }], "notes": "sin cebolla" }] }
```

→ `{ "orderId": "uuid", "orderNumber": 12, "total": 18.12, "expiresAt": "…" }`

`options` and `notes` (up to 140 characters) are optional. Prices always come from the menu,
never from the phone. At most 50 of a dish and 40 lines per order.

`422` when a dish is no longer available or the payment method isn't accepted; the app
then reloads the menu.

## `GET /api/app/orders/{id}`

The order as its customer sees it. The id is a random UUID only the ordering phone knows.

```json
{ "id": "uuid", "order_number": 12, "order_type": "mesa", "table_number": "5",
  "payment_method": "transfer", "status": "verified",
  "subtotal": 14.5, "tax_amount": 2.17, "service_fee_amount": 1.45, "total": 18.12,
  "ready_at": null, "cancel_reason": null, "expires_at": "…", "created_at": "…", "updated_at": "…",
  "order_items": [{ "name": "Hornado cuencano", "price": 9.5, "quantity": 1, "subtotal": 9.5,
                    "options": [], "notes": null }] }
```

`status`: `pending_payment` → (`receipt_received` → `ocr_processing` →) `verified` →
`completed`; or `rejected` / `expired`. The app checks every few seconds while it's open.

`ready_at` (0.4.0) is when the kitchen finished. With `payment_policy: "at_end"` the kitchen
starts at once, so an order can be ready and still `pending_payment`; its `expires_at` is 12
hours away. `cancel_reason` is what staff wrote when they refused the order.

## `POST /api/app/orders/{id}/receipt`

`multipart/form-data` with `image` (JPEG or PNG, up to 10 MB). Same checks as the web
payment page (`lib/customer/submitReceipt.ts`): duplicate photos are flagged for staff, and
OCR reads the amount and transaction id.

→ `{ "receiptId": "uuid", "isDuplicate": false }`

## Versioning

`apiVersion` goes up only for changes that break existing apps. New fields may appear at
any time; apps ignore what they don't know.
