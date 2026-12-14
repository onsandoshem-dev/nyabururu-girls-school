-- Senior School quizzes, teacher assignments and learner progress.
CREATE TABLE IF NOT EXISTS learning_quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  subject TEXT NOT NULL CHECK (char_length(subject) BETWEEN 2 AND 100),
  grade TEXT NOT NULL CHECK (grade IN ('Grade 10','Grade 11','Grade 12')),
  questions JSONB NOT NULL CHECK (jsonb_typeof(questions)='array' AND jsonb_array_length(questions) BETWEEN 1 AND 40),
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (created_by,school_id) REFERENCES users(id,school_id) ON DELETE RESTRICT,
  UNIQUE (id,school_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS learning_quizzes_school_title_grade_uidx ON learning_quizzes(school_id,title,grade);
CREATE INDEX IF NOT EXISTS learning_quizzes_public_idx ON learning_quizzes(school_id,published,grade,subject);
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  quiz_id UUID NOT NULL,
  learner_id UUID NOT NULL,
  answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  score NUMERIC(8,2) NOT NULL CHECK (score >= 0),
  max_score NUMERIC(8,2) NOT NULL CHECK (max_score > 0),
  feedback JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (quiz_id,school_id) REFERENCES learning_quizzes(id,school_id) ON DELETE CASCADE,
  FOREIGN KEY (learner_id,school_id) REFERENCES learners(id,school_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS quiz_attempts_learner_idx ON quiz_attempts(school_id,learner_id,completed_at DESC);
CREATE TABLE IF NOT EXISTS learning_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id UUID NOT NULL,
  subject_id UUID NOT NULL,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
  instructions TEXT NOT NULL CHECK (char_length(instructions) BETWEEN 3 AND 10000),
  grade TEXT NOT NULL CHECK (grade IN ('Grade 10','Grade 11','Grade 12')),
  due_at TIMESTAMPTZ,
  max_score NUMERIC(8,2) NOT NULL DEFAULT 100 CHECK (max_score > 0),
  created_by UUID NOT NULL,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (class_id,school_id) REFERENCES classes(id,school_id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id,school_id) REFERENCES subjects(id,school_id) ON DELETE RESTRICT,
  FOREIGN KEY (created_by,school_id) REFERENCES users(id,school_id) ON DELETE RESTRICT,
  UNIQUE (id,school_id)
);
CREATE INDEX IF NOT EXISTS learning_assignments_class_idx ON learning_assignments(school_id,class_id,published,due_at);
CREATE TABLE IF NOT EXISTS assignment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL,
  learner_id UUID NOT NULL,
  response_text TEXT NOT NULL CHECK (char_length(response_text) BETWEEN 1 AND 20000),
  score NUMERIC(8,2),
  feedback TEXT,
  marked_by UUID,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  marked_at TIMESTAMPTZ,
  FOREIGN KEY (assignment_id,school_id) REFERENCES learning_assignments(id,school_id) ON DELETE CASCADE,
  FOREIGN KEY (learner_id,school_id) REFERENCES learners(id,school_id) ON DELETE CASCADE,
  FOREIGN KEY (marked_by,school_id) REFERENCES users(id,school_id) ON DELETE RESTRICT,
  UNIQUE (assignment_id,learner_id),
  CHECK (score IS NULL OR score >= 0)
);
CREATE INDEX IF NOT EXISTS assignment_submissions_learner_idx ON assignment_submissions(school_id,learner_id,submitted_at DESC);
INSERT INTO schema_migrations(version) VALUES ('007_learning_assessment_assignments') ON CONFLICT DO NOTHING;
