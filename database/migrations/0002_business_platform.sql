-- 0002: business platform.
-- Additive only: new tables, new columns, new indexes. Nothing is dropped or rewritten.
-- Money is stored as whole minor units (for example paisa) next to its currency code.
-- Dates that matter to customers (start, expiry) are calendar dates in the business timezone.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

/* ------------------------------------------------------------------ */
/* 1. Admin sign-in                                                    */
/* ------------------------------------------------------------------ */
ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS failed_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until timestamptz,
  ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;

ALTER TABLE admin_sessions
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket, window_start)
);

/* ------------------------------------------------------------------ */
/* 2. Catalogue: ids for new records, publishing and source tracking   */
/* ------------------------------------------------------------------ */
CREATE SEQUENCE IF NOT EXISTS catalogue_id_seq START 100001;
ALTER TABLE institutions  ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');
ALTER TABLE universities  ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');
ALTER TABLE consultancies ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');
ALTER TABLE degrees       ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');
ALTER TABLE disciplines   ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');
ALTER TABLE programs      ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');
ALTER TABLE scholarships  ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');
ALTER TABLE exams         ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');
ALTER TABLE short_courses ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');
ALTER TABLE vacancies     ALTER COLUMN id SET DEFAULT nextval('catalogue_id_seq');

ALTER TABLE institutions
  ADD COLUMN IF NOT EXISTS logo_size text DEFAULT 'large',
  ADD COLUMN IF NOT EXISTS logo_position text DEFAULT 'bottom-left',
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS whatsapp text,
  ADD COLUMN IF NOT EXISTS province text,
  ADD COLUMN IF NOT EXISTS banner_image text,
  ADD COLUMN IF NOT EXISTS banner_alt text,
  ADD COLUMN IF NOT EXISTS accreditation text,
  ADD COLUMN IF NOT EXISTS social_facebook text,
  ADD COLUMN IF NOT EXISTS social_instagram text,
  ADD COLUMN IF NOT EXISTS social_linkedin text,
  ADD COLUMN IF NOT EXISTS student_support text;

ALTER TABLE universities
  ADD COLUMN IF NOT EXISTS logo_size text DEFAULT 'large',
  ADD COLUMN IF NOT EXISTS logo_position text DEFAULT 'bottom-left',
  ADD COLUMN IF NOT EXISTS source_note text;

ALTER TABLE consultancies
  ADD COLUMN IF NOT EXISTS logo_size text DEFAULT 'large',
  ADD COLUMN IF NOT EXISTS logo_position text DEFAULT 'bottom-left',
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS whatsapp text,
  ADD COLUMN IF NOT EXISTS registration_number text,
  ADD COLUMN IF NOT EXISTS licence_number text,
  ADD COLUMN IF NOT EXISTS licence_authority text,
  ADD COLUMN IF NOT EXISTS licence_valid_until date,
  ADD COLUMN IF NOT EXISTS licence_note text,
  ADD COLUMN IF NOT EXISTS licence_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS licence_verified_at timestamptz;

ALTER TABLE consultancies
  ADD CONSTRAINT consultancies_licence_evidence CHECK (
    NOT licence_verified OR (licence_number IS NOT NULL AND licence_authority IS NOT NULL AND licence_note IS NOT NULL)
  );

ALTER TABLE scholarships
  ADD COLUMN IF NOT EXISTS provider text,
  ADD COLUMN IF NOT EXISTS eligibility text,
  ADD COLUMN IF NOT EXISTS education_level text,
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS application_url text,
  ADD COLUMN IF NOT EXISTS opens_on date,
  ADD COLUMN IF NOT EXISTS deadline_on date;

ALTER TABLE vacancies
  ADD COLUMN IF NOT EXISTS eligibility text,
  ADD COLUMN IF NOT EXISTS apply_url text,
  ADD COLUMN IF NOT EXISTS apply_email text,
  ADD COLUMN IF NOT EXISTS deadline_on date,
  ADD COLUMN IF NOT EXISTS is_sample boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_sponsored boolean NOT NULL DEFAULT false;

