const fs = require('node:fs');

const sql = fs.readFileSync('migrations/001_initial.sql', 'utf8');
const sql2 = fs.readFileSync('migrations/002_operational_modules.sql', 'utf8');
const sql3 = fs.readFileSync('migrations/003_admissions_enrichment.sql', 'utf8');
const sql4 = fs.readFileSync('migrations/004_digital_learning_hub.sql', 'utf8');
const sql5 = fs.readFileSync('migrations/005_seed_official_learning_resources.sql', 'utf8');
const sql6 = fs.readFileSync('migrations/006_seed_grade10_starter_notes.sql', 'utf8');
const sql7 = fs.readFileSync('migrations/007_learning_assessment_assignments.sql', 'utf8');
const sql8 = fs.readFileSync('migrations/008_expand_senior_school_resources.sql', 'utf8');
const sql9 = fs.readFileSync('migrations/009_seed_starter_auto_mark_quizzes.sql', 'utf8');
const sql10 = fs.readFileSync('migrations/010_seed_subject_revision_guides.sql', 'utf8');
const sql11 = fs.readFileSync('migrations/011_teacher_reviewed_notes_and_grade11_12_practice.sql', 'utf8');
const sql12 = fs.readFileSync('migrations/012_expand_remaining_grade11_grade12_content.sql', 'utf8');

const required = [
  'schools', 'users', 'sessions', 'audit_logs', 'classes', 'subjects',
  'learners', 'staff_profiles', 'attendance', 'fee_invoices', 'fee_payments',
  'assessments', 'assessment_results', 'announcements'
];

for (const table of required) {
  if (!sql.includes('CREATE TABLE IF NOT EXISTS ' + table + ' ')) {
    throw new Error('Missing schema table: ' + table);
  }
}

for (const fk of [
  'FOREIGN KEY (learner_id, school_id)',
  'FOREIGN KEY (class_id, school_id)',
  'FOREIGN KEY (subject_id, school_id)',
  'FOREIGN KEY (assessment_id, school_id)',
  'FOREIGN KEY (recorded_by, school_id)',
  'FOREIGN KEY (received_by, school_id)'
]) {
  if (!sql.includes(fk)) throw new Error('Missing school isolation constraint: ' + fk);
}

for (const table of ['parent_links', 'password_reset_tokens', 'staff_assignments']) {
  if (!sql2.includes('CREATE TABLE IF NOT EXISTS ' + table + ' ')) {
    throw new Error('Missing operational table: ' + table);
  }
}

if (!sql3.includes('ADD COLUMN IF NOT EXISTS full_name')) {
  throw new Error('Missing admissions enrichment');
}

for (const table of ['learning_resources']) {
  if (!sql4.includes('CREATE TABLE IF NOT EXISTS ' + table + ' ')) {
    throw new Error('Missing learning hub table: ' + table);
  }
}
if (!sql4.includes('FOREIGN KEY (created_by, school_id)')) {
  throw new Error('Missing learning resource school isolation constraint');
}
if (!sql5.includes('kicd.ac.ke') || !sql5.includes('knec.ac.ke')) throw new Error('Missing official KICD/KNEC resource seed');
if (!sql6.includes('grade-10-physics-moments.html') || !sql6.includes('grade-10-chemistry-periodic-table.html')) throw new Error('Missing Grade 10 starter notes');
for (const table of ['learning_quizzes','quiz_attempts','learning_assignments','assignment_submissions']) if (!sql7.includes('CREATE TABLE IF NOT EXISTS ' + table + ' ')) throw new Error('Missing learning activity table: ' + table);
if (!sql8.includes('Grade 12 Marine and Fisheries Technology') || !sql8.includes('Understanding microscopy') || !sql8.includes('grade-10-physics-revision.pdf')) throw new Error('Missing expanded Senior School resources');
if (!sql9.includes('Biology practice: Cells and microscopy') || !sql9.includes('Physics practice: Moments and equilibrium')) throw new Error('Missing starter auto-mark quizzes');
if (!sql10.includes('Marine and Fisheries Technology') || !sql10.includes('Grade 12')) throw new Error('Missing subject revision guide catalogue');
if (!sql11.includes('CREATE TABLE IF NOT EXISTS teacher_learning_notes') || !sql11.includes('Grade 11 Biology: Cell processes and transport') || !sql11.includes('Grade 12 Physics: Fields, induction and waves')) throw new Error('Missing teacher-reviewed notes workflow or Grade 11/12 practice banks');
const draftNotes = (sql12.match(/Detailed teacher-review draft/g) || []).length;
const expandedBanks = (sql12.match(/Competency practice bank/g) || []).length;
if (draftNotes !== 68 || expandedBanks !== 68 || !sql12.includes("'pending_review'")) throw new Error('Expected 68 unpublished Grade 11/12 teacher-review drafts and 68 subject-specific practice banks.');
const sql13 = fs.readFileSync('migrations/013_formal_exams_parent_reporting.sql', 'utf8');
for (const table of ['formal_exams','formal_exam_attempts']) if (!sql13.includes('CREATE TABLE IF NOT EXISTS ' + table + ' ')) throw new Error('Missing formal examination table: ' + table);
if (!sql13.includes('UNIQUE (exam_id,learner_id)') || !sql13.includes('FOREIGN KEY (learner_id,school_id)')) throw new Error('Missing exam attempt uniqueness or school isolation constraints.');
const sql14 = fs.readFileSync('migrations/014_cbe_marks_and_report_cards.sql', 'utf8');
for (const table of ['cbe_grade_bands','learner_report_cards']) if (!sql14.includes('CREATE TABLE IF NOT EXISTS ' + table + ' ')) throw new Error('Missing CBE reporting table: ' + table);
if (!sql14.includes("CHECK (status IN ('draft','approved'))") || !sql14.includes('FOREIGN KEY(learner_id,school_id)')) throw new Error('Missing report approval or school isolation constraints.');
const sql15 = fs.readFileSync('migrations/015_central_school_branding.sql', 'utf8');
if (!sql15.includes('CREATE TABLE IF NOT EXISTS school_branding') || !sql15.includes('approved_profile JSONB') || !sql15.includes('pending_profile JSONB') || !sql15.includes('REFERENCES schools(id)')) throw new Error('Missing central school branding schema or school isolation.');
const sql16 = fs.readFileSync('migrations/016_school_certificates.sql', 'utf8');
if (!sql16.includes('CREATE TABLE IF NOT EXISTS school_certificates') || !sql16.includes('FOREIGN KEY (learner_id, school_id)') || !sql16.includes('UNIQUE (school_id, verification_code)')) throw new Error('Missing certificate issuance schema or school isolation.');
console.log('Schema smoke check passed: ' + required.length + ' core tables, operational modules, learning hub, teacher-reviewed notes, 68 pending-review Grade 11/12 notes and 68 expanded practice banks, quizzes, assignments, formal exams, CBE grading and approved report cards.');
