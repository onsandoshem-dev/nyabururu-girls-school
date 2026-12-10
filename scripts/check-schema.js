const fs=require('node:fs');
const sql=fs.readFileSync('migrations/001_initial.sql','utf8');
const required=['schools','users','sessions','audit_logs','classes','subjects','learners','staff_profiles','attendance','fee_invoices','fee_payments','assessments','assessment_results','announcements'];
for(const table of required) if(!sql.includes('CREATE TABLE IF NOT EXISTS '+table+' ')) throw new Error('Missing schema table: '+table);
for(const fk of ['FOREIGN KEY (learner_id, school_id)','FOREIGN KEY (class_id, school_id)','FOREIGN KEY (subject_id, school_id)','FOREIGN KEY (assessment_id, school_id)','FOREIGN KEY (recorded_by, school_id)','FOREIGN KEY (received_by, school_id)']) if(!sql.includes(fk)) throw new Error('Missing school isolation constraint: '+fk);
console.log('Schema smoke check passed: '+required.length+' tables and school-scoped references.');
