CREATE TABLE IF NOT EXISTS school_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  learner_id UUID NOT NULL,
  certificate_title TEXT NOT NULL CHECK (length(certificate_title) BETWEEN 3 AND 180),
  award_text TEXT NOT NULL CHECK (length(award_text) BETWEEN 3 AND 1000),
  verification_code TEXT NOT NULL,
  issued_by UUID NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (school_id, verification_code),
  UNIQUE (id, school_id),
  FOREIGN KEY (learner_id, school_id) REFERENCES learners(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (issued_by, school_id) REFERENCES users(id, school_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS school_certificates_learner_idx ON school_certificates(school_id, learner_id, issued_at DESC);
