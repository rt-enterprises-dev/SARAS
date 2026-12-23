-- 0004: starting values the admin screens need. No prices, institutions or promises are invented here.
-- Every row uses ON CONFLICT DO NOTHING, so running it again never overwrites the owner's changes.

INSERT INTO plans (id, name, description, rank, is_base) VALUES
  ('standard', 'Standard', 'The base plan. Every listing returns here when a paid plan ends.', 1, true),
  ('medium', 'Medium', '', 2, false),
  ('premium', 'Premium', '', 3, false)
ON CONFLICT (id) DO NOTHING;

-- Benefits the owner can switch on per plan. All start switched off.
INSERT INTO plan_features (key, label, description, value_type, has_effect, sort_order) VALUES
  ('featured_badge', 'Featured label', 'Shows a "Featured" label on the listing. It never changes search order, matching or suggestions.', 'toggle', true, 1),
  ('gallery_photos', 'Gallery photos', 'How many gallery photos the public profile shows.', 'number', true, 2),
  ('wide_banner', 'Wide campus banner', 'Shows the institution''s own banner photo at the top of its profile.', 'toggle', true, 3),
  ('social_links', 'Social media links', 'Shows Facebook, Instagram and LinkedIn links on the profile.', 'toggle', true, 4),
  ('advertising_offers', 'Advertising offers', 'A note for the SARAS team: this member is offered advertising. Nothing changes on the website.', 'toggle', false, 5)
ON CONFLICT (key) DO NOTHING;

INSERT INTO plan_feature_values (plan_id, feature_key, enabled)
SELECT p.id, f.key, false FROM plans p CROSS JOIN plan_features f
ON CONFLICT DO NOTHING;

INSERT INTO ad_placements (key, label, pages, position, aspect, recommended_size, max_slots, is_exclusive) VALUES
  ('home-banner', 'Homepage banner', '["home"]', 'hero-banner', '16:5', '1600 x 500 px', 3, false),
  ('page-banner', 'Page banner (all pages)', '["*"]', 'page-banner', '8:1', '1600 x 200 px', 3, false),
  ('listing-schools', 'Schools list card', '["schools"]', 'listing-card', '16:9', '1200 x 675 px', 2, false),
  ('listing-colleges', 'Colleges list card', '["colleges"]', 'listing-card', '16:9', '1200 x 675 px', 2, false),
  ('listing-universities', 'Universities list card', '["universities"]', 'listing-card', '16:9', '1200 x 675 px', 2, false),
  ('listing-jobs', 'Jobs list card', '["jobs"]', 'listing-card', '16:9', '1200 x 675 px', 2, false),
  ('listing-consultancy', 'Study abroad list card', '["consultancy"]', 'listing-card', '16:9', '1200 x 675 px', 2, false),
  ('listing-scholarships', 'Scholarships list card', '["scholarship"]', 'listing-card', '16:9', '1200 x 675 px', 2, false),
  ('listing-notes', 'Study resources card', '["notes","past-papers"]', 'listing-card', '16:9', '1200 x 675 px', 2, false),
  ('listing-early-childhood', 'Early childhood list card', '["early-childhood"]', 'listing-card', '16:9', '1200 x 675 px', 2, false)
ON CONFLICT (key) DO NOTHING;

INSERT INTO admin_settings (key, value) VALUES
  ('timezone', '"Asia/Kathmandu"'),
  ('currency', '"NPR"'),
  ('business_name', '"SARAS Education"'),
  ('business_address', '"Kathmandu, Nepal"'),
  ('business_email', '"hello@saras.edu.np"'),
  ('business_phone', '""'),
  ('receipt_footer', '"This receipt confirms a payment checked by SARAS. It is not a tax invoice."'),
  ('payment_instructions', '""'),
  ('payment_account_name', '""'),
  ('payment_qr_media_id', 'null'),
  ('reminder_days_first', '30'),
  ('reminder_days_final', '7'),
  ('max_image_mb', '3'),
  ('max_document_mb', '8')
ON CONFLICT (key) DO NOTHING;

