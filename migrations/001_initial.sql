CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  email TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed the school's tenant row before later school-scoped curriculum migrations run.
INSERT INTO schools(name,code) VALUES ('Nyabururu Girls Senior School','NYABURURU') ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('school_admin','teacher','learner','parent','finance','registrar')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (school_id, email),
  UNIQUE (id, school_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS users_school_role_idx ON users(school_id, role);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  actor_user_id UUID,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='audit_actor_school_fk') THEN ALTER TABLE audit_logs ADD CONSTRAINT audit_actor_school_fk FOREIGN KEY (actor_user_id, school_id) REFERENCES users(id, school_id) ON DELETE RESTRICT; END IF; END $$;
CREATE INDEX IF NOT EXISTS audit_school_created_idx ON audit_logs(school_id, created_at DESC);

CREATE TABLE IF NOT EXISTS classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  academic_year INTEGER NOT NULL,
  UNIQUE (school_id, name, academic_year),
  UNIQUE (id, school_id)
);
CREATE TABLE IF NOT EXISTS subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  UNIQUE (school_id, name),
  UNIQUE (id, school_id)
);
CREATE TABLE IF NOT EXISTS learners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id UUID,
  admission_number TEXT NOT NULL,
  class_id UUID,
  date_of_birth DATE,
  guardian_name TEXT,
  guardian_phone TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','transferred','graduated','inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (school_id, admission_number),
  UNIQUE (id, school_id),
  FOREIGN KEY (user_id, school_id) REFERENCES users(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (class_id, school_id) REFERENCES classes(id, school_id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS staff_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  staff_number TEXT NOT NULL,
  department TEXT,
  UNIQUE (school_id, staff_number),
  UNIQUE (user_id),
  FOREIGN KEY (user_id, school_id) REFERENCES users(id, school_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  learner_id UUID NOT NULL,
  attendance_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present','absent','late','excused')),
  recorded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (learner_id, attendance_date),
  FOREIGN KEY (learner_id, school_id) REFERENCES learners(id, school_id) ON DELETE CASCADE,
  FOREIGN KEY (recorded_by, school_id) REFERENCES users(id, school_id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS fee_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  learner_id UUID NOT NULL,
  invoice_number TEXT NOT NULL,
  amount_cents BIGINT NOT NULL CHECK (amount_cents >= 0),
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','partial','paid','void')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (school_id, invoice_number),
  UNIQUE (id, school_id),
  FOREIGN KEY (learner_id, school_id) REFERENCES learners(id, school_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS fee_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  reference TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  received_by UUID,
  FOREIGN KEY (invoice_id, school_id) REFERENCES fee_invoices(id, school_id) ON DELETE CASCADE,
  FOREIGN KEY (received_by, school_id) REFERENCES users(id, school_id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id UUID NOT NULL,
  subject_id UUID NOT NULL,
  title TEXT NOT NULL,
  assessment_date DATE,
  max_score NUMERIC(8,2) NOT NULL CHECK (max_score > 0),
  created_by UUID,
  UNIQUE (id, school_id),
  FOREIGN KEY (class_id, school_id) REFERENCES classes(id, school_id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id, school_id) REFERENCES subjects(id, school_id) ON DELETE CASCADE,
  FOREIGN KEY (created_by, school_id) REFERENCES users(id, school_id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL,
  learner_id UUID NOT NULL,
  score NUMERIC(8,2) NOT NULL CHECK (score >= 0),
  remarks TEXT,
  UNIQUE (assessment_id, learner_id),
  FOREIGN KEY (learner_id, school_id) REFERENCES learners(id, school_id) ON DELETE CASCADE,
  FOREIGN KEY (assessment_id, school_id) REFERENCES assessments(id, school_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all','staff','learners','parents')),
  published_at TIMESTAMPTZ,
  created_by UUID,
  FOREIGN KEY (created_by, school_id) REFERENCES users(id, school_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO schema_migrations(version) VALUES ('001_initial_school_platform') ON CONFLICT DO NOTHING;
