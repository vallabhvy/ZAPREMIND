-- ============================================================
-- ZapRemind Database Schema
-- Focus: Geospatial efficiency and community confirmationsr your project
-- ============================================================

-- Enable PostGIS for geospatial queries
CREATE EXTENSION IF NOT EXISTS postgis;

-- ────────────────────────────────────────────────────────────
-- USERS (mirrors Supabase Auth users)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.users (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email         TEXT UNIQUE,
  display_name  TEXT,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  settings      JSONB DEFAULT '{
    "radius_m": 300,
    "snooze_default": "1h",
    "quiet_hours_start": null,
    "quiet_hours_end": null,
    "max_notifications_per_hour": 5
  }'::jsonb
);

-- Auto-create user row when new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, display_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ────────────────────────────────────────────────────────────
-- LISTS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lists (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL DEFAULT 'My List',
  is_shared   BOOLEAN DEFAULT false,
  created_at  TIMESTAMPTZ DEFAULT now(),
  updated_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS lists_owner_id_idx ON public.lists(owner_id);

-- ────────────────────────────────────────────────────────────
-- STORES (Google Places cache with PostGIS geometry)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.stores (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  google_place_id  TEXT, -- Nullable for custom stores
  name             TEXT NOT NULL,
  address          TEXT,
  location         GEOGRAPHY(POINT, 4326) NOT NULL,
  types            TEXT[] DEFAULT '{}',
  item_categories  TEXT[] DEFAULT '{}',
  opening_hours    JSONB,
  owner_id         UUID REFERENCES public.users(id) ON DELETE CASCADE, -- For private stores
  last_fetched     TIMESTAMPTZ DEFAULT now()
);

-- Conditional unique index instead of unique constraint
CREATE UNIQUE INDEX IF NOT EXISTS stores_google_place_id_idx ON public.stores(google_place_id) WHERE google_place_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS stores_location_idx ON public.stores USING GIST(location);
CREATE INDEX IF NOT EXISTS stores_google_place_id_idx ON public.stores(google_place_id);
CREATE INDEX IF NOT EXISTS stores_item_categories_idx ON public.stores USING GIN(item_categories);

-- ────────────────────────────────────────────────────────────
-- ITEMS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.items (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id             UUID NOT NULL REFERENCES public.lists(id) ON DELETE CASCADE,
  name                TEXT NOT NULL,
  category            TEXT CHECK (category IN ('grocery','pharmacy','personal_care','fashion','electronics','hardware','pet','beauty','household','other')),
  status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','snoozed','bought','archived')),
  preferred_store_id  UUID REFERENCES public.stores(id),
  snoozed_until       TIMESTAMPTZ,
  bought_at           TIMESTAMPTZ,
  added_by            UUID REFERENCES public.users(id),
  notes               TEXT,
  quantity            TEXT,
  created_at          TIMESTAMPTZ DEFAULT now(),
  updated_at          TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS items_list_id_idx ON public.items(list_id);
CREATE INDEX IF NOT EXISTS items_status_idx ON public.items(status);
CREATE INDEX IF NOT EXISTS items_category_idx ON public.items(category);

-- ────────────────────────────────────────────────────────────
-- NOTIFICATION LOG
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notification_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  item_id     UUID REFERENCES public.items(id) ON DELETE SET NULL,
  store_id    UUID REFERENCES public.stores(id) ON DELETE SET NULL,
  fired_at    TIMESTAMPTZ DEFAULT now(),
  action      TEXT CHECK (action IN ('bought','snoozed','dismissed','ignored','suppressed_closed')),
  action_at   TIMESTAMPTZ,
  item_name   TEXT,   -- denormalised snapshot in case item is deleted
  store_name  TEXT    -- denormalised snapshot
);

CREATE INDEX IF NOT EXISTS notif_log_user_id_idx ON public.notification_log(user_id);
CREATE INDEX IF NOT EXISTS notif_log_item_store_idx ON public.notification_log(item_id, store_id, fired_at DESC);

-- ────────────────────────────────────────────────────────────
-- STORE INVENTORY (Phase 2 crowd-sourced confirmations)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.store_inventory (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id      UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  item_name     TEXT NOT NULL,
  item_category TEXT,
  confirmed     BOOLEAN NOT NULL,
  confirmed_by  UUID REFERENCES public.users(id),
  confirmed_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS store_inventory_store_id_idx ON public.store_inventory(store_id);
CREATE INDEX IF NOT EXISTS store_inventory_item_name_idx ON public.store_inventory(item_name);

-- ────────────────────────────────────────────────────────────
-- LIST MEMBERS (Phase 2 household sharing)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.list_members (
  list_id    UUID NOT NULL REFERENCES public.lists(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('owner','editor','viewer')) DEFAULT 'editor',
  joined_at  TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (list_id, user_id)
);

-- ────────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.list_members ENABLE ROW LEVEL SECURITY;

-- Users can only see/edit their own profile
CREATE POLICY "users_own_row" ON public.users
  FOR ALL USING (auth.uid() = id);

-- Lists: owners and members can access
CREATE POLICY "lists_owner_access" ON public.lists
  FOR ALL USING (auth.uid() = owner_id);

CREATE POLICY "lists_member_access" ON public.lists
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.list_members WHERE list_id = id AND user_id = auth.uid())
  );

-- Items: accessible if user owns the list
CREATE POLICY "items_list_owner_access" ON public.items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.lists WHERE id = list_id AND owner_id = auth.uid())
  );

-- Items: accessible if user is list member
CREATE POLICY "items_list_member_access" ON public.items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.list_members lm
      JOIN public.lists l ON l.id = lm.list_id
      WHERE l.id = list_id AND lm.user_id = auth.uid()
    )
  );

-- Stores are public readable (cached map data)
CREATE POLICY "stores_public_read" ON public.stores
  FOR SELECT USING (true);

-- Notification log: only own records
CREATE POLICY "notif_log_own" ON public.notification_log
  FOR ALL USING (auth.uid() = user_id);

-- Store inventory: readable by all, writable by authenticated users
CREATE POLICY "store_inventory_read" ON public.store_inventory
  FOR SELECT USING (true);

CREATE POLICY "store_inventory_write" ON public.store_inventory
  FOR INSERT WITH CHECK (auth.uid() = confirmed_by);

-- List members: readable by list owner and the member themselves
CREATE POLICY "list_members_access" ON public.list_members
  FOR ALL USING (
    auth.uid() = user_id OR
    EXISTS (SELECT 1 FROM public.lists WHERE id = list_id AND owner_id = auth.uid())
  );

-- ────────────────────────────────────────────────────────────
-- HELPER FUNCTION: Stores within radius
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.stores_within_radius(
  lat FLOAT,
  lng FLOAT,
  radius_m FLOAT DEFAULT 500
)
RETURNS SETOF public.stores AS $$
  SELECT * FROM public.stores
  WHERE ST_DWithin(
    location::geography,
    ST_MakePoint(lng, lat)::geography,
    radius_m
  )
  ORDER BY ST_Distance(location::geography, ST_MakePoint(lng, lat)::geography);
$$ LANGUAGE sql STABLE;
