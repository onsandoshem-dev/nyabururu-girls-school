ALTER TABLE learners ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE learners ADD COLUMN IF NOT EXISTS gender TEXT CHECK (gender IS NULL OR gender IN ('female','male','other','prefer_not_to_say'));
ALTER TABLE learners ADD COLUMN IF NOT EXISTS admission_date DATE;
CREATE INDEX IF NOT EXISTS learners_school_name_idx ON learners(school_id,full_name);
INSERT INTO schema_migrations(version) VALUES ('003_admissions_enrichment') ON CONFLICT DO NOTHING;