-- Email drafts. {{placeholders}} are filled in when the admin opens one. SARAS never sends email itself.
INSERT INTO message_templates (key, name, subject, body) VALUES
  ('registration_response', 'Listing request reply', 'Your SARAS listing request {{reference}}', E'Dear {{name}},\n\nThank you for your request about {{institution}}. We have received it with reference {{reference}}.\n\nWe will check the details against an official source before anything is published. We may write back if something is missing.\n\nKind regards,\n{{business_name}}\n{{business_email}}'),
  ('correction_response', 'Correction request reply', 'Your correction request {{reference}}', E'Dear {{name}},\n\nThank you for telling us about a correction for {{institution}}. Your reference is {{reference}}.\n\nWe will check it against an official source and update the page if it is confirmed.\n\nKind regards,\n{{business_name}}\n{{business_email}}'),
  ('membership_information', 'Membership information', 'SARAS membership for {{institution}}', E'Dear {{name}},\n\nThank you for your interest in SARAS membership for {{institution}}.\n\nPlan: {{plan}}\nPeriod: {{duration}}\nPrice: {{amount}}\n\nMembership does not affect verification, search order or recommendations.\n\nReply to this email if you would like to go ahead and we will send payment details.\n\nKind regards,\n{{business_name}}\n{{business_email}}'),
  ('payment_instructions', 'QR payment instructions', 'Payment details for {{reference}}', E'Dear {{name}},\n\nPlease find the payment details for {{institution}} below.\n\nAmount: {{amount}}\nFor: {{service}}\nOur reference: {{reference}}\nAccount name: {{account_name}}\n\n{{payment_instructions}}\n\nThe QR code is attached. After paying, please reply with the transaction reference. Your plan starts after we have confirmed the payment in our account.\n\nKind regards,\n{{business_name}}\n{{business_email}}'),
  ('payment_confirmation', 'Payment confirmation', 'Payment received: receipt {{receipt}}', E'Dear {{name}},\n\nWe have confirmed your payment of {{amount}} for {{service}}.\n\nReceipt number: {{receipt}}\nTransaction reference: {{transaction}}\n\nYour receipt is attached.\n\nKind regards,\n{{business_name}}\n{{business_email}}'),
  ('subscription_activated', 'Subscription activated', '{{plan}} membership is active for {{institution}}', E'Dear {{name}},\n\nThe {{plan}} membership for {{institution}} is now active.\n\nStart: {{start}}\nLast day: {{last_day}}\n\nKind regards,\n{{business_name}}\n{{business_email}}'),
  ('renewal_reminder', 'Renewal reminder', '{{plan}} membership for {{institution}} ends on {{last_day}}', E'Dear {{name}},\n\nThe {{plan}} membership for {{institution}} ends on {{last_day}}.\n\nIf you would like to renew, please reply to this email and we will send payment details. If you do not renew, the listing stays online on the Standard plan and no information is deleted.\n\nKind regards,\n{{business_name}}\n{{business_email}}'),
  ('subscription_expired', 'Subscription ended', '{{plan}} membership for {{institution}} has ended', E'Dear {{name}},\n\nThe {{plan}} membership for {{institution}} ended on {{last_day}}.\n\nThe listing is still online on the Standard plan and all of its information is kept. Reply to this email any time to renew.\n\nKind regards,\n{{business_name}}\n{{business_email}}'),
  ('advertising_enquiry', 'Advertising enquiry reply', 'Advertising on SARAS: {{reference}}', E'Dear {{name}},\n\nThank you for your interest in advertising on SARAS. Your reference is {{reference}}.\n\nEvery advertisement is labelled and never affects search order, matching or recommendations. Please tell us the pages and dates you have in mind and we will reply with the options.\n\nKind regards,\n{{business_name}}\n{{business_email}}'),
  ('general_response', 'General enquiry reply', 'Your message to SARAS {{reference}}', E'Dear {{name}},\n\nThank you for writing to SARAS. Your reference is {{reference}}.\n\n\n\nKind regards,\n{{business_name}}\n{{business_email}}')
ON CONFLICT (key) DO NOTHING;
