const fs = require('node:fs');

const sql = fs.readFileSync('migrations/001_initial.sql', 'utf8');
const sql2 = fs.readFileSync('migrations/002_operational_modules.sql', 'utf8');
const sql3 = fs.readFileSync('migrations/003_admissions_enrichment.sql', 'utf8');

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

console.log('Schema smoke check passed: ' + required.length + ' core tables, 3 operational tables and admissions fields.');
