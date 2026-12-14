const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Pool}=require("pg");
const bcrypt=require("bcryptjs");
const {spawn}=require("node:child_process");
const net=require("node:net");
const path=require("node:path");
const fs=require("node:fs");
const crypto=require("node:crypto");
const databaseUrl=process.env.TEST_DATABASE_URL;

test("quiz auto-marking, teacher assignment, learner submission and progress report", {skip:!databaseUrl}, async()=>{
 const pool=new Pool({connectionString:databaseUrl,ssl:process.env.PGSSLMODE==="disable"?false:{rejectUnauthorized:false},max:3});
 let child,schoolId;
 const code="STUDYTEST",password="Temporary-Study-Test-Password-123!";
 const teacherEmail="teacher-study-test@example.invalid",reviewerEmail="reviewer-study-test@example.invalid",learnerEmail="learner-study-test@example.invalid";
 const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p));});s.on("error",reject);});
 const base="http://127.0.0.1:"+port;
 try{
  const old=await pool.query("SELECT id FROM schools WHERE code=$1",[code]);for(const row of old.rows){await pool.query("DELETE FROM audit_logs WHERE school_id=$1",[row.id]);await pool.query("DELETE FROM schools WHERE id=$1",[row.id]);}
  const school=await pool.query("INSERT INTO schools(name,code) VALUES('Study API Test School',$1) RETURNING id",[code]);schoolId=school.rows[0].id;
  const hash=await bcrypt.hash(password,4);
  const teacher=await pool.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,'Study Test Teacher',$2,$3,'teacher') RETURNING id",[schoolId,teacherEmail,hash]);
  const reviewer=await pool.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,'Study Test Reviewer',$2,$3,'teacher') RETURNING id",[schoolId,reviewerEmail,hash]);
  const learner=await pool.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,'Study Test Learner',$2,$3,'learner') RETURNING id",[schoolId,learnerEmail,hash]);
  const cl=await pool.query("INSERT INTO classes(school_id,name,academic_year) VALUES($1,'Grade 10 Blue',2026) RETURNING id",[schoolId]);
  const subject=await pool.query("INSERT INTO subjects(school_id,name,code) VALUES($1,'Biology','BIO') RETURNING id",[schoolId]);
  await pool.query("INSERT INTO staff_assignments(school_id,staff_user_id,class_id,subject_id) VALUES($1,$2,$3,$4)",[schoolId,teacher.rows[0].id,cl.rows[0].id,subject.rows[0].id]);
  await pool.query("INSERT INTO staff_assignments(school_id,staff_user_id,class_id,subject_id) VALUES($1,$2,$3,$4)",[schoolId,reviewer.rows[0].id,cl.rows[0].id,subject.rows[0].id]);
  await pool.query("INSERT INTO learners(school_id,user_id,admission_number,full_name,gender,class_id) VALUES($1,$2,'STUDY-001','Study Test Learner','female',$3)",[schoolId,learner.rows[0].id,cl.rows[0].id]);
  child=spawn(process.execPath,[path.join(__dirname,"../server.js")],{env:{...process.env,DATABASE_URL:databaseUrl,PGSSLMODE:"disable",SESSION_SECRET:"study-test-session-"+crypto.randomBytes(32).toString("hex"),PORT:String(port),NODE_ENV:"test"},stdio:"ignore"});
  let ready=false;for(let i=0;i<50;i++){try{const r=await fetch(base+"/api/health");if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}assert.equal(ready,true,"test server should start");
  assert.equal((await fetch(base+"/study")).status,200,"study page should be served");
  const pdf=await fetch(base+"/downloads/grade-10-physics-revision.pdf");assert.equal(pdf.status,200);assert.equal((pdf.headers.get("content-type")||"").includes("application/pdf"),true);
  const subjectPdf=await fetch(base+"/downloads/grade-10/biology.pdf");assert.equal(subjectPdf.status,200);assert.equal((subjectPdf.headers.get("content-type")||"").includes("application/pdf"),true);
  async function login(email){const cr=await fetch(base+"/api/auth/csrf"),cd=await cr.json(),cc=(cr.headers.get("set-cookie")||"").match(/nyabururu_csrf=([^;]+)/)?.[1];const lr=await fetch(base+"/api/auth/login",{method:"POST",headers:{"content-type":"application/json","cookie":"nyabururu_csrf="+cc,"x-csrf-token":cd.csrfToken},body:JSON.stringify({schoolCode:code,email,password})});assert.equal(lr.status,200);const set=lr.headers.get("set-cookie")||"",session=set.match(/nyabururu_session=([^;]+)/)?.[1],csrf=set.match(/nyabururu_csrf=([^;]+)/)?.[1];return {cookie:"nyabururu_session="+session+"; nyabururu_csrf="+csrf,csrf};}
  const t=await login(teacherEmail),rv=await login(reviewerEmail),l=await login(learnerEmail);
  const noteBody="Learning outcomes: explain diffusion and osmosis. Key idea: particles move down a concentration gradient by diffusion, while water moves across a selectively permeable membrane by osmosis. Worked example: describe what happens to a plant cell in a concentrated salt solution and explain the role of water potential. Practical: compare potato cylinders in solutions of different concentrations, measure mass change, calculate percentage change and plot a graph. Common misconception: osmosis refers specifically to water movement. Self-check: define the terms, interpret a results table and explain one source of experimental error.";
  const noteResponse=await fetch(base+"/api/study/notes",{method:"POST",headers:{"content-type":"application/json","cookie":t.cookie,"x-csrf-token":t.csrf},body:JSON.stringify({title:"Grade 11 Biology: Membrane transport",subject:"Biology",grade:"Grade 11",strand:"Cell processes",bodyMarkdown:noteBody})});
  assert.equal(noteResponse.status,201);const note=(await noteResponse.json()).note;
  const selfReview=await fetch(base+"/api/study/notes/"+note.id+"/review",{method:"POST",headers:{"content-type":"application/json","cookie":t.cookie,"x-csrf-token":t.csrf},body:JSON.stringify({status:"approved",comment:"Self review"})});assert.equal(selfReview.status,403);
  const review=await fetch(base+"/api/study/notes/"+note.id+"/review",{method:"POST",headers:{"content-type":"application/json","cookie":rv.cookie,"x-csrf-token":rv.csrf},body:JSON.stringify({status:"approved",comment:"Reviewed for clarity and subject accuracy."})});assert.equal(review.status,200);
  const publishedNotes=await fetch(base+"/api/study/notes",{headers:{cookie:l.cookie}});assert.equal(publishedNotes.status,200);const noteData=await publishedNotes.json();assert.equal(noteData.notes.some(n=>n.id===note.id&&n.status==="approved"),true);assert.equal(noteData.notes.some(n=>n.subject==="English"),false,"learners must not see notes from another school");
  const quizResponse=await fetch(base+"/api/study/quizzes",{method:"POST",headers:{"content-type":"application/json","cookie":t.cookie,"x-csrf-token":t.csrf},body:JSON.stringify({title:"Cell biology test",description:"API integration quiz",subject:"Biology",grade:"Grade 10",questions:[{prompt:"Which organelle is responsible for aerobic respiration?",options:["Nucleus","Mitochondrion"],correctIndex:1,explanation:"Mitochondria are the main site."}]})});
  assert.equal(quizResponse.status,201);const quiz=(await quizResponse.json()).quiz;
  const attempt=await fetch(base+"/api/study/quizzes/"+quiz.id+"/attempts",{method:"POST",headers:{"content-type":"application/json","cookie":l.cookie,"x-csrf-token":l.csrf},body:JSON.stringify({answers:[1]})});
  assert.equal(attempt.status,201);const marked=await attempt.json();assert.equal(Number(marked.attempt.score),1);assert.equal(marked.percentage,100);
  const assignmentResponse=await fetch(base+"/api/study/assignments",{method:"POST",headers:{"content-type":"application/json","cookie":t.cookie,"x-csrf-token":t.csrf},body:JSON.stringify({title:"Cell diagram assignment",instructions:"Draw and label a plant cell and explain three organelles.",classId:cl.rows[0].id,subjectId:subject.rows[0].id,grade:"Grade 10",maxScore:20})});
  assert.equal(assignmentResponse.status,201);const assignment=(await assignmentResponse.json()).assignment;
  const submit=await fetch(base+"/api/study/assignments/"+assignment.id+"/submissions",{method:"POST",headers:{"content-type":"application/json","cookie":l.cookie,"x-csrf-token":l.csrf},body:JSON.stringify({responseText:"A plant cell has a cell wall, chloroplasts and a large vacuole."})});
  assert.equal(submit.status,201);const submission=(await submit.json()).submission;
  const mark=await fetch(base+"/api/study/submissions/"+submission.id+"/mark",{method:"POST",headers:{"content-type":"application/json","cookie":t.cookie,"x-csrf-token":t.csrf},body:JSON.stringify({score:18,feedback:"Good labels and explanation."})});
  assert.equal(mark.status,200);
  const progress=await fetch(base+"/api/study/progress",{headers:{cookie:l.cookie}});assert.equal(progress.status,200);const report=await progress.json();assert.equal(report.quizAttempts.length,1);assert.equal(report.assignmentSubmissions.length,1);assert.equal(Number(report.assignmentSubmissions[0].score),18);
 }finally{
  if(child){child.kill("SIGTERM");await new Promise(resolve=>{child.once("exit",resolve);setTimeout(resolve,1500).unref();});}
  if(schoolId){await pool.query("DELETE FROM audit_logs WHERE school_id=$1",[schoolId]).catch(()=>{});await pool.query("DELETE FROM schools WHERE id=$1",[schoolId]).catch(()=>{});}
  await pool.end();
 }
});


