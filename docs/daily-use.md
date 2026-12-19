# Daily Use Guide

Everything you need to run ElGatoMenu during a normal day of service.

---

## Starting the day

ElGatoMenu starts automatically when the computer boots. You do not need to run any command.

Open the dashboard on any device on your network:
```
http://{your-ip}:3000/dashboard
```

If the page doesn't load, run `./elgatomenu start` from the terminal. See [admin.md](admin.md) if you need to troubleshoot.

---

## What your customers see

**1. Customer scans the QR code at the table.**
They land on the menu: your restaurant's name at the top, a bar of categories (tap one to jump to it), and each dish with its photo, description and price.

**2. Customer builds their order.**
They tap **+** on each dish; a **− / +** stepper appears to change the quantity. A bar at the bottom shows how many plates and the total. Tapping **Ver mi pedido** opens the summary.

**3. Customer confirms the order in three steps.**
1. **Lo que pediste**: the dishes, with the full price breakdown (IVA and service included).
2. **¿Dónde comes?**: **En mi mesa** (plus the table number) or **Para llevar**.
3. **¿Cómo pagas?**: one card per payment method you accept.

Then **Confirmar pedido — $total**.

**4. Payment — digital methods (DeUna, Sipi, Transferencia).**
The customer sees:
- Their order number and a 15-minute countdown (it turns amber in the last 2 minutes).
- Your QR code or account details, with **Copiar** buttons (they say "Copiado" only when the copy worked).
- Three short steps: pay in their app, then upload the screenshot.

**5. Payment — cash or card.**
No upload needed. The customer sees a big order number to show at the till. Their order appears on your dashboard immediately.

**6. Order tracking.**
The customer's page updates by itself, with no reload:
- Digital payments: Pedido recibido → Comprobante enviado → Verificando pago → En preparación → ¡Listo!
- Cash and card: Pedido recibido → Paga en la caja → En preparación → ¡Listo!

When the kitchen marks the order ready, they see **¡Tu pedido está listo!**

---

## The owner dashboard

Open `/dashboard`. This is your main screen during service.

### Top bar

The dark bar at the top is the same on every dashboard page:

| Tab | What it opens | Who sees it |
|---|---|---|
| **Pedidos** | This screen: orders to collect, verify and track | Payment access |
| **Cocina** | The kitchen board | Kitchen access, and only if the kitchen screen is enabled in Ajustes |
| **Carta** | Menu editor | Menu access |
| **Código QR** | The menu's QR code to print for the tables | Admins |
| **Equipo** | Staff accounts and what each person can see | Admins |
| **Ajustes** | Restaurant info, payment methods, taxes, kitchen screen | Admins |

The door icon at the right signs you out. On a phone the tabs scroll sideways.

Under the **Pedidos** title, **En vivo** means the page updates by itself. The chip on the right shows the payment mode (**Pago anticipado** or **Pago al final**); change it in Ajustes.

### Stats

| Card | What it shows |
|---|---|
| **Cobrado hoy** | Money collected today: verified orders, including ones the kitchen has already served |
| **Por verificar** | Receipts waiting for your approval (turns amber) |
| **Alertas** | Receipts flagged as possibly reused (turns red) |

### Order queues — upfront payment mode

**Por cobrar o verificar**: orders that need payment before the kitchen starts. Orders you can act on now (a receipt to check, or cash or card to collect) come first. Orders still waiting for the customer to pay come after.
**En cocina**: orders you have verified; the kitchen is preparing them.

### Order queues — at-end payment mode

**Pedidos activos**: all active orders. The kitchen started when the order was placed; you collect payment when the customer finishes.

---

## Reading an order card

```
┌─────────────────────────────────────────────────────────────┐
▌ #42   🪑 Mesa 3                            [Por verificar]  │
▌ 🏛 Transferencia                                             │
▌                                                              │
▌ 2× Ceviche de camarón                              $16.00   │
▌ 1× Jugo de naranja                                  $2.50   │
▌ - - - - - - - - - - - - - - - - - - - - - - - - - - - - -  │
▌ Total                                              $23.13   │
▌                                                              │
▌ [🖼 Ver comprobante                                     › ] │
▌ Monto en el comprobante: $23.13 — coincide ✓               │
▌                                                              │
▌ [ Pago correcto, a cocina ]      [ Rechazar ]               │
└─────────────────────────────────────────────────────────────┘
```

**Left edge colour:**
- Grey: waiting for payment
- Amber: receipt received, needs your review
- Green: verified
- Red: rejected or fraud alert

A new order arrives with a terracotta glow so you notice it.

**Ver comprobante** shows a thumbnail of the customer's screenshot; tap it to see it full size (tap anywhere to close).

**What the system read from the receipt** (digital payments only):
- "coincide ✓": the amount matches the order total.
- "no coincide": check the photo carefully before approving.
- If the receipt couldn't be read automatically, the card says so. Open the photo and compare the amount yourself.

---

## Verifying and rejecting orders

### When to verify

