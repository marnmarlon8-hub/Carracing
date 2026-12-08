-- ============================================================================
-- Champions of the Future Academy Program — Supabase PostgreSQL Schema
-- Project: Car racing (zkxxkanpqkyrloomfolv)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Championship Series (Top NOW OPEN bars, Series Rules, Fees & Grid Limits)
CREATE TABLE IF NOT EXISTS public.championship_series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  badge_text text NOT NULL DEFAULT 'NOW OPEN!',
  kicker_text text NOT NULL,
  subtitle_text text NOT NULL,
  flag_image text,
  currency text NOT NULL DEFAULT 'EUR',
  deposit_amount integer NOT NULL DEFAULT 1000,
  grid_limit integer NOT NULL DEFAULT 36,
  show_payment_plan boolean NOT NULL DEFAULT false,
  registration_close_text text,
  notice_title text NOT NULL,
  notice_text text NOT NULL,
  scope_text text NOT NULL,
  license_types jsonb NOT NULL DEFAULT '[]'::jsonb,
  fees_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  discount_rate numeric(4,2) NOT NULL DEFAULT 0.00,
  capacity_warning_class text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  show_in_top_bar boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Race Rounds (Series Schedules)
CREATE TABLE IF NOT EXISTS public.race_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  series_slug text NOT NULL REFERENCES public.championship_series(slug) ON DELETE CASCADE,
  round_number integer NOT NULL DEFAULT 1,
  tag_label text NOT NULL,
  circuit_name text NOT NULL,
  country text NOT NULL,
  event_dates text,
  description text NOT NULL,
  classes_label text NOT NULL DEFAULT 'Mini 60 • OK-N Jr • OK-N Sr',
  status text NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'completed')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Driver Entries (Submissions from register.html)
CREATE TABLE IF NOT EXISTS public.driver_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text UNIQUE NOT NULL,
  series_slug text NOT NULL,
  series_title text NOT NULL,
  class_name text NOT NULL CHECK (class_name IN ('Mini 60', 'OK-N Junior', 'OK-N Senior')),
  driver_code text,
  payment_plan text NOT NULL DEFAULT 'advance' CHECK (payment_plan IN ('advance', 'round')),
  first_name text NOT NULL,
  last_name text NOT NULL,
  license_number text,
  license_type text NOT NULL,
  license_country text NOT NULL,
  dob date NOT NULL,
  driver_city text NOT NULL,
  driver_country text NOT NULL,
  driver_phone text NOT NULL,
  driver_email text NOT NULL,
  gender text NOT NULL,
  suit_size text NOT NULL,
  competitor_name text NOT NULL,
  competitor_license text,
  competitor_rep text NOT NULL,
  competitor_city text NOT NULL,
  competitor_country text NOT NULL,
  competitor_phone text NOT NULL,
  competitor_email text NOT NULL,
  billing_name text NOT NULL,
  billing_phone text NOT NULL,
  billing_email text NOT NULL,
  billing_address text NOT NULL,
  billing_zip text NOT NULL,
  billing_city text NOT NULL,
  billing_country text NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('Bank Transfer', 'Crypto', 'Pay on Track')),
  crypto_asset text,
  crypto_network text,
  crypto_wallet text,
  crypto_tx_hash text,
  payment_proof_data text,
  payment_proof_name text,
  payment_verification_status text NOT NULL DEFAULT 'awaiting_payment' CHECK (payment_verification_status IN ('awaiting_payment', 'proof_submitted', 'approved', 'rejected')),
  client_notification_title text,
  client_notification_message text,
  email_delivery_status text,
  reviewed_by text,
  reviewed_at timestamptz,
  currency text NOT NULL DEFAULT 'EUR',
  deposit_amount integer NOT NULL DEFAULT 0,
  discount_amount integer NOT NULL DEFAULT 0,
  total_amount integer NOT NULL DEFAULT 0,
  entry_status text NOT NULL DEFAULT 'pending' CHECK (entry_status IN ('pending', 'confirmed', 'waitlist', 'cancelled')),
  invoice_status text NOT NULL DEFAULT 'not_sent' CHECK (invoice_status IN ('not_sent', 'sent', 'deposit_paid', 'paid_full')),
  invoice_number text,
  admin_notes text,
  consent_regulations boolean NOT NULL DEFAULT false,
  consent_privacy boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Media Accreditations (Submissions from register.html?tab=media)
CREATE TABLE IF NOT EXISTS public.media_accreditations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text UNIQUE NOT NULL,
  series_code text NOT NULL CHECK (series_code IN ('cotfa', 'cotfa-uk')),
  full_name text NOT NULL,
  outlet text NOT NULL,
  role text NOT NULL,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  tabard_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Contact Messages (Submissions from contact.html)
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name text NOT NULL,
  sender_email text NOT NULL,
  topic text NOT NULL,
  message_body text NOT NULL,
  status text NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'in_progress', 'resolved')),
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Race Results & Standings (results.html)
CREATE TABLE IF NOT EXISTS public.race_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_slug text NOT NULL CHECK (class_slug IN ('okn-senior', 'okn-junior', 'mini-60')),
  class_label text NOT NULL,
  position integer NOT NULL,
  driver_name text NOT NULL,
  round_event text NOT NULL,
  saturday_result text NOT NULL,
  sunday_result text NOT NULL,
  points integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. News Articles (index.html Carousel & Modal Reader)
