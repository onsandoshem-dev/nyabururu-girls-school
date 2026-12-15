const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Pool}=require("pg");
const bcrypt=require("bcryptjs");
const {spawn}=require("node:child_process");
const net=require("node:net");
const path=require("node:path");
const crypto=require("node:crypto");
const databaseUrl=process.env.TEST_DATABASE_URL;

test("formal exams are scheduled, auto-marked, teacher-marked and visible only to linked parents", {skip:!databaseUrl}, async()=>{
 const pool=new Pool({connectionString:databaseUrl,ssl:process.env.PGSSLMODE==="disable"?false:{rejectUnauthorized:false},max:3});
 let child,schoolId;const code="EXAMTEST",password="Temporary-Exam-Test-Password-123!";
 const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p));});s.on("error",reject);});
 const base="http://127.0.0.1:"+port;
 try{
  const old=await pool.query("SELECT id FROM schools WHERE code=$1",[code]);for(const row of old.rows){await pool.query("DELETE FROM audit_logs WHERE school_id=$1",[row.id]);await pool.query("DELETE FROM schools WHERE id=$1",[row.id]);}
  schoolId=(await pool.query("INSERT INTO schools(name,code) VALUES('Formal Exam Test School',$1) RETURNING id",[code])).rows[0].id;
  const hash=await bcrypt.hash(password,4);
  async function user(name,email,role){return (await pool.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,$2,$3,$4,$5) RETURNING id",[schoolId,name,email,hash,role])).rows[0].id;}
  const teacher=await user("Exam Teacher","exam-teacher@test.invalid","teacher"),admin=await user("Exam Admin","exam-admin@test.invalid","school_admin"),learner=await user("Exam Learner","exam-learner@test.invalid","learner"),parent=await user("Exam Parent","exam-parent@test.invalid","parent");
  const cl=(await pool.query("INSERT INTO classes(school_id,name,academic_year) VALUES($1,'Grade 10 Blue',2026) RETURNING id",[schoolId])).rows[0].id;
  const subject=(await pool.query("INSERT INTO subjects(school_id,name,code) VALUES($1,'Biology','BIO') RETURNING id",[schoolId])).rows[0].id;
  await pool.query("INSERT INTO staff_assignments(school_id,staff_user_id,class_id,subject_id) VALUES($1,$2,$3,$4)",[schoolId,teacher,cl,subject]);
  const lid=(await pool.query("INSERT INTO learners(school_id,user_id,admission_number,full_name,gender,class_id) VALUES($1,$2,'EX-001','Exam Learner','female',$3) RETURNING id",[schoolId,learner,cl])).rows[0].id;
  await pool.query("INSERT INTO parent_links(school_id,parent_user_id,learner_id,relationship) VALUES($1,$2,$3,'Parent')",[schoolId,parent,lid]);
  child=spawn(process.execPath,[path.join(__dirname,"../server.js")],{env:{...process.env,DATABASE_URL:databaseUrl,PGSSLMODE:"disable",SESSION_SECRET:"exam-test-session-"+crypto.randomBytes(32).toString("hex"),PORT:String(port),NODE_ENV:"test"},stdio:"ignore"});
  let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base+"/api/health")).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}assert.equal(ready,true);
  async function login(email){const cr=await fetch(base+"/api/auth/csrf"),cd=await cr.json(),cc=(cr.headers.get("set-cookie")||"").match(/nyabururu_csrf=([^;]+)/)?.[1];const lr=await fetch(base+"/api/auth/login",{method:"POST",headers:{"content-type":"application/json","cookie":"nyabururu_csrf="+cc,"x-csrf-token":cd.csrfToken},body:JSON.stringify({schoolCode:code,email,password})});assert.equal(lr.status,200);const set=lr.headers.get("set-cookie")||"",session=set.match(/nyabururu_session=([^;]+)/)?.[1],csrf=set.match(/nyabururu_csrf=([^;]+)/)?.[1];return {cookie:"nyabururu_session="+session+"; nyabururu_csrf="+csrf,csrf};}
  const t=await login("exam-teacher@test.invalid"),a=await login("exam-admin@test.invalid"),l=await login("exam-learner@test.invalid"),p=await login("exam-parent@test.invalid");
  const now=Date.now(),starts=new Date(now-60000).toISOString(),ends=new Date(now+3600000).toISOString();
  const payload={title:"Grade 10 Biology Midterm",instructions:"Answer all questions.",classId:cl,subjectId:subject,grade:"Grade 10",durationMinutes:30,startsAt:starts,endsAt:ends,questions:[{type:"mcq",prompt:"Which organelle carries out aerobic respiration?",options:["Ribosome","Mitochondrion"],correctIndex:1,marks:2},{type:"written",prompt:"Explain two functions of the cell membrane.",marks:4}]};
  const created=await fetch(base+"/api/exams",{method:"POST",headers:{"content-type":"application/json","cookie":t.cookie,"x-csrf-token":t.csrf},body:JSON.stringify(payload)});assert.equal(created.status,201);const exam=(await created.json()).exam;assert.equal(exam.published,false);
  let list=await fetch(base+"/api/exams",{headers:{cookie:l.cookie}});assert.equal((await list.json()).exams.length,0,"learners must not see unapproved exams");
  const publish=await fetch(base+"/api/exams/"+exam.id+"/publish",{method:"POST",headers:{"content-type":"application/json","cookie":a.cookie,"x-csrf-token":a.csrf},body:"{}"});assert.equal(publish.status,200);
  list=await fetch(base+"/api/exams",{headers:{cookie:l.cookie}});const listed=(await list.json()).exams[0];assert.ok(listed);assert.equal(listed.questions[0].correctIndex,undefined,"answer keys must never be exposed to learners");
  const start=await fetch(base+"/api/exams/"+exam.id+"/start",{method:"POST",headers:{"content-type":"application/json","cookie":l.cookie,"x-csrf-token":l.csrf},body:"{}"});assert.equal(start.status,200);
  const submit=await fetch(base+"/api/exams/"+exam.id+"/submit",{method:"POST",headers:{"content-type":"application/json","cookie":l.cookie,"x-csrf-token":l.csrf},body:JSON.stringify({answers:{"0":1,"1":"The membrane controls movement into and out of the cell."}})});assert.equal(submit.status,201);const submitted=await submit.json();assert.equal(submitted.objectiveScore,2);assert.equal(submitted.status,"submitted");
  const attemptId=(await pool.query("SELECT id FROM formal_exam_attempts WHERE exam_id=$1 AND learner_id=$2",[exam.id,lid])).rows[0].id;
  const marked=await fetch(base+"/api/exams/attempts/"+attemptId+"/mark",{method:"POST",headers:{"content-type":"application/json","cookie":t.cookie,"x-csrf-token":t.csrf},body:JSON.stringify({marks:[{questionIndex:1,score:3}],feedback:"Good explanation."})});assert.equal(marked.status,200);assert.equal(Number((await marked.json()).attempt.total_score),5);
  const report=await fetch(base+"/api/parent/academic-report",{headers:{cookie:p.cookie}});assert.equal(report.status,200);const children=(await report.json()).children;assert.equal(children.length,1);assert.equal(children[0].exams.length,1);assert.equal(Number(children[0].exams[0].total_score),5);
 }finally{if(child){child.kill("SIGTERM");await new Promise(resolve=>{child.once("exit",resolve);setTimeout(resolve,1500).unref();});}if(schoolId){await pool.query("DELETE FROM audit_logs WHERE school_id=$1",[schoolId]).catch(()=>{});await pool.query("DELETE FROM schools WHERE id=$1",[schoolId]).catch(()=>{});}await pool.end();}
});