Verify when you are satisfied that payment was received:
- **Digital payments**: the receipt amount matches the total and the screenshot looks real. Press **Pago correcto, a cocina**, then **Sí, verificar** to confirm (this can't be undone).
- **Cash**: you have the cash in your hand. Press **Ya cobré en efectivo**.
- **Card**: the terminal approved the payment. Press **Ya cobré con tarjeta**.

The order moves to "En cocina", the kitchen board gets it at once, and the customer's page changes to "Pago confirmado".

### When to reject

Reject if:
- The timer expired and no payment arrived
- The receipt is clearly wrong (wrong restaurant, wrong amount, wrong date)
- You suspect fraud

Press **Rechazar**. The order leaves the queue and the customer's page says the payment was rejected.

### In at-end mode

In at-end mode, the kitchen already started when the order was placed. Rejecting records it in the system but the food is likely already prepared — handle it in person.

---

## The kitchen board

If you have enabled the kitchen screen in Ajustes, your kitchen team opens it from the **Cocina** tab, or directly at:
```
http://{your-ip}:3000/dashboard/kitchen
```

They sign in with their own account (needs Kitchen access). The board is made for a tablet: dark background, big type, readable from across the kitchen.

**What the kitchen team sees:**
- One ticket per paid order, **oldest first**; new tickets join the end of the line
- The order number, **Mesa N** or **Para llevar**, and the wait time ("Ahora", "12 min"). The wait keeps counting and turns red after 20 minutes.
- Each dish with a big quantity, plus any notes
- A green **Listo para servir** button

**When the kitchen taps "Listo para servir":**
- The ticket leaves the board
- The order is marked completed and leaves the owner dashboard
- The customer's page shows **¡Tu pedido está listo!**

New tickets appear on their own as orders are paid. Nobody needs to refresh.

---

## Fraud detection

ElGatoMenu checks every uploaded receipt automatically for two types of fraud:

### 1. Same image uploaded twice
A customer tries to use one screenshot to pay for two orders. The system computes a fingerprint of every image. If the same file is uploaded again, the order is flagged.

### 2. Same transaction ID used twice
The system reads the transaction ID from the receipt text. If that ID has already been used on a previous order, the order is flagged.

### What you see

A red banner at the top of the dashboard:
```
1 alerta de comprobante duplicado
Última: Orden #47 — comprobante ya usado anteriormente
[Ver orden #47]
```

The order card also gets a red left border.

### How to handle it

1. Click "Ver orden #47" to jump to the card
2. Look at the receipt image
3. Compare with the previous order that used the same receipt
4. **If fraud:** click ✕ Rechazar
5. **If it's a genuine mistake** (e.g. customer accidentally re-submitted): press **Aprobar de todos modos**. A field appears asking for a short reason for approving despite the alert; write it and press the button again.

The reason is saved in the database along with your name, so there is a record of who approved it and why.

---

## Managing the menu during service

Go to the **Carta** tab at any time.

### Hide a dish that sold out
Find the dish, click the **Activo** pill — it turns grey ("Oculto") and disappears from the customer menu instantly. Click again to bring it back.

### Change a price
Click ✏️ on the dish → change the price → click **Guardar**.
The new price applies to all new orders immediately. Orders already placed keep the old price.

### Add a dish mid-service
Click **+ Añadir plato**, fill in the details, save. It appears on the customer menu right away.

---

## Payment methods in detail

### DeUna / Sipi

```
Customer taps "Pagar" →
Amount + QR + 15-min timer shown →
Customer completes payment in their app →
Customer uploads confirmation screenshot →
Dashboard shows receipt received + OCR result →
You verify → kitchen starts (or kitchen is already started in at-end mode)
```

### Transferencia bancaria

Same as DeUna/Sipi but the customer makes a bank transfer and uploads the transfer confirmation.

### Efectivo (cash)

```
Customer confirms order (their page shows a big order number to show at the till) →
Order appears in dashboard: "Efectivo pendiente" →
Customer comes to the counter and pays →
You press Ya cobré en efectivo
```

### Tarjeta (card)

```
Customer confirms order →
Order appears: "Tarjeta pendiente" →
Customer comes to counter →
You run the card on your terminal →
You press Ya cobré con tarjeta
```

---

## End-of-day tasks

1. **Check the stats bar** — "Cobrado hoy" shows the money collected today, including orders already served.

2. **Back up the database:**
```bash
./elgatomenu backup
```
This saves a backup file in the `backups/` folder. Do this every day before closing. See [admin.md](admin.md) for details on storing backups safely.

3. **Hide sold-out dishes** before the next day if you don't want them showing up (or leave them hidden until restocked).

---

## Quick reference — situations you'll hit

| Situation | What to do |
|---|---|
| A dish sold out | Tap **Activo** in Carta → it shows "Oculto" |
| Customer paid cash but the order timer expired | Reject it; take a new order if needed |
| Receipt OCR read the wrong amount | Open **Ver comprobante** and check the photo yourself; if the payment is there, press **Pago correcto, a cocina**. The automatic reading doesn't have to match |
| Customer says they paid but no receipt appears | Ask them to screenshot their payment confirmation and upload it again via the payment page |
| Kitchen screen shows an old order | It was never marked done — tap ✓ Listo to clear it |
| Dashboard is not updating in real time | Refresh the page; check the WiFi connection |
| App not loading on a customer's phone | Confirm they are on the same WiFi as the server |
| Order verified by mistake | The status change cannot be undone in the UI — reject it manually and note the reason |
