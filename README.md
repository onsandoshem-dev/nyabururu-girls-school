# Nyabururu Girls Senior School

Independent website and school-management platform.

## Current foundation
- Responsive public-facing school website.
- Mobile navigation and contact enquiry handoff.
- Portal landing page reserved for authenticated role-based access.
- Minimal Node.js HTTP server; no credentials or student data are collected.

## Run locally
Requires Node.js 20 or newer.

```bash
npm start
```

Open http://localhost:3000.

## Planned portal modules
Administration, staff and teacher management, student records, parent/guardian access, admissions, attendance, CBC/Senior School academics, examinations, report cards, finance, communications, audit logs and reporting.

## Security and content
Authentication, authorization, database persistence, backups and audit logging must be implemented and tested before collecting real school or learner data. Public-facing school facts and contact details must be confirmed by the school before production publication. Never commit secrets or real student records.