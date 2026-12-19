-- ── Live updates ──────────────────────────────────────────────────────────────
-- The staff dashboard, the kitchen screen and the customer's payment page listen
-- for order changes through Supabase Realtime. Realtime only sends changes for
-- tables in the `supabase_realtime` publication, and only rows the listener may
-- read. Without this, nothing updated live. Safe to run more than once.

-- The Supabase database image normally creates the `realtime` schema in its own
-- setup scripts, but our migrations folder is mounted over them, so it never ran.
-- Realtime refuses to start a tenant without it ("schema realtime does not exist").
CREATE SCHEMA IF NOT EXISTS realtime;
ALTER SCHEMA realtime OWNER TO supabase_admin;
GRANT USAGE ON SCHEMA realtime TO postgres, anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END $$;

DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE orders;   EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE receipts; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;

-- Signed-in staff may read orders, their items and receipts (customers are anonymous
-- and still can't list other people's orders).
DROP POLICY IF EXISTS "staff read orders" ON orders;
CREATE POLICY "staff read orders" ON orders FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "staff read order items" ON order_items;
CREATE POLICY "staff read order items" ON order_items FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "staff read receipts" ON receipts;
CREATE POLICY "staff read receipts" ON receipts FOR SELECT TO authenticated USING (true);

-- Accounts created before the auth service had a default role carry an empty
-- role, so their sign-in token can't be used by the database or Realtime.
-- (Skipped on a brand-new database: the auth service creates auth.users later.)
DO $$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    UPDATE auth.users SET role = 'authenticated' WHERE coalesce(role, '') = '';
    UPDATE auth.users SET aud  = 'authenticated' WHERE coalesce(aud, '')  = '';
  END IF;
END $$;
