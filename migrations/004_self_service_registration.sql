CREATE TABLE IF NOT EXISTS parent_registration_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  learner_id UUID NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'Parent',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (learner_id, school_id) REFERENCES learners(id, school_id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by, school_id) REFERENCES users(id, school_id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS parent_registration_pending_idx
  ON parent_registration_requests(school_id, created_at DESC) WHERE status='pending';
CREATE UNIQUE INDEX IF NOT EXISTS parent_registration_pending_email_idx
  ON parent_registration_requests(school_id, lower(email)) WHERE status='pending';
INSERT INTO schema_migrations(version) VALUES ('004_self_service_registration') ON CONFLICT DO NOTHING;
