CREATE TABLE IF NOT EXISTS school_branding (
  school_id UUID PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
  approved_profile JSONB,
  pending_profile JSONB,
  version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0),
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT school_branding_updated_by_school_fk FOREIGN KEY (updated_by, school_id) REFERENCES users(id, school_id)
);
CREATE INDEX IF NOT EXISTS school_branding_updated_at_idx ON school_branding(updated_at);
