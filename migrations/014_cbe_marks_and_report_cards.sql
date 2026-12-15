-- Configurable CBE performance bands and approved term report cards.
CREATE TABLE IF NOT EXISTS cbe_grade_bands (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 label TEXT NOT NULL,
 min_percentage NUMERIC(5,2) NOT NULL CHECK(min_percentage BETWEEN 0 AND 100),
 max_percentage NUMERIC(5,2) NOT NULL CHECK(max_percentage BETWEEN 0 AND 100),
 description TEXT NOT NULL DEFAULT '',
 sort_order INTEGER NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,
 UNIQUE(school_id,label),
 UNIQUE(school_id,sort_order),
 CHECK(max_percentage>=min_percentage)
);
CREATE TABLE IF NOT EXISTS learner_report_cards (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 learner_id UUID NOT NULL,
 academic_year INTEGER NOT NULL,
 term TEXT NOT NULL CHECK(term IN ('Term 1','Term 2','Term 3')),
 grade TEXT NOT NULL CHECK(grade IN ('Grade 10','Grade 11','Grade 12')),
 subjects JSONB NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(subjects)='array'),
 overall_comment TEXT NOT NULL DEFAULT '',
 next_steps TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved')),
 created_by UUID NOT NULL,
 approved_by UUID,
 approved_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 FOREIGN KEY(learner_id,school_id) REFERENCES learners(id,school_id) ON DELETE CASCADE,
 FOREIGN KEY(created_by,school_id) REFERENCES users(id,school_id) ON DELETE RESTRICT,
 FOREIGN KEY(approved_by,school_id) REFERENCES users(id,school_id) ON DELETE RESTRICT,
 UNIQUE(learner_id,academic_year,term),
 UNIQUE(id,school_id)
);
CREATE INDEX IF NOT EXISTS learner_report_cards_parent_idx ON learner_report_cards(school_id,learner_id,status,academic_year DESC);
INSERT INTO schema_migrations(version) VALUES ('014_cbe_marks_and_report_cards') ON CONFLICT DO NOTHING;