test("all remaining Grade 11/12 learning areas have detailed unpublished notes and five-question banks", {skip:!databaseUrl}, async()=>{
 const pool=new Pool({connectionString:databaseUrl,ssl:process.env.PGSSLMODE==="disable"?false:{rejectUnauthorized:false},max:2});
 try{
  let school=await pool.query("SELECT id FROM schools WHERE upper(code)='NYABURURU'");
  if(!school.rowCount){
   await pool.query("INSERT INTO schools(name,code) VALUES('Nyabururu Girls Senior School','NYABURURU') ON CONFLICT (code) DO NOTHING");
   await pool.query(fs.readFileSync(path.join(__dirname,"../migrations/012_expand_remaining_grade11_grade12_content.sql"),"utf8"));
   school=await pool.query("SELECT id FROM schools WHERE upper(code)='NYABURURU'");
  }
  assert.equal(school.rowCount,1,"curriculum seed school must be available for content coverage tests");
  const schoolId=school.rows[0].id;
  const notes=await pool.query("SELECT grade,count(*)::int AS total,min(char_length(body_markdown))::int AS shortest,bool_and(status='pending_review' AND created_by IS NULL) AS unpublished FROM teacher_learning_notes WHERE school_id=$1 AND title LIKE 'Grade 1%: Detailed teacher-review draft' GROUP BY grade",[schoolId]);
  for(const grade of ["Grade 11","Grade 12"]){const row=notes.rows.find(x=>x.grade===grade);assert.ok(row,grade+" notes should be seeded");assert.equal(row.total,34,grade+" should cover all 34 remaining learning areas");assert.ok(row.shortest>=1200,grade+" notes should contain detailed draft material");assert.equal(row.unpublished,true,"seeded notes must remain pending review and have no author account");}
  const banks=await pool.query("SELECT grade,count(*)::int AS total,bool_and(published AND jsonb_array_length(questions)=5) AS complete FROM learning_quizzes WHERE school_id=$1 AND title LIKE 'Grade 1%: Competency practice bank' GROUP BY grade",[schoolId]);
  for(const grade of ["Grade 11","Grade 12"]){const row=banks.rows.find(x=>x.grade===grade);assert.ok(row,grade+" banks should be seeded");assert.equal(row.total,34,grade+" should cover all 34 remaining learning areas");assert.equal(row.complete,true,"each practice bank must be published with five questions");}
 }finally{await pool.end();}
});
