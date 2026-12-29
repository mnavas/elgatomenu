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
They tap **+** on each dish; a **− / +** stepper appears to change the quantity. Tapping the dish opens it: its options ("Término", "Extras") and a note for the kitchen ("sin cebolla"). If a dish has required options, **+** opens it too. A bar at the bottom shows how many plates and the total. Tapping **Ver mi pedido** opens the summary.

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

If the time runs out and they had already paid, the page tells them not to pay again and still lets them send the receipt.

With **Pago al final** there's no countdown: the order goes to the kitchen at once and they pay when they finish.

**5. Payment — cash or card.**
No upload needed. The customer sees a big order number to show at the till. Their order appears on your dashboard immediately.

**6. Order tracking.**
The customer's page updates by itself, with no reload:
- Digital payments: Pedido recibido → Comprobante enviado → Verificando pago → En preparación → ¡Listo!
- Cash and card: Pedido recibido → Paga en la caja → En preparación → ¡Listo!

- With **Pago al final**: Pedido en la cocina → ¡Listo! → Pagado

When the kitchen marks the order ready, they see **¡Tu pedido está listo!** If you refuse an order and write a reason, they see it.

---

## The owner dashboard

Open `/dashboard`. This is your main screen during service.

### Top bar

The dark bar at the top is the same on every dashboard page:

| Tab | What it opens | Who sees it |
|---|---|---|
| **Pedidos** | This screen: orders to collect, verify and track | Payment access |
| **Cocina** | The kitchen board | Kitchen access, and only if the kitchen screen is enabled in Ajustes |
| **Ventas** | The day's sales and the daily close | Payment access |
| **Carta** | Menu editor | Menu access |
| **Código QR** | The menu's QR code to print for the tables | Admins |
| **Equipo** | Staff accounts and what each person can see | Admins |
| **Ajustes** | Restaurant info, payment methods, taxes, kitchen screen | Admins |

The door icon at the right signs you out. On a phone the tabs scroll sideways.

