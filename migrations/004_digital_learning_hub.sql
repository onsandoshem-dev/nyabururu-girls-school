-- Digital Learning Hub: school-scoped learning resources with teacher approval.
CREATE TABLE IF NOT EXISTS learning_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  subject TEXT NOT NULL CHECK (char_length(subject) BETWEEN 2 AND 100),
  grade TEXT NOT NULL CHECK (grade IN ('Grade 10','Grade 11','Grade 12')),
  strand TEXT NOT NULL DEFAULT '' CHECK (char_length(strand) <= 160),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('notes','video','guide','quiz','ebook','other')),
  resource_url TEXT NOT NULL CHECK (resource_url ~ '^https://'),
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (created_by, school_id) REFERENCES users(id, school_id) ON DELETE RESTRICT,
  UNIQUE (school_id, title, grade)
);
CREATE INDEX IF NOT EXISTS learning_resources_public_idx ON learning_resources(school_id, published, grade, subject, created_at DESC);
CREATE INDEX IF NOT EXISTS learning_resources_creator_idx ON learning_resources(school_id, created_by, created_at DESC);
INSERT INTO schema_migrations(version) VALUES ('004_digital_learning_hub') ON CONFLICT DO NOTHING;