-- The same verification and publishing columns on every catalogue table.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['institutions','universities','consultancies','programs','scholarships','exams','short_courses','vacancies','study_notes','exam_papers']
  LOOP
    EXECUTE format('ALTER TABLE %I
      ADD COLUMN IF NOT EXISTS source_url text,
      ADD COLUMN IF NOT EXISTS source_note text,
      ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT ''unverified'',
      ADD COLUMN IF NOT EXISTS verified_at timestamptz,
      ADD COLUMN IF NOT EXISTS next_review_on date,
      ADD COLUMN IF NOT EXISTS reviewed_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS reviewer_notes text', t);
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK (verification_status IN (''unverified'',''pending_review'',''verified'',''needs_correction'',''rejected'',''expired''))', t, t || '_verification_status_chk');
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK (verification_status <> ''verified'' OR (verified_at IS NOT NULL AND coalesce(source_url, source_note) IS NOT NULL))', t, t || '_verified_needs_source_chk');
  END LOOP;

  FOREACH t IN ARRAY ARRAY['institutions','universities','consultancies','degrees','disciplines','programs','scholarships','exams','short_courses','vacancies']
  LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS publish_status text NOT NULL DEFAULT ''draft''', t);
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I CHECK (publish_status IN (''draft'',''published'',''archived''))', t, t || '_publish_status_chk');
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I (publish_status)', t || '_publish_status_idx', t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY['consultancies','degrees','disciplines','programs','scholarships','exams','short_courses','vacancies']
  LOOP
    EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()', t);
  END LOOP;
END $$;

ALTER TABLE institutions ADD CONSTRAINT institutions_verified_flag_chk CHECK (is_verified = (verification_status = 'verified'));
ALTER TABLE consultancies ADD CONSTRAINT consultancies_verified_flag_chk CHECK (is_verified = (verification_status = 'verified'));

-- Real relationships for the join tables that had none.
ALTER TABLE institution_degrees
  ADD CONSTRAINT institution_degrees_institution_fk FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
  ADD CONSTRAINT institution_degrees_degree_fk FOREIGN KEY (degree_id) REFERENCES degrees(id) ON DELETE CASCADE;
ALTER TABLE institution_universities
  ADD CONSTRAINT institution_universities_institution_fk FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
  ADD CONSTRAINT institution_universities_university_fk FOREIGN KEY (university_id) REFERENCES universities(id) ON DELETE CASCADE;
ALTER TABLE degree_disciplines
  ADD CONSTRAINT degree_disciplines_degree_fk FOREIGN KEY (degree_id) REFERENCES degrees(id) ON DELETE CASCADE,
  ADD CONSTRAINT degree_disciplines_discipline_fk FOREIGN KEY (discipline_id) REFERENCES disciplines(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS institution_degrees_degree_idx ON institution_degrees(degree_id);
CREATE INDEX IF NOT EXISTS institution_universities_university_idx ON institution_universities(university_id);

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

CREATE TABLE IF NOT EXISTS localities (
  id serial PRIMARY KEY,
  district text NOT NULL,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'Municipality',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (district, name)
);

CREATE TABLE IF NOT EXISTS admission_deadlines (
  id serial PRIMARY KEY,
  institution_id integer REFERENCES institutions(id) ON DELETE CASCADE,
  degree_id integer REFERENCES degrees(id) ON DELETE SET NULL,
  title text NOT NULL,
  opens_on date,
  closes_on date,
  exam_on date,
  notice text,
  source_url text,
  source_note text,
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','pending_review','verified','needs_correction','rejected','expired')),
  verified_at timestamptz,
  next_review_on date,
  reviewed_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  reviewer_notes text,
  publish_status text NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft','published','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (closes_on IS NULL OR opens_on IS NULL OR closes_on >= opens_on),
  CHECK (verification_status <> 'verified' OR (verified_at IS NOT NULL AND coalesce(source_url, source_note) IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS admission_deadlines_closes_idx ON admission_deadlines(closes_on);

/* ------------------------------------------------------------------ */
/* 3. Verification evidence and history                                */
/* ------------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS verification_history (
  id bigserial PRIMARY KEY,
  entity text NOT NULL,
  entity_id integer NOT NULL,
  from_status text,
  to_status text NOT NULL,
  source_url text,
  source_note text,
  note text,
  actor_id integer REFERENCES admin_users(id) ON DELETE SET NULL,
  actor_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS verification_history_entity_idx ON verification_history(entity, entity_id);

CREATE TABLE IF NOT EXISTS consultancy_representations (
  id serial PRIMARY KEY,
  consultancy_id integer NOT NULL REFERENCES consultancies(id) ON DELETE CASCADE,
  university_name text NOT NULL,
  country text,
  claim_source text NOT NULL DEFAULT 'Consultancy-provided claim',
  evidence_note text,
  is_verified boolean NOT NULL DEFAULT false,
  checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT is_verified OR evidence_note IS NOT NULL)
);

/* ------------------------------------------------------------------ */
/* 4. Files                                                            */
/* ------------------------------------------------------------------ */
ALTER TABLE media_assets ALTER COLUMN url DROP NOT NULL; -- private documents have no public address
ALTER TABLE media_assets
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','private')),
  ADD COLUMN IF NOT EXISTS storage_key text,
  ADD COLUMN IF NOT EXISTS width integer,
  ADD COLUMN IF NOT EXISTS height integer,
  ADD COLUMN IF NOT EXISTS sha256 text,
  ADD COLUMN IF NOT EXISTS related_entity text,
  ADD COLUMN IF NOT EXISTS related_id integer,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE media_assets ADD CONSTRAINT media_private_has_no_url CHECK (visibility = 'public' OR url IS NULL);
CREATE UNIQUE INDEX IF NOT EXISTS media_assets_storage_key_uidx ON media_assets(storage_key);

/* ------------------------------------------------------------------ */
/* 5. Membership plans, prices, offers and benefits                    */
/* ------------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS plans (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  rank integer NOT NULL UNIQUE,
  is_base boolean NOT NULL DEFAULT false, -- the plan every listing falls back to
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS plans_single_base ON plans(is_base) WHERE is_base;

-- Every price ever used stays here. The current price is the row with no end date.
CREATE TABLE IF NOT EXISTS plan_prices (
  id serial PRIMARY KEY,
  plan_id text NOT NULL REFERENCES plans(id),
  duration text NOT NULL CHECK (duration IN ('weekly','monthly','yearly')),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  effective_from timestamptz NOT NULL DEFAULT now(),
  effective_to timestamptz,
  note text,
  created_by integer REFERENCES admin_users(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS plan_prices_one_current ON plan_prices(plan_id, duration) WHERE effective_to IS NULL;

CREATE TABLE IF NOT EXISTS plan_offers (
  id serial PRIMARY KEY,
  name text NOT NULL,
  plan_id text REFERENCES plans(id),
  duration text CHECK (duration IS NULL OR duration IN ('weekly','monthly','yearly')),
  discount_type text NOT NULL CHECK (discount_type IN ('percent','amount')),
  discount_value bigint NOT NULL CHECK (discount_value > 0),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on),
  CHECK (discount_type <> 'percent' OR discount_value <= 100)
);

CREATE TABLE IF NOT EXISTS plan_features (
  key text PRIMARY KEY,
  label text NOT NULL,
  description text NOT NULL DEFAULT '',
  value_type text NOT NULL DEFAULT 'toggle' CHECK (value_type IN ('toggle','number')),
  has_effect boolean NOT NULL DEFAULT false, -- true when the website itself applies this benefit
  sort_order integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS plan_feature_values (
  plan_id text NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  feature_key text NOT NULL REFERENCES plan_features(key) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  limit_value integer CHECK (limit_value IS NULL OR limit_value >= 0),
  PRIMARY KEY (plan_id, feature_key)
);

/* ------------------------------------------------------------------ */
/* 6. Subscriptions                                                    */
/* expires_on is the first day WITHOUT benefits: a 7-day plan starting */
/* on the 1st is valid through the 7th and expires on the 8th.         */
/* ------------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS subscriptions (
  id serial PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  institution_id integer REFERENCES institutions(id) ON DELETE RESTRICT,
  university_id integer REFERENCES universities(id) ON DELETE RESTRICT,
  consultancy_id integer REFERENCES consultancies(id) ON DELETE RESTRICT,
  plan_id text NOT NULL REFERENCES plans(id),
  duration text NOT NULL CHECK (duration IN ('weekly','monthly','yearly','custom')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','paused','expired','cancelled')),
  starts_on date,
  expires_on date,
  paused_on date,
  list_amount_minor bigint CHECK (list_amount_minor >= 0),
  agreed_amount_minor bigint NOT NULL CHECK (agreed_amount_minor >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  offer_id integer REFERENCES plan_offers(id) ON DELETE SET NULL,
  renews_id integer REFERENCES subscriptions(id) ON DELETE SET NULL,
  activation_payment_id integer UNIQUE, -- one payment can never activate two subscriptions
  notes text,
  created_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(institution_id, university_id, consultancy_id) = 1),
  CHECK (status IN ('pending','cancelled') OR (starts_on IS NOT NULL AND expires_on IS NOT NULL)),
  CHECK (expires_on IS NULL OR starts_on IS NULL OR expires_on > starts_on),
  CHECK ((status = 'paused') = (paused_on IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS subscriptions_institution_idx ON subscriptions(institution_id);
CREATE INDEX IF NOT EXISTS subscriptions_university_idx ON subscriptions(university_id);
CREATE INDEX IF NOT EXISTS subscriptions_consultancy_idx ON subscriptions(consultancy_id);
CREATE INDEX IF NOT EXISTS subscriptions_status_expiry_idx ON subscriptions(status, expires_on);

CREATE TABLE IF NOT EXISTS subscription_events (
  id bigserial PRIMARY KEY,
  subscription_id integer NOT NULL REFERENCES subscriptions(id) ON DELETE RESTRICT,
  action text NOT NULL,
  from_plan_id text,
  to_plan_id text,
  from_status text,
  to_status text,
  from_expires_on date,
  to_expires_on date,
  note text,
  actor_id integer REFERENCES admin_users(id) ON DELETE SET NULL,
  actor_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscription_events_sub_idx ON subscription_events(subscription_id);

/* ------------------------------------------------------------------ */
/* 7. Advertising                                                      */
/* ------------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS ad_placements (
  id serial PRIMARY KEY,
  key text NOT NULL UNIQUE,
  label text NOT NULL,
  pages jsonb NOT NULL DEFAULT '[]'::jsonb,
  position text NOT NULL CHECK (position IN ('hero-banner','page-banner','listing-card')),
  aspect text NOT NULL DEFAULT '16:9',
  recommended_size text NOT NULL DEFAULT '',
  max_slots integer NOT NULL DEFAULT 1 CHECK (max_slots BETWEEN 1 AND 10),
  is_exclusive boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ad_packages (
  id serial PRIMARY KEY,
  name text NOT NULL,
  placement_id integer REFERENCES ad_placements(id) ON DELETE SET NULL,
  duration_days integer NOT NULL CHECK (duration_days BETWEEN 1 AND 730),
  amount_minor bigint CHECK (amount_minor >= 0), -- empty until the owner sets a price
  currency text CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  impression_limit integer CHECK (impression_limit IS NULL OR impression_limit > 0),
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS advertisers (
  id serial PRIMARY KEY,
  company text NOT NULL,
  category text,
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
  reference text NOT NULL UNIQUE,
  advertiser_id integer NOT NULL REFERENCES advertisers(id) ON DELETE RESTRICT,
  placement_id integer NOT NULL REFERENCES ad_placements(id) ON DELETE RESTRICT,
  package_id integer REFERENCES ad_packages(id) ON DELETE SET NULL,
  name text NOT NULL,
  label text NOT NULL DEFAULT 'Sponsored' CHECK (label IN ('Advertisement','Sponsored','Featured')),
  image_url text,
  image_alt text,
  target_url text,
  starts_on date NOT NULL,
  ends_on date NOT NULL, -- last day shown
  agreed_amount_minor bigint NOT NULL DEFAULT 0 CHECK (agreed_amount_minor >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  impression_limit integer CHECK (impression_limit IS NULL OR impression_limit > 0),
  approval_status text NOT NULL DEFAULT 'draft' CHECK (approval_status IN ('draft','pending','approved','rejected')),
  rejection_reason text,
  is_paused boolean NOT NULL DEFAULT false,
  cancelled_at timestamptz,
  notes text,
  approved_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  renews_id integer REFERENCES ad_campaigns(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS ad_campaigns_schedule_idx ON ad_campaigns(placement_id, starts_on, ends_on);

CREATE TABLE IF NOT EXISTS ad_metrics_daily (
  campaign_id integer NOT NULL REFERENCES ad_campaigns(id) ON DELETE CASCADE,
  metric_date date NOT NULL,
  impressions integer NOT NULL DEFAULT 0 CHECK (impressions >= 0),
  clicks integer NOT NULL DEFAULT 0 CHECK (clicks >= 0),
  PRIMARY KEY (campaign_id, metric_date)
);

/* ------------------------------------------------------------------ */
/* 8. Payments, receipts, refunds, expenses                            */
/* ------------------------------------------------------------------ */
CREATE TABLE IF NOT EXISTS document_counters (
  kind text NOT NULL,
  year integer NOT NULL,
  last_value integer NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, year)
);

CREATE TABLE IF NOT EXISTS payments (
  id serial PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  purpose text NOT NULL CHECK (purpose IN ('subscription','advertising','other')),
  payer_name text NOT NULL,
  service_label text NOT NULL,
  subscription_id integer REFERENCES subscriptions(id) ON DELETE RESTRICT,
  campaign_id integer REFERENCES ad_campaigns(id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  method text,
  transaction_reference text,
  paid_on date,
  evidence_media_id integer REFERENCES media_assets(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','awaiting_payment','payment_reported','verification_pending','verified','rejected','refunded','partially_refunded','cancelled')),
  verification_note text,
  verified_at timestamptz,
  verified_by integer REFERENCES admin_users(id) ON DELETE RESTRICT,
  rejection_reason text,
  admin_notes text,
  created_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (purpose <> 'subscription' OR subscription_id IS NOT NULL),
  CHECK (purpose <> 'advertising' OR campaign_id IS NOT NULL),
  CHECK (
    status NOT IN ('verified','refunded','partially_refunded')
    OR (verified_at IS NOT NULL AND verified_by IS NOT NULL AND verification_note IS NOT NULL
        AND paid_on IS NOT NULL AND method IS NOT NULL AND transaction_reference IS NOT NULL)
  )
);
-- The same bank transaction can only ever be verified once.
CREATE UNIQUE INDEX IF NOT EXISTS payments_verified_transaction_uidx
  ON payments (lower(btrim(method)), lower(btrim(transaction_reference)))
  WHERE status IN ('verified','refunded','partially_refunded');
CREATE INDEX IF NOT EXISTS payments_status_idx ON payments(status);
CREATE INDEX IF NOT EXISTS payments_paid_on_idx ON payments(paid_on);
CREATE INDEX IF NOT EXISTS payments_subscription_idx ON payments(subscription_id);
CREATE INDEX IF NOT EXISTS payments_campaign_idx ON payments(campaign_id);

ALTER TABLE subscriptions
  ADD CONSTRAINT subscriptions_activation_payment_fk FOREIGN KEY (activation_payment_id) REFERENCES payments(id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS receipts (
  id serial PRIMARY KEY,
  number text NOT NULL UNIQUE,
  payment_id integer NOT NULL UNIQUE REFERENCES payments(id) ON DELETE RESTRICT,
  details jsonb NOT NULL, -- frozen copy of what the receipt said when it was issued
  issued_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS refunds (
  id serial PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  payment_id integer NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL,
  reason text NOT NULL,
  method text,
  transaction_reference text,
  refunded_on date NOT NULL,
  created_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS refunds_payment_idx ON refunds(payment_id);

CREATE TABLE IF NOT EXISTS expenses (
  id serial PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  description text NOT NULL,
  category text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  spent_on date NOT NULL,
  method text,
  external_reference text,
  attachment_media_id integer REFERENCES media_assets(id) ON DELETE SET NULL,
  notes text,
  voided_at timestamptz, -- mistakes are voided with a reason, never deleted
  void_reason text,
  created_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((voided_at IS NULL) = (void_reason IS NULL))
);
CREATE INDEX IF NOT EXISTS expenses_spent_on_idx ON expenses(spent_on);

-- Corrections. A positive amount lowers the estimated profit, a negative amount raises it.
CREATE TABLE IF NOT EXISTS financial_adjustments (
  id serial PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  description text NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor <> 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  adjusted_on date NOT NULL,
  payment_id integer REFERENCES payments(id) ON DELETE RESTRICT,
  created_by integer REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

/* ------------------------------------------------------------------ */
/* 9. Enquiries and requests (extends the original contact_messages)   */
/* ------------------------------------------------------------------ */
ALTER TABLE contact_messages
  ADD COLUMN IF NOT EXISTS reference text,
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS organization_name text,
  ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS consent_at timestamptz,
  ADD COLUMN IF NOT EXISTS follow_up_on date,
  ADD COLUMN IF NOT EXISTS institution_id integer REFERENCES institutions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subscription_id integer REFERENCES subscriptions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS campaign_id integer REFERENCES ad_campaigns(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE contact_messages
  ADD CONSTRAINT contact_messages_status_chk CHECK (status IN ('new','in_progress','waiting_response','awaiting_payment','resolved','rejected','closed')),
  ADD CONSTRAINT contact_messages_kind_chk CHECK (kind IN ('general','institution','listing_new','listing_update','verification','course_addition','correction_listing','correction_course','correction_scholarship','missing_institution','advertising','membership','job','complaint','removal','newsletter'));
CREATE UNIQUE INDEX IF NOT EXISTS contact_messages_reference_uidx ON contact_messages(reference);
CREATE INDEX IF NOT EXISTS contact_messages_status_idx ON contact_messages(status, created_at DESC);
CREATE INDEX IF NOT EXISTS contact_messages_kind_idx ON contact_messages(kind);

CREATE TABLE IF NOT EXISTS communication_logs (
  id serial PRIMARY KEY,
  enquiry_id integer REFERENCES contact_messages(id) ON DELETE CASCADE,
  subscription_id integer REFERENCES subscriptions(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email_sent','email_received','phone','follow_up','payment_instructions','other')),
  summary text NOT NULL,
  happened_on date NOT NULL,
  actor_id integer REFERENCES admin_users(id) ON DELETE SET NULL,
  actor_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(enquiry_id, subscription_id) >= 1)
);
CREATE INDEX IF NOT EXISTS communication_logs_enquiry_idx ON communication_logs(enquiry_id);

CREATE TABLE IF NOT EXISTS message_templates (
  key text PRIMARY KEY,
  name text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

/* ------------------------------------------------------------------ */
/* 10. Settings, content history, audit                                */
/* ------------------------------------------------------------------ */
-- site_config stays public (it is sent to every visitor). Private business settings live here.
CREATE TABLE IF NOT EXISTS admin_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_revisions (
  id bigserial PRIMARY KEY,
  entity text NOT NULL,
  entity_key text NOT NULL,
  snapshot jsonb NOT NULL,
  actor_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS content_revisions_entity_idx ON content_revisions(entity, entity_key, id DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  summary text NOT NULL,
  before_value jsonb,
  after_value jsonb,
  actor_id integer,
  actor_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON audit_logs(entity, entity_id);

-- Unpublished drafts of homepage sections and site text. Visitors never receive these.
CREATE TABLE IF NOT EXISTS content_drafts (
  entity text NOT NULL,
  entity_key text NOT NULL,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entity, entity_key)
);

-- Result of the admin's "check website links" action.
CREATE TABLE IF NOT EXISTS link_checks (
  url text PRIMARY KEY,
  is_ok boolean NOT NULL,
  status_code integer,
  checked_at timestamptz NOT NULL DEFAULT now()
);
