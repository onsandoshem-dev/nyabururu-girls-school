# Nyabururu Girls Senior School

Independent public website and school-management portal. This repository is separate from SmartExam CBE and SmartSchool CBE.

## Local setup
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Configure `DATABASE_URL`, `SESSION_SECRET` (at least 32 characters) and `NODE_ENV=production` in the hosting dashboard. Never commit secrets.
4. Apply the schema with `npm run migrate`.
5. Set `SCHOOL_NAME`, `SCHOOL_CODE`, `ADMIN_NAME`, `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` (at least 12 characters), then run `npm run bootstrap-admin`. Remove the bootstrap password from the environment after use.
6. Start with `npm start`.

## Current implementation
- Responsive public website and secure portal sign-in page.
- School-code plus email authentication.
- PostgreSQL schema for schools, users, learners, staff, classes, subjects, attendance, fee invoices/payments, assessments/results, announcements, sessions and audit logs.
- School-scoped foreign keys to prevent cross-school references.
- Password hashing, signed HttpOnly sessions, CSRF double-submit protection, login rate limiting and role checks.
- Staff summary endpoint scoped to the authenticated user's school.
- `/api/health` and `/api/ready` health/readiness endpoints.

## Release boundary
The hosted portal does not accept sign-ins until PostgreSQL and a strong `SESSION_SECRET` are configured, migrations are applied and the first administrator is bootstrapped. No database, paid resource, domain or real school-user data has been provisioned by this code change. Admissions, full user administration, password reset, full finance and attendance workflows, parent/learner dashboards, reporting, backups and recovery tests remain outstanding. Do not enter real learner data until these modules and privacy controls are completed and verified.

Use a separate staging database for tests. Never commit credentials, student information or database dumps. Configure automated backups and test restoration before production use. Confirm official school logo, contact details, photos and public information before launch.

## Digital Learning Hub
- Visit `/learning` for the public Grade 10–12 resource library.
- Public listings show only resources approved for the NYABURURU school code.
- Teachers and school administrators sign in at `/portal` to submit resources.
- Teacher submissions remain unpublished until a school administrator approves them.
- Curated official KICD and KNEC references and original Grade 10 starter notes are seeded by migrations 004–006.
- The first content set is a starter collection, not a complete set of notes for every subject. Subject departments should review and expand it.
- Apply schema changes with `npm run migrate` before deploying code that depends on new migrations.

## Senior School Learning Expansion
- The library catalogue covers 41 Senior School learning areas across Grades 10, 11 and 12. It includes official KICD curriculum references plus 123 original school-prepared downloadable starter revision guides (41 per grade). These guides are not official KICD/KNEC publications and should be reviewed and expanded by subject departments against the exact grade and pathway design.
- Selected Biology, Chemistry and Physics demonstration videos link to BBC Teach and FuseSchool publishers.
- Original Grade 10 Physics, Chemistry and General Science revision PDFs are available from `/downloads/`; subject-specific PDFs are available at `/downloads/grade-10/<subject>.pdf`, `/downloads/grade-11/<subject>.pdf` and `/downloads/grade-12/<subject>.pdf`.
- `/study` provides auto-marked multiple-choice practice, teacher-created quizzes and class assignments, learner submissions, teacher marking and progress summaries.
- Apply migrations 007–010 with `npm run migrate` before using the expanded study library. Teacher assignments require valid staff class/subject assignments; learners need an active learner profile linked to their portal user.
- Quiz scoring is automatic for single-answer multiple-choice questions. Written assignments are teacher-marked; no AI marking is implied.
