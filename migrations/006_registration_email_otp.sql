ALTER TABLE registration_otps ADD COLUMN IF NOT EXISTS email_to TEXT;
INSERT INTO schema_migrations(version) VALUES ('006_registration_email_otp') ON CONFLICT DO NOTHING;
