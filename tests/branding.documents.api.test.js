const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Pool}=require("pg");
const bcrypt=require("bcryptjs");
const {spawn}=require("node:child_process");
const net=require("node:net");
const path=require("node:path");
const crypto=require("node:crypto");

const databaseUrl=process.env.TEST_DATABASE_URL;
test("branding approval is applied to report, exam, receipt, attendance and certificate printouts", {skip:!databaseUrl}, async()=>{
 const pool=new Pool({connectionString:databaseUrl,ssl:process.env.PGSSLMODE==="disable"?false:{rejectUnauthorized:false},max:3});
 const code="BRANDAPI"+crypto.randomBytes(3).toString("hex").toUpperCase();
 const password="Branding-Test-Password-123!";
 const email=(role)=>role+"-"+crypto.randomBytes(4).toString("hex")+"@test.invalid";
 const adminEmail=email("admin"),parentEmail=email("parent"),learnerEmail=email("learner");
 let child,schoolId;
 const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p));});s.on("error",reject);});
 const base="http://127.0.0.1:"+port;
 try{
  const school=await pool.query("INSERT INTO schools(name,code) VALUES('Branding API Test School',$1) RETURNING id",[code]);schoolId=school.rows[0].id;
  const hash=await bcrypt.hash(password,4);
  const admin=await pool.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,'Branding Test Admin',$2,$3,'school_admin') RETURNING id",[schoolId,adminEmail,hash]);
  const parent=await pool.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,'Branding Test Parent',$2,$3,'parent') RETURNING id",[schoolId,parentEmail,hash]);
  const learnerUser=await pool.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,'Branding Test Learner',$2,$3,'learner') RETURNING id",[schoolId,learnerEmail,hash]);
  const cl=await pool.query("INSERT INTO classes(school_id,name,academic_year) VALUES($1,'Grade 10 Blue',2026) RETURNING id",[schoolId]);
  const subject=await pool.query("INSERT INTO subjects(school_id,name,code) VALUES($1,'Biology','BIO') RETURNING id",[schoolId]);
  const learner=await pool.query("INSERT INTO learners(school_id,user_id,admission_number,full_name,gender,class_id) VALUES($1,$2,'BRAND-001','Branding Test Learner','female',$3) RETURNING id",[schoolId,learnerUser.rows[0].id,cl.rows[0].id]);
  await pool.query("INSERT INTO parent_links(school_id,parent_user_id,learner_id,relationship) VALUES($1,$2,$3,'Parent')",[schoolId,parent.rows[0].id,learner.rows[0].id]);
  const report=await pool.query("INSERT INTO learner_report_cards(school_id,learner_id,academic_year,term,grade,subjects,overall_comment,next_steps,created_by,approved_by,status,approved_at) VALUES($1,$2,2026,'Term 1','Grade 10',$3::jsonb,'Good progress','Continue practising',$4,$4,'approved',now()) RETURNING id",[schoolId,learner.rows[0].id,JSON.stringify([{name:"Biology",score:80,maxScore:100,percentage:80,grade:"A",comment:"Strong work"}]),admin.rows[0].id]);
  const exam=await pool.query("INSERT INTO formal_exams(school_id,class_id,subject_id,title,instructions,grade,duration_minutes,starts_at,ends_at,questions,max_score,published,created_by) VALUES($1,$2,$3,'Biology Test','Answer all questions.','Grade 10',60,now()-interval '1 hour',now()+interval '1 day',$4::jsonb,10,true,$5) RETURNING id",[schoolId,cl.rows[0].id,subject.rows[0].id,JSON.stringify([{type:"mcq",prompt:"Which organelle controls the cell?",options:["Nucleus","Ribosome"],correctIndex:0,marks:10}]),admin.rows[0].id]);
  const invoice=await pool.query("INSERT INTO fee_invoices(school_id,learner_id,invoice_number,amount_cents,status) VALUES($1,$2,'BRAND-INV-001',500000,'paid') RETURNING id",[schoolId,learner.rows[0].id]);
  const payment=await pool.query("INSERT INTO fee_payments(school_id,invoice_id,amount_cents,reference,received_by) VALUES($1,$2,500000,'BRAND-MPESA-001',$3) RETURNING id",[schoolId,invoice.rows[0].id,admin.rows[0].id]);
  await pool.query("INSERT INTO attendance(school_id,learner_id,attendance_date,status,recorded_by) VALUES($1,$2,CURRENT_DATE,'present',$3)",[schoolId,learner.rows[0].id,admin.rows[0].id]);
  child=spawn(process.execPath,[path.join(__dirname,"../server.js")],{env:{...process.env,DATABASE_URL:databaseUrl,PGSSLMODE:"disable",SESSION_SECRET:"branding-test-session-"+crypto.randomBytes(32).toString("hex"),PORT:String(port),NODE_ENV:"test"},stdio:"ignore"});
  let ready=false;for(let i=0;i<60;i++){try{const r=await fetch(base+"/api/health");if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}assert.equal(ready,true,"test server should start");
  async function login(emailAddress){
   const cr=await fetch(base+"/api/auth/csrf"),cd=await cr.json(),cc=(cr.headers.get("set-cookie")||"").match(/nyabururu_csrf=([^;]+)/)?.[1];
   const lr=await fetch(base+"/api/auth/login",{method:"POST",headers:{"content-type":"application/json","cookie":"nyabururu_csrf="+cc,"x-csrf-token":cd.csrfToken},body:JSON.stringify({schoolCode:code,email:emailAddress,password})});
   assert.equal(lr.status,200);const set=lr.headers.get("set-cookie")||"",session=set.match(/nyabururu_session=([^;]+)/)?.[1],csrf=set.match(/nyabururu_csrf=([^;]+)/)?.[1];
   return {cookie:"nyabururu_session="+session+"; nyabururu_csrf="+csrf,csrf};
  }
  const a=await login(adminEmail),l=await login(learnerEmail),p=await login(parentEmail);
  const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/4kQAAAAASUVORK5CYII=";
  const brand={schoolName:"Branding Test School Approved",postalAddress:"P.O. Box 100",physicalLocation:"Test Town",phone:"0700000000",email:"office@test.invalid",website:"https://school.test.invalid",motto:"Learn and Lead",primaryColor:"#123d31",secondaryColor:"#d4b36b",logoMime:"image/png",logoData:png};
  async function post(session,url,body){return fetch(base+url,{method:"POST",headers:{"content-type":"application/json",cookie:session.cookie,"x-csrf-token":session.csrf},body:JSON.stringify(body)});}
  const submitted=await post(a,"/api/portal/branding",brand);assert.equal(submitted.status,202);
  const approved=await post(a,"/api/portal/branding/approve",{});assert.equal(approved.status,200);
  const profile=await fetch(base+"/api/portal/branding",{headers:{cookie:a.cookie}});assert.equal(profile.status,200);assert.equal((await profile.json()).approved.schoolName,brand.schoolName);
  const urls=[
   "/documents/report-card/"+report.rows[0].id,
   "/documents/exam-paper/"+exam.rows[0].id,
   "/documents/fee-receipt/"+payment.rows[0].id,
   "/documents/attendance-register?classId="+cl.rows[0].id+"&date="+new Date().toISOString().slice(0,10)
  ];
  for(const url of urls){const response=await fetch(base+url,{headers:{cookie:a.cookie}});assert.equal(response.status,200,url);const html=await response.text();assert.ok(html.includes(brand.schoolName),url+" should use approved school name");assert.ok(html.includes("data:image/png;base64,"+png),url+" should include approved logo");assert.ok(html.includes("Print / Save PDF"),url+" should be print-ready");}
  const issued=await post(a,"/api/portal/certificates",{learnerId:learner.rows[0].id,title:"Certificate of Achievement",awardText:"For excellent achievement in Biology."});assert.equal(issued.status,201);const cert=await issued.json();
  const certPage=await fetch(base+cert.printUrl,{headers:{cookie:a.cookie}});assert.equal(certPage.status,200);const certHtml=await certPage.text();assert.ok(certHtml.includes(brand.schoolName));assert.ok(certHtml.includes(cert.certificate.verification_code));
  const learnerCerts=await fetch(base+"/api/portal/certificates",{headers:{cookie:l.cookie}});assert.equal(learnerCerts.status,200);assert.equal((await learnerCerts.json()).certificates.length,1);
  const parentCerts=await fetch(base+"/api/portal/certificates",{headers:{cookie:p.cookie}});assert.equal(parentCerts.status,200);assert.equal((await parentCerts.json()).certificates.length,1);
 }finally{
  if(child){child.kill("SIGTERM");await new Promise(resolve=>{child.once("exit",resolve);setTimeout(resolve,2000).unref();});}
  if(schoolId){await pool.query("DELETE FROM audit_logs WHERE school_id=$1",[schoolId]).catch(()=>{});await pool.query("DELETE FROM schools WHERE id=$1",[schoolId]).catch(()=>{});}
  await pool.end();
 }
});
