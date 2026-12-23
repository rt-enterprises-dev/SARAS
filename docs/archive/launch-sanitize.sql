-- SARAS launch sanitisation.
-- Removes third-party copied text, third-party media links, fabricated sample data,
-- and replaces site copy with original SARAS text. Runs in one transaction.
-- Run:  psql "$DATABASE_URL" -f scripts/launch-sanitize.sql

BEGIN;

/* 1. Public reviews table was retired in favour of the 7-criterion objective scoring system. */
DROP TABLE IF EXISTS college_reviews CASCADE;

/* 2. Colleges and schools: keep verifiable facts (name, type, levels, location,
      affiliations, degrees offered, phone numbers, website); drop copied prose,
      copied images, copied editorial rankings and copied galleries. */
UPDATE institutions SET
  description      = NULL,
  content          = NULL,
  meta_description = NULL,
  faqs             = NULL,
  fee_structure    = NULL,
  placement        = NULL,
  scholarship      = NULL,
  gallery          = NULL,
  rankings         = NULL,
  featured_img     = NULL,
  logo             = NULL,
  brochure         = NULL,
  google_map_url   = NULL,
  is_verified      = false;

UPDATE institutions SET facilities = (
  SELECT jsonb_agg(jsonb_build_object('title', e->>'title'))
  FROM jsonb_array_elements(facilities) e
) WHERE jsonb_typeof(facilities) = 'array' AND jsonb_array_length(facilities) > 0;

UPDATE institutions SET programs = (
  SELECT jsonb_agg(e - 'placement' - 'scholarship' - 'description' - 'curriculum' - 'careers' - 'learning_outcomes' - 'eligibility_criteria')
  FROM jsonb_array_elements(programs) e
) WHERE jsonb_typeof(programs) = 'array' AND jsonb_array_length(programs) > 0;

/* 3. Location clean-up (typos, casing, blanks). */
UPDATE institutions SET district = NULL WHERE trim(coalesce(district, '')) = '';
UPDATE institutions SET city = NULL WHERE trim(coalesce(city, '')) = '';
UPDATE institutions SET district = trim(district), city = trim(city);
UPDATE institutions SET district = 'Chitwan' WHERE lower(district) IN ('chitawan', 'chitwan');
UPDATE institutions SET district = 'Lalitpur' WHERE lower(district) = 'lalitpur';
UPDATE institutions SET district = 'Kathmandu' WHERE lower(district) IN ('kayhmandu', 'kathmandu');
UPDATE institutions SET city = 'Kathmandu' WHERE lower(city) IN ('kayhmandu', 'kathmandu');
UPDATE institutions SET city = 'Lalitpur' WHERE lower(city) = 'lalitpur';

/* 4. Universities: keep name, type, location, QS rank and contact facts; drop prose and media. */
UPDATE universities SET
  description      = NULL,
  meta_description = NULL,
  logo             = NULL,
  featured_image   = NULL,
  videos           = NULL,
  gallery          = NULL,
  levels           = NULL;

UPDATE universities SET programs = (
  SELECT jsonb_agg(jsonb_build_object('program', jsonb_build_object(
    'title', e->'program'->>'title',
    'slug', e->'program'->>'slug')))
  FROM jsonb_array_elements(programs) e
) WHERE jsonb_typeof(programs) = 'array' AND jsonb_array_length(programs) > 0;

UPDATE universities SET city = NULL WHERE trim(coalesce(city, '')) = '';
UPDATE universities SET city = 'Kathmandu' WHERE lower(city) IN ('kayhmandu', 'kathmandu');

/* 5. Degrees, disciplines, programs, scholarships, exams, consultancies, courses, vacancies. */
UPDATE degrees SET description = NULL, content = NULL, meta_description = NULL, featured_image = NULL;
UPDATE disciplines SET description = NULL, content = NULL, meta_description = NULL, featured_image = NULL;

UPDATE programs SET
  curriculum = NULL, learning_outcomes = NULL, careers = NULL,
  eligibility_criteria = NULL, meta_description = NULL;

UPDATE scholarships SET description = NULL, meta_description = NULL, featured_image = NULL;

UPDATE exams SET description = NULL, syllabus = NULL, past_question = NULL, meta_description = NULL;

UPDATE consultancies SET
  description = NULL, meta_description = NULL, featured_image = NULL,
  logo = NULL, video_url = NULL, courses = NULL, is_verified = false;

UPDATE short_courses SET
  description = NULL, content = NULL, thumbnail_image = NULL, meta_description = NULL;

