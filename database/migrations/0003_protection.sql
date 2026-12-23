-- 0003: protection that lives in the database itself, so a bug or a stray query cannot bypass it.

/* 1. Permanent records: these rows can be added but never edited or deleted. */
CREATE OR REPLACE FUNCTION saras_forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% records are permanent and cannot be changed or deleted', TG_TABLE_NAME USING ERRCODE = '42501';
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['audit_logs','receipts','refunds','financial_adjustments','subscription_events','verification_history']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', t || '_permanent', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION saras_forbid_change()', t || '_permanent', t);
  END LOOP;
END $$;

/* 2. A verified payment is locked. Only a recorded refund may move its status. */
CREATE OR REPLACE FUNCTION saras_protect_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Payments cannot be deleted. Cancel or reject the payment instead.' USING ERRCODE = '42501';
  END IF;
  IF OLD.status IN ('verified','partially_refunded','refunded') THEN
    IF NEW.status NOT IN ('verified','partially_refunded','refunded')
       OR (OLD.status = 'refunded' AND NEW.status <> 'refunded')
       OR (OLD.status = 'partially_refunded' AND NEW.status = 'verified')
       OR ROW(NEW.reference, NEW.purpose, NEW.payer_name, NEW.service_label, NEW.subscription_id, NEW.campaign_id, NEW.amount_minor, NEW.currency, NEW.method, NEW.transaction_reference, NEW.paid_on, NEW.verified_at, NEW.verified_by, NEW.verification_note)
          IS DISTINCT FROM
          ROW(OLD.reference, OLD.purpose, OLD.payer_name, OLD.service_label, OLD.subscription_id, OLD.campaign_id, OLD.amount_minor, OLD.currency, OLD.method, OLD.transaction_reference, OLD.paid_on, OLD.verified_at, OLD.verified_by, OLD.verification_note)
    THEN
      RAISE EXCEPTION 'A verified payment cannot be edited. Record a refund or an adjustment instead.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS payments_protect ON payments;
CREATE TRIGGER payments_protect BEFORE UPDATE OR DELETE ON payments FOR EACH ROW EXECUTE FUNCTION saras_protect_payment();

/* 3. Past prices are history: the only allowed change is closing the current one. */
CREATE OR REPLACE FUNCTION saras_protect_price() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD.effective_to IS NOT NULL
     OR ROW(NEW.plan_id, NEW.duration, NEW.amount_minor, NEW.currency, NEW.effective_from) IS DISTINCT FROM ROW(OLD.plan_id, OLD.duration, OLD.amount_minor, OLD.currency, OLD.effective_from)
  THEN
    RAISE EXCEPTION 'Price history cannot be rewritten. Add a new price instead.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS plan_prices_protect ON plan_prices;
CREATE TRIGGER plan_prices_protect BEFORE UPDATE OR DELETE ON plan_prices FOR EACH ROW EXECUTE FUNCTION saras_protect_price();

/* 4. Close every table to Supabase's public data API.
      Supabase exposes the "public" schema over the internet. With row level security on and
      no policies, its anonymous and signed-in roles can read nothing and write nothing.
      SARAS reads and writes only through its own server. */
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated')
  LOOP
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r.rolname);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r.rolname);
    EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', r.rolname);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r.rolname);
  END LOOP;
END $$;
