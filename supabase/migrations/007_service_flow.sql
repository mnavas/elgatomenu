-- 0.4.0 — de la mesa a la caja. Safe to run again (every update re-applies it).

-- ── Close direct writes ───────────────────────────────────────────────────────
-- Anyone holding the public key (every phone that opened the menu) could insert an
-- order straight into the database, already marked as paid. Orders and receipts only
-- come in through the app's own server, which checks prices and status.
DROP POLICY IF EXISTS "public insert orders"     ON orders;
DROP POLICY IF EXISTS "public insert receipts"   ON receipts;
DROP POLICY IF EXISTS "customer read own orders" ON orders;
REVOKE ALL ON orders, order_items, receipts FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON orders, order_items, receipts FROM authenticated;
REVOKE USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- ── Dish options and notes ────────────────────────────────────────────────────
-- options: [{ "name": "Término", "required": true, "multiple": false,
--             "choices": [{ "name": "Medio", "price": 0 }] }]
ALTER TABLE menu_items  ADD COLUMN IF NOT EXISTS options JSONB NOT NULL DEFAULT '[]';
-- options: [{ "group": "Término", "choice": "Medio", "price": 0 }] — a snapshot, like the price
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS options JSONB NOT NULL DEFAULT '[]';
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS notes   TEXT;

-- ── Payment and kitchen are two separate facts ────────────────────────────────
-- With "pago al final" a dish is cooked before it's paid; one status couldn't say both.
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS paid_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ready_at        TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS override_reason TEXT,         -- why a flagged receipt was accepted
  ADD COLUMN IF NOT EXISTS cancel_reason   TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_by    UUID,
  ADD COLUMN IF NOT EXISTS bank_checked_at TIMESTAMPTZ,  -- seen in the bank at closing time
  ADD COLUMN IF NOT EXISTS bank_checked_by UUID,
  ADD COLUMN IF NOT EXISTS tax_rate        NUMERIC(5,4), -- snapshot, for the accountant
  ADD COLUMN IF NOT EXISTS tax_included    BOOLEAN,
  ADD COLUMN IF NOT EXISTS staged_receipt  TEXT;         -- was squeezed into notes

-- Fill in the new columns for orders from before 0.4.0, keeping their updated_at
ALTER TABLE orders DISABLE TRIGGER orders_updated_at;
UPDATE orders SET paid_at = updated_at
  WHERE paid_at IS NULL AND status IN ('verified', 'completed');
UPDATE orders SET ready_at = updated_at
  WHERE ready_at IS NULL AND status = 'completed';
UPDATE orders SET staged_receipt = substr(notes, 8), notes = NULL
  WHERE notes LIKE 'staged:%';
ALTER TABLE orders ENABLE TRIGGER orders_updated_at;

CREATE INDEX IF NOT EXISTS idx_orders_paid_at     ON orders(paid_at);
CREATE INDEX IF NOT EXISTS idx_orders_created_at  ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_order_items_order  ON order_items(order_id);

-- ── Day and closing ───────────────────────────────────────────────────────────
ALTER TABLE restaurant
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'America/Guayaquil';

CREATE TABLE IF NOT EXISTS cash_closings (
  day           DATE PRIMARY KEY,
  expected_cash NUMERIC(10,2) NOT NULL,
  counted_cash  NUMERIC(10,2) NOT NULL,
  notes         TEXT,
  closed_by     UUID,
  closed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE cash_closings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON cash_closings FROM anon, authenticated;
GRANT ALL ON cash_closings TO service_role;

-- The API keeps a copy of the table layout: tell it to look again
NOTIFY pgrst, 'reload schema';
