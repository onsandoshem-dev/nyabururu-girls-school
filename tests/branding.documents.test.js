const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const server=fs.readFileSync("server.js","utf8");
const portal=fs.readFileSync("public/document-centre.js","utf8");
const schema=fs.readFileSync("migrations/016_school_certificates.sql","utf8");

test("all five printable document routes exist and share approved branding",()=>{
 for(const route of [
  '/documents/report-card/:id',
  '/documents/exam-paper/:id',
  '/documents/fee-receipt/:id',
  '/documents/attendance-register',
  '/documents/certificate/:id'
 ]) assert.ok(server.includes(route),"Missing printable route "+route);
 assert.ok(server.includes("async function approvedSchoolBrand"));
 assert.ok(server.includes("function brandedPrintPage"));
 assert.ok(server.includes("SELECT approved_profile FROM school_branding"));
 assert.ok(server.includes("print-color-adjust:exact"));
});

test("print routes are authenticated and role restricted",()=>{
 assert.match(server,/app\.get\("\/documents\/report-card\/:id",dbReady,userRequired,roles\("school_admin","teacher","learner","parent"\)/);
 assert.match(server,/app\.get\("\/documents\/exam-paper\/:id",dbReady,userRequired,roles\("school_admin","teacher"\)/);
 assert.match(server,/app\.get\("\/documents\/fee-receipt\/:id",dbReady,userRequired,roles\("school_admin","finance","registrar"\)/);
 assert.match(server,/app\.get\("\/documents\/attendance-register",dbReady,userRequired,roles\("school_admin","registrar","teacher"\)/);
 assert.match(server,/app\.get\("\/documents\/certificate\/:id",dbReady,userRequired,roles\("school_admin","learner","parent"\)/);
});

test("report, receipt and certificate printouts enforce school and owner scope",()=>{
 assert.match(server,/r\.id=\$1 AND r\.school_id=\$2 AND r\.status='approved'/);
 assert.match(server,/p\.id=\$1 AND p\.school_id=\$2/);
 assert.match(server,/c\.id=\$1 AND c\.school_id=\$2/);
 assert.ok(server.includes("parent_links WHERE learner_id=$1 AND parent_user_id=$2 AND school_id=$3"));
});

test("certificate issuance has school-scoped foreign keys and unique verification code",()=>{
 assert.ok(schema.includes("CREATE TABLE IF NOT EXISTS school_certificates"));
 assert.ok(schema.includes("FOREIGN KEY (learner_id, school_id)"));
 assert.ok(schema.includes("FOREIGN KEY (issued_by, school_id)"));
 assert.ok(schema.includes("UNIQUE (school_id, verification_code)"));
 assert.ok(server.includes('app.post("/api/portal/certificates",dbReady,csrfCheck,userRequired,roles("school_admin")'));
 assert.ok(server.includes('app.get("/api/portal/certificates",dbReady,userRequired,roles("school_admin","learner","parent")'));
});

test("document centre exposes print links and certificate issuance controls",()=>{
 for(const token of ["/documents/report-card/","/documents/exam-paper/","/documents/fee-receipt/","/documents/attendance-register?","/api/portal/certificates","Print certificate"])assert.ok(portal.includes(token),"Missing document centre feature "+token);
});