CREATE TABLE IF NOT EXISTS public.news_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  category text NOT NULL,
  published_date text NOT NULL,
  image_path text NOT NULL,
  excerpt text NOT NULL,
  full_body text NOT NULL,
  cta_href text NOT NULL DEFAULT 'series.html',
  cta_label text NOT NULL DEFAULT 'Explore →',
  is_published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. FAQ Items (index.html Accordion)
CREATE TABLE IF NOT EXISTS public.faq_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  intro_text text,
  bullets jsonb NOT NULL DEFAULT '[]'::jsonb,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Video Highlights (index.html Relive the Action)
CREATE TABLE IF NOT EXISTS public.video_highlights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  youtube_id text NOT NULL,
  class_tag text NOT NULL,
  title text NOT NULL,
  summary text NOT NULL,
  thumbnail_path text NOT NULL,
  is_published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Gallery Photos (index.html Al Forsan Gallery)
CREATE TABLE IF NOT EXISTS public.gallery_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  album_name text NOT NULL DEFAULT 'Al Forsan 2024',
  category text NOT NULL CHECK (category IN ('action', 'podium')),
  title text NOT NULL,
  caption text NOT NULL,
  thumb_path text NOT NULL,
  full_path text NOT NULL,
  is_published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. Site Settings (Global Utility Bar, Live Timing Status, Contact Info)
CREATE TABLE IF NOT EXISTS public.site_settings (
  setting_key text PRIMARY KEY,
  setting_value text NOT NULL,
  description text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 12. Admin Users, Sessions & Audit Log (BFF Auth)
CREATE TABLE IF NOT EXISTS public.admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'editor' CHECK (role IN ('super_admin', 'race_secretary', 'media_editor')),
  password_hash text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.admin_users(id) ON DELETE CASCADE,
  token_hash text UNIQUE NOT NULL,
  csrf_token text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_email text NOT NULL,
  action text NOT NULL,
  target_table text NOT NULL,
  target_id text,
  summary text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. Client Registration & Payment Notifications (On-Site + Email Log)
CREATE TABLE IF NOT EXISTS public.entry_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.driver_entries(id) ON DELETE CASCADE,
  reference_code text NOT NULL,
  recipient_email text NOT NULL,
  notification_type text NOT NULL CHECK (notification_type IN ('approved', 'rejected', 'info')),
  title text NOT NULL,
  message text NOT NULL,
  email_sent boolean NOT NULL DEFAULT false,
  email_provider text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- Enable Row-Level Security (RLS) on ALL Tables
-- ============================================================================
ALTER TABLE public.championship_series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.race_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_accreditations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.race_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_highlights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entry_notifications ENABLE ROW LEVEL SECURITY;

-- Public Read-Only Policies (Non-sensitive published catalog/content only)
DROP POLICY IF EXISTS "public_read_active_series" ON public.championship_series;
CREATE POLICY "public_read_active_series" ON public.championship_series
  FOR SELECT TO anon USING (is_active = true);

DROP POLICY IF EXISTS "public_read_rounds" ON public.race_rounds;
CREATE POLICY "public_read_rounds" ON public.race_rounds
  FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "public_read_results" ON public.race_results;
CREATE POLICY "public_read_results" ON public.race_results
  FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "public_read_news" ON public.news_articles;
CREATE POLICY "public_read_news" ON public.news_articles
  FOR SELECT TO anon USING (is_published = true);

DROP POLICY IF EXISTS "public_read_faq" ON public.faq_items;
CREATE POLICY "public_read_faq" ON public.faq_items
  FOR SELECT TO anon USING (is_published = true);

DROP POLICY IF EXISTS "public_read_videos" ON public.video_highlights;
CREATE POLICY "public_read_videos" ON public.video_highlights
  FOR SELECT TO anon USING (is_published = true);

DROP POLICY IF EXISTS "public_read_gallery" ON public.gallery_photos;
CREATE POLICY "public_read_gallery" ON public.gallery_photos
  FOR SELECT TO anon USING (is_published = true);

DROP POLICY IF EXISTS "public_read_settings" ON public.site_settings;
CREATE POLICY "public_read_settings" ON public.site_settings
  FOR SELECT TO anon USING (true);

-- Note: driver_entries, media_accreditations, contact_messages, admin_users,
-- admin_sessions, and admin_audit_logs intentionally have NO anon policies
-- (default-deny). All writes/reads go through our authenticated BFF server.

-- ============================================================================
-- Role Grants (Principle of Least Privilege)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON
  public.championship_series,
  public.race_rounds,
  public.race_results,
  public.news_articles,
  public.faq_items,
  public.video_highlights,
  public.gallery_photos,
  public.site_settings
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
