-- SARAS — Draft incremental PostgreSQL migration for Phases 1, 2 and 3.
-- STATUS: DRAFT FOR REVIEW — NOT EXECUTED HERE (no PostgreSQL instance in this sandbox).
--
-- RULES FOLLOWED:
--   • Strictly additive (CREATE TABLE IF NOT EXISTS, ALTER TABLE ... ADD COLUMN IF NOT EXISTS).
--   • Preserves all 31 existing tables from src/db/schema.ts (commit e585d1c).
--   • Does NOT DROP, TRUNCATE, DELETE, or overwrite any existing records.
--   • Always take a verified pg_dump backup before applying to staging or production.

BEGIN;

/* ------------------------------------------------------------------ */
/* 1. Verification, evidence & contact extensions on existing tables   */
/* ------------------------------------------------------------------ */
ALTER TABLE institutions
  ADD COLUMN IF NOT EXISTS whatsapp text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS student_support text,
  ADD COLUMN IF NOT EXISTS last_reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS verification_expires_at date,
  ADD COLUMN IF NOT EXISTS reviewer_notes text,
  ADD COLUMN IF NOT EXISTS listing_status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS province text;

ALTER TABLE universities
  ADD COLUMN IF NOT EXISTS last_reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS verification_expires_at date,
  ADD COLUMN IF NOT EXISTS reviewer_notes text,
  ADD COLUMN IF NOT EXISTS listing_status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

ALTER TABLE consultancies
  ADD COLUMN IF NOT EXISTS registration_number text,
  ADD COLUMN IF NOT EXISTS licence_number text,
  ADD COLUMN IF NOT EXISTS licence_authority text,
  ADD COLUMN IF NOT EXISTS licence_valid_until date,
  ADD COLUMN IF NOT EXISTS licence_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS licence_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS licence_note text,
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS verification_source text,
  ADD COLUMN IF NOT EXISTS last_reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS verification_expires_at date,
  ADD COLUMN IF NOT EXISTS reviewer_notes text,
  ADD COLUMN IF NOT EXISTS listing_status text NOT NULL DEFAULT 'published';

ALTER TABLE study_notes
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending_review';

ALTER TABLE scholarships
  ADD COLUMN IF NOT EXISTS source_reference text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending_review',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published';

ALTER TABLE exams
  ADD COLUMN IF NOT EXISTS source_reference text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending_review',
  ADD COLUMN IF NOT EXISTS publish_status text NOT NULL DEFAULT 'published';

ALTER TABLE short_courses
  ADD COLUMN IF NOT EXISTS source_reference text,
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending_review',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published';

ALTER TABLE contact_messages
  ADD COLUMN IF NOT EXISTS enquiry_kind text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS organization_name text,
  ADD COLUMN IF NOT EXISTS consent_at timestamptz;

ALTER TABLE vacancies
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS publish_status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS is_sponsored boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS apply_url text,
  ADD COLUMN IF NOT EXISTS apply_email text,
  ADD COLUMN IF NOT EXISTS experience text;