/* Editorial and media tables are retired from the public site until SARAS publishes original work. */
UPDATE blogs SET content = NULL, description = NULL, meta_description = NULL,
  featured_image = NULL, pdf_file = NULL;
UPDATE news SET description = NULL, meta_description = NULL, featured_image = NULL, pdf_file = NULL;
UPDATE events SET content = NULL, description = NULL, meta_description = NULL, image = NULL;
UPDATE videos SET description = NULL, meta_description = NULL, featured_image = NULL, yt_link = NULL;
UPDATE material_files SET file_url = NULL, description = NULL;

/* Two original vacancy records carried copied wording; replace with SARAS wording. */
UPDATE vacancies SET
  description = 'Help SARAS grow a calm, accurate directory of schools, colleges and universities in Nepal. You will own a part of the product, the content quality and the student experience.',
  content = '<h3>About the role</h3><p>You will work with the SARAS team on partner data quality, product feedback and student-facing content.</p><h3>Requirements</h3><ul><li>Clear written English and Nepali.</li><li>Comfort with spreadsheets and basic web tools.</li></ul>',
  featured_image = NULL, pdf_file = NULL, author = 'SARAS Careers',
  organization = 'SARAS'
WHERE id IN (4, 7);

/* 6. Site configuration: contact details, social links and legal text. */
DELETE FROM site_config WHERE key IN (
  'social_facebook', 'social_instagram', 'social_linkedin', 'contact_phone',
  'database_backup_interval', 'referral_point');

UPDATE site_config SET value = 'Kathmandu, Nepal', updated_at = now() WHERE key = 'contact_address';
UPDATE site_config SET value = 'hello@saras.edu.np', updated_at = now() WHERE key = 'contact_email';

INSERT INTO site_config (key, value, updated_at) VALUES
('legal_about_us', $h$
<h2>About SARAS</h2>
<p>SARAS is an independent education directory for students in Nepal. The name comes from Saraswati, the goddess of learning, and the idea is simple: a student should be able to understand their options before they commit to a school, college, degree or scholarship.</p>
<h3>What we do</h3>
<p>We organise schools, colleges, universities, degrees and entrance exams into one searchable place. We help students compare them side by side, check eligibility, estimate costs and track deadlines. We also publish student jobs and internships to help people move from study to work.</p>
<h3>How we work</h3>
<p>Every profile shows the facts we hold about an institution: its location, type, affiliation, degrees and contact details. Where information is missing, we say so rather than fill the gap. Institutions can ask us to correct or update their profile at any time.</p>
$h$, now()),
('legal_privacy_policy', $h$
<h2>Privacy Policy</h2>
<p>This policy explains what SARAS collects, why, and what choices you have.</p>
<h3>Information we collect</h3>
<ul><li>Details you send us through forms, such as your name, email, phone number and message.</li><li>Your shortlist, comparison choices and notes. These are stored only in your browser on your device.</li><li>Basic, aggregated technical logs needed to keep the site running and secure.</li></ul>
<h3>How we use it</h3>
<p>We use your details to reply to enquiries, send the newsletter only if you subscribe, and improve the directory. We do not sell personal information.</p>
<h3>Your choices</h3>
<p>You can clear your saved data from your browser at any time, or ask us to delete messages you have sent by writing to hello@saras.edu.np.</p>
$h$, now()),
('legal_disclaimer', $h$
<h2>Disclaimer</h2>
<p>SARAS provides general information to help students make decisions. It is not an official admissions authority, examination board, university or government body.</p>
<h3>Accuracy</h3>
<p>Fees, dates, seats and eligibility change. Always confirm details on the institution's official website or with its admissions office before you apply or pay anything.</p>
<h3>Rankings and scores</h3>
<p>SARAS scores and match percentages are computed from the information on each profile. They are a guide to help you explore, not an endorsement or a guarantee of admission.</p>
<h3>Links</h3>
<p>We link to third-party websites for convenience. We are not responsible for their content.</p>
$h$, now()),
('legal_advertising_policy', $h$
<h2>Advertising Policy</h2>
<p>SARAS keeps editorial information separate from paid promotion.</p>
<ul><li>Paid placements are labelled clearly and never change a profile's facts.</li><li>Ranking and match scores are not sold.</li><li>Institutions cannot buy positive reviews. Reviews must come from people who studied there, and we may moderate or remove them.</li></ul>
$h$, now()),
('legal_service_pricing', $h$
<h2>Listing Services</h2>
<p>Students use SARAS free of charge. Institutions can request a verified profile, updated programme information, or promotional placements. Pricing is shared on request after a short call, so that each institution receives an option that fits its size and goals.</p>
$h$, now()),
('legal_membership_pricing', $h$
<h2>Institution Membership</h2>
<p>Membership gives your institution a verified profile, a direct channel to update fees, programmes and admission dates, and reporting on how students view your listing. Membership details and pricing are shared when you send an enquiry through the membership form.</p>
$h$, now()),
('legal_promote_college_school', $h$
<h2>Partner With SARAS</h2>
<p>If your school or college wants more students to find accurate information about you, we can help. Send us your official brochure, fee structure and admission dates, and we will publish a clear, verified profile. Promotional options are labelled as sponsored.</p>
$h$, now()),
('site_faq', $h$
[
 {"question":"What is SARAS?","answer":"<p>SARAS is an education directory for students in Nepal. It brings together schools, colleges, universities, degrees, scholarships, entrance exams and student jobs so you can compare them in one place.</p>"},
 {"question":"Where does the information come from?","answer":"<p>Profiles are built from publicly available information and details provided by institutions. Each profile shows the facts we hold. If something is out of date, please tell us through the contact page.</p>"},
 {"question":"How do I compare colleges?","answer":"<p>Save colleges to your shortlist using the bookmark button, then open the compare tool and place up to three of them side by side. You can share the comparison link with family or friends.</p>"},
 {"question":"How is the SARAS score calculated?","answer":"<p>The score measures how complete and useful a profile is for a student: the number of degrees offered, university affiliation, listed facilities and published contact details. It helps you spot well-documented options. It is not a measure of teaching quality.</p>"},
 {"question":"Are deadlines and fees up to date?","answer":"<p>Deadlines and fees change often. Check the official website or admissions office of each institution before you apply or pay.</p>"},
 {"question":"Does SARAS cost anything to use?","answer":"<p>No. Students can search, compare, use the tools and save their shortlist for free.</p>"},
 {"question":"How can my institution be listed or updated?","answer":"<p>Visit the membership page or contact us with your official brochure, fee structure and admission dates. We will publish or update your profile and tell you when it is live.</p>"},
 {"question":"Can I add a logo to a college profile?","answer":"<p>Yes. Institutions can send a logo file they are authorised to share, and we will display it on their profile and in the directory.</p>"}
]
$h$, now())
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

