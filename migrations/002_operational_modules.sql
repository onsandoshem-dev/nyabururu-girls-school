-- Additional operational modules: parents, password recovery, finance, and result integrity.
CREATE TABLE IF NOT EXISTS parent_links (
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  parent_user_id UUID NOT NULL,
  learner_id UUID NOT NULL,
  relationship TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(parent_user_id, learner_id),
  FOREIGN KEY(parent_user_id, school_id) REFERENCES users(id, school_id) ON DELETE CASCADE,
  FOREIGN KEY(learner_id, school_id) REFERENCES learners(id, school_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS password_reset_expiry_idx ON password_reset_tokens(expires_at);
CREATE TABLE IF NOT EXISTS staff_assignments (
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  staff_user_id UUID NOT NULL,
  class_id UUID NOT NULL,
  subject_id UUID NOT NULL,
  PRIMARY KEY(staff_user_id,class_id,subject_id),
  FOREIGN KEY(staff_user_id,school_id) REFERENCES users(id,school_id) ON DELETE CASCADE,
  FOREIGN KEY(class_id,school_id) REFERENCES classes(id,school_id) ON DELETE CASCADE,
  FOREIGN KEY(subject_id,school_id) REFERENCES subjects(id,school_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS fee_invoice_school_idx ON fee_invoices(school_id,created_at DESC);
CREATE INDEX IF NOT EXISTS fee_payment_invoice_idx ON fee_payments(invoice_id,received_at DESC);
CREATE INDEX IF NOT EXISTS assessment_school_date_idx ON assessments(school_id,assessment_date DESC);
CREATE INDEX IF NOT EXISTS results_school_idx ON assessment_results(school_id,assessment_id);
ALTER TABLE assessment_results DROP CONSTRAINT IF EXISTS assessment_results_score_check;
ALTER TABLE assessment_results ADD CONSTRAINT assessment_results_score_check CHECK (score >= 0);
INSERT INTO schema_migrations(version) VALUES ('002_operational_modules') ON CONFLICT DO NOTHING;