/* ------------------------------------------------------------------ */
/* 2. Structured academic relationships (programmes <-> degrees/unis)  */
/* ------------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS program_degrees (
  program_id integer NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  degree_id integer NOT NULL REFERENCES degrees(id) ON DELETE CASCADE,
  PRIMARY KEY (program_id, degree_id)
);

CREATE TABLE IF NOT EXISTS program_universities (
  program_id integer NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  university_id integer NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
  PRIMARY KEY (program_id, university_id)
);

CREATE TABLE IF NOT EXISTS institution_programs (
  institution_id integer NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  program_id integer NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  PRIMARY KEY (institution_id, program_id)
);

/* ------------------------------------------------------------------ */
/* 3. Verification evidence, consultancy representations & audit log   */
/* ------------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS verification_documents (
  id serial PRIMARY KEY,
  entity_type text NOT NULL, -- institution | university | consultancy | employer
  entity_id integer NOT NULL,
  document_name text NOT NULL,
  document_kind text,
  storage_key text,          -- private object-storage key (never exposed publicly)
  note text,
  uploaded_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS verification_documents_entity_idx ON verification_documents(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS verification_history (
  id serial PRIMARY KEY,
  entity_type text NOT NULL,
  entity_id integer NOT NULL,
  status text NOT NULL,      -- unverified | pending | verified | rejected | sample | suspended
  source text,
  notes text,
  actor_id integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS verification_history_entity_idx ON verification_history(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS consultancy_representations (
  id serial PRIMARY KEY,
  consultancy_id integer NOT NULL REFERENCES consultancies(id) ON DELETE CASCADE,
  university_name text NOT NULL,
  country text,
  claim_source text NOT NULL DEFAULT 'Consultancy-provided claim',
  evidence_note text,
  is_verified boolean NOT NULL DEFAULT false,
  checked_at timestamptz,
  checked_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY,
  actor_id integer REFERENCES admin_users(id) ON DELETE SET NULL,
  actor_email text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  summary text NOT NULL,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs(created_at DESC);

/* ------------------------------------------------------------------ */
/* 4. Nepal location hierarchy (non-destructive extension)             */
/* ------------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS nepal_localities (
  id serial PRIMARY KEY,
  district_id integer REFERENCES districts(id) ON DELETE RESTRICT,
  district_name text NOT NULL,
  name text NOT NULL,
  locality_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (district_name, name)
);

/* ------------------------------------------------------------------ */
/* 5. Advertising placements, packages, advertisers, campaigns,        */
/*    reservations and manual payments (Phase 3)                       */
/* ------------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS ad_placements (
  id serial PRIMARY KEY,
  key text NOT NULL UNIQUE,
  label text NOT NULL,
  pages jsonb NOT NULL DEFAULT '[]'::jsonb,
  position text NOT NULL,    -- hero-banner | page-banner | listing-card
  format text NOT NULL,
  aspect text NOT NULL,
  recommended_size text NOT NULL,
  max_slots integer NOT NULL DEFAULT 1 CHECK (max_slots BETWEEN 1 AND 10),
  is_exclusive boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ad_packages (
  id serial PRIMARY KEY,
  name text NOT NULL,
  price_npr integer NOT NULL DEFAULT 0 CHECK (price_npr >= 0),
  duration_days integer NOT NULL CHECK (duration_days BETWEEN 1 AND 730),
  placement_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  creative_size text,
  offer_start_date date,
  offer_end_date date,
  impression_limit integer CHECK (impression_limit IS NULL OR impression_limit >= 1),
  is_exclusive boolean NOT NULL DEFAULT false,
  is_negotiable boolean NOT NULL DEFAULT false,
  is_renewable boolean NOT NULL DEFAULT true,
  is_available boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS advertisers (
  id serial PRIMARY KEY,
  company text NOT NULL,
  category text NOT NULL,
  contact_name text,
  email text,
  phone text,
  address text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ad_campaigns (
  id serial PRIMARY KEY,
  advertiser_id integer NOT NULL REFERENCES advertisers(id) ON DELETE RESTRICT,
  package_id integer REFERENCES ad_packages(id) ON DELETE SET NULL,
  placement_id integer NOT NULL REFERENCES ad_placements(id) ON DELETE RESTRICT,
  name text NOT NULL,
  creative_url text NOT NULL,
  target_url text,
  start_date date NOT NULL,
  end_date date NOT NULL,
  agreed_price_npr integer NOT NULL DEFAULT 0 CHECK (agreed_price_npr >= 0),
  payment_status text NOT NULL DEFAULT 'unpaid', -- unpaid | proof_submitted | under_review | confirmed | rejected | refunded
  payment_note text,
  impression_limit integer CHECK (impression_limit IS NULL OR impression_limit >= 1),
  approval_status text NOT NULL DEFAULT 'draft', -- draft | submitted | pending | approved | rejected
  rejection_reason text,
  is_paused boolean NOT NULL DEFAULT false,
  is_cancelled boolean NOT NULL DEFAULT false,
  impressions integer NOT NULL DEFAULT 0 CHECK (impressions >= 0),
  clicks integer NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  created_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  approved_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS ad_campaigns_placement_dates_idx ON ad_campaigns(placement_id, start_date, end_date);

CREATE TABLE IF NOT EXISTS ad_reservations (
  id serial PRIMARY KEY,
  placement_id integer NOT NULL REFERENCES ad_placements(id) ON DELETE RESTRICT,
  advertiser_id integer REFERENCES advertisers(id) ON DELETE SET NULL,
  advertiser_name text,
  label text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_exclusive boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'reserved', -- reserved | released | converted
  campaign_id integer REFERENCES ad_campaigns(id) ON DELETE SET NULL,
  notes text,
  created_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS ad_reservations_placement_dates_idx ON ad_reservations(placement_id, start_date, end_date);

CREATE TABLE IF NOT EXISTS ad_payments (
  id serial PRIMARY KEY,
  campaign_id integer NOT NULL REFERENCES ad_campaigns(id) ON DELETE RESTRICT,
  advertiser_id integer NOT NULL REFERENCES advertisers(id) ON DELETE RESTRICT,
  agreed_price_npr integer NOT NULL CHECK (agreed_price_npr >= 0),
  payment_method text,
  transaction_ref text,
  payment_date date,
  payment_proof_name text,
  payment_proof_key text,    -- private object-storage key (never exposed publicly)
  status text NOT NULL DEFAULT 'unpaid', -- unpaid | proof_submitted | under_review | confirmed | rejected | refunded
  receipt_number text,
  admin_notes text,
  verified_at timestamptz,
  verified_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ad_payments_campaign_idx ON ad_payments(campaign_id);

CREATE TABLE IF NOT EXISTS ad_metrics_daily (
  campaign_id integer NOT NULL REFERENCES ad_campaigns(id) ON DELETE CASCADE,
  metric_date date NOT NULL,
  impressions integer NOT NULL DEFAULT 0 CHECK (impressions >= 0),
  clicks integer NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  PRIMARY KEY (campaign_id, metric_date)
);

COMMIT;