Under the **Pedidos** title, **En vivo** means the page updates by itself; if the connection drops it says so, and tries again on its own. Tap the screen once when you start so the bell can ring for new orders (browsers don't allow sound before that). The chip on the right shows the payment mode (**Pago anticipado** or **Pago al final**); change it in Ajustes.

### Stats

| Card | What it shows |
|---|---|
| **Cobrado hoy** | Money collected today, by the time it was paid and in your local time |
| **Por verificar** | Receipts waiting for your approval (turns amber) |
| **Alertas** | Receipts flagged as possibly reused (turns red) |

### Order queues — upfront payment mode

**Por cobrar o verificar**: orders that need payment before the kitchen starts. Orders you can act on now (a receipt to check, or cash or card to collect) come first. Orders still waiting for the customer to pay come after.
**En cocina**: orders you have verified; the kitchen is preparing them.

### Open tables — at-end payment mode

**Cuentas abiertas**: one card per table with what it owes, how many orders it has and whether something is still in the kitchen. Tap a table to see only its orders. **Cobrar mesa** collects all of its orders in one step.

**Todos los pedidos activos**: every order still to cook or collect, take-away included.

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

### Collecting at the till

Press **Cobrar** on the order (or **Cobrar mesa**). Choose how they really paid, even if they had picked something else. For cash, tap the note they gave you and the change (**Vuelto**) is worked out. Then **Ya cobré en efectivo**, **Ya cobré con tarjeta**, or **Ya lo vi en mi banco**.

### Checking a receipt

**Look at your bank, not only at the photo.** Fake receipts look real. When the money is there and the amount is right, press **Pago correcto, a cocina** (**Pago correcto** in at-end mode).

If a customer paid but can't send the photo, use **Ya vi el pago**. Only do it when you see the money in your bank's app.

### When to reject

Press **Rechazar** if no payment arrived, the receipt is for another amount, date or restaurant, or you suspect fraud. The reason is optional and **the customer reads it**, so keep it polite: "Se acabó el churrasco".

### Cancelling an order already paid

Go to **Ventas**, find it under **Pedidos cobrados** and press **Anular**. A reason is required. It stops counting in the day's sales and stays listed as cancelled. Giving the money back is up to you.

---

## The kitchen board

If you have enabled the kitchen screen in Ajustes, your kitchen team opens it from the **Cocina** tab, or directly at:
```
http://{your-ip}:3000/dashboard/kitchen
```

They sign in with their own account (needs Kitchen access). The board is made for a tablet: dark background, big type, readable from across the kitchen.

**What the kitchen team sees:**
- One ticket per order, **oldest first** (paid orders only with **Pago anticipado**; every order with **Pago al final**); new tickets join the end of the line
- The order number, **Mesa N** or **Para llevar**, and the wait time ("Ahora", "12 min"). The wait keeps counting and turns red after 20 minutes.
- Each dish with a big quantity, its options and the customer's note highlighted
- A line with the totals across tickets ("2× Seco de pollo"), to cook them together
- A green **Listo para servir** button

**When the kitchen taps "Listo para servir":**
- The ticket leaves the board
- The order leaves the owner dashboard if it's paid; if not, it waits there to be collected
- **Deshacer** appears for a few seconds in case it was a mistake
- The customer's page shows **¡Tu pedido está listo!**

New tickets appear on their own, with a bell. Nobody needs to refresh.

Without a kitchen screen, print the order from its card (printer icon) and mark it **Entregado** or **Servido** when it goes out. The ticket fits an 80 mm receipt printer and says it isn't an invoice.

---

## Fraud detection

ElGatoMenu checks every uploaded receipt automatically for two tricks. It does **not** know whether the money arrived: a well-made fake with a new number passes both checks. That's what the [daily close](#closing-the-day) is for.

### 1. Same image uploaded twice
A customer tries to use one screenshot to pay for two orders. The system computes a fingerprint of every image. If the same file is uploaded again, the order is flagged.

### 2. Same transaction ID used twice
The system reads the transaction ID from the receipt text. If that ID has already been used on a previous order, the order is flagged.

### What you see

A red banner at the top of the dashboard, with a link to the order.

The order card also gets a red left border.

### How to handle it

1. Open the order from the banner
2. Look at the receipt image
3. Compare with the previous order that used the same receipt
4. **If fraud:** press **Rechazar**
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
You check your bank and approve → kitchen starts (in at-end mode it already has)
```

### Transferencia bancaria

Same as DeUna/Sipi but the customer makes a bank transfer and uploads the transfer confirmation.

### Efectivo (cash)

```
Customer confirms order (their page shows a big order number to show at the till) →
Order appears in dashboard: "Por cobrar en efectivo" →
Customer comes to the counter and pays →
You press Cobrar → Ya cobré en efectivo
```

### Tarjeta (card)

```
Customer confirms order →
Order appears: "Por cobrar con tarjeta" →
Customer comes to counter →
You run the card on your terminal →
You press Cobrar → Ya cobré con tarjeta
```

---

## Closing the day

Open **Ventas**. At the top: what you sold, by payment method. Below, the **Cuadre del día**, in two parts:

1. **Digital payments.** Open your bank's app next to it and tick each payment you see there. The page always shows how many are left and how much money that is. **A receipt can be faked; a deposit in your account can't.** Whatever is still unticked at the end never arrived.
2. **Cash.** Count the till without the float you started with and write it down. You see at once whether it matches, is short or is over. Add a note if you want and save the close.

You can do a past day too: pick it at the top. If someone cancels or collects an order after closing, the saved close keeps what was expected at that moment.

**For your accountant**: **Descargar** gives a file that opens in Excel with every order, its IVA and how it was paid. It isn't a tax document.

Then back up:
```bash
./elgatomenu backup
```
Or have it done every night by itself: see [admin.md](admin.md#recommended-backup-schedule). Copy the file somewhere else now and then.

---

## Quick reference — situations you'll hit

| Situation | What to do |
|---|---|
| A dish sold out | Tap **Activo** in Carta → it shows "Oculto" |
| Customer paid, but the time to pay ran out | Their page still lets them send the receipt. The order comes back to **Por verificar** |
| Customer changed how they pay | Press **Cobrar** and choose the real method |
| Receipt OCR read the wrong amount | Open **Ver comprobante** and check the photo yourself; if the payment is there, press **Pago correcto, a cocina**. The automatic reading doesn't have to match |
| Customer says they paid but no receipt appears | Look in your bank. If the money is there, press **Ya vi el pago** |
| Kitchen screen shows an old order | It was never marked done: tap **Listo para servir** |
| Dashboard is not updating in real time | Refresh the page; check the WiFi connection |
| App not loading on a customer's phone | Confirm they are on the same WiFi as the server |
| Order collected by mistake | **Ventas** → the order → **Anular**, and write why |
| Kitchen marked the wrong order ready | **Deshacer**, right after |
