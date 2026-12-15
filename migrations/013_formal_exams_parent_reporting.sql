-- Formal online examinations, timed learner attempts and parent-visible results.
CREATE TABLE IF NOT EXISTS formal_exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id UUID NOT NULL,
  subject_id UUID NOT NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
  instructions TEXT NOT NULL DEFAULT '' CHECK (char_length(instructions) <= 5000),
  grade TEXT NOT NULL CHECK (grade IN ('Grade 10','Grade 11','Grade 12')),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 1 AND 300),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  questions JSONB NOT NULL CHECK (jsonb_typeof(questions)='array' AND jsonb_array_length(questions) BETWEEN 1 AND 100),
  max_score NUMERIC(8,2) NOT NULL CHECK (max_score > 0),
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (class_id,school_id) REFERENCES classes(id,school_id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id,school_id) REFERENCES subjects(id,school_id) ON DELETE RESTRICT,
  FOREIGN KEY (created_by,school_id) REFERENCES users(id,school_id) ON DELETE RESTRICT,
  UNIQUE (id,school_id),
  CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS formal_exams_class_schedule_idx ON formal_exams(school_id,class_id,published,starts_at,ends_at);
CREATE TABLE IF NOT EXISTS formal_exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  exam_id UUID NOT NULL,
  learner_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','submitted','marked')),
  answers JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(answers)='object'),
  objective_score NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (objective_score >= 0),
  written_score NUMERIC(8,2),
  total_score NUMERIC(8,2),
  max_score NUMERIC(8,2) NOT NULL CHECK (max_score > 0),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deadline_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  marked_by UUID,
  marked_at TIMESTAMPTZ,
  feedback TEXT,
  FOREIGN KEY (exam_id,school_id) REFERENCES formal_exams(id,school_id) ON DELETE CASCADE,
  FOREIGN KEY (learner_id,school_id) REFERENCES learners(id,school_id) ON DELETE CASCADE,
  FOREIGN KEY (marked_by,school_id) REFERENCES users(id,school_id) ON DELETE RESTRICT,
  UNIQUE (exam_id,learner_id),
  UNIQUE (id,school_id)
);
CREATE INDEX IF NOT EXISTS formal_exam_attempts_learner_idx ON formal_exam_attempts(school_id,learner_id,submitted_at DESC);
INSERT INTO schema_migrations(version) VALUES ('013_formal_exams_parent_reporting') ON CONFLICT DO NOTHING;
