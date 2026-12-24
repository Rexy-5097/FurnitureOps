-- Minimal stand-in for the Supabase schema: the two tables the procedure touches,
-- with the column definitions from supabase/schema.sql. The auth.users foreign key
-- and row level security are left out because they need a Supabase project.
CREATE ROLE authenticated;
CREATE TABLE inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  origin text,
  price numeric NOT NULL CHECK (price > 0),
  quantity_available integer DEFAULT 0 CHECK (quantity_available >= 0),
  quantity_sold integer DEFAULT 0 CHECK (quantity_sold >= 0),
  image_url text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz
);
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL,
  details jsonb,
  actor_id uuid,
  timestamp timestamptz DEFAULT now()
);
