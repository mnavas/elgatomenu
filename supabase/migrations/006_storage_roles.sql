-- File uploads (receipt photos, dish photos, payment QR images) never worked on a
-- self-hosted install. Two missing pieces, both set up by Supabase's own image
-- scripts, which our migrations folder replaces:
--
-- 1. Storage switches to the caller's role (anon / authenticated / service_role)
--    on every request; its login role wasn't a member of them
--    ("permission denied to set role", shown as "row-level security policy").
-- 2. Those roles had no access to the storage schema ("relation buckets does
--    not exist").
--
-- The storage service creates its tables on its first start, after this file
-- runs on a new install, so default privileges cover tables made later.
-- Safe to run again: every statement is a no-op the second time.
GRANT anon          TO supabase_storage_admin;
GRANT authenticated TO supabase_storage_admin;
GRANT service_role  TO supabase_storage_admin;

GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES    IN SCHEMA storage TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA storage TO anon, authenticated, service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA storage TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_storage_admin IN SCHEMA storage
  GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_storage_admin IN SCHEMA storage
  GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_storage_admin IN SCHEMA storage
  GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