/* 7. Popular searches: replace leftover fragments with real student queries. */
DELETE FROM popular_searches;
INSERT INTO popular_searches (term, position) VALUES
 ('BSc CSIT', 0), ('BBA colleges', 1), ('MBA in Kathmandu', 2), ('+2 Science schools', 3),
 ('Scholarships', 4), ('Entrance exams', 5), ('Student jobs', 6), ('Compare colleges', 7);

COMMIT;

/* Verification (read-only) */
SELECT 'institutions' AS table_name, count(*) AS rows,
       count(*) FILTER (WHERE featured_img IS NOT NULL) AS with_image,
       count(*) FILTER (WHERE district IS NULL AND city IS NULL) AS without_location
FROM institutions;
SELECT 'institution_scores' AS table_name, count(*) AS rows FROM institution_scores;
SELECT key FROM site_config ORDER BY key;

/* ---- Second pass: fictional sample postings and personal author names ---- */
BEGIN;
-- Sample job rows named companies that do not exist. Only employers may post roles.
DELETE FROM vacancies;
-- Author fields carried personal names from the imported data.
UPDATE blogs SET author = NULL WHERE author IS NOT NULL;
UPDATE news SET author = NULL WHERE author IS NOT NULL;
UPDATE scholarships SET author = NULL WHERE author IS NOT NULL;
UPDATE events SET event_host = NULL WHERE event_host ILIKE '%mero%';
UPDATE scholarships SET contact_info = NULL WHERE contact_info ILIKE '%merouni%';
UPDATE consultancies SET contact = NULL WHERE contact ILIKE '%merouni%';
COMMIT;

/* Brand-named record from the imported data. */
DELETE FROM scholarships WHERE slug = 'merouni-scholarship';

/* Third-party editorial and media tables are removed entirely until SARAS writes its own. */
TRUNCATE blogs, news, events, videos, material_files, material_categories RESTART IDENTITY;
UPDATE exams SET affiliation = NULL WHERE affiliation IS NOT NULL;
