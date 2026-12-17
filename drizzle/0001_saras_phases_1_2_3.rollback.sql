-- SARAS — Draft rollback for drizzle/0001_saras_phases_1_2_3.sql.
-- WARNING: Only run immediately after a failed/rejected migration and BEFORE storing
-- production data in the newly created tables. Always confirm a fresh backup exists first.
-- This script leaves all 31 original tables from 0000_saras_initial.sql intact.

BEGIN;

DROP TABLE IF EXISTS ad_metrics_daily;
DROP TABLE IF EXISTS ad_payments;
DROP TABLE IF EXISTS ad_reservations;
DROP TABLE IF EXISTS ad_campaigns;
DROP TABLE IF EXISTS advertisers;
DROP TABLE IF EXISTS ad_packages;
DROP TABLE IF EXISTS ad_placements;
DROP TABLE IF EXISTS nepal_localities;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS consultancy_representations;
DROP TABLE IF EXISTS verification_history;
DROP TABLE IF EXISTS verification_documents;
DROP TABLE IF EXISTS institution_programs;
DROP TABLE IF EXISTS program_universities;
DROP TABLE IF EXISTS program_degrees;

-- Added columns on existing tables are left nullable/backward-compatible by default.
-- If a strict column rollback is required, review and uncomment below after backup:
-- ALTER TABLE institutions DROP COLUMN IF EXISTS whatsapp, DROP COLUMN IF EXISTS email, ...;

COMMIT;
