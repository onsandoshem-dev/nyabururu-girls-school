CREATE TABLE IF NOT EXISTS registration_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  learner_id UUID NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('student_activation','parent_registration')),
  phone_e164 TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  verified_at TIMESTAMPTZ,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (learner_id, school_id) REFERENCES learners(id, school_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS registration_otps_lookup_idx
  ON registration_otps(id, school_id, learner_id, purpose, expires_at);
CREATE INDEX IF NOT EXISTS registration_otps_cleanup_idx
  ON registration_otps(expires_at) WHERE consumed_at IS NULL;
INSERT INTO schema_migrations(version) VALUES ('005_registration_sms_otp') ON CONFLICT DO NOTHING;
